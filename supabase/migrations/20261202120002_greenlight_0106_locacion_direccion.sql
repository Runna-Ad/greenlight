-- ══════════════════════════════════════════════════════════════════════════════
-- 0106 — Dirección de la calle de una locación (Plan de Rodaje)
-- ══════════════════════════════════════════════════════════════════════════════
-- El PDF enseña el link y, debajo, la dirección (Pedro, 2026-12-02). Opcional: se llena sola del
-- link de Google Maps cuando la trae y la persona la corrige. Aditivo; los permisos son los de 0105.
alter table produccion.locaciones
  add column direccion text check (direccion is null or char_length(btrim(direccion)) between 1 and 300);
