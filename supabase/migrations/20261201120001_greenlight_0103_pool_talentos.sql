-- ══════════════════════════════════════════════════════════════════════════════
-- 0103 — Rama Producción, paso 1: Pool de Talentos
-- ══════════════════════════════════════════════════════════════════════════════
-- La base de actores que Producción elige para sus planes de rodaje. Una sola para todos
-- los clientes (Pedro 2026-12-01). La ven Leads y arriba, persona por persona con su
-- interruptor (como HÜE Prisma, 0090); nunca un cliente. Todo pasa por server actions
-- con service_role (0056): ni anon ni authenticated tocan la tabla.
--
-- Cuentas aprobadas: los clientes/marcas de Greenlight para los que el talento está
-- aprobado. `cuenta_marcas` = marcas (DiDi › Préstamos, Card…); `cuenta_clientes` =
-- clientes SIN marcas, que se aprueban enteros (Ford, Quiksilver). Arreglos en la misma
-- fila para que guardar sea UNA escritura (sin tabla aparte que pueda quedar a medias).
--
-- Disponibilidad: 'no' lleva la fecha hasta la que no está; pasada esa fecha la app lo
-- trata como disponible (se deriva al leer, sin reloj). 'congelado' no sale en el
-- selector del plan de rodaje, pero sí en el Pool con su pastilla.
--
-- La foto vive en el bucket privado `greenlight-talentos` (scripts/setup-storage.mjs);
-- aquí sólo la ruta. Aditivo; sólo `produccion`.

alter table produccion.track_members
  add column talentos_acceso boolean not null default false;

-- Leads y admins que ya iniciaron sesión entran desde el primer día; el Master siempre
-- entra en código (tieneAccesoTalentos). Los demás, cuando el Master los prenda.
update produccion.track_members
   set talentos_acceso = true
 where profile_id is not null and role in ('admin', 'lead');

create table produccion.talentos (
  id                  uuid primary key default gen_random_uuid(),
  nombres             text not null check (char_length(btrim(nombres)) between 1 and 80),
  apellidos           text check (apellidos is null or char_length(apellidos) <= 80),
  fecha_nacimiento    date check (fecha_nacimiento is null or fecha_nacimiento >= date '1900-01-01'),
  genero              text check (genero is null or genero in ('mujer', 'hombre', 'otro')),
  demo_reel_url       text check (demo_reel_url is null or (demo_reel_url ~* '^https?://\S+$' and char_length(demo_reel_url) <= 500)),
  telefono            text check (telefono is null or char_length(telefono) <= 40),
  tipos               text[] not null default '{}' check (tipos <@ array['ugc', 'inhouse', 'influencer']::text[]),
  cuenta_clientes     uuid[] not null default '{}',
  cuenta_marcas       uuid[] not null default '{}',
  disponibilidad      text not null default 'si' check (disponibilidad in ('si', 'no', 'congelado')),
  no_disponible_hasta date,
  foto_path           text check (foto_path is null or foto_path ~ '^talentos/[0-9a-f-]{36}\.(jpg|png|webp)$'),
  creado_por          uuid references produccion.track_members(id) on delete set null,
  actualizado_por     uuid references produccion.track_members(id) on delete set null,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  -- "No (hasta fecha)" siempre trae su fecha, y sólo ese estado la trae.
  constraint talentos_hasta_con_no check ((disponibilidad = 'no') = (no_disponible_hasta is not null))
);

create index talentos_nombres_idx on produccion.talentos (lower(nombres), lower(apellidos));

create trigger talentos_updated_at before update on produccion.talentos
  for each row execute function produccion.set_updated_at();

-- Datos de personas reales: sólo el servidor. La política es sólo una segunda cerradura (como
-- el resto de `produccion`); el revoke deja claro que nadie con la llave pública entra aunque
-- una migración futura vuelva a abrir el esquema.
alter table produccion.talentos enable row level security;
create policy talentos_master on produccion.talentos
  for all using (produccion.auth_role() = 'master') with check (produccion.auth_role() = 'master');
revoke all on produccion.talentos from public, anon, authenticated;
grant select, insert, update, delete on produccion.talentos to service_role;
