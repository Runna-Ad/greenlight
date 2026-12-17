-- ─────────────────────────────────────────────────────────────
-- 0128 — Quita el paso directo En revisión → Listo para enviar (C2, 2026-12-17).
--
-- Se aplica DESPUÉS de publicar el código de Pre-aprobados (0126 + 0127 van antes, para la
-- preview). Mientras el código viejo estuvo en vivo, su «Aprobar» usaba este paso; el código
-- nuevo ya no lo ofrece (ni con el «Mover» de un lead: saltoSinPreaprobar en brand.ts). Desde
-- aquí la base también lo niega. Sólo queda el override de rpc_move_task a mano, para
-- emergencias, y queda en status_events. Permisos sin cambio (`create or replace` los conserva).
--
-- ROLLBACK: si se regresa el CÓDIGO a la versión anterior a Pre-aprobados, ANTES hay que volver a
-- crear transition_allowed como en 0127 (con ('under_review','completed')); si no, el «Aprobar»
-- viejo falla en toda tarea En revisión. Y regresar a mano las tareas que estén en pre_approved
-- (el código viejo no tiene columna ni botón para ellas).
--
-- Sólo esquema `produccion`. Ninguna fila cambia.
-- ─────────────────────────────────────────────────────────────
create or replace function produccion.transition_allowed(
  p_from produccion.asset_status, p_to produccion.asset_status
) returns boolean language sql immutable as $$
  select (p_from, p_to) in (
    ('todo','in_progress'),
    ('in_progress','under_review'),
    ('under_review','in_corrections'),
    ('under_review','pre_approved'),     -- Pre-aprobar (0127)
    ('pre_approved','completed'),        -- Aprobar (0127)
    ('pre_approved','in_corrections'),   -- Pedir cambios desde Pre-aprobados (0127)
    ('in_corrections','in_progress'),
    ('in_corrections','under_review'),   -- devolver a revisión (0028)
    ('completed','published'),
    ('published','in_corrections'),      -- client requested changes
    ('published','delivered'),
    ('completed','delivered')
  );
$$;
