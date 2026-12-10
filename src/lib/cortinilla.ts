import "server-only";

import type { supabaseAdmin } from "@/lib/supabase-admin";
import { plantillaPara, requiereCortinilla } from "@/lib/plantilla";

export const MSG_FALTA_LEGAL =
  "Agrega la cortinilla de cierre (legales) antes de mandar a revisión.";

/** El aviso cuando la cortinilla falta pero el cliente aún no tiene legales (no bloquea). */
export const MSG_SIN_LEGALES_CLIENTE =
  "Este cliente todavía no tiene legales en la Biblioteca: por ahora se puede mandar sin cortinilla. En cuanto tenga uno, vuelve a ser obligatoria.";

/**
 * Cuántos legales (textos «legal» activos de la Biblioteca) tiene el cliente en sus marcas.
 * UNA cuenta para Ajustes del cliente y para la cortinilla: si dijeran cosas distintas,
 * Ajustes diría «Legales: 1» y la tarea seguiría dejando pasar sin legal.
 */
export async function legalesDelCliente(
  db: ReturnType<typeof supabaseAdmin>,
  clientId: string,
): Promise<number> {
  const { data: marcas, error: eM } = await db.from("marcas").select("id").eq("client_id", clientId)
    .returns<{ id: string }[]>();
  if (eM) throw new Error(`No se pudieron leer las marcas: ${eM.message}`);
  const ids = (marcas ?? []).map((m) => m.id);
  if (!ids.length) return 0;
  const { count, error } = await db.from("snippets").select("id", { count: "exact", head: true })
    .eq("kind", "legal").eq("active", true).in("marca_id", ids);
  if (error) throw new Error(`No se pudieron contar los legales: ${error.message}`);
  return count ?? 0;
}

/**
 * La cortinilla de cierre (legales) es OBLIGATORIA para mandar a revisión: video y estático
 * la llevan (copies no). "Tiene legal" = un snippet legal elegido (idea_snippets, que sólo
 * guarda legales) O texto libre en `ideas.legales_libres`. Fuente ÚNICA — la comparten TODAS
 * las puertas a under_review (submitForReview, moveTask, devolverARevision), o el legal se
 * saltaría por la que quede sin gatear (fix-the-class). (Pedro 2026-09-03)
 *
 * Excepción (Pedro 2026-12-10): un cliente que todavía NO tiene legales en la Biblioteca
 * (Quiksilver al empezar) no se bloquea: la tarea pasa con un aviso. En cuanto el cliente
 * tiene un legal, vuelve a ser obligatoria. Si no se puede contar, se bloquea (falla seguro).
 */
export async function faltaCortinilla(
  db: ReturnType<typeof supabaseAdmin>,
  ideaId: string,
): Promise<boolean> {
  const { data: idea, error: eIdea } = await db
    .from("ideas")
    .select("tipo_asset, legales_libres, briefs!inner(client_id)")
    .eq("id", ideaId)
    .maybeSingle<{ tipo_asset: string | null; legales_libres: string | null; briefs: { client_id: string } | { client_id: string }[] }>();
  if (eIdea) return true; // no se pudo leer: se exige (falla seguro)
  if (!idea) return false; // la tarea ya no existe: que el flujo normal lo maneje
  if (!requiereCortinilla(plantillaPara(idea.tipo_asset))) return false; // copies no lleva
  if (idea.legales_libres?.trim()) return false; // legal por texto libre
  const { count, error: eSn } = await db
    .from("idea_snippets")
    .select("*", { count: "exact", head: true })
    .eq("idea_id", ideaId);
  if (eSn) return true; // no se pudo leer: se exige
  if ((count ?? 0) > 0) return false; // hay snippet legal elegido
  // Falta. ¿El cliente ya tiene legales? Sin ninguno, pasa (con aviso en la tarea).
  const b = Array.isArray(idea.briefs) ? idea.briefs[0] : idea.briefs;
  if (!b?.client_id) return true;
  try {
    return (await legalesDelCliente(db, b.client_id)) > 0;
  } catch {
    return true; // no se pudo contar: se exige, como siempre
  }
}
