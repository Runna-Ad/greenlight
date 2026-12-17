-- ─────────────────────────────────────────────────────────────
-- 0127 — Flujo «Pre-aprobados» (C2, pedido del equipo 2026-12-17). Usa el valor de 0126.
--
-- El equipo: «Una tarea llega ahí cuando un lead revisa los cambios que le envió un
-- especialista … el flujo queda “Pre-aprobar” → “Aprobar” → “Enviar a cliente”.»
--
--   En revisión ──Pre-aprobar (lead)──▶ Pre-aprobados ──Aprobar (cualquier lead/admin)──▶
--   Listo para enviar ──Enviar a cliente──▶ Con Cliente
--   Pre-aprobados ──Pedir cambios──▶ En correcciones
--
-- 1) transition_allowed: + (under_review→pre_approved), (pre_approved→completed),
--    (pre_approved→in_corrections). (under_review→completed) SE QUEDA POR AHORA: la base es
--    de la preview Y del sitio en vivo, y el «Aprobar» del código en vivo usa ese paso. Lo quita
--    0128, que se aplica justo después de publicar el código nuevo (el código nuevo ya no lo
--    ofrece: approveTask y moveTask lo rechazan —ni el «Mover» de un lead, regla
--    saltoSinPreaprobar en brand.ts— y botones/arrastres pasan por Pre-aprobar). Contrato
--    TS↔SQL: test-db.
-- 2) rpc_task_pre_approve: lo que hacía «Aprobar» al cerrar la revisión (candado de cambios
--    del cliente, nota opcional, resuelve las correcciones abiertas) → pre_approved.
--    rpc_task_approve NO cambia: desde 0128 sólo pasa desde pre_approved porque la regla lo obliga.
--
-- NO se toca fan_out_task_notification: la versión EN VIVO es la de 0076 (rama roles-diseno,
-- aplicada y nunca mezclada a main), no la de 0061. Copiarla desde main revertiría en silencio
-- los avisos de revisión de Diseño. Sin aviso propio, entrar a Pre-aprobados no manda nada (la
-- función ignora estados que no conoce); el especialista recibe «fue aprobada» al pasar a
-- Listo para enviar, como hoy.
--
-- Sólo esquema `produccion`. Ninguna fila cambia.
-- ─────────────────────────────────────────────────────────────

-- ── 1) Transiciones ───────────────────────────────────────────────────────────
create or replace function produccion.transition_allowed(
  p_from produccion.asset_status, p_to produccion.asset_status
) returns boolean language sql immutable as $$
  select (p_from, p_to) in (
    ('todo','in_progress'),
    ('in_progress','under_review'),
    ('under_review','in_corrections'),
    ('under_review','completed'),        -- temporal: lo quita 0128 tras publicar el código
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
-- Permisos sin cambio: `create or replace` conserva los de hoy. La usan el guardia y
-- rpc_move_task (ambos security definer); quitarla a otros roles no era parte de este pedido.

-- ── 2) Pre-aprobar ────────────────────────────────────────────────────────────
-- Quién puede lo decide la server action (canOverrideStatus + assertCanActOnTask), igual
-- que rpc_task_approve; sólo el servidor la llama.
create or replace function produccion.rpc_task_pre_approve(
  p_idea_id uuid, p_actor_member uuid default null, p_actor uuid default null, p_note text default null
) returns produccion.asset_status
language plpgsql security definer set search_path = '' as $$
declare
  v_status produccion.asset_status;
  v_motivo text;
begin
  select status into v_status from produccion.ideas where id = p_idea_id for update;
  if v_status is null then raise exception 'La tarea no existe.'; end if;
  if v_status <> 'under_review' then
    raise exception 'Sólo se pre-aprueba una tarea En revisión. Recarga la página.';
  end if;

  v_motivo := produccion.motivo_bloqueo_envio(p_idea_id, 'pre-aprobar la pieza');
  if v_motivo is not null then raise exception '%', v_motivo; end if;

  if coalesce(btrim(p_note), '') <> '' then
    insert into produccion.comments (idea_id, author_id, author_member_id, body, kind)
    values (p_idea_id, p_actor, p_actor_member, p_note, 'approval');
  end if;
  -- La revisión del lead termina aquí: las correcciones abiertas quedan resueltas (lo que antes
  -- hacía «Aprobar»; rpc_task_approve lo vuelve a hacer y no encuentra nada).
  update produccion.comments
     set resolved_at = now(), resolved_member_id = p_actor_member, resolved_by = p_actor
   where idea_id = p_idea_id and resolved_at is null
     and (kind = 'correction_request'
       or (kind = 'client_change' and ronda is not null));
  perform set_config('produccion.notify_body', coalesce(p_note, ''), true);
  return produccion.rpc_move_task(p_idea_id, 'pre_approved', false, null, null, p_actor_member);
end $$;
revoke all on function produccion.rpc_task_pre_approve(uuid, uuid, uuid, text) from public, anon, authenticated;
grant execute on function produccion.rpc_task_pre_approve(uuid, uuid, uuid, text) to service_role;
