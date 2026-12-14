-- ══════════════════════════════════════════════════════════════════════════════
-- 0121 — Frame.io conectado (paso 6 del plan del 2026-12-11; decisiones de Pedro 2026-12-14)
-- ══════════════════════════════════════════════════════════════════════════════
-- Greenlight LEE Frame.io (nunca escribe ahí):
--   1) `frameio_conexiones`: una cuenta de Frame.io conectada con «Conectar Frame.io» (login de
--      Adobe de una persona, OAuth Web App), atada a UN cliente. Los tokens van CIFRADOS
--      (AES-GCM, llave FRAMEIO_TOKEN_KEY en Vercel): una lectura de la tabla no sirve para entrar
--      a Frame.io. `reglas` = qué valor de qué campo manda la tarjeta a qué columna de Diseño
--      (cada cliente tiene sus campos; regla multi-cliente del 2026-12-07).
--   2) `frameio_estados`: el `state` de un solo uso del login (10 min), contra CSRF.
--   3) `frameio_webhooks`: el aviso que Frame.io manda por espacio de trabajo, con su secreto de
--      firma CIFRADO (Frame.io sólo lo enseña al crearlo).
--   4) `frameio_archivos`: cada archivo de Frame.io que vimos, enlazado a una pieza (assets) por
--      NOMBRE o a una tarea (ideas) por el link pegado (P1 de Pedro), con sus campos, cuántos
--      comentarios y versión. Es lo que pinta las píldoras.
--   5) `frameio_eventos`: bitácora de lo que pasó (comentario nuevo/resuelto/reabierto, versión
--      nueva, campo cambiado) desde el día 1, para el score de Diseño (opción 1 de Pedro, paso 7).
-- Aditivo; sólo `produccion`. Todo pasa por el servidor con service_role (0056): ni anon ni
-- alguien con sesión lee o escribe estas tablas.

create table produccion.frameio_conexiones (
  id               uuid primary key default gen_random_uuid(),
  client_id        uuid not null unique references produccion.clients(id) on delete cascade,
  cuenta_id        text not null unique check (cuenta_id ~ '^[0-9a-fA-F-]{36}$'),
  cuenta_nombre    text,
  usuario_email    text,
  token_cifrado    text not null,
  token_expira_at  timestamptz,
  reglas           jsonb not null default '[]'::jsonb check (jsonb_typeof(reglas) = 'array'),
  conectado_por    uuid references produccion.profiles(id) on delete set null,
  ultimo_error     text,
  revisado_at      timestamptz,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

create table produccion.frameio_estados (
  id            uuid primary key default gen_random_uuid(),
  client_id     uuid not null references produccion.clients(id) on delete cascade,
  creado_por    uuid references produccion.profiles(id) on delete set null,
  redirect_uri  text not null,
  expira_at     timestamptz not null default now() + interval '10 minutes',
  usado_at      timestamptz,
  created_at    timestamptz not null default now()
);

create table produccion.frameio_webhooks (
  id               text primary key,
  conexion_id      uuid not null references produccion.frameio_conexiones(id) on delete cascade,
  workspace_id     text not null,
  secreto_cifrado  text not null,
  created_at       timestamptz not null default now(),
  unique (conexion_id, workspace_id)
);

create table produccion.frameio_archivos (
  file_id                text primary key,
  conexion_id            uuid not null references produccion.frameio_conexiones(id) on delete cascade,
  proyecto_id            text,
  carpeta_id             text,
  nombre                 text not null,
  asset_id               uuid references produccion.assets(id) on delete set null,
  idea_id                uuid references produccion.ideas(id) on delete set null,
  enlace                 text check (enlace in ('nombre', 'link')),
  campos                 jsonb not null default '{}'::jsonb check (jsonb_typeof(campos) = 'object'),
  comentarios            integer not null default 0 check (comentarios >= 0),
  comentarios_resueltos  integer not null default 0 check (comentarios_resueltos >= 0),
  version                integer check (version is null or version >= 1),
  borrado                boolean not null default false,
  actualizado_at         timestamptz not null default now(),
  created_at             timestamptz not null default now(),
  -- Enlazado a una pieza ⇒ también a su tarea (se llena al enlazar, para leer por tarea).
  check (asset_id is null or idea_id is not null),
  check ((idea_id is null) = (enlace is null))
);
create index frameio_archivos_idea_idx on produccion.frameio_archivos (idea_id) where idea_id is not null;
create index frameio_archivos_asset_idx on produccion.frameio_archivos (asset_id) where asset_id is not null;

create table produccion.frameio_eventos (
  id               bigint generated always as identity primary key,
  conexion_id      uuid not null references produccion.frameio_conexiones(id) on delete cascade,
  -- El id que manda Frame.io: un reintento del mismo aviso no se cuenta dos veces.
  evento_id        text unique,
  tipo             text not null,
  file_id          text,
  usuario_frameio  text,
  ocurrido_at      timestamptz not null default now(),
  recibido_at      timestamptz not null default now()
);
create index frameio_eventos_file_idx on produccion.frameio_eventos (file_id, tipo);

alter table produccion.frameio_conexiones enable row level security;
alter table produccion.frameio_estados enable row level security;
alter table produccion.frameio_webhooks enable row level security;
alter table produccion.frameio_archivos enable row level security;
alter table produccion.frameio_eventos enable row level security;

revoke all on produccion.frameio_conexiones, produccion.frameio_estados, produccion.frameio_webhooks,
  produccion.frameio_archivos, produccion.frameio_eventos from public, anon, authenticated;
grant select, insert, update, delete on produccion.frameio_conexiones, produccion.frameio_estados,
  produccion.frameio_webhooks, produccion.frameio_archivos, produccion.frameio_eventos to service_role;

create trigger set_updated_at_frameio_conexiones before update on produccion.frameio_conexiones
  for each row execute function produccion.set_updated_at();
