-- 0131 · Fechas clave: handover de in-house aparte del de UGC, y revisión de cliente (F4, equipo 2026-12-20).
--
--   · `handover` se queda donde está: en Normal sigue siendo «Handover a diseño» y en Real pasa a
--     llamarse «Handover de UGC a diseño» (Pedro, opción 1). Sólo cambia el letrero.
--   · `handover_inhouse`: «Handover de in-house a diseño», sólo en el flujo Real.
--   · `revision` + `revision_hora`: hasta cuándo tiene el cliente para revisar. La hora es opcional,
--     es hora de México y nunca va sin su día. El portal se la enseña al cliente.
--
-- Sólo agrega: tres columnas que aceptan vacío y la misma función con tres llaves más. El código
-- que ya está en vivo no las manda, así que guarda igual que antes.

-- Si la tabla está ocupada, mejor fallar y reintentar que formar en cola a todas las pantallas.
set local lock_timeout = '5s';

alter table produccion.fechas_clave
  add column if not exists handover_inhouse date null,
  add column if not exists revision         date null,
  add column if not exists revision_hora    time without time zone null;

alter table produccion.fechas_clave
  add constraint fechas_clave_handover_inhouse_rango
    check (handover_inhouse is null or handover_inhouse between '2020-01-01' and '2100-12-31'),
  add constraint fechas_clave_revision_rango
    check (revision is null or revision between '2020-01-01' and '2100-12-31'),
  add constraint fechas_clave_revision_hora_con_dia
    check (revision_hora is null or revision is not null);

-- Hasta hoy la fecha de handover de Real valía para UGC e in-house: las dos la conservan. Sin esto,
-- las tarjetas in-house perderían su cuenta regresiva. (La tabla no tiene triggers.)
update produccion.fechas_clave f
   set handover_inhouse = f.handover
  from produccion.divisiones d
 where d.id = f.division_id and d.legacy_track = 'real'
   and f.handover is not null and f.handover_inhouse is null;

-- Igual que en 0118, con las tres llaves nuevas. Misma firma y mismos permisos.
create or replace function produccion.rpc_guardar_fechas_clave(
  p_client   uuid,
  p_paquetes uuid[],
  p_filas    jsonb,
  p_por      uuid,
  p_a_mano   boolean
)
returns int
language plpgsql
security definer
set search_path to ''
as $$
declare
  v_paq   uuid;
  v_fila  jsonb;
  v_div   uuid;
  v_c     jsonb;
  v_n     int := 0;
  v_tiene_div boolean;
begin
  if p_paquetes is null or cardinality(p_paquetes) = 0 or jsonb_typeof(p_filas) <> 'array' then
    return 0;
  end if;
  if exists (select 1 from unnest(p_paquetes) x(id)
              where not exists (select 1 from produccion.paquetes p where p.id = x.id and p.client_id = p_client)) then
    return null;
  end if;
  select exists (select 1 from produccion.divisiones d where d.client_id = p_client) into v_tiene_div;
  for v_fila in select * from jsonb_array_elements(p_filas) loop
    v_div := nullif(v_fila->>'division_id', '')::uuid;
    if v_tiene_div and (v_div is null or not exists (
         select 1 from produccion.divisiones d where d.id = v_div and d.client_id = p_client)) then
      return -1;
    end if;
    if not v_tiene_div and v_div is not null then
      return -1;
    end if;
  end loop;

  -- En orden: dos guardados a la vez toman los paquetes en el mismo orden (sin deadlock).
  foreach v_paq in array (select array_agg(distinct x order by x) from unnest(p_paquetes) x) loop
    for v_fila in select * from jsonb_array_elements(p_filas) loop
      v_div := nullif(v_fila->>'division_id', '')::uuid;
      v_c := coalesce(v_fila->'campos', '{}'::jsonb);
      insert into produccion.fechas_clave (client_id, paquete_id, division_id)
      values (p_client, v_paq, v_div)
      on conflict (paquete_id, coalesce(division_id, '00000000-0000-0000-0000-000000000000'::uuid)) do nothing;
      update produccion.fechas_clave f
         set guiones      = case when v_c ? 'guiones'      then nullif(v_c->>'guiones', '')::date      else f.guiones end,
             handover     = case when v_c ? 'handover'     then nullif(v_c->>'handover', '')::date     else f.handover end,
             handover_inhouse = case when v_c ? 'handover_inhouse' then nullif(v_c->>'handover_inhouse', '')::date else f.handover_inhouse end,
             revision     = case when v_c ? 'revision'     then nullif(v_c->>'revision', '')::date     else f.revision end,
             -- Sin día no hay hora: al quitar el día (o en un paquete que no lo tiene) la hora se va.
             revision_hora = case
               when (case when v_c ? 'revision' then nullif(v_c->>'revision', '')::date else f.revision end) is null then null
               when v_c ? 'revision_hora' then nullif(v_c->>'revision_hora', '')::time
               else f.revision_hora end,
             masters      = case when v_c ? 'masters'      then nullif(v_c->>'masters', '')::date      else f.masters end,
             adaptaciones = case when v_c ? 'adaptaciones' then nullif(v_c->>'adaptaciones', '')::date else f.adaptaciones end,
             hub          = case when v_c ? 'hub'          then nullif(v_c->>'hub', '')::date          else f.hub end,
             editado_a_mano = p_a_mano,
             por = p_por,
             updated_at = now()
       where f.paquete_id = v_paq and f.division_id is not distinct from v_div;
    end loop;
    perform produccion._hub_de_paquete(v_paq);
    v_n := v_n + 1;
  end loop;
  return v_n;
end $$;

revoke all on function produccion.rpc_guardar_fechas_clave(uuid, uuid[], jsonb, uuid, boolean) from public, anon, authenticated;
grant execute on function produccion.rpc_guardar_fechas_clave(uuid, uuid[], jsonb, uuid, boolean) to service_role;
