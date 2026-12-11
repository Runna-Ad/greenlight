import "server-only";
import { supabaseAdmin, hasSupabase } from "./supabase-admin";
import { getCurrentUser } from "./identity";
import { esRealParaProduccion } from "./produccion";
import { columnaDiseno, mandaEnDiseno, veTableroDiseno, type ColumnaDiseno, type EtapaDiseno } from "./diseno";

// La puerta de Diseño sobre UNA tarjeta (0119): la usan los movimientos del tablero, su
// asignación y el link de Frame.io. Mismo molde que produccion-contexto.ts.

export type ContextoDiseno = {
  ideaId: string;
  memberId: string | null;
  memberName: string | null;
  perfilId: string;
  manda: boolean;
  /** Admin Jr (0113): ve la tarjeta, pero `manda` queda apagado y no mueve. */
  soloLectura: boolean;
  asignado: boolean;
  columna: ColumnaDiseno;
  etapa: EtapaDiseno | null;
  /** Video Real: sólo está en Diseño mientras Producción lo tenga en «Enviar a diseño». */
  realVideo: boolean;
  nombre: string;
  clienteSlug: string | null;
  clienteNombre: string | null;
};

/** Quién eres (sesión verificada), y en qué columna está la tarjeta AHORA (se recalcula aquí;
 *  nunca se confía en lo que manda el navegador). */
export async function contextoDiseno(ideaId: string): Promise<{ ok: true; c: ContextoDiseno } | { ok: false; error: string }> {
  if (!hasSupabase()) return { ok: false, error: "Base de datos no configurada." };
  if (typeof ideaId !== "string" || !/^[0-9a-f-]{36}$/i.test(ideaId)) return { ok: false, error: "Tarea no válida." };
  const u = await getCurrentUser();
  if (!u) return { ok: false, error: "Inicia sesión para continuar." };
  const yo = { role: u.role, rama: u.member?.rama ?? null };
  if (!veTableroDiseno(yo)) return { ok: false, error: "Esto es del tablero de Diseño." };

  const db = supabaseAdmin();
  const { data: idea } = await db
    .from("ideas")
    .select("id, code, naming_base, status, track, naming_kind, produccion_etapa, diseno_etapa, deleted_at, briefs(client_id, clients(slug, name))")
    .eq("id", ideaId)
    .maybeSingle();
  const i = idea as unknown as {
    code: string | null;
    naming_base: string | null;
    status: string;
    track: string | null;
    naming_kind: string | null;
    produccion_etapa: string | null;
    diseno_etapa: EtapaDiseno | null;
    deleted_at: string | null;
    briefs: { client_id: string; clients: { slug: string; name: string } | null } | null;
  } | null;
  if (!i || i.deleted_at) return { ok: false, error: "La tarea ya no existe." };

  const memberId = u.member?.id ?? null;
  let asignado = false;
  if (memberId) {
    const { data: a } = await db
      .from("asignaciones_diseno")
      .select("id")
      .eq("idea_id", ideaId)
      .eq("member_id", memberId)
      .limit(1)
      .maybeSingle();
    asignado = !!a;
  }
  const manda = mandaEnDiseno(yo) && !u.soloLectura;
  // Un especialista sólo trabaja lo que su lead le asignó (lo mismo que ve).
  if (!mandaEnDiseno(yo) && !asignado) return { ok: false, error: "No estás asignado a esta tarea." };

  return {
    ok: true,
    c: {
      ideaId,
      memberId,
      memberName: u.member?.name ?? null,
      perfilId: u.userId,
      manda,
      soloLectura: u.soloLectura,
      // Admin Jr nunca cuenta como asignado (no lleva tareas): así no mueve nada.
      asignado: asignado && !u.soloLectura,
      columna: columnaDiseno(i),
      etapa: i.diseno_etapa,
      realVideo: esRealParaProduccion(i.track, i.naming_kind),
      nombre: i.naming_base ?? i.code ?? "Una tarea",
      clienteSlug: i.briefs?.clients?.slug ?? null,
      clienteNombre: i.briefs?.clients?.name ?? null,
    },
  };
}
