import "server-only";
import { supabaseAdmin } from "./supabase-admin";
import { paquetesDeTareas } from "./paquetes-data";
import type { FechaTarea } from "./fechas-clave";
import type { Task } from "@/components/board/board";
import { SIN_FILAS, type FilasTarea, type GrupoArea } from "./equipo-por-area";
import { filasDeTareas } from "./equipo-por-area-data";
import { datosDeTarjeta, SIN_REVISOR } from "./tarjeta-data";
import type { PersonaCliente } from "./revisor-cliente";
import type { RevisorUi } from "@/components/board/tarjeta-partes";
import type { PestanaFiltro } from "./filtro-tablero";
import {
  columnaDiseno,
  enProduccion,
  esDeDiseno,
  hubReciente,
  mandaEnDiseno,
  puedeSerEspecialistaDiseno,
  puedeSerLeadDiseno,
  type ColumnaDiseno,
  type EtapaDiseno,
} from "./diseno";
import type { MiembroPicker, PersonaProduccion } from "./tablero-produccion-data";
import type { PildorasTarea } from "./frameio";
import { pildorasDeTareas } from "./frameio-pildoras";

// Tablero de Diseño (0119): lectura del servidor. Qué ve cada quien se decide AQUÍ (no en el
// navegador), para que el payload de un especialista no traiga tarjetas que no le tocan.

export type TareaDiseno = Pick<
  Task,
  "id" | "code" | "status" | "naming_base" | "concepto" | "tipo_asset" | "formato_code" | "plataformas" | "tamanos" | "marca" | "marca_logo_url" | "brief_id" | "brief_title" | "file_count" | "track"
> & {
  /** Revisor del cliente (0099): la misma pastilla «Revisa:» que en Creativo. */
  revisorCliente: PersonaCliente | null;
  columna: ColumnaDiseno;
  etapa: EtapaDiseno | null;
  /** En WiP: la trabaja Producción (no Creativo). Sólo para la etiqueta. */
  enProduccion: boolean;
  /** Para cerrar la etiqueta de Handover (0118) igual que en los otros tableros. */
  naming_kind: string | null;
  produccion_etapa: string | null;
  frameio: string | null;
  equipo: PersonaProduccion[];
  paquete: { id: string; nombre: string; fechas?: FechaTarea[] } | null;
  filasArea: FilasTarea;
  /** Paso 6: la etiqueta de Frame.io («Interno», «Cliente») y su estado; null sin datos. */
  pildoras: PildorasTarea | null;
};

export type DatosDiseno = {
  tareas: TareaDiseno[];
  /** Sólo para quien asigna (Lead de Diseño, admin, master); null para los demás. */
  miembros: MiembroPicker[] | null;
  manda: boolean;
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
  produccion_etapa: string | null;
  diseno_etapa: EtapaDiseno | null;
  diseno_etapa_at: string | null;
  delivered_at: string | null;
  entrega_url: string | null;
};
const EXTRA = "id, naming_kind, produccion_etapa, diseno_etapa, diseno_etapa_at, delivered_at, entrega_url";

type FilaAsig = { idea_id: string; es_lead: boolean; member_id: string; track_members: { name: string; color: string } | { name: string; color: string }[] | null };

/** Lo de Diseño de varias tareas: sus columnas guardadas y su equipo (por lotes: una lista larga
 *  de ids en la URL de PostgREST se corta). */
async function leerDiseno(ids: string[]) {
  const db = supabaseAdmin();
  const extras = new Map<string, Extra>();
  const equipos = new Map<string, PersonaProduccion[]>();
  for (const l of lotes(ids)) {
    const [{ data: ex, error: e1 }, { data: asig, error: e2 }] = await Promise.all([
      db.from("ideas").select(EXTRA).in("id", l),
      db.from("asignaciones_diseno").select("idea_id, es_lead, member_id, track_members!member_id(name, color)").in("idea_id", l),
    ]);
    if (e1 || e2) throw new Error(`No se pudo leer Diseño: ${(e1 ?? e2)?.message}`);
    for (const r of (ex ?? []) as Extra[]) extras.set(r.id, r);
    for (const a of (asig ?? []) as FilaAsig[]) {
      const tm = Array.isArray(a.track_members) ? a.track_members[0] : a.track_members;
      const lista = equipos.get(a.idea_id) ?? [];
      lista.push({ id: a.member_id, name: tm?.name ?? "—", color: tm?.color ?? "#999999", es_lead: a.es_lead });
      equipos.set(a.idea_id, lista);
    }
  }
  return { extras, equipos };
}

export async function cargarTableroDiseno(
  clienteSlug: string,
  yo: { role: string; rama: string | null; memberId: string | null; soloLectura?: boolean },
): Promise<DatosDiseno | null> {
  const db = supabaseAdmin();
  // `veTodas`: qué tarjetas ve (Admin Jr = todas, como admin). `manda`: si puede asignar y
  // regresar; Admin Jr (0113) no.
  const veTodas = mandaEnDiseno(yo);
  const manda = veTodas && !yo.soloLectura;
  const vacio: DatosDiseno = { tareas: [], miembros: manda ? [] : null, manda, marcaColor: null, revisor: SIN_REVISOR, esDidi: true, briefs: [] };

  const { data: client } = await db
    .from("clients")
    .select("id, brand_color")
    .eq("slug", clienteSlug)
    .maybeSingle<{ id: string; brand_color: string | null }>();
  if (!client) return vacio;

  // Las tarjetas salen de la MISMA vista que el tablero de Creativo (gente, archivos, marca).
  // Todas las divisiones: Diseño recibe Real y Normal.
  const { data: base, error } = await db
    .from("board_tasks")
    .select("*")
    .eq("client_id", client.id)
    // Las más nuevas primero: si un cliente pasa de 500, se cortan las viejas, no las que se trabajan.
    .order("created_at", { ascending: false })
    .limit(500)
    .returns<Task[]>();
  if (error) throw new Error(`No se pudo leer el tablero: ${error.message}`);
  const tasks = base ?? [];
  const { extras, equipos } = await leerDiseno(tasks.map((t) => t.id));

  const deDiseno = esDeDiseno(yo);
  let tareas: TareaDiseno[] = [];
  for (const t of tasks) {
    const x = extras.get(t.id);
    if (!x) continue;
    const equipo = (equipos.get(t.id) ?? []).sort((a, b) => Number(b.es_lead) - Number(a.es_lead));
    // Especialista de Diseño: sólo lo que su lead le asignó.
    if (!veTodas && !(deDiseno && yo.memberId && equipo.some((p) => p.id === yo.memberId))) continue;
    const idea = { status: t.status, track: t.track, naming_kind: x.naming_kind, produccion_etapa: x.produccion_etapa, diseno_etapa: x.diseno_etapa };
    const columna = columnaDiseno(idea);
    if (columna === "hub" && !hubReciente(x.diseno_etapa_at, x.delivered_at)) continue;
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
      etapa: x.diseno_etapa,
      enProduccion: columna === "wip" && enProduccion(idea),
      naming_kind: x.naming_kind,
      produccion_etapa: x.produccion_etapa,
      frameio: x.entrega_url,
      equipo,
      paquete: null,
      filasArea: SIN_FILAS,
      pildoras: null,
    });
  }

  const visibles = tareas.map((t) => t.id);
  const [paq, filas, { revisores, revisor, esDidi, briefs }, pild] = await Promise.all([
    paquetesDeTareas(visibles),
    filasDeTareas(visibles),
    datosDeTarjeta(db, visibles, client.id, yo),
    pildorasDeTareas(client.id, tareas.filter((t) => t.columna !== "wip").map((t) => t.id)),
  ]);
  tareas = tareas.map((t) => ({
    ...t, paquete: paq.get(t.id) ?? null, filasArea: filas.get(t.id) ?? SIN_FILAS, revisorCliente: revisores[t.id] ?? null, pildoras: pild.get(t.id) ?? null,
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
      .map((m) => ({ id: m.id, name: m.name, color: m.color, puedeLead: puedeSerLeadDiseno(m), puedeEspecialista: puedeSerEspecialistaDiseno(m) }))
      .filter((m) => m.puedeLead || m.puedeEspecialista);
  }

  return { tareas, miembros, manda, marcaColor: client.brand_color, revisor, esDidi, briefs };
}

export type MiTarjetaDiseno = {
  id: string;
  naming_base: string | null;
  client_slug: string | null;
  columna: ColumnaDiseno;
  /** Todos los de la tarea por área (lo pone Mi trabajo con `equipoPorArea`). */
  equipo?: GrupoArea[];
};

/** «Mi trabajo»: las tarjetas de Diseño asignadas a esta persona (sin las de Ready for Hub viejas). */
export async function misTarjetasDiseno(memberId: string): Promise<MiTarjetaDiseno[]> {
  const db = supabaseAdmin();
  const { data: asig } = await db.from("asignaciones_diseno").select("idea_id").eq("member_id", memberId).limit(300);
  const ids = ((asig ?? []) as { idea_id: string }[]).map((a) => a.idea_id);
  if (!ids.length) return [];
  const salida: MiTarjetaDiseno[] = [];
  for (const l of lotes(ids)) {
    const [{ data: base }, { data: ex }] = await Promise.all([
      db.from("board_tasks").select("id, naming_base, client_slug, status, track").in("id", l),
      db.from("ideas").select(EXTRA).in("id", l),
    ]);
    const extras = new Map(((ex ?? []) as Extra[]).map((r) => [r.id, r]));
    for (const t of (base ?? []) as { id: string; naming_base: string | null; client_slug: string | null; status: Task["status"]; track: string }[]) {
      const x = extras.get(t.id);
      if (!x) continue;
      const columna = columnaDiseno({ status: t.status, track: t.track, naming_kind: x.naming_kind, produccion_etapa: x.produccion_etapa, diseno_etapa: x.diseno_etapa });
      if (columna === "hub" && !hubReciente(x.diseno_etapa_at, x.delivered_at)) continue;
      salida.push({ id: t.id, naming_base: t.naming_base, client_slug: t.client_slug, columna });
    }
  }
  return salida;
}
