import "server-only";
import { supabaseAdmin } from "./supabase-admin";
import { etiquetasValidas, pildorasDeTarea, type CamposPieza, type PildorasTarea } from "./frameio";

// Las píldoras de Frame.io (paso 6) para la tarjeta de Diseño Y para la cabecera de la tarea:
// UNA sola lectura para las dos pantallas, para que digan lo mismo.

const LOTE = 100;
const lotes = <T,>(xs: T[]): T[][] => Array.from({ length: Math.ceil(xs.length / LOTE) }, (_, i) => xs.slice(i * LOTE, (i + 1) * LOTE));

/** Las píldoras de Frame.io por tarea (paso 6): las etiquetas del cliente + los campos de las
 *  piezas enlazadas. Si el cliente no tiene Frame.io o etiquetas, nada (sin error). */
export async function pildorasDeTareas(clientId: string, ids: string[]): Promise<Map<string, PildorasTarea>> {
  const out = new Map<string, PildorasTarea>();
  if (!ids.length) return out;
  const db = supabaseAdmin();
  const { data: con } = await db.from("frameio_conexiones").select("id, reglas").eq("client_id", clientId).maybeSingle<{ id: string; reglas: unknown }>();
  const etiquetas = etiquetasValidas(con?.reglas);
  if (!con || !etiquetas.length) return out;
  const porTarea = new Map<string, CamposPieza[]>();
  for (const l of lotes(ids)) {
    const { data, error } = await db.from("frameio_archivos").select("idea_id, campos")
      .eq("conexion_id", con.id).eq("borrado", false).in("idea_id", l);
    if (error) { console.error("[diseno] píldoras de Frame.io:", error.message); return out; }
    for (const f of (data ?? []) as { idea_id: string; campos: CamposPieza }[]) {
      const lista = porTarea.get(f.idea_id) ?? [];
      lista.push(f.campos ?? {});
      porTarea.set(f.idea_id, lista);
    }
  }
  for (const [id, piezas] of porTarea) {
    const p = pildorasDeTarea(piezas, etiquetas);
    if (p) out.set(id, p);
  }
  return out;
}

