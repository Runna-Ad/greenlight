-- 0110 · Clientes a medida, fase 2: el Nuevo brief lee los ajustes del cliente.
--
-- Qué cambia:
--   1. divisiones.descripcion  — el texto chico bajo cada división en el selector
--      (DiDi: los de TRACK_HINT de vocab.ts).
--   2. cliente_ajustes.ejemplos — los textos grises de ejemplo del formulario
--      (DiDi: los de PLACEHOLDER de vocab.ts; los demás clientes ven ejemplos neutros).
--   3. Listas de DiDi = lo que el formulario enseña hoy (decisión de Pedro 2026-12-08,
--      opción 1): entran las duraciones 10-15s y 20-30s, el orden queda igual al de
--      vocab.ts, y 1.91:1 se queda guardado pero escondido (active = false).
--   4. rpc_crear_brief (desde 0031) recibe division_id y lo guarda en el brief y en
--      cada idea/asset. Rechaza una división de otro cliente, una que no corresponde
--      al track, y un brief sin track (antes caía en 'real' en silencio, o sea, entraba
--      a Producción). Un payload viejo sin division_id sigue funcionando: el puente de
--      0109 la saca del track.
--
-- Nada viejo se borra. Lo de DiDi sólo llena lo que está vacío.

-- ── 1 y 2. Columnas nuevas ─────────────────────────────────────────────────────
alter table produccion.divisiones
  add column descripcion text check (descripcion is null or length(descripcion) <= 120);

alter table produccion.cliente_ajustes
  add column ejemplos jsonb not null default '{}'::jsonb
  check (jsonb_typeof(ejemplos) = 'object');

-- ── 3. DiDi: textos y listas ───────────────────────────────────────────────────
-- Función aparte (y no un DO) para que test-db la corra después de sembrar a DiDi,
-- igual que _rellenar_cliente_didi de 0109. Sólo llena lo vacío: se puede correr dos veces.
create or replace function produccion._rellenar_didi_0110()
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_client uuid;
begin
  -- DiDi = el cliente cuyas divisiones tienen legacy_track (nunca por slug: un lead
  -- puede cambiarlo). Sin DiDi (base vacía de pruebas) no hay nada que llenar.
  -- Igual que 0109: si algún día dos clientes tuvieran legacy_track, esto truena
  -- (más de una fila) en vez de escribir los textos de DiDi en el otro cliente.
  v_client := (select distinct d.client_id from produccion.divisiones d where d.legacy_track is not null);
  if v_client is null then
    return;
  end if;

  update produccion.divisiones set descripcion = 'Real Person · equipo in-house / UGC'
   where client_id = v_client and legacy_track = 'real' and descripcion is null;
  update produccion.divisiones set descripcion = 'Ilustración, stock, 3D, AI · equipo normal'
   where client_id = v_client and legacy_track = 'normal' and descripcion is null;

  update produccion.cliente_ajustes
     set ejemplos = jsonb_build_object(
       'brief_name',     'Voyager Recreation Local - August',
       'mes',            'AUG',
       'naming',         'SPAPVOYTOURISM',
       'version',        'V1',
       'concepto',       'Recrear este asset toma por toma, actualizar selling points',
       'peloteo',        'Notas libres, contexto, ideas sueltas…',
       'selling_points', E'Hasta 6% de CASHBACK*\nLímite de crédito de hasta $60,000',
       'referencias',    E'https://vt.tiktok.com/…\nhttps://drive.google.com/…'
     )
   where client_id = v_client and ejemplos = '{}'::jsonb;

  -- Duraciones que el formulario ya ofrecía y la base no tenía.
  insert into produccion.vocab_terms (client_id, set, code, label_es, sort_order, track)
  select v_client, 'duracion', x.code, x.label, 0, 'both'
  from (values ('10-15S', '10-15s'), ('20-30S', '20-30s')) as x(code, label)
  where not exists (
    select 1 from produccion.vocab_terms v
    where v.client_id = v_client and v.set = 'duracion' and v.code = x.code
  );

  -- Mismo orden que vocab.ts DURACION.
  update produccion.vocab_terms v
     set sort_order = o.pos
    from (values ('10-15S', 1), ('15-30S', 2), ('20-30S', 3),
                 ('30-40S', 4), ('40-50S', 5), ('50-60S', 6)) as o(code, pos)
   where v.client_id = v_client and v.set = 'duracion' and v.code = o.code;

  -- 1.91:1 se queda guardado (la base la conoce) pero el formulario no la ofrece.
  update produccion.vocab_terms
     set active = false
   where client_id = v_client and set = 'tamano' and code = '1.91X1';
end $$;

revoke execute on function produccion._rellenar_didi_0110() from public, anon, authenticated, service_role;
select produccion._rellenar_didi_0110();

-- ── 4. rpc_crear_brief con división ────────────────────────────────────────────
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
      comentarios_creativo, peloteo_raw, trend, created_by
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
      nullif(payload->>'created_by','')::uuid
    )
    returning id, code into v_idea_id, v_idea_code;
    v_tasks := v_tasks + 1;

    for v_member in select * from jsonb_array_elements_text(coalesce(v_task->'member_ids','[]'::jsonb))
    loop
      insert into produccion.idea_assignments (idea_id, member_id)
      values (v_idea_id, v_member::uuid)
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
