import "server-only";
import { supabaseAdmin } from "./supabase-admin";
import { diaLocal } from "./paquetes";
import { paquetesDeTareas } from "./paquetes-data";
import type { FechaTarea } from "./fechas-clave";
import { resumenPlanes } from "./plan-rodaje-data";
import type { Task } from "@/components/board/board";
import { SIN_FILAS, type FilasTarea, type GrupoArea } from "./equipo-por-area";
import { filasDeTareas } from "./equipo-por-area-data";
import { datosDeTarjeta, SIN_REVISOR } from "./tarjeta-data";
import type { PersonaCliente } from "./revisor-cliente";
import type { RevisorUi } from "@/components/board/tarjeta-partes";
import type { PestanaFiltro } from "./filtro-tablero";
import {
  columnaProduccion,
  esDeProduccion,
  esRealParaProduccion,
  handoverReciente,
  mandaEnProduccion,
  puedeSerEspecialistaProduccion,
  puedeSerLeadProduccion,
  type ColumnaProduccion,
  type EtapaProduccion,
} from "./produccion";

// Tablero de Producción (0104): lectura del servidor. Qué ve cada quien se decide AQUÍ (no en
// el navegador), para que el payload de un especialista no traiga tarjetas que no le tocan.

export type PersonaProduccion = { id: string; name: string; color: string; es_lead: boolean };

export type TareaProduccion = Pick<
  Task,
  "id" | "code" | "status" | "naming_base" | "concepto" | "tipo_asset" | "formato_code" | "plataformas" | "tamanos" | "marca" | "marca_logo_url" | "brief_id" | "brief_title" | "file_count" | "track"
> & {
  /** Revisor del cliente (0099): la misma pastilla «Revisa:» que en Creativo. */
  revisorCliente: PersonaCliente | null;
  columna: ColumnaProduccion;
  etapa: EtapaProduccion | null;
  filmacion_fecha: string | null;
  filmacion_hora: string | null;
  equipo: PersonaProduccion[];
  paquete: { id: string; nombre: string; fechas?: FechaTarea[] } | null;
  /** Su plan de rodaje (0105): cuántos diálogos ya no son los de Creativo. null = sin plan. */
  plan: { pendientes: number } | null;
  /** Las dos listas de gente, para enseñar a todos por área (Pedro 2026-12-09). */
  filasArea: FilasTarea;
};

export type MiembroPicker = { id: string; name: string; color: string; puedeLead: boolean; puedeEspecialista: boolean };

export type DatosProduccion = {
  tareas: TareaProduccion[];
  /** Sólo para quien asigna (Lead de Producción, admin, master); null para los demás. */
  miembros: MiembroPicker[] | null;
  manda: boolean;
  hoy: string;
  marcaColor: string | null;
  /** Lo mismo que el tablero de Creativo pasa a sus tarjetas (tarjeta-partes). */
  revisor: RevisorUi;
  esDidi: boolean;
  /** Pestañas del cliente para el filtro «Brief / paquete» (igual que Creativo). */
  briefs: PestanaFiltro[];
};

const LOTE = 100;
const lotes = <T,>(xs: T[]): T[][] => Array.from({ length: Math.ceil(xs.length / LOTE) }, (_, i) => xs.slice(i * LOTE, (i + 1) * LOTE));

type Extra = {
  id: string;
  naming_kind: string | null;
  delivered_at: string | null;
  produccion_etapa: EtapaProduccion | null;
  produccion_etapa_at: string | null;
  filmacion_fecha: string | null;
  filmacion_hora: string | null;
};

export async function cargarTableroProduccion(
  clienteSlug: string,
  yo: { role: string; rama: string | null; memberId: string | null; soloLectura?: boolean },
): Promise<DatosProduccion | null> {
  const db = supabaseAdmin();
  const hoy = diaLocal(new Date().toISOString());
  // `veTodas`: qué tarjetas ve (Admin Jr = todas, como admin). `manda`: si puede asignar y
  // mover; Admin Jr (0113) no.
  const veTodas = mandaEnProduccion(yo);
  const manda = veTodas && !yo.soloLectura;
  const vacio: DatosProduccion = { tareas: [], miembros: manda ? [] : null, manda, hoy, marcaColor: null, revisor: SIN_REVISOR, esDidi: true, briefs: [] };

  const { data: client } = await db
    .from("clients")
    .select("id, brand_color")
    .eq("slug", clienteSlug)
    .maybeSingle<{ id: string; brand_color: string | null }>();
  if (!client) return vacio;

  // Las tarjetas salen de la MISMA vista que el tablero de Creativo (gente, archivos, marca).
  const { data: base, error } = await db
    .from("board_tasks")
    .select("*")
    .eq("client_id", client.id)
    .eq("track", "real")
    // Las más nuevas primero: si un cliente pasa de 500, se cortan las viejas, no las que se trabajan.
    .order("created_at", { ascending: false })
    .limit(500)
    .returns<Task[]>();
  if (error) throw new Error(`No se pudo leer el tablero: ${error.message}`);
  const tasks = base ?? [];
  const ids = tasks.map((t) => t.id);

  // Lo de Producción vive en `ideas` y en su propia tabla de asignaciones; se trae por lotes
  // (una lista larga de ids en la URL de PostgREST se corta).
  const extras = new Map<string, Extra>();
  const equipos = new Map<string, PersonaProduccion[]>();
  for (const l of lotes(ids)) {
    const [{ data: ex, error: e1 }, { data: asig, error: e2 }] = await Promise.all([
      db.from("ideas").select("id, naming_kind, delivered_at, produccion_etapa, produccion_etapa_at, filmacion_fecha, filmacion_hora").in("id", l),
      db.from("asignaciones_produccion").select("idea_id, es_lead, member_id, track_members!member_id(name, color)").in("idea_id", l),
    ]);
    if (e1 || e2) throw new Error(`No se pudo leer Producción: ${(e1 ?? e2)?.message}`);
    for (const r of (ex ?? []) as Extra[]) extras.set(r.id, r);
    type FilaAsig = { idea_id: string; es_lead: boolean; member_id: string; track_members: { name: string; color: string } | { name: string; color: string }[] | null };
    for (const a of (asig ?? []) as FilaAsig[]) {
      const tm = Array.isArray(a.track_members) ? a.track_members[0] : a.track_members;
      const lista = equipos.get(a.idea_id) ?? [];
      lista.push({ id: a.member_id, name: tm?.name ?? "—", color: tm?.color ?? "#999999", es_lead: a.es_lead });
      equipos.set(a.idea_id, lista);
    }
  }

  const deProduccion = esDeProduccion(yo);
  let tareas: TareaProduccion[] = [];
  for (const t of tasks) {
    const x = extras.get(t.id);
    if (!x || !esRealParaProduccion(t.track, x.naming_kind)) continue;
    const equipo = (equipos.get(t.id) ?? []).sort((a, b) => Number(b.es_lead) - Number(a.es_lead));
    // Especialista de Producción: sólo lo que su lead le asignó (Pedro, 2026-12-01).
    if (!veTodas && !(deProduccion && yo.memberId && equipo.some((p) => p.id === yo.memberId))) continue;
    const columna = columnaProduccion({ status: t.status, produccion_etapa: x.produccion_etapa, filmacion_fecha: x.filmacion_fecha }, hoy);
    if (columna === "handover" && !handoverReciente(x.produccion_etapa_at, x.delivered_at)) continue;
    tareas.push({
      id: t.id,
      code: t.code,
      status: t.status,
      track: t.track,
      naming_base: t.naming_base,
      concepto: t.concepto,
      tipo_asset: t.tipo_asset,
      // In-house / UGC, para el filtro «Tipo de asset» (F2).
      formato_code: t.formato_code,
      plataformas: t.plataformas,
      tamanos: t.tamanos,
      revisorCliente: null,
      marca: t.marca,
      marca_logo_url: t.marca_logo_url,
      brief_id: t.brief_id,
      brief_title: t.brief_title,
      file_count: t.file_count,
      columna,
      etapa: x.produccion_etapa,
      filmacion_fecha: x.filmacion_fecha,
      filmacion_hora: x.filmacion_hora ? x.filmacion_hora.slice(0, 5) : null,
      equipo,
      paquete: null,
      plan: null,
      filasArea: SIN_FILAS,
    });
  }

  const visibles = tareas.map((t) => t.id);
  const [paq, planes, filas, extrasTarjeta] = await Promise.all([
    paquetesDeTareas(visibles),
    resumenPlanes(visibles),
    filasDeTareas(visibles),
    datosDeTarjeta(db, visibles, client.id, yo),
  ]);
  const { revisores, revisor, esDidi, briefs } = extrasTarjeta;
  tareas = tareas.map((t) => ({
    ...t,
    paquete: paq.get(t.id) ?? null,
    plan: planes.get(t.id) ?? null,
    filasArea: filas.get(t.id) ?? SIN_FILAS,
    revisorCliente: revisores[t.id] ?? null,
  }));

  let miembros: MiembroPicker[] | null = null;
  if (manda) {
    const { data: rows } = await db
      .from("track_members")
      .select("id, name, color, role, rama, active")
      .eq("active", true)
      .order("sort_order")
      .returns<{ id: string; name: string; color: string; role: string; rama: string | null; active: boolean }[]>();
    miembros = (rows ?? [])
      .map((m) => ({ id: m.id, name: m.name, color: m.color, puedeLead: puedeSerLeadProduccion(m), puedeEspecialista: puedeSerEspecialistaProduccion(m) }))
      .filter((m) => m.puedeLead || m.puedeEspecialista);
  }

  return { tareas, miembros, manda, hoy, marcaColor: client.brand_color, revisor, esDidi, briefs };
}

export type MiTarjetaProduccion = {
  id: string;
  naming_base: string | null;
  client_slug: string | null;
  columna: ColumnaProduccion;
  filmacion_fecha: string | null;
  filmacion_hora: string | null;
  /** Todos los de la tarea por área (lo pone Mi trabajo con `equipoPorArea`). */
  equipo?: GrupoArea[];
};

/** «Mi trabajo»: las tarjetas de Producción asignadas a esta persona (las que sigue moviendo:
 *  sin las de Handover viejas). */
export async function misTarjetasProduccion(memberId: string): Promise<MiTarjetaProduccion[]> {
  const db = supabaseAdmin();
  const { data: asig } = await db.from("asignaciones_produccion").select("idea_id").eq("member_id", memberId).limit(300);
  const ids = ((asig ?? []) as { idea_id: string }[]).map((a) => a.idea_id);
  if (!ids.length) return [];
  const hoy = diaLocal(new Date().toISOString());
  const salida: MiTarjetaProduccion[] = [];
  for (const l of lotes(ids)) {
    const [{ data: base }, { data: ex }] = await Promise.all([
      db.from("board_tasks").select("id, naming_base, client_slug, status, track").in("id", l),
      db.from("ideas").select("id, naming_kind, delivered_at, produccion_etapa, produccion_etapa_at, filmacion_fecha, filmacion_hora").in("id", l),
    ]);
    const extras = new Map(((ex ?? []) as Extra[]).map((r) => [r.id, r]));
    for (const t of (base ?? []) as { id: string; naming_base: string | null; client_slug: string | null; status: Task["status"]; track: string }[]) {
      const x = extras.get(t.id);
      if (!x || !esRealParaProduccion(t.track, x.naming_kind)) continue;
      const columna = columnaProduccion({ status: t.status, produccion_etapa: x.produccion_etapa, filmacion_fecha: x.filmacion_fecha }, hoy);
      if (columna === "handover" && !handoverReciente(x.produccion_etapa_at, x.delivered_at)) continue;
      salida.push({
        id: t.id,
        naming_base: t.naming_base,
        client_slug: t.client_slug,
        columna,
        filmacion_fecha: x.filmacion_fecha,
        filmacion_hora: x.filmacion_hora ? x.filmacion_hora.slice(0, 5) : null,
      });
    }
  }
  return salida;
}
