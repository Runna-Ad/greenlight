-- ══════════════════════════════════════════════════════════════════════════════
-- 0115 — Foto de cada persona del equipo (Pedro 2026-12-09)
-- ══════════════════════════════════════════════════════════════════════════════
-- Cada quien sube su foto en Mi perfil; sale en su círculo en toda la app. Sin foto, sus
-- iniciales sobre su color. La foto vive en el bucket PRIVADO `greenlight-equipo`
-- (scripts/setup-storage.mjs) y se sirve sólo con sesión del equipo por /api/equipo/foto/<id>;
-- aquí sólo la ruta. Todo pasa por server actions con service_role: authenticated no toca
-- track_members (igual que hoy).
--
-- La línea de tiempo de Actividad (0091) gana `persona_id` para poder pintar la foto de
-- cada quien. Cambia lo que regresa la función, así que se vuelve a crear (drop + create);
-- la app vieja simplemente no lee la columna nueva. Aditivo; sólo `produccion`.

alter table produccion.track_members
  add column if not exists foto_path text;

-- La ruta siempre es de la persona misma: equipo/<su id>/<nombre>.jpg.
alter table produccion.track_members drop constraint if exists track_members_foto_path_propia;
alter table produccion.track_members
  add constraint track_members_foto_path_propia
  check (foto_path is null or foto_path ~ ('^equipo/' || id::text || '/[0-9a-f-]{36}\.jpg$'));

drop function produccion.prisma_actividad_linea(date, date, int);

create function produccion.prisma_actividad_linea(p_desde date, p_hasta date, p_limite int default 100)
returns table (
  fila_id text, tipo text, persona_id uuid, persona text, color text, cliente text, tipo_elemento text, elemento text,
  usd numeric, ruta text, de text, a text, override boolean, detalle text, created_at timestamptz
)
language sql stable set search_path = '' as $$
  select e.fila_id, e.tipo, e.persona_id, e.persona, e.color, e.cliente, e.tipo_elemento, e.elemento,
         e.usd, e.ruta, e.de, e.a, e.override, e.detalle, e.created_at
  from produccion.prisma_actividad_eventos(p_desde, p_hasta) e
  order by e.created_at desc, e.fila_id
  limit least(greatest(coalesce(p_limite, 100), 1), 200);
$$;

revoke all on function produccion.prisma_actividad_linea(date, date, int) from public, anon, authenticated;
grant execute on function produccion.prisma_actividad_linea(date, date, int) to service_role;
