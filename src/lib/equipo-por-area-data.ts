import "server-only";
import { supabaseAdmin } from "./supabase-admin";
import { esRama } from "./equipo";
import { agruparPorArea, type FilaAsignacion, type GrupoArea } from "./equipo-por-area";

// Lee las dos listas de gente (Creativo: idea_assignments; Producción: asignaciones_produccion)
// de varias tareas a la vez y las devuelve por área. Una sola lectura para todas las pantallas
// (tableros, tarea, Entregas), así la misma tarea enseña la misma gente en todos lados.
// Pasa por service_role, como el resto de los loaders; quién ve la TAREA lo decide cada pantalla.

type Miembro = { name: string; color: string; role: string; rama: string; sort_order: number };
type Fila = { idea_id: string; member_id: string | null; es_lead: boolean; track_members: Miembro | Miembro[] | null };

const SELECT = "idea_id, member_id, es_lead, track_members!member_id(name, color, role, rama, sort_order)";
const LOTE = 100; // una lista larga de ids en la URL de PostgREST se corta

const aFila = (f: Fila): FilaAsignacion | null => {
  const m = Array.isArray(f.track_members) ? f.track_members[0] : f.track_members;
  if (!f.member_id || !m) return null;
  return {
    member_id: f.member_id,
    es_lead: f.es_lead,
    name: m.name,
    color: m.color,
    role: m.role,
    rama: esRama(m.rama) ? m.rama : "creativo",
    sort_order: m.sort_order,
  };
};

/** Gente por área de cada tarea. Una tarea sin nadie no sale en el mapa (léelo con `?? []`). */
export async function equipoPorArea(ideaIds: string[]): Promise<Map<string, GrupoArea[]>> {
  const ids = [...new Set(ideaIds)];
  const out = new Map<string, GrupoArea[]>();
  if (!ids.length) return out;
  const db = supabaseAdmin();
  const lotes = Array.from({ length: Math.ceil(ids.length / LOTE) }, (_, i) => ids.slice(i * LOTE, i * LOTE + LOTE));

  const res = await Promise.all(
    lotes.flatMap((l) => [
      db.from("idea_assignments").select(SELECT).in("idea_id", l).returns<Fila[]>(),
      db.from("asignaciones_produccion").select(SELECT).in("idea_id", l).returns<Fila[]>(),
    ]),
  );
  const error = res.find((r) => r.error)?.error;
  if (error) throw new Error(`No se pudo leer quién tiene cada tarea: ${error.message}`);

  const creativo = new Map<string, FilaAsignacion[]>();
  const produccion = new Map<string, FilaAsignacion[]>();
  res.forEach((r, i) => {
    const destino = i % 2 === 0 ? creativo : produccion;
    for (const f of r.data ?? []) {
      const fila = aFila(f);
      if (!fila) continue;
      const lista = destino.get(f.idea_id) ?? [];
      lista.push(fila);
      destino.set(f.idea_id, lista);
    }
  });

  for (const id of ids) {
    const grupos = agruparPorArea(creativo.get(id) ?? [], produccion.get(id) ?? []);
    if (grupos.length) out.set(id, grupos);
  }
  return out;
}
