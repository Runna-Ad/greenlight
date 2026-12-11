-- 0118 · Fechas clave por paquete y por flujo (Pedro 2026-12-11).
--
-- Cuentas coordina la operación con cinco fechas por flujo de trabajo: Entrega de guiones,
-- Handover a diseño, Entrega de Masters, Entrega de Adaptaciones y Entrega en Hub.
--   · Se capturan por BRIEF («Agregar fechas»): se guardan en CADA paquete del brief.
--   · Cada paquete se puede ver y editar solo («Ver fechas clave»); eso lo marca «editado a mano»
--     y el pop up del brief avisa antes de reemplazarlo.
--   · Hay una fila por paquete y por FLUJO = división del cliente (DiDi: Real y Normal). Un cliente
--     sin divisiones tiene una sola fila por paquete (division_id null).
--   · Cada tarea lee las fechas de su paquete y de su división (se calcula al leer, no se copia).
--   · La «Entrega en Hub» del PAQUETE (paquetes.fecha_entrega, la que ve el portal) es la más
--     tardía entre los flujos que tienen tareas vivas en el paquete: un paquete con Real y Normal
--     usa la de Real (que es la tardía), uno sólo Normal usa la de Normal. «El paquete respeta la
--     fecha más tardía» (Pedro). Se recalcula sola al guardar fechas y cuando una tarea entra,
--     sale o cambia de flujo.
--
-- Sólo agrega: una tabla vacía, dos funciones y un trigger. Ninguna fila cambia al aplicarla.

create table if not exists produccion.fechas_clave (
  id            uuid primary key default gen_random_uuid(),
  client_id     uuid not null references produccion.clients(id) on delete cascade,
  paquete_id    uuid not null references produccion.paquetes(id) on delete cascade,
  division_id   uuid null references produccion.divisiones(id) on delete cascade,
  guiones       date null,
  handover      date null,
  masters       date null,
  adaptaciones  date null,
  hub           date null,
  editado_a_mano boolean not null default false,
  por           uuid null references produccion.profiles(id) on delete set null,
  updated_at    timestamptz not null default now(),
  check (guiones      is null or guiones      between '2020-01-01' and '2100-12-31'),
  check (handover     is null or handover     between '2020-01-01' and '2100-12-31'),
  check (masters      is null or masters      between '2020-01-01' and '2100-12-31'),
  check (adaptaciones is null or adaptaciones between '2020-01-01' and '2100-12-31'),
  check (hub          is null or hub          between '2020-01-01' and '2100-12-31')
);

create unique index if not exists fechas_clave_paquete_division_uk
  on produccion.fechas_clave (paquete_id, coalesce(division_id, '00000000-0000-0000-0000-000000000000'::uuid));
create index if not exists fechas_clave_client_idx on produccion.fechas_clave (client_id);

alter table produccion.fechas_clave enable row level security;
revoke all on produccion.fechas_clave from public, anon, authenticated;
grant select, insert, update, delete on produccion.fechas_clave to service_role;

-- ── La «Entrega en Hub» del paquete = la más tardía de los flujos con tareas vivas ──
-- Sin fechas clave (o sin Hub en esos flujos) no toca la fecha del paquete: la que se puso a mano
-- antes de 0118 se queda.
create or replace function produccion._hub_de_paquete(p_paquete uuid)
returns void
language plpgsql
security definer
set search_path to ''
as $$
declare
  v_hub date;
begin
  if p_paquete is null then
    return;
  end if;
  select max(fc.hub) into v_hub
    from produccion.fechas_clave fc
   where fc.paquete_id = p_paquete
     and fc.hub is not null
     and exists (
       select 1 from produccion.ideas i
        where i.paquete_id = p_paquete
          and i.deleted_at is null
          and i.division_id is not distinct from fc.division_id
     );
  if v_hub is not null then
    update produccion.paquetes
       set fecha_entrega = v_hub, fecha_at = now()
     where id = p_paquete and fecha_entrega is distinct from v_hub;
  end if;
end $$;

revoke all on function produccion._hub_de_paquete(uuid) from public, anon, authenticated;

-- Una tarea que entra, sale, cambia de flujo o va a la papelera puede cambiar el flujo que manda.
create or replace function produccion.ideas_hub_de_paquete()
returns trigger
language plpgsql
security definer
set search_path to ''
as $$
begin
  if tg_op = 'INSERT' then
    perform produccion._hub_de_paquete(new.paquete_id);
  elsif new.paquete_id   is distinct from old.paquete_id
     or new.division_id  is distinct from old.division_id
     or new.deleted_at   is distinct from old.deleted_at then
    perform produccion._hub_de_paquete(new.paquete_id);
    if old.paquete_id is distinct from new.paquete_id then
      perform produccion._hub_de_paquete(old.paquete_id);
    end if;
  end if;
  return null;
end $$;

revoke all on function produccion.ideas_hub_de_paquete() from public, anon, authenticated;

drop trigger if exists ideas_hub_de_paquete_ai on produccion.ideas;
create trigger ideas_hub_de_paquete_ai
  after insert on produccion.ideas
  for each row
  when (new.paquete_id is not null)
  execute function produccion.ideas_hub_de_paquete();

drop trigger if exists ideas_hub_de_paquete_au on produccion.ideas;
create trigger ideas_hub_de_paquete_au
  -- track y brief_id también: el trigger BEFORE de 0109 recalcula division_id con ellos, y una
  -- columna que cambia en un BEFORE no cuenta para `update of`.
  after update of paquete_id, division_id, deleted_at, track, brief_id on produccion.ideas
  for each row
  when (new.paquete_id is not null or old.paquete_id is not null)
  execute function produccion.ideas_hub_de_paquete();

-- ── Guardar fechas: en uno o varios paquetes, por flujo ──
-- p_filas: [{"division_id": uuid|null, "campos": {"guiones": "2026-12-20"|null, ...}}]. Sólo se
-- tocan las llaves que vienen en `campos` (una fecha que varía entre paquetes y nadie tocó no se
-- manda y se queda como está). p_a_mano = true desde «Ver fechas clave» de UN paquete; el pop up
-- del brief manda false y quita la marca.
-- Devuelve cuántos paquetes se guardaron; null si un paquete no es del cliente; -1 si una
-- división no es del cliente (o falta / sobra según el cliente tenga divisiones).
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
