-- 0123 — Editar los detalles de una tarea ya creada (Pedro, 2026-12-15).
--
-- Admin y Master cambian Tipo de contenido, Canales, Tamaños, Marca, Género y Formato
-- desde la pestaña «Detalles asset». Esos campos deciden los ARCHIVOS de la tarea
-- (tamaño × canal × duración) y las piezas de su nombre, así que guardarlos es lo mismo
-- que rpc_set_duraciones (0031/0122) pero con todo el juego:
--   · el servidor (editarDetalles) valida contra las listas del cliente, revisa el
--     candado de guion/arte y calcula los archivos con la MISMA regla del Nuevo brief
--     (combosDeTarjeta + la tabla tamaño↔canal del cliente);
--   · aquí, en UNA transacción: se guardan los campos de la tarea, se cambian las piezas
--     del nombre en sus archivos (el trigger rehace cada nombre), se borran los archivos
--     que ya no van y se crean los que faltan.
-- GUARDA DURA: nunca se borra un archivo con trabajo (subido, fuera de 'todo' o con una
-- entrega en asset_versions); se aborta y no cambia nada.
-- Sólo el servidor la llama (service_role).

create or replace function produccion.rpc_editar_detalles(
  p_idea_id uuid, p_campos jsonb, p_assets jsonb
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_idea   produccion.ideas%rowtype;
  v_kind   produccion.naming_kind := (p_campos->>'naming_kind')::produccion.naming_kind;
  v_bad    text;
  v_rep    produccion.assets%rowtype;
  v_keys   text[];
begin
  select * into v_idea from produccion.ideas where id = p_idea_id for update;
  if not found then
    raise exception 'rpc_editar_detalles: la tarea no existe';
  end if;
  if v_kind is null then
    raise exception 'rpc_editar_detalles: falta naming_kind';
  end if;
  -- Los archivos se calcularon con las duraciones que el servidor leyó ANTES de este
  -- candado: si alguien las cambió en medio, se aborta (si no, se borrarían las nuevas).
  if p_campos ? 'duracion' and coalesce(v_idea.duracion, '{}') is distinct from
     coalesce(array(select jsonb_array_elements_text(p_campos->'duracion')), '{}') then
    raise exception 'Las duraciones de la tarea cambiaron mientras guardabas. Recarga e intenta otra vez.'
      using errcode = 'P0001';
  end if;

  -- Los archivos que pide la tarea con sus campos nuevos, como llaves
  -- «tamaño|canal|duración» sin repetidos (un estático no dura).
  select coalesce(array_agg(distinct k), '{}') into v_keys
  from (
    select btrim(x->>'tamano_code') || '|' || btrim(x->>'plataforma_code') || '|' ||
           case when v_kind = 'static' then '' else coalesce(btrim(x->>'duracion_code'), '') end as k
    from jsonb_array_elements(coalesce(p_assets, '[]'::jsonb)) x
    where nullif(btrim(x->>'tamano_code'), '') is not null
      and nullif(btrim(x->>'plataforma_code'), '') is not null
  ) s;

  -- (a) GUARDA: ¿algún archivo que se iría ya tiene trabajo? → abortar sin tocar nada.
  select string_agg(coalesce(a.filename, a.tamano_code || ' ' || a.plataforma_code), ', ' order by a.filename)
    into v_bad
  from produccion.assets a
  where a.idea_id = p_idea_id
    and (a.storage_path is not null or a.status <> 'todo'
         or exists (select 1 from produccion.asset_versions av where av.asset_id = a.id))
    and not (a.tamano_code || '|' || a.plataforma_code || '|' || coalesce(a.duracion_code, '')) = any (v_keys);
  if v_bad is not null then
    raise exception 'No se puede quitar: % ya tiene entrega o está en revisión.', v_bad
      using errcode = 'P0001';
  end if;

  -- Un archivo representativo (antes de borrar nada) para copiar lo que no cambia.
  select * into v_rep from produccion.assets
  where idea_id = p_idea_id order by created_at, id limit 1;

  -- (b) Los campos de la tarea.
  update produccion.ideas set
    tipo_asset   = nullif(p_campos->>'tipo_asset', ''),
    tipo_code    = nullif(p_campos->>'tipo_asset', ''),
    naming_kind  = v_kind,
    formato_code = nullif(p_campos->>'formato_code', ''),
    genero_code  = nullif(p_campos->>'genero_code', ''),
    marca_id     = nullif(p_campos->>'marca_id', '')::uuid,
    plataformas  = coalesce(array(select jsonb_array_elements_text(p_campos->'plataformas')), '{}'),
    tamanos      = coalesce(array(select jsonb_array_elements_text(p_campos->'tamanos')), '{}')
  where id = p_idea_id;

  -- (c) Borrar los archivos que ya no van. La misma condición de «vírgenes» otra vez:
  --     algo que entre entre (a) y aquí nunca se borra.
  delete from produccion.assets a
  where a.idea_id = p_idea_id
    and not (a.tamano_code || '|' || a.plataforma_code || '|' || coalesce(a.duracion_code, '')) = any (v_keys)
    and a.storage_path is null and a.status = 'todo'
    and not exists (select 1 from produccion.asset_versions av where av.asset_id = a.id);

  -- (d) Las piezas del nombre en los que se quedan (el trigger rehace cada nombre).
  update produccion.assets set
    naming_kind  = v_kind,
    genero_code  = nullif(p_campos->>'genero_code', ''),
    formato_code = nullif(p_campos->>'formato_code', '')
  where idea_id = p_idea_id
    and (naming_kind, genero_code, formato_code)
        is distinct from (v_kind, nullif(p_campos->>'genero_code', ''), nullif(p_campos->>'formato_code', ''));

  -- (e) Crear los que faltan, copiando del representativo (o de la tarea si no tenía ninguno).
  insert into produccion.assets (
    idea_id, brief_id, track, division_id, naming_kind, naming_base,
    tamano_code, plataforma_code, duracion_code,
    genero_code, formato_code, idea_code, mes_code, version, status, due_date
  )
  select
    p_idea_id,
    v_idea.brief_id,
    v_idea.track,
    v_idea.division_id,
    v_kind,
    coalesce(v_rep.naming_base, v_idea.naming_base, 'SINNAMING'),
    split_part(k, '|', 1), split_part(k, '|', 2), nullif(split_part(k, '|', 3), ''),
    nullif(p_campos->>'genero_code', ''),
    nullif(p_campos->>'formato_code', ''),
    coalesce(v_rep.idea_code, v_idea.code),
    coalesce(v_rep.mes_code, v_idea.mes_code, 'SINMES'),
    coalesce(v_rep.version, 1),
    'todo',
    v_rep.due_date
  from unnest(v_keys) k
  where not exists (
    select 1 from produccion.assets a
    where a.idea_id = p_idea_id
      and (a.tamano_code || '|' || a.plataforma_code || '|' || coalesce(a.duracion_code, '')) = k
  );
end $$;

revoke execute on function produccion.rpc_editar_detalles(uuid, jsonb, jsonb) from public, anon, authenticated;
grant execute on function produccion.rpc_editar_detalles(uuid, jsonb, jsonb) to service_role;
