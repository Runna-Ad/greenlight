-- ─────────────────────────────────────────────────────────────
-- 0125 — Notas Leads (F3) y duración de lectura editable que HÜE aprende (C1).
-- Pedido del equipo, 2026-12-17.
--
-- F3 · `ideas.notas_leads`: caja libre «NOTAS LEADS» al final del documento de la tarea.
--   Escriben los leads de las tres áreas y admin/master; los especialistas la leen; el
--   cliente nunca la recibe (el portal lee una lista fija de columnas y la llave pública
--   no toca `produccion`, candado 0056). Quién escribe lo decide la server action.
--
-- C1 · «N s de lectura total» editable:
--   `ideas.lectura_manual_s` = el total que puso el equipo (null = la cuenta de HÜE).
--   `lectura_manual_por` / `lectura_manual_at` = quién y cuándo.
--   `lectura_ajustes` = un EJEMPLO por tarea (su última corrección): palabras habladas del guion (total y
--   por plano), lo que decía HÜE, lo que puso el equipo y los segundos de legal. De ahí sale
--   el ritmo aprendido por cliente (la cuenta vive en lib/plantilla.ts `ritmoDeMuestras`). El
--   trigger set_plano_read_time (0055) NO cambia: sigue a 200 palabras/min; el ritmo
--   aprendido se aplica al leer, en la pantalla y en el writer.
--
-- Sólo esquema `produccion`. Aditivo: cuatro columnas nulas sin relleno y una tabla vacía.
-- Ninguna columna nueva está en el trigger de recarga en vivo (ideas_live_au mira sólo
-- columnas de estado), así que escribirlas no recarga los tableros.
-- ─────────────────────────────────────────────────────────────

alter table produccion.ideas
  add column if not exists notas_leads text,
  add column if not exists lectura_manual_s integer,
  add column if not exists lectura_manual_por uuid references produccion.profiles(id) on delete set null,
  add column if not exists lectura_manual_at timestamptz;

alter table produccion.ideas
  drop constraint if exists ideas_lectura_manual_s_rango;
alter table produccion.ideas
  add constraint ideas_lectura_manual_s_rango
  check (lectura_manual_s is null or lectura_manual_s between 1 and 600);

comment on column produccion.ideas.notas_leads is
  'Notas Leads (0125): texto libre de los leads y admins. Nunca al cliente.';
comment on column produccion.ideas.lectura_manual_s is
  'Segundos de lectura total puestos por el equipo (0125). null = la cuenta automática de HÜE.';

create table if not exists produccion.lectura_ajustes (
  id               uuid primary key default gen_random_uuid(),
  client_id        uuid not null references produccion.clients(id) on delete cascade,
  -- Si la tarea se borra para siempre, el ejemplo se queda: ya es parte de lo aprendido.
  idea_id          uuid null references produccion.ideas(id) on delete set null,
  palabras         integer not null check (palabras between 1 and 5000),
  -- Palabras habladas de cada plano, en orden: el contador redondea POR PLANO, así que el
  -- ritmo se aprende con la misma cuenta (ritmoDeEjemplo), no con el total.
  palabras_plano   integer[] not null check (cardinality(palabras_plano) between 1 and 300),
  segundos_hue     integer not null check (segundos_hue between 0 and 5000),
  segundos_equipo  integer not null check (segundos_equipo between 1 and 600),
  legal_s          integer not null default 0 check (legal_s between 0 and 60),
  por              uuid null references produccion.profiles(id) on delete set null,
  -- Cuándo se corrigió por última vez (la corrección nueva de una tarea REEMPLAZA su fila).
  corregido_at     timestamptz not null default now()
);

-- UNA fila por tarea (revisión de seguridad 2026-12-17): guardar 200 veces la misma tarea no
-- llena la ventana de ejemplos del cliente; la corrección nueva pisa la anterior (upsert).
-- Las tareas borradas para siempre quedan con idea_id null, una fila cada una (null no choca).
create unique index if not exists lectura_ajustes_idea_uk
  on produccion.lectura_ajustes (idea_id);
create index if not exists lectura_ajustes_cliente_idx
  on produccion.lectura_ajustes (client_id, corregido_at desc);

alter table produccion.lectura_ajustes enable row level security;
revoke all on produccion.lectura_ajustes from public, anon, authenticated;
grant select, insert, update, delete on produccion.lectura_ajustes to service_role;
