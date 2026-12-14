import "server-only";
import type { supabaseAdmin } from "./supabase-admin";
import { revisoresDe, usuariosCliente } from "./revisor-cliente-data";
import { esClienteDidi } from "./formulario-cliente-db";
import type { PersonaCliente } from "./revisor-cliente";
import type { RevisorUi } from "@/components/board/tarjeta-partes";
import type { PestanaFiltro } from "./filtro-tablero";

// Lo que las tarjetas de Producción y Diseño necesitan para verse IGUAL que las de Creativo
// (Pedro 2026-12-14): el revisor del cliente de cada tarea, las opciones del selector (sólo para
// quien lo cambia), si el cliente es DiDi (la palabra del tipo de video) y sus briefs (filtro). Misma regla que
// loadBoard en tablero/page.tsx.

export const SIN_REVISOR: RevisorUi = { opciones: [], editable: false };

export async function datosDeTarjeta(
  db: ReturnType<typeof supabaseAdmin>,
  ideaIds: string[],
  clientId: string,
  yo: { role: string; soloLectura?: boolean },
): Promise<{ revisores: Record<string, PersonaCliente | null>; revisor: RevisorUi; esDidi: boolean; briefs: PestanaFiltro[] }> {
  // Sólo admin/master cambian el revisor desde un tablero (Admin Jr ve como admin, no cambia).
  const editable = !yo.soloLectura && (yo.role === "master" || yo.role === "admin");
  type Brief = { id: string; title: string | null; source_tab: string | null; brief_date: string | null; track: string | null };
  const [revisores, opciones, esDidi, { data: briefs }] = await Promise.all([
    revisoresDe(ideaIds, clientId, db),
    editable ? usuariosCliente(clientId, db) : Promise.resolve([] as PersonaCliente[]),
    esClienteDidi(db, clientId),
    // Las pestañas para el filtro «Brief / paquete» (la misma lectura que el tablero de Creativo).
    db
      .from("briefs")
      .select("id, title, source_tab, brief_date, track")
      .eq("client_id", clientId)
      .is("deleted_at", null)
      .order("created_at", { ascending: false })
      .returns<Brief[]>(),
  ]);
  return {
    revisores,
    revisor: { opciones, editable, role: yo.role },
    esDidi,
    briefs: (briefs ?? []).map((b) => ({ id: b.id, title: b.title, tab: b.source_tab, brief_date: b.brief_date, track: b.track })),
  };
}
