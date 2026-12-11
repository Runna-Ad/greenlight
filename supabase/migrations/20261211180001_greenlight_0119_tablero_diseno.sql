-- ══════════════════════════════════════════════════════════════════════════════
-- 0119 — Tablero de Diseño (paso 5 del plan del 2026-12-11, opción 1 de Pedro)
-- ══════════════════════════════════════════════════════════════════════════════
-- Mismo molde que Producción (0104). Diseño recibe una idea cuando ya está lista para él:
--   - Real en video: cuando Producción la manda con «Enviar a diseño» (produccion_etapa 'handover').
--   - Todo lo demás (Normal, imágenes Real, clientes sin divisiones): cuando llega a Greenlit.
-- Su avance NO toca `ideas.status` ni la etapa de Producción: se guarda aparte.
--   diseno_etapa null            → «Ideas/Content Greenlit» (o «WiP» si aún no le toca)
--   diseno_etapa 'masters'       → «Masters in progress»
--   diseno_etapa 'adaptaciones'  → «Greenlit for adaptations»
--   diseno_etapa 'hub'           → «Ready for Hub» (sale del tablero a los 7 días)
-- La gente de Diseño de cada tarea va en su PROPIA tabla (como asignaciones_produccion), así
-- reasignar Creativo o Producción nunca la borra. Avisa y refresca con las mismas funciones.
-- Aditivo; sólo `produccion`. Todo pasa por server actions con service_role (0056).

alter table produccion.ideas
  add column diseno_etapa     text check (diseno_etapa in ('masters', 'adaptaciones', 'hub')),
  add column diseno_etapa_at  timestamptz,
  add column diseno_etapa_por uuid references produccion.track_members(id) on delete set null;

create table produccion.asignaciones_diseno (
  id           uuid primary key default gen_random_uuid(),
  idea_id      uuid not null references produccion.ideas(id) on delete cascade,
  member_id    uuid not null references produccion.track_members(id) on delete cascade,
  es_lead      boolean not null default false,
  asignado_por uuid references produccion.track_members(id) on delete set null,
  created_at   timestamptz not null default now(),
  unique (idea_id, member_id)
);
create index asignaciones_diseno_member_idx on produccion.asignaciones_diseno (member_id);
-- A lo más UN lead de Diseño por tarea.
create unique index asignaciones_diseno_un_lead on produccion.asignaciones_diseno (idea_id) where es_lead;

alter table produccion.asignaciones_diseno enable row level security;
create policy asignaciones_diseno_master on produccion.asignaciones_diseno
  for all using (produccion.auth_role() = 'master') with check (produccion.auth_role() = 'master');
revoke all on produccion.asignaciones_diseno from public, anon, authenticated;
grant select, insert, update, delete on produccion.asignaciones_diseno to service_role;

-- Aviso «X se te asignó» (campana, correo, Slack) y refresco en vivo: las de idea_assignments.
create trigger asig_diseno_notify after insert on produccion.asignaciones_diseno
  for each row execute function produccion.notify_on_assignment();
create trigger asig_diseno_live_ai after insert on produccion.asignaciones_diseno
  referencing new table as nuevos for each statement execute function produccion.live_assign_stmt();
create trigger asig_diseno_live_au after update on produccion.asignaciones_diseno
  referencing old table as viejos new table as nuevos for each statement execute function produccion.live_assign_stmt();
create trigger asig_diseno_live_ad after delete on produccion.asignaciones_diseno
  referencing old table as viejos for each statement execute function produccion.live_assign_stmt();

-- Poner el equipo de Diseño de una tarea en UNA transacción (copia de rpc_set_asignados_produccion):
-- quita a quien ya no está, conserva la fecha de quien sigue, y deja un solo lead.
create or replace function produccion.rpc_set_asignados_diseno(
  p_idea_id          uuid,
  p_lead_id          uuid,
  p_especialista_ids uuid[],
  p_actor_member     uuid
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_ids uuid[];
begin
  -- Dos guardados a la vez sobre la misma tarjeta van en fila (índice de un solo lead).
  perform 1 from produccion.ideas where id = p_idea_id for update;
  -- El aviso no se manda a quien se asigna a sí mismo (notify_on_assignment lo lee).
  perform set_config('produccion.acting_member', coalesce(p_actor_member::text, ''), true);
  v_ids := array(
    select distinct x
      from unnest(coalesce(p_especialista_ids, '{}'::uuid[]) || case when p_lead_id is null then '{}'::uuid[] else array[p_lead_id] end) as x
     where x is not null
  );
  delete from produccion.asignaciones_diseno
   where idea_id = p_idea_id and not (member_id = any (v_ids));
  -- El lead viejo deja de serlo ANTES de insertar al nuevo (índice de un solo lead).
  update produccion.asignaciones_diseno
     set es_lead = false
   where idea_id = p_idea_id and es_lead and member_id is distinct from p_lead_id;
  insert into produccion.asignaciones_diseno (idea_id, member_id, es_lead, asignado_por)
  select p_idea_id, x, coalesce(x = p_lead_id, false), p_actor_member
    from unnest(v_ids) as x
  on conflict (idea_id, member_id) do nothing;
  update produccion.asignaciones_diseno
     set es_lead = true
   where idea_id = p_idea_id and member_id = p_lead_id and not es_lead;
end $$;
revoke all on function produccion.rpc_set_asignados_diseno(uuid, uuid, uuid[], uuid) from public, anon, authenticated;
grant execute on function produccion.rpc_set_asignados_diseno(uuid, uuid, uuid[], uuid) to service_role;

-- Refresco en vivo: además de lo de siempre, cambiar la etapa de Diseño mueve la tarjeta en su
-- tablero. (Copiada de la versión en vivo, 0104, más la línea de 0119.)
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
        or n.filmacion_hora   is distinct from v.filmacion_hora                 -- 0104
        or n.diseno_etapa     is distinct from v.diseno_etapa;                  -- 0119
  end if;

  if coalesce(v_n, 0) > 0 then
    perform produccion.live_emit(lower(tg_op), 'ideas', v_clients, v_ids);
  end if;
  return null;
end $function$;
