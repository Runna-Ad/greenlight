// Carga de paquetes (0097) para la lista de briefs del equipo y el portal. UNA sola
// función: las dos pantallas calculan la entrega de un paquete igual, con TODAS sus
// tareas vivas (Real y Normal), no sólo las que esa pantalla muestra.

import { supabaseAdmin } from "@/lib/supabase-admin";
import type { PaqueteEquipo } from "@/lib/bundle";
import { conteoPaquete, entregaDePaquete, etiquetaTarea, piezasDeFila } from "@/lib/paquetes";
import { contarOtroRevisor } from "@/lib/revisor-cliente";
import { hubDelPaquete, type FilaFechas } from "@/lib/fechas-clave";

export async function cargarPaquetes(clientId: string, ids: (string | null)[]): Promise<Map<string, PaqueteEquipo>> {
  const unicos = [...new Set(ids.filter((x): x is string => !!x))];
  const out = new Map<string, PaqueteEquipo>();
  if (!unicos.length) return out;

  const db = supabaseAdmin();
  // Acotado al cliente: un paquete_id equivocado nunca enseña el paquete de otro cliente.
  const { data: paqs, error: e1 } = await db
    .from("paquetes").select("id, nombre, fecha_entrega, drive_url").eq("client_id", clientId).in("id", unicos)
    .returns<{ id: string; nombre: string; fecha_entrega: string | null; drive_url: string | null }[]>();
  // El revisor del paquete (0117) en su propia lectura: si la columna aún no existe o falla,
  // los paquetes se ven igual (sin revisor) en vez de desaparecer de Briefs, portal y Entregas.
  const { data: revs, error: eRev } = await db
    .from("paquetes").select("id, revisor_cliente_id").eq("client_id", clientId).in("id", unicos)
    .returns<{ id: string; revisor_cliente_id: string | null }[]>();
  if (eRev) console.error("cargarPaquetes (revisor):", eRev.message);
  const revisorDe = new Map((revs ?? []).map((r) => [r.id, r.revisor_cliente_id]));
  // Fechas clave (0118), también aparte: sin la tabla (o si falla) los paquetes se ven igual.
  type FC = { paquete_id: string; division_id: string | null; guiones: string | null; handover: string | null; masters: string | null; adaptaciones: string | null; hub: string | null; editado_a_mano: boolean };
  const { data: fcs, error: eFc } = await db
    .from("fechas_clave").select("paquete_id, division_id, guiones, handover, masters, adaptaciones, hub, editado_a_mano")
    .eq("client_id", clientId).in("paquete_id", unicos).returns<FC[]>();
  if (eFc) console.error("cargarPaquetes (fechas clave):", eFc.message);
  const fechasDe = new Map<string, FilaFechas[]>();
  for (const f of fcs ?? []) {
    const l = fechasDe.get(f.paquete_id) ?? [];
    l.push({ divisionId: f.division_id, guiones: f.guiones, handover: f.handover, masters: f.masters, adaptaciones: f.adaptaciones, hub: f.hub, aMano: f.editado_a_mano });
    fechasDe.set(f.paquete_id, l);
  }
  const delCliente = (paqs ?? []).map((p) => p.id);
  // Las tareas vivas de esos paquetes, directo de `ideas` (board_tasks no trae paquete_id, ver
  // 0097). Mandar un brief a la papelera sella también sus tareas, así que deleted_at basta.
  // Por lotes de 20 paquetes: PostgREST corta en ~1000 filas SIN avisar, y una tarea sin
  // aprobar que se cae del corte haría ver el paquete como entregado. Un lote que llega al
  // tope cuenta como error (mejor no enseñar nada que enseñar un paquete a medias).
  // `assets(count)`: cuántos nombres de archivo (piezas) tiene cada tarea, en la misma lectura.
  // revisor_cliente_id es de 0099 (ya en vivo).
  type T = { paquete_id: string; status: string; delivered_at: string | null; track: string | null; division_id: string | null; tipo_asset: string | null; revisor_cliente_id: string | null; assets: { count: number }[] | null };
  const TOPE = 1000;
  const lotes = Array.from({ length: Math.ceil(delCliente.length / 20) }, (_, i) => delCliente.slice(i * 20, i * 20 + 20));
  const res = await Promise.all(lotes.map((l) =>
    db.from("ideas").select("paquete_id, status, delivered_at, track, division_id, tipo_asset, revisor_cliente_id, assets(count)")
      .in("paquete_id", l).is("deleted_at", null).limit(TOPE).returns<T[]>()));
  const e2 = res.find((r) => r.error)?.error
    ?? (res.some((r) => (r.data?.length ?? 0) >= TOPE) ? { message: "un lote llegó al tope de filas" } : null);
  const tareas = res.flatMap((r) => r.data ?? []);
  // Sin paquetes no se rompe la pantalla: las tareas se ven igual, agrupadas en "Sin paquete".
  if (e1 || e2) {
    console.error("cargarPaquetes:", e1?.message ?? e2?.message);
    return out;
  }

  const porPaquete = new Map<string, T[]>();
  for (const t of tareas) (porPaquete.get(t.paquete_id) ?? porPaquete.set(t.paquete_id, []).get(t.paquete_id)!).push(t);

  for (const p of paqs ?? []) {
    const ts = porPaquete.get(p.id) ?? [];
    const e = entregaDePaquete(ts, p.fecha_entrega);
    out.set(p.id, {
      id: p.id,
      nombre: p.nombre,
      fechaEntrega: p.fecha_entrega,
      entregadoEl: e.entregadoEl,
      diasAntes: e.diasAntes,
      ...conteoPaquete(ts.map((t) => ({ track: t.track, tipoAsset: t.tipo_asset, piezas: piezasDeFila(t) }))),
      driveUrl: p.drive_url,
      revisorId: revisorDe.get(p.id) ?? null,
      tareasOtroRevisor: contarOtroRevisor(revisorDe.get(p.id) ?? null, ts.map((t) => t.revisor_cliente_id)),
      fechasClave: fechasDe.get(p.id) ?? [],
      hubClave: hubDelPaquete(fechasDe.get(p.id) ?? [], ts.map((t) => t.division_id)),
    });
  }
  return out;
}

export type PaqueteDeTarea = { id: string; nombre: string };

/**
 * El paquete de cada tarea, para las pantallas del equipo que no lo traían (fase 2: tablero,
 * Mi trabajo, Entregas, Performance). board_tasks no tiene `paquete_id` (0097 no toca esa
 * vista), así que se lee de `ideas`, por lotes de 100 ids (el tope de una URL de PostgREST).
 * Un error no rompe la pantalla: las tareas se ven sin paquete y queda en el log.
 */
export async function paquetesDeTareas(ideaIds: string[]): Promise<Map<string, PaqueteDeTarea>> {
  const out = new Map<string, PaqueteDeTarea>();
  const ids = [...new Set(ideaIds)];
  if (!ids.length) return out;
  const db = supabaseAdmin();

  const lotes = <T,>(xs: T[]) => Array.from({ length: Math.ceil(xs.length / 100) }, (_, i) => xs.slice(i * 100, i * 100 + 100));

  // Los lotes van en paralelo. Si uno falla, la pantalla sale sin paquetes (todas igual),
  // no con unas tarjetas con paquete y otras sin.
  const rIdeas = await Promise.all(lotes(ids).map((l) =>
    db.from("ideas").select("id, paquete_id").in("id", l).not("paquete_id", "is", null)
      .returns<{ id: string; paquete_id: string }[]>()));
  const eIdeas = rIdeas.find((r) => r.error)?.error;
  if (eIdeas) { console.error("paquetesDeTareas (ideas):", eIdeas.message); return out; }
  const paqDe = new Map(rIdeas.flatMap((r) => r.data ?? []).map((r) => [r.id, r.paquete_id]));

  const rPaqs = await Promise.all(lotes([...new Set(paqDe.values())]).map((l) =>
    db.from("paquetes").select("id, nombre").in("id", l).returns<{ id: string; nombre: string }[]>()));
  const ePaqs = rPaqs.find((r) => r.error)?.error;
  if (ePaqs) { console.error("paquetesDeTareas (paquetes):", ePaqs.message); return out; }
  const nombre = new Map(rPaqs.flatMap((r) => r.data ?? []).map((p) => [p.id, p.nombre]));

  for (const [ideaId, paqId] of paqDe) {
    const n = nombre.get(paqId);
    if (n) out.set(ideaId, { id: paqId, nombre: n });
  }
  return out;
}

/**
 * La línea de contexto de cada tarea para los AVISOS (fase 3, Pedro 2026-11-13: opción A):
 * "LT AfterBF · Brief 30/10 · Real". Se arma al ENSEÑAR el aviso (campana, correo, Slack),
 * no se guarda: así también la tienen los avisos viejos y no hay que reescribir las ~20
 * funciones de la base que escriben el título. Incluye tareas en la papelera (el aviso
 * sigue existiendo). Un error deja los avisos sin la línea, nunca los frena.
 */
export async function contextoDeTareas(ideaIds: (string | null | undefined)[]): Promise<Map<string, string>> {
  // Lo llaman los despachadores de correo y Slack con filas ya reclamadas: un error que se
  // escapara dejaría esos avisos atorados. Cualquier falla = avisos sin la línea, nada más.
  try {
    return await armarContexto(ideaIds);
  } catch (e) {
    console.error("contextoDeTareas:", e instanceof Error ? e.message : e);
    return new Map();
  }
}

async function armarContexto(ideaIds: (string | null | undefined)[]): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  const ids = [...new Set(ideaIds.filter((x): x is string => !!x))];
  if (!ids.length) return out;
  const db = supabaseAdmin();
  const lotes = <T,>(xs: T[]) => Array.from({ length: Math.ceil(xs.length / 100) }, (_, i) => xs.slice(i * 100, i * 100 + 100));

  type Idea = { id: string; track: string | null; brief_id: string; paquete_id: string | null };
  const rIdeas = await Promise.all(lotes(ids).map((l) =>
    db.from("ideas").select("id, track, brief_id, paquete_id").in("id", l).returns<Idea[]>()));
  const eIdeas = rIdeas.find((r) => r.error)?.error;
  if (eIdeas) { console.error("contextoDeTareas (ideas):", eIdeas.message); return out; }
  const ideas = rIdeas.flatMap((r) => r.data ?? []);

  type Brief = { id: string; brief_date: string | null; brief_name: string | null; code: string | null };
  const briefIds = [...new Set(ideas.map((i) => i.brief_id))];
  const paqIds = [...new Set(ideas.map((i) => i.paquete_id).filter((x): x is string => !!x))];
  const [rBriefs, rPaqs] = await Promise.all([
    Promise.all(lotes(briefIds).map((l) =>
      db.from("briefs").select("id, brief_date, brief_name, code").in("id", l).returns<Brief[]>())),
    Promise.all(lotes(paqIds).map((l) =>
      db.from("paquetes").select("id, nombre").in("id", l).returns<{ id: string; nombre: string }[]>())),
  ]);
  const eOtro = [...rBriefs, ...rPaqs].find((r) => r.error)?.error;
  if (eOtro) { console.error("contextoDeTareas:", eOtro.message); return out; }
  const brief = new Map(rBriefs.flatMap((r) => r.data ?? []).map((b) => [b.id, b]));
  const paquete = new Map(rPaqs.flatMap((r) => r.data ?? []).map((p) => [p.id, p.nombre]));

  for (const i of ideas) {
    const b = brief.get(i.brief_id);
    if (!b) continue;
    out.set(i.id, etiquetaTarea({ ...b, track: i.track }, i.paquete_id ? paquete.get(i.paquete_id) : null));
  }
  return out;
}
