-- ─────────────────────────────────────────────────────────────
-- 0124 — Editar un cambio pedido o una respuesta del hilo (sólo quien lo escribió).
--
-- Pedro (2026-12-16): el equipo no podía corregir lo que escribió en un cambio ni en
-- una respuesta. Ahora el AUTOR puede editarlo; queda una nota chica «editado».
-- `edited_at` = cuándo se editó por última vez (null = nunca). Quién puede editar lo
-- decide la server action (autor = track_members del que inicia sesión); aquí sólo
-- se guarda la marca.
--
-- Sólo esquema `produccion`. Aditivo: dos columnas nulas, sin relleno, sin tocar filas
-- (ninguna de las dos tablas tiene triggers de usuario, revisado 2026-12-16).
-- RLS y permisos sin cambio (ambas tablas se escriben por service_role).
-- ─────────────────────────────────────────────────────────────

alter table produccion.comments
  add column if not exists edited_at timestamptz;
comment on column produccion.comments.edited_at is
  'Última edición del texto por su autor (0124). null = nunca editado.';

alter table produccion.correccion_respuestas
  add column if not exists edited_at timestamptz;
comment on column produccion.correccion_respuestas.edited_at is
  'Última edición del texto por su autor (0124). null = nunca editado.';
