-- ══════════════════════════════════════════════════════════════════════════════
-- 0108 — Plan de Rodaje: hasta 12 talentos (antes 4)
-- ══════════════════════════════════════════════════════════════════════════════
-- Pedro, 2026-12-04: con más de 4 talentos la cabecera enseña 4 y los demás en una burbuja «+N».
-- El código ya deja 12 (MAX_TALENTOS en src/lib/plan-rodaje.ts); esta regla de la tabla decía 4
-- y rechazaba el guardado entero. Sólo afloja el límite: ningún plan guardado deja de cumplirlo.
alter table produccion.planes_rodaje
  drop constraint planes_rodaje_talento_ids_check,
  add constraint planes_rodaje_talento_ids_check check (cardinality(talento_ids) <= 12);
