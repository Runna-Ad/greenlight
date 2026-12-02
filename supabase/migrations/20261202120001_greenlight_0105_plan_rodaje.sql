-- ══════════════════════════════════════════════════════════════════════════════
-- 0105 — Rama Producción, paso 3: Plan de Rodaje
-- ══════════════════════════════════════════════════════════════════════════════
-- El plan es una COPIA editable del guion (acciones y diálogos): cambiarlo nunca toca los
-- planos de Creativo. Se guarda entero en una fila por idea, con `version` (candado optimista:
-- si otra persona guardó antes, el segundo guardado no pisa).
--   bloques = [{id, origen, titulo, accion, dialogo, comentario}]  (origen = plano de Creativo)
--   dejados = [{clave, aprobado, mio}]  diferencias de diálogo que alguien decidió DEJAR
-- La fecha y hora de filmación NO viven aquí: son `ideas.filmacion_*` (0104), las mismas que
-- mueven la tarjeta en el tablero.
-- Aditivo; sólo `produccion`. Todo pasa por server actions con service_role (0056).

-- La lista de locaciones crece (Pedro, P10) y la comparten todos los clientes.
create table produccion.locaciones (
  id         uuid primary key default gen_random_uuid(),
  nombre     text not null check (char_length(btrim(nombre)) between 1 and 120),
  maps_url   text check (maps_url is null or (maps_url ~* '^https?://' and char_length(maps_url) <= 500)),
  creado_por uuid references produccion.track_members(id) on delete set null,
  actualizado_por uuid references produccion.track_members(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
-- «Rünna Estudio 2» y « rünna estudio 2» son la misma.
create unique index locaciones_nombre_uq on produccion.locaciones (lower(btrim(nombre)));

create table produccion.planes_rodaje (
  idea_id         uuid primary key references produccion.ideas(id) on delete cascade,
  version         integer not null default 1 check (version >= 1),
  locacion_id     uuid references produccion.locaciones(id) on delete set null,
  horizontal      boolean not null default false,
  vertical        boolean not null default false,
  notas           text check (notas is null or char_length(notas) <= 4000),
  talento_ids     uuid[] not null default '{}' check (cardinality(talento_ids) <= 4),
  bloques         jsonb not null default '[]'::jsonb
                    check (jsonb_typeof(bloques) = 'array' and jsonb_array_length(bloques) <= 100
                           and octet_length(bloques::text) <= 400000),
  dejados         jsonb not null default '[]'::jsonb
                    check (jsonb_typeof(dejados) = 'array' and jsonb_array_length(dejados) <= 300),
  -- La pestaña que guardó por última vez: si su respuesta se perdió en el camino, su siguiente
  -- guardado se reconoce como suyo y no como de otra persona.
  token           uuid,
  creado_por      uuid references produccion.track_members(id) on delete set null,
  actualizado_por uuid references produccion.track_members(id) on delete set null,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

alter table produccion.locaciones enable row level security;
create policy locaciones_master on produccion.locaciones
  for all using (produccion.auth_role() = 'master') with check (produccion.auth_role() = 'master');
revoke all on produccion.locaciones from public, anon, authenticated;
grant select, insert, update, delete on produccion.locaciones to service_role;

alter table produccion.planes_rodaje enable row level security;
create policy planes_rodaje_master on produccion.planes_rodaje
  for all using (produccion.auth_role() = 'master') with check (produccion.auth_role() = 'master');
revoke all on produccion.planes_rodaje from public, anon, authenticated;
grant select, insert, update, delete on produccion.planes_rodaje to service_role;

-- «Dejar el mío» avisa que el guion cambió (Pedro, P7): campana y Slack, sin correo.
-- Le llega al Lead de Producción de la tarjeta; si no tiene, a los leads activos de la rama;
-- si no hay ninguno, a los master. Nunca a quien lo dejó. Devuelve a cuántos les llegó.
create or replace function produccion.rpc_avisar_cambio_guion(
  p_idea_id      uuid,
  p_actor_member uuid,
  p_detalle      text
)
returns integer
language plpgsql security definer set search_path = '' as $function$
declare
  v_titulo text;
  v_url    text;
  v_actor  text;
  v_nivel  int;
  v_notif  uuid;
  v_n      int := 0;
  r        record;
begin
  select 'Cambio de guion en ' || coalesce(i.naming_base, i.code, 'una tarea'),
         '/' || c.slug || '/tareas/' || i.id || '?modo=plan'
    into v_titulo, v_url
    from produccion.ideas i
    join produccion.briefs b on b.id = i.brief_id
    join produccion.clients c on c.id = b.client_id
   where i.id = p_idea_id and i.deleted_at is null;
  if v_titulo is null then return 0; end if;

  select tm.name into v_actor from produccion.track_members tm where tm.id = p_actor_member;

  -- 1 = lead de la tarjeta, 2 = leads de la rama, 3 = masters. Gana el primer nivel que
  -- tenga a ALGUIEN (aunque sea quien lo dejó: si el lead decide, ya está enterado).
  select min(x.nivel) into v_nivel
    from (
      select 1 as nivel from produccion.asignaciones_produccion a
        join produccion.track_members tm on tm.id = a.member_id
       where a.idea_id = p_idea_id and a.es_lead and tm.active and tm.profile_id is not null
         and (tm.role in ('admin', 'master') or (tm.rama = 'produccion' and tm.role = 'lead'))
      union all
      select 2 from produccion.track_members tm
       where tm.active and tm.profile_id is not null and tm.rama = 'produccion' and tm.role = 'lead'
      union all
      select 3 from produccion.track_members tm
       where tm.active and tm.profile_id is not null and tm.role = 'master'
    ) x;
  if v_nivel is null then return 0; end if;

  for r in
    select tm.id as member_id, tm.profile_id
      from produccion.track_members tm
     where tm.active and tm.profile_id is not null
       and tm.id is distinct from p_actor_member
       and case v_nivel
             when 1 then exists (select 1 from produccion.asignaciones_produccion a
                                  where a.idea_id = p_idea_id and a.member_id = tm.id and a.es_lead)
                         and (tm.role in ('admin', 'master') or (tm.rama = 'produccion' and tm.role = 'lead'))
             when 2 then tm.rama = 'produccion' and tm.role = 'lead'
             else tm.role = 'master'
           end
  loop
    insert into produccion.notifications
      (recipient_id, recipient_member_id, type, entity_type, entity_id, title, body, url)
    values (r.profile_id, r.member_id, 'plan_guion_cambiado', 'idea', p_idea_id, v_titulo,
            coalesce(v_actor, 'Alguien') || ' dejó su versión en el plan de rodaje. ' || left(coalesce(p_detalle, ''), 2000),
            v_url)
    returning id into v_notif;
    insert into produccion.notification_deliveries (notification_id, channel, status, sent_at)
    values (v_notif, 'in_app', 'sent', now()), (v_notif, 'slack', 'pending', null);
    v_n := v_n + 1;
  end loop;
  return v_n;
end $function$;

revoke all on function produccion.rpc_avisar_cambio_guion(uuid, uuid, text) from public, anon, authenticated;
grant execute on function produccion.rpc_avisar_cambio_guion(uuid, uuid, text) to service_role;
