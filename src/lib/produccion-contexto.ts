import "server-only";
import { supabaseAdmin, hasSupabase } from "./supabase-admin";
import { getCurrentUser } from "./identity";
import { diaLocal } from "./paquetes";
import {
  columnaProduccion,
  esRealParaProduccion,
  mandaEnProduccion,
  veTableroProduccion,
  type ColumnaProduccion,
  type EtapaProduccion,
} from "./produccion";

// La puerta de Producción sobre UNA tarjeta (0104): la usan los botones del tablero, el plan de
// rodaje (0105) y su PDF. Una sola regla: el que no puede ver la tarjeta tampoco abre su plan.

export type ContextoProduccion = {
  ideaId: string;
  memberId: string | null;
  manda: boolean;
  /** Admin Jr (0113): ve la tarjeta y su plan, pero `manda` queda apagado y no edita. */
  soloLectura: boolean;
  asignado: boolean;
  columna: ColumnaProduccion;
  etapa: EtapaProduccion | null;
  filmacionFecha: string | null;
  filmacionHora: string | null;
  /** Creativo ya la tiene Greenlit: sus planos de hoy son los aprobados. */
  aprobada: boolean;
  clienteId: string | null;
  clienteSlug: string | null;
};

/** Quién eres (sesión verificada), si la tarjeta es de Producción y en qué columna está AHORA
 *  (se recalcula aquí; nunca se confía en lo que manda el navegador). */
export async function contextoProduccion(ideaId: string): Promise<{ ok: true; c: ContextoProduccion } | { ok: false; error: string }> {
  if (!hasSupabase()) return { ok: false, error: "Base de datos no configurada." };
  if (typeof ideaId !== "string" || !/^[0-9a-f-]{36}$/i.test(ideaId)) return { ok: false, error: "Tarea no válida." };
  const u = await getCurrentUser();
  if (!u) return { ok: false, error: "Inicia sesión para continuar." };
  const yo = { role: u.role, rama: u.member?.rama ?? null };
  if (!veTableroProduccion(yo)) return { ok: false, error: "Esto es del tablero de Producción." };

  const db = supabaseAdmin();
  const { data: idea } = await db
    .from("ideas")
    .select("id, status, track, naming_kind, produccion_etapa, filmacion_fecha, filmacion_hora, deleted_at, briefs(client_id, clients(slug))")
    .eq("id", ideaId)
    .maybeSingle();
  const i = idea as unknown as {
    status: string;
    track: string | null;
    naming_kind: string | null;
    produccion_etapa: EtapaProduccion | null;
    filmacion_fecha: string | null;
    filmacion_hora: string | null;
    deleted_at: string | null;
    briefs: { client_id: string; clients: { slug: string } | null } | null;
  } | null;
  if (!i || i.deleted_at) return { ok: false, error: "La tarea ya no existe." };
  if (!esRealParaProduccion(i.track, i.naming_kind)) return { ok: false, error: "Esta tarea no pasa por Producción." };

  const memberId = u.member?.id ?? null;
  let asignado = false;
  if (memberId) {
    const { data: a } = await db
      .from("asignaciones_produccion")
      .select("id")
      .eq("idea_id", ideaId)
      .eq("member_id", memberId)
      .limit(1)
      .maybeSingle();
    asignado = !!a;
  }
  // Admin Jr ve como admin (entra), pero no manda: ni asigna, ni mueve, ni borra.
  const manda = mandaEnProduccion(yo) && !u.soloLectura;
  // Un especialista sólo trabaja lo que su lead le asignó (lo mismo que ve).
  if (!mandaEnProduccion(yo) && !asignado) return { ok: false, error: "No estás asignado a esta tarea." };

  return {
    ok: true,
    c: {
      ideaId,
      memberId,
      manda,
      soloLectura: u.soloLectura,
      asignado,
      columna: columnaProduccion(i, diaLocal(new Date().toISOString())),
      etapa: i.produccion_etapa,
      filmacionFecha: i.filmacion_fecha,
      filmacionHora: i.filmacion_hora ? i.filmacion_hora.slice(0, 5) : null,
      aprobada: i.status === "delivered",
      clienteId: i.briefs?.client_id ?? null,
      clienteSlug: i.briefs?.clients?.slug ?? null,
    },
  };
}
