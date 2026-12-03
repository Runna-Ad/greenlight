-- ══════════════════════════════════════════════════════════════════════════════
-- 0107 — Plan de Rodaje: notas de props y vestuario, y fin del llamado
-- ══════════════════════════════════════════════════════════════════════════════
-- Pedro, 2026-12-03: tres cajas de notas (generales, props, vestuario) y horario de llamado con
-- inicio y fin. El INICIO es la hora que ya tiene la tarjeta (`ideas.filmacion_hora`); aquí sólo
-- se agrega el fin, que vive en el plan. Aditivo: tres columnas vacías; permisos, los de 0105.
alter table produccion.planes_rodaje
  add column props       text check (props is null or char_length(props) <= 4000),
  add column vestuario   text check (vestuario is null or char_length(vestuario) <= 4000),
  add column llamado_fin time;
