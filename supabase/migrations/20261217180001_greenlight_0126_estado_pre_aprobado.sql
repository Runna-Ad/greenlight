-- ─────────────────────────────────────────────────────────────
-- 0126 — Estado nuevo «Pre-aprobados» (C2, pedido del equipo 2026-12-17).
--
-- Va SOLO en su archivo: `alter type ... add value` no se puede USAR en la misma
-- transacción en que se agrega (mismo motivo que 0023 y 0027). Las reglas que lo usan
-- (transiciones, «Pre-aprobar», avisos) van en 0127.
--
-- Se agrega ANTES de 'completed' para que el orden del enum siga el del tablero:
-- … En correcciones → Pre-aprobados → Listo para enviar (completed) → Con Cliente → Greenlit.
-- Aditivo: ninguna fila cambia.
-- ─────────────────────────────────────────────────────────────

alter type produccion.asset_status add value if not exists 'pre_approved' before 'completed';
