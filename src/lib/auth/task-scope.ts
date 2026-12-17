import "server-only";
import { getCurrentUser } from "@/lib/identity";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { esDeProduccion, esRealParaProduccion } from "@/lib/produccion";
import { esDeDiseno } from "@/lib/diseno";
import { puedeVerCliente } from "@/lib/cuentas-db";

export type ScopeResult = { ok: true } | { ok: false; error: string };

export const MSG_PRODUCCION_SOLO_LEE = "Producción ve lo de Creativo pero no lo cambia.";
export const MSG_DISENO_SOLO_LEE = "Diseño ve lo de Creativo pero no lo cambia.";
export const MSG_CUENTAS_SOLO_LEE = "Cuentas ve la tarea pero no la cambia.";

/**
 * Quién puede ABRIR (leer) una tarea. Todo el que puede trabajarla (assertCanActOnTask), y
 * además la rama Producción: su Lead, cualquier tarea Real; su especialista, las que su lead
 * le asignó (asignaciones_produccion). Leer no deja escribir: la escritura sigue en
 * assertCanActOnTask, que a Producción le dice que no.
 */
export async function assertCanViewTask(ideaId: string): Promise<ScopeResult> {
  const u = await getCurrentUser();
  // Cuentas (0130): las tareas de los clientes que lleva, sólo para leer.
  if (u?.role === "pm") {
    const { data } = await supabaseAdmin()
      .from("ideas")
      .select("briefs(clients(slug))")
      .eq("id", ideaId)
      .is("deleted_at", null)
      .maybeSingle<{ briefs: { clients: { slug: string } | null } | null }>();
    const slug = data?.briefs?.clients?.slug;
    return slug && (await puedeVerCliente(slug)) ? { ok: true } : { ok: false, error: "No llevas este cliente." };
  }
  // Diseño (0119): su Lead abre cualquier tarea (su tablero las ve todas, también en WiP); su
  // especialista, las que su lead le asignó (asignaciones_diseno). Sólo leer, como Producción.
  if (u?.member && esDeDiseno({ role: u.role, rama: u.member.rama })) {
    const admin = supabaseAdmin();
    const { data } = await admin.from("ideas").select("id").eq("id", ideaId).maybeSingle();
    if (!data) return { ok: false, error: "La tarea ya no existe." };
    if (u.role === "lead") return { ok: true };
    const { data: asig } = await admin
      .from("asignaciones_diseno")
      .select("id")
      .eq("idea_id", ideaId)
      .eq("member_id", u.member.id)
      .limit(1)
      .maybeSingle();
    return asig ? { ok: true } : { ok: false, error: "No estás asignado a esta tarea." };
  }
  if (!u?.member || !esDeProduccion({ role: u.role, rama: u.member.rama })) return assertCanActOnTask(ideaId);

  const admin = supabaseAdmin();
  const { data } = await admin.from("ideas").select("track, naming_kind").eq("id", ideaId).maybeSingle();
  const idea = data as { track: string | null; naming_kind: string | null } | null;
  if (!idea) return { ok: false, error: "La tarea ya no existe." };
  if (!esRealParaProduccion(idea.track, idea.naming_kind)) return { ok: false, error: "Esta tarea no pasa por Producción." };
  if (u.role === "lead") return { ok: true };
  const { data: asig } = await admin
    .from("asignaciones_produccion")
    .select("id")
    .eq("idea_id", ideaId)
    .eq("member_id", u.member.id)
    .limit(1)
    .maybeSingle();
  return asig ? { ok: true } : { ok: false, error: "No estás asignado a esta tarea." };
}

/**
 * Server-side authorization to ACT ON a specific task (idea). Composes with the
 * role gates (canMoveStatus / canOverrideStatus / canAssign decide WHAT a role may
 * do; this decides on WHICH task):
 *
 *   • master / admin → agency-wide (any task).
 *   • lead           → DEPARTMENTAL: only tasks in their own track (ideas.track).
 *   • creative       → only tasks they're ASSIGNED to (idea_assignments.member_id).
 *   • pm             → nunca (Cuentas la lee: assertCanViewTask; sus cambios van por el portal).
 *   • client / none  → denied.
 *
 * Closes two launch gaps: a specialist editing any task by URL, and a lead acting
 * outside their department. Uses the service-role client, but the identity itself
 * comes from the verified session (getCurrentUser), so it can't be spoofed.
 */
export async function assertCanActOnTask(ideaId: string): Promise<ScopeResult> {
  const u = await getCurrentUser();
  if (!u) return { ok: false, error: "Inicia sesión para continuar." };
  if (u.role === "master" || u.role === "admin") return { ok: true };
  if (u.role === "client") return { ok: false, error: "Un cliente no trabaja tareas internas." };
  if (u.role === "pm") return { ok: false, error: MSG_CUENTAS_SOLO_LEE };
  if (!u.member) return { ok: false, error: "Tu cuenta no está ligada a un miembro del equipo." };
  // La rama Producción LEE lo de Creativo pero no lo cambia (Pedro, imagen del tablero:
  // «sin poder editarlas, únicamente tendrán permiso de lectura»). Esta es la puerta de
  // TODA escritura creativa; lo que Producción sí hace vive en produccion-actions.ts.
  if (esDeProduccion({ role: u.role, rama: u.member.rama })) {
    return { ok: false, error: MSG_PRODUCCION_SOLO_LEE };
  }
  // Diseño igual (Pedro 2026-12-11: abre la tarea en Modo Lectura). Lo que Diseño sí hace vive en
  // diseno-actions.ts; el link de Frame.io se guarda con contextoDiseno (guardarIntake).
  if (esDeDiseno({ role: u.role, rama: u.member.rama })) {
    return { ok: false, error: MSG_DISENO_SOLO_LEE };
  }

  const admin = supabaseAdmin();

  if (u.role === "lead") {
    const { data } = await admin.from("ideas").select("track").eq("id", ideaId).maybeSingle();
    const track = (data as { track: "real" | "normal" } | null)?.track;
    if (!track) return { ok: false, error: "La tarea ya no existe." };
    // El alcance del lead es su conjunto EFECTIVO de tracks (grant multi-track): uno
    // o ambos. `member.tracks` ya lo resuelve (grant | [track home]).
    if (!u.member.tracks.includes(track)) {
      return { ok: false, error: "Esta tarea es de otro equipo." };
    }
    return { ok: true };
  }

  // creative (specialist): must be one of the task's assignees.
  const { data } = await admin
    .from("idea_assignments")
    .select("id")
    .eq("idea_id", ideaId)
    .eq("member_id", u.member.id)
    .limit(1)
    .maybeSingle();
  if (!data) return { ok: false, error: "No estás asignado a esta tarea." };
  return { ok: true };
}

/** Same check, but resolving the idea from a child row (plano/estático/etc.). */
export async function assertCanActOnRow(
  tabla: "planos" | "estaticos" | "copies_temas" | "copies",
  filaId: string,
): Promise<ScopeResult> {
  const admin = supabaseAdmin();
  // `copies` llega por tema_id → hay que saltar a copies_temas para el idea_id (2 saltos).
  if (tabla === "copies") {
    const { data } = await admin.from("copies").select("tema_id").eq("id", filaId).maybeSingle();
    const temaId = (data as { tema_id: string } | null)?.tema_id;
    if (!temaId) return { ok: false, error: "La fila ya no existe." };
    return assertCanActOnRow("copies_temas", temaId);
  }
  const { data } = await admin.from(tabla).select("idea_id").eq("id", filaId).maybeSingle();
  const ideaId = (data as { idea_id: string } | null)?.idea_id;
  if (!ideaId) return { ok: false, error: "La fila ya no existe." };
  return assertCanActOnTask(ideaId);
}
