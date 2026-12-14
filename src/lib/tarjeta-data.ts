import "server-only";
import type { supabaseAdmin } from "./supabase-admin";
import { revisoresDe, usuariosCliente } from "./revisor-cliente-data";
import { esClienteDidi } from "./formulario-cliente-db";
import type { PersonaCliente } from "./revisor-cliente";
import type { RevisorUi } from "@/components/board/tarjeta-partes";

// Lo que las tarjetas de Producción y Diseño necesitan para verse IGUAL que las de Creativo
// (Pedro 2026-12-14): el revisor del cliente de cada tarea, las opciones del selector (sólo para
// quien lo cambia) y si el cliente es DiDi (la palabra del tipo de video). Misma regla que
// loadBoard en tablero/page.tsx.

export const SIN_REVISOR: RevisorUi = { opciones: [], editable: false };

export async function datosDeTarjeta(
  db: ReturnType<typeof supabaseAdmin>,
  ideaIds: string[],
  clientId: string,
  yo: { role: string; soloLectura?: boolean },
): Promise<{ revisores: Record<string, PersonaCliente | null>; revisor: RevisorUi; esDidi: boolean }> {
  // Sólo admin/master cambian el revisor desde un tablero (Admin Jr ve como admin, no cambia).
  const editable = !yo.soloLectura && (yo.role === "master" || yo.role === "admin");
  const [revisores, opciones, esDidi] = await Promise.all([
    revisoresDe(ideaIds, clientId, db),
    editable ? usuariosCliente(clientId, db) : Promise.resolve([] as PersonaCliente[]),
    esClienteDidi(db, clientId),
  ]);
  return { revisores, revisor: { opciones, editable, role: yo.role }, esDidi };
}
