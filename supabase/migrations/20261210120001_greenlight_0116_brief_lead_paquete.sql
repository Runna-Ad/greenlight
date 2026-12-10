-- 0116 · Lo que encontró la prueba del brief falso de Quiksilver (Pedro 2026-12-10).
--
-- El 2026-12-10 se creó el PRIMER brief por el formulario Nuevo brief en producción
-- (todos los anteriores vinieron del sheet). Le faltaban dos cosas que el import sí pone:
--   1. El LEAD de cada tarea: idea_assignments.es_lead se quedaba en false para todos.
--      Ahora el payload trae `lead_id` por tarea y se marca sólo a esa persona (la misma
--      regla de un-lead-por-tarea que rpc_set_assignees).
--   2. El PAQUETE: el brief no traía fecha ni paquete. Ahora el payload trae `brief_date`
--      (hoy, en México) y `paquete_nombre` (el Brief Name, o el título), y las tareas
--      quedan en ese paquete — misma llave (cliente, fecha, clave) que el import (0097).
--
-- Un payload viejo (sin lead_id ni paquete) se comporta igual que antes.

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
        1,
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

-- Igual que en vivo hoy: sólo el servidor (service_role) la corre.
revoke execute on function produccion.rpc_crear_brief(jsonb) from public, anon, authenticated;
grant execute on function produccion.rpc_crear_brief(jsonb) to service_role;
