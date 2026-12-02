-- ══════════════════════════════════════════════════════════════════════════════
-- 0104 — Rama Producción, paso 2: Tablero de Producción
-- ══════════════════════════════════════════════════════════════════════════════
-- Producción empieza cuando una idea Real llega a Greenlit (status 'delivered'). Su avance
-- NO toca `ideas.status` (el flujo de Creativo sigue igual): se guarda aparte, y sólo lo que
-- se mueve con BOTÓN (Pedro 2026-12-01, opción 1):
--   produccion_etapa null      → «Ideas Greenlit» (o «WiP Creativo» si aún no es Greenlit)
--   produccion_etapa 'plan'    → «Planes de Rodaje»; «En Filmación» el día de la filmación y
--                                «Listo para editar» desde el día siguiente (se CALCULA al
--                                leer con filmacion_fecha, como la ventana de Greenlit: no
--                                hay reloj que pueda fallar)
--   produccion_etapa 'handover'→ «Handover Arte» (botón «Enviar a diseño»)
-- La fecha y hora de filmación las escribe el plan de rodaje (paso 3).
--
-- El equipo de Producción de cada tarea va en su PROPIA tabla: así reasignar Creativo
-- (rpc_set_assignees borra a quien no esté en la lista) nunca borra a Producción, ni al revés.
-- Avisa y refresca con las MISMAS funciones que idea_assignments (mismos nombres de columna).
-- Aditivo; sólo `produccion`. Todo pasa por server actions con service_role (0056).

alter table produccion.ideas
  add column produccion_etapa     text check (produccion_etapa in ('plan', 'handover')),
  add column produccion_etapa_at  timestamptz,
  add column produccion_etapa_por uuid references produccion.track_members(id) on delete set null,
  add column filmacion_fecha      date,
  add column filmacion_hora       time;

create table produccion.asignaciones_produccion (
  id           uuid primary key default gen_random_uuid(),
  idea_id      uuid not null references produccion.ideas(id) on delete cascade,
  member_id    uuid not null references produccion.track_members(id) on delete cascade,
  es_lead      boolean not null default false,
  asignado_por uuid references produccion.track_members(id) on delete set null,
  created_at   timestamptz not null default now(),
  unique (idea_id, member_id)
);
create index asignaciones_produccion_member_idx on produccion.asignaciones_produccion (member_id);
-- A lo más UN lead de Producción por tarea.
create unique index asignaciones_produccion_un_lead on produccion.asignaciones_produccion (idea_id) where es_lead;

alter table produccion.asignaciones_produccion enable row level security;
create policy asignaciones_produccion_master on produccion.asignaciones_produccion
  for all using (produccion.auth_role() = 'master') with check (produccion.auth_role() = 'master');
revoke all on produccion.asignaciones_produccion from public, anon, authenticated;
grant select, insert, update, delete on produccion.asignaciones_produccion to service_role;

-- Aviso «X se te asignó» (campana, correo, Slack) y refresco en vivo: las de idea_assignments.
create trigger asig_prod_notify after insert on produccion.asignaciones_produccion
  for each row execute function produccion.notify_on_assignment();
create trigger asig_prod_live_ai after insert on produccion.asignaciones_produccion
  referencing new table as nuevos for each statement execute function produccion.live_assign_stmt();
create trigger asig_prod_live_au after update on produccion.asignaciones_produccion
  referencing old table as viejos new table as nuevos for each statement execute function produccion.live_assign_stmt();
create trigger asig_prod_live_ad after delete on produccion.asignaciones_produccion
  referencing old table as viejos for each statement execute function produccion.live_assign_stmt();

-- Poner el equipo de Producción de una tarea en UNA transacción (como rpc_set_assignees):
-- quita a quien ya no está, conserva la fecha de quien sigue, y deja un solo lead.
create or replace function produccion.rpc_set_asignados_produccion(
  p_idea_id          uuid,
  p_lead_id          uuid,
  p_especialista_ids uuid[],
  p_actor_member     uuid
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_ids uuid[];
begin
  -- Dos guardados a la vez sobre la misma tarjeta van en fila (si no, los dos podían dejar
  -- un lead cada uno y chocar con el índice de lead único). (reap 0104)
  perform 1 from produccion.ideas where id = p_idea_id for update;
  -- El aviso no se manda a quien se asigna a sí mismo (notify_on_assignment lo lee).
  perform set_config('produccion.acting_member', coalesce(p_actor_member::text, ''), true);
  v_ids := array(
    select distinct x
      from unnest(coalesce(p_especialista_ids, '{}'::uuid[]) || case when p_lead_id is null then '{}'::uuid[] else array[p_lead_id] end) as x
     where x is not null
  );
  delete from produccion.asignaciones_produccion
   where idea_id = p_idea_id and not (member_id = any (v_ids));
  -- El lead viejo deja de serlo ANTES de insertar al nuevo (índice de un solo lead).
  update produccion.asignaciones_produccion
     set es_lead = false
   where idea_id = p_idea_id and es_lead and member_id is distinct from p_lead_id;
  insert into produccion.asignaciones_produccion (idea_id, member_id, es_lead, asignado_por)
  select p_idea_id, x, coalesce(x = p_lead_id, false), p_actor_member
    from unnest(v_ids) as x
  on conflict (idea_id, member_id) do nothing;
  update produccion.asignaciones_produccion
     set es_lead = true
   where idea_id = p_idea_id and member_id = p_lead_id and not es_lead;
end $$;
revoke all on function produccion.rpc_set_asignados_produccion(uuid, uuid, uuid[], uuid) from public, anon, authenticated;
grant execute on function produccion.rpc_set_asignados_produccion(uuid, uuid, uuid[], uuid) to service_role;

-- Refresco en vivo: además de lo de siempre, cambiar la etapa o la fecha de filmación mueve
-- la tarjeta en el tablero de Producción. (Copiada de la versión en vivo, 0099.)
create or replace function produccion.live_ideas_stmt()
returns trigger
language plpgsql security definer set search_path = '' as $function$
declare
  v_n       int := 0;
  v_clients uuid[];
  v_ids     uuid[];
begin
  if tg_op = 'INSERT' then
    select count(*), array_agg(distinct produccion.live_client_de(n.brief_id, n.marca_id)), array_agg(n.id)
      into v_n, v_clients, v_ids
      from nuevos n;
  elsif tg_op = 'DELETE' then
    select count(*), array_agg(distinct produccion.live_client_de(v.brief_id, v.marca_id)), array_agg(v.id)
      into v_n, v_clients, v_ids
      from viejos v;
  else
    select count(*), array_agg(distinct produccion.live_client_de(n.brief_id, n.marca_id)), array_agg(n.id)
      into v_n, v_clients, v_ids
      from nuevos n join viejos v on v.id = n.id
     where n.status       is distinct from v.status
        or n.deleted_at   is distinct from v.deleted_at
        or n.published_at is distinct from v.published_at
        or n.delivered_at is distinct from v.delivered_at
        or n.cambios_cliente_en_lead is distinct from v.cambios_cliente_en_lead -- 0077
        or n.revisor_cliente_id is distinct from v.revisor_cliente_id           -- 0099
        or n.produccion_etapa is distinct from v.produccion_etapa               -- 0104
        or n.filmacion_fecha  is distinct from v.filmacion_fecha                -- 0104
        or n.filmacion_hora   is distinct from v.filmacion_hora;                -- 0104
  end if;

  if coalesce(v_n, 0) > 0 then
    perform produccion.live_emit(lower(tg_op), 'ideas', v_clients, v_ids);
  end if;
  return null;
end $function$;
