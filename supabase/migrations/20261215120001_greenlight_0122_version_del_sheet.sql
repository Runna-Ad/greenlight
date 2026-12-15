-- 0122 — La Versión de la tarea llega al nombre del archivo (Pedro, 2026-12-15).
--
-- Una tarea marcada V3 en el sheet salía V1 en Greenlight: la importación del sheet y el
-- Nuevo brief leían la Versión pero escribían `assets.version = 1` siempre. La app ya
-- manda la versión (import-lote.ts escribe la fila directo; el Nuevo brief la pasa en
-- `tasks[].version`). Aquí:
--   1) rpc_crear_brief escribe tasks[].version (sin el campo → 1, como antes: una página
--      vieja abierta sigue funcionando).
--   2) rpc_set_duraciones: los archivos nuevos de una duración agregada copian la versión
--      de sus hermanos (antes 1), y la guarda de «ya tiene trabajo» deja de leer
--      `version > 1` (una tarea V3 recién creada no tiene nada entregado); lee si hay una
--      entrega guardada en asset_versions, como hace 0120.
--   3) Las tareas ya importadas del sheet con Versión > 1 y archivos todavía en V1, sin
--      nada entregado, toman la versión del sheet. El trigger del nombre lo recalcula.
--      Hoy es una sola tarea (H2 de SLIDEBARCREDITLINE3MSI, fila 7).
--
-- Cuerpos copiados de lo que está EN VIVO (revisado 2026-12-15 contra pg_get_functiondef:
-- 0116 y 0031 sin cambios). `create or replace` conserva los permisos de cada función.

create or replace function produccion.rpc_crear_brief(payload jsonb)
returns jsonb
language plpgsql
security definer set search_path = ''
as $$
declare
  v_client_id  uuid := (payload->>'client_id')::uuid;
  v_code_base  text := coalesce(nullif(trim(payload->>'code'), ''), 'BRIEF');
  v_code       text;
  v_i          int := 1;
  v_brief_id   uuid;
  v_mes        text := nullif(trim(payload->>'mes_code'), '');
  v_track      produccion.track := nullif(payload->>'track','')::produccion.track;
  v_division   uuid := nullif(payload->>'division_id','')::uuid;
  v_div_track  produccion.track;
  v_task       jsonb;
  v_family_id  uuid;
  v_idea_id    uuid;
  v_idea_code  text;
  v_kind       produccion.naming_kind;
  v_asset      jsonb;
  v_member     text;
  v_tasks      int := 0;
  v_assets     int := 0;
  -- 0116: el paquete del brief (como el import) y el lead de cada tarea.
  v_fecha      date := nullif(payload->>'brief_date','')::date;
  v_paq_nombre text := nullif(btrim(coalesce(payload->>'paquete_nombre','')), '');
  v_paquete    uuid;
  v_lead       uuid;
begin
  if v_client_id is null then
    raise exception 'rpc_crear_brief: falta client_id';
  end if;
  if jsonb_array_length(coalesce(payload->'tasks','[]'::jsonb)) = 0 then
    raise exception 'rpc_crear_brief: el brief no trae tareas';
  end if;
  -- Hasta la fase 5 todo el alcance (quién ve y quién recibe) lee `track`: una tarea
  -- sin él no sería de nadie, y caer en 'real' la mandaría a Producción.
  if v_track is null then
    raise exception 'rpc_crear_brief: este cliente todavía no puede crear briefs (falta Real/Normal)';
  end if;
  if v_division is not null then
    select d.legacy_track into v_div_track
    from produccion.divisiones d
    where d.id = v_division and d.client_id = v_client_id and d.activa;
    if not found then
      raise exception using errcode = '23503',
        message = 'rpc_crear_brief: la división no es de este cliente o está desactivada';
    end if;
    if v_div_track is distinct from v_track then
      raise exception 'rpc_crear_brief: la división no corresponde a Real/Normal';
    end if;
  end if;

  v_code := v_code_base;
  while exists (
    select 1 from produccion.briefs where client_id = v_client_id and code = v_code
  ) loop
    v_i := v_i + 1;
    v_code := v_code_base || '-' || v_i::text;
  end loop;

  insert into produccion.briefs
    (client_id, code, title, brief_name, track, division_id, brief_date, status, created_by)
  values
    (v_client_id,
     v_code,
     coalesce(nullif(trim(payload->>'title'), ''), v_code),
     nullif(trim(payload->>'brief_name'), ''),
     v_track,
     v_division,
     nullif(payload->>'brief_date','')::date,
     'active',
     nullif(payload->>'created_by','')::uuid)
  returning id, division_id into v_brief_id, v_division;  -- null → la que puso el puente

  -- 0116: un paquete por (cliente, fecha, nombre), la MISMA llave que el import del sheet
  -- (0097). Si ese día ya hay uno con el mismo nombre, las tareas entran a ese.
  if v_paq_nombre is not null and v_fecha is not null
     and produccion.paquete_clave(v_paq_nombre) <> '' then
    insert into produccion.paquetes (client_id, brief_date, nombre, clave)
    values (v_client_id, v_fecha, v_paq_nombre, produccion.paquete_clave(v_paq_nombre))
    on conflict (client_id, brief_date, clave) do nothing;
    select id into v_paquete from produccion.paquetes
     where client_id = v_client_id and brief_date = v_fecha
       and clave = produccion.paquete_clave(v_paq_nombre);
  end if;

  for v_task in select * from jsonb_array_elements(payload->'tasks')
  loop
    v_kind := coalesce(nullif(v_task->>'naming_kind',''), 'real')::produccion.naming_kind;

    insert into produccion.idea_families (brief_id, letter, name)
    values (
      v_brief_id,
      coalesce(nullif(v_task->>'family_letter',''), 'X'),
      nullif(left(coalesce(v_task->>'concepto',''), 120), '')
    )
    on conflict (brief_id, letter) do update set letter = excluded.letter
    returning id into v_family_id;

    insert into produccion.ideas (
      family_id, brief_id, track, division_id, marca_id, variant_number,
      naming_base, naming_kind, genero_code, formato_code, mes_code,
      plataformas, tamanos, duracion, tipo_code, tipo_asset,
      entrega_num, entrega_final, concepto, selling_points,
      comentarios_creativo, peloteo_raw, trend, created_by, paquete_id
    ) values (
      v_family_id,
      v_brief_id,
      v_track,
      v_division,
      nullif(v_task->>'marca_id','')::uuid,
      coalesce((v_task->>'variant_number')::int, 1),
      nullif(v_task->>'naming_base',''),
      v_kind,
      nullif(v_task->>'genero_code',''),
      nullif(v_task->>'formato_code',''),
      v_mes,
      coalesce(
        (select array_agg(x) from jsonb_array_elements_text(v_task->'plataformas') x),
        '{}'::text[]),
      coalesce(
        (select array_agg(x) from jsonb_array_elements_text(v_task->'tamanos') x),
        '{}'::text[]),
      coalesce(
        (select array_agg(x) from jsonb_array_elements_text(v_task->'duracion') x),
        '{}'::text[]),
      nullif(v_task->>'tipo_code',''),
      nullif(v_task->>'tipo_asset',''),
      nullif(v_task->>'entrega_num',''),
      nullif(v_task->>'entrega_final',''),
      nullif(v_task->>'concepto',''),
      coalesce(
        (select array_agg(x) from jsonb_array_elements_text(v_task->'selling_points') x),
        '{}'::text[]),
      nullif(v_task->>'comentarios_creativo',''),
      nullif(v_task->>'peloteo_raw',''),
      nullif(v_task->>'trend',''),
      nullif(payload->>'created_by','')::uuid,
      v_paquete
    )
    returning id, code into v_idea_id, v_idea_code;
    v_tasks := v_tasks + 1;

    -- 0116: UN lead por tarea (el que manda la app), como rpc_set_assignees; los demás
    -- son especialistas. Un lead_id que no está en member_ids no marca a nadie.
    v_lead := nullif(v_task->>'lead_id','')::uuid;
    for v_member in select * from jsonb_array_elements_text(coalesce(v_task->'member_ids','[]'::jsonb))
    loop
      insert into produccion.idea_assignments (idea_id, member_id, es_lead)
      values (v_idea_id, v_member::uuid, v_lead is not null and v_member::uuid = v_lead)
      on conflict (idea_id, member_id) do nothing;
    end loop;

    for v_asset in select * from jsonb_array_elements(coalesce(v_task->'assets','[]'::jsonb))
    loop
      insert into produccion.assets (
        idea_id, brief_id, track, division_id, naming_kind, naming_base,
        tamano_code, plataforma_code, duracion_code,
        genero_code, formato_code, idea_code, mes_code, version, status
      ) values (
        v_idea_id,
        v_brief_id,
        v_track,
        v_division,
        v_kind,
        coalesce(nullif(v_task->>'naming_base',''), 'SINNAMING'),
        v_asset->>'tamano_code',
        v_asset->>'plataforma_code',
        case when v_kind = 'static' then null else nullif(v_asset->>'duracion_code','') end,
        nullif(v_task->>'genero_code',''),
        nullif(v_task->>'formato_code',''),
        v_idea_code,
        coalesce(v_mes, 'SINMES'),
        -- 0122: la Versión de la tarjeta (V3 → 3). Sin el campo, o fuera de 1–999 → 1.
        case when jsonb_typeof(v_task->'version') = 'number'
              and (v_task->>'version')::numeric between 1 and 999
             then (v_task->>'version')::numeric::int
             else 1 end,
        'todo'
      )
      on conflict (idea_id, tamano_code, plataforma_code, coalesce(duracion_code, ''), version) do nothing;
      v_assets := v_assets + 1;
    end loop;
  end loop;

  return jsonb_build_object(
    'brief_id', v_brief_id,
    'code', v_code,
    'created_tasks', v_tasks,
    'created_assets', v_assets
  );
end $$;

create or replace function produccion.rpc_set_duraciones(
  p_idea_id uuid, p_duraciones text[]
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_durs text[];
  v_kind produccion.naming_kind;
  v_bad  text;
begin
  if not exists (select 1 from produccion.ideas where id = p_idea_id) then
    raise exception 'rpc_set_duraciones: la tarea no existe';
  end if;

  -- limpiar + dedupe preservando el orden de la primera aparición
  select coalesce(array_agg(d order by ord), '{}'::text[]) into v_durs
  from (
    select btrim(x) as d, min(ord) as ord
    from unnest(p_duraciones) with ordinality as t(x, ord)
    where btrim(x) <> ''
    group by btrim(x)
  ) s;

  -- ¿la idea tiene assets? y ¿de qué tipo? (todas las filas comparten naming_kind)
  select naming_kind into v_kind
  from produccion.assets where idea_id = p_idea_id limit 1;

  -- Sin assets, o estático (una imagen no dura): sólo se guarda el arreglo.
  if v_kind is null or v_kind = 'static' then
    update produccion.ideas set duracion = v_durs where id = p_idea_id;
    return;
  end if;

  -- VIDEO: reconciliar. Las duraciones objetivo son las pastillas, o {null} si no
  -- hay ninguna (un video sin duración = una fila por par, sin token).

  -- (a) GUARDA: ¿alguna duración QUITADA tiene ya trabajo producido? → abortar.
  with target_durs as (
    select d from unnest(
      case when cardinality(v_durs) = 0 then array[null]::text[] else v_durs end
    ) as d
  ),
  desired as (
    select distinct a.tamano_code, a.plataforma_code, td.d as duracion_code
    from produccion.assets a cross join target_durs td
    where a.idea_id = p_idea_id
  )
  select string_agg(distinct coalesce(a.duracion_code, '(sin duración)'), ', ')
    into v_bad
  from produccion.assets a
  where a.idea_id = p_idea_id
    -- 0122: ya no `a.version > 1` — una tarea V3 nace en versión 3 sin nada entregado.
    -- Lo entregado deja fila en asset_versions (igual que lo revisa 0120).
    and (a.storage_path is not null or a.status <> 'todo'
         or exists (select 1 from produccion.asset_versions av where av.asset_id = a.id))
    and not exists (
      select 1 from desired d
      where d.tamano_code = a.tamano_code
        and d.plataforma_code = a.plataforma_code
        and coalesce(d.duracion_code, '') = coalesce(a.duracion_code, '')
    );
  if v_bad is not null then
    raise exception
      'No se pueden quitar duraciones con entregas ya subidas o en revisión: %', v_bad;
  end if;

  -- (b) INSERTAR las filas que faltan (par × duración), en 'todo', copiando los tokens
  --     de un hermano representativo del mismo par — 0122: también su versión (antes 1).
  with target_durs as (
    select d from unnest(
      case when cardinality(v_durs) = 0 then array[null]::text[] else v_durs end
    ) as d
  ),
  rep as (
    select distinct on (tamano_code, plataforma_code)
      idea_id, brief_id, track, naming_kind, naming_base, tamano_code,
      plataforma_code, genero_code, formato_code, idea_code, mes_code, version
    from produccion.assets
    where idea_id = p_idea_id
    order by tamano_code, plataforma_code, id
  ),
  desired as (
    select r.*, td.d as new_dur
    from rep r cross join target_durs td
  )
  insert into produccion.assets (
    idea_id, brief_id, track, naming_kind, naming_base,
    tamano_code, plataforma_code, duracion_code,
    genero_code, formato_code, idea_code, mes_code, version, status
  )
  select
    des.idea_id, des.brief_id, des.track, des.naming_kind, des.naming_base,
    des.tamano_code, des.plataforma_code, des.new_dur,
    des.genero_code, des.formato_code, des.idea_code, des.mes_code, des.version, 'todo'
  from desired des
  where not exists (
    select 1 from produccion.assets a
    where a.idea_id = p_idea_id
      and a.tamano_code = des.tamano_code
      and a.plataforma_code = des.plataforma_code
      and coalesce(a.duracion_code, '') = coalesce(des.new_dur, '')
  );

  -- (c) BORRAR las filas de las duraciones quitadas. Las producidas ya se
  --     rechazaron en (a), así que aquí sólo caen filas vírgenes.
  with target_durs as (
    select d from unnest(
      case when cardinality(v_durs) = 0 then array[null]::text[] else v_durs end
    ) as d
  ),
  desired as (
    select distinct a.tamano_code, a.plataforma_code, td.d as duracion_code
    from produccion.assets a cross join target_durs td
    where a.idea_id = p_idea_id
  )
  delete from produccion.assets a
  where a.idea_id = p_idea_id
    and not exists (
      select 1 from desired d
      where d.tamano_code = a.tamano_code
        and d.plataforma_code = a.plataforma_code
        and coalesce(d.duracion_code, '') = coalesce(a.duracion_code, '')
    );

  update produccion.ideas set duracion = v_durs where id = p_idea_id;
end $$;

-- 3) Las tareas ya importadas con Versión > 1 en el sheet (lo editado en Revisar manda,
--    como en import-lote) y sus archivos aún en V1. Sólo archivos sin nada entregado: ni
--    archivo subido ni entregas en asset_versions. El UPDATE dispara a propósito el
--    trigger del nombre (que recalcula con la versión nueva) y el de updated_at (es un
--    cambio real). Sin override de nombre en la fila de hoy (revisado 2026-12-15).
with hoja as (
  select s.idea_id,
         substring(coalesce(nullif(btrim(s.edited->>'Versión'), ''), s.data->>'Versión') from '\d+') as num
  from produccion.staged_rows s
  where s.idea_id is not null
),
version_hoja as (
  -- una idea con dos filas del sheet que no coinciden no se toca
  select idea_id, min(num::int) as v
  from hoja
  where num is not null and length(num) <= 3
  group by idea_id
  having count(distinct num::int) = 1
)
update produccion.assets a
   set version = vh.v
  from version_hoja vh
 where a.idea_id = vh.idea_id
   and vh.v between 2 and 999
   and a.version = 1
   and a.storage_path is null
   and not exists (select 1 from produccion.asset_versions av where av.asset_id = a.id);
