// El BUNDLE: las tareas de un brief, en un orden estable, filtradas por rol.
//
// UNA sola fuente. La página de briefs (los cards) y la página de tarea (las
// flechas ← 2/10 →) llaman a esto mismo; si cada pantalla calculara el bundle
// por su cuenta, las flechas dirían 2/10 y la lista enseñaría 8.
//
// La CARGA (Supabase) vive en bundle-data.ts, no aquí: este archivo sólo tiene
// lógica pura para poder probarse sin base ni `server-only`.

import type { ViewRole } from "@/lib/roles";
import type { AssetStatus } from "@/lib/brand";
import type { Track } from "@/lib/vocab";
import type { FechaTarea, FilaFechas } from "@/lib/fechas-clave";

export type BundleTask = {
  id: string;
  code: string | null;
  status: AssetStatus;
  naming_base: string | null;
  concepto: string | null;
  tipo_asset: string | null;
  duracion: string[] | null;
  marca: string | null;
  plataformas: string[] | null;
  file_count: number;
  track: "real" | "normal";
  member_ids: string[];
  members: { id: string; name: string; color: string }[];
  brief_id: string;
  brief_title: string | null;
  brief_tab: string | null;
  client_slug: string | null;
  /** Cuándo se entregó (Greenlit). null = aún no. Lo expone la vista desde 0058. */
  delivered_at: string | null;
  /** Su paquete dentro del brief (0097). null = sin paquete (brief manual o fila sin «Package Name»).
   *  NO viene de board_tasks (esa vista no se toca, ver 0097): lo pone bundle-data desde `ideas`. */
  paquete_id: string | null;
};

/** Un paquete visto por el equipo en la lista de briefs. El estado de entrega se calcula
 *  con TODAS sus tareas (Real y Normal), aunque el lead sólo vea las de su equipo. */
export type PaqueteEquipo = {
  id: string;
  nombre: string;
  fechaEntrega: string | null;
  /** Día (México) en que se entregó su última tarea; null si falta alguna. */
  entregadoEl: string | null;
  diasAntes: number | null;
  /** Ideas y piezas (nombres de archivo) de todas sus tareas, desglosadas por tipo (conteoPaquete). */
  ideas: number;
  piezas: number;
  lineaIdeas: string;
  lineaPiezas: string;
  /** La carpeta de Google Drive con sus archivos finales (0100). Se pone ya Greenlit. */
  driveUrl: string | null;
  /** Revisor del cliente del paquete (0117), tal cual está guardado; la pantalla lo cruza con
   *  los usuarios activos de la empresa (uno dado de baja cuenta como «sin revisor»). */
  revisorId: string | null;
  /** Tareas vivas del paquete cuyo revisor no es el del paquete (alguien lo cambió en la tarea). */
  tareasOtroRevisor: number;
  /** Fechas clave del paquete (0118): una fila por flujo. Vacío = aún sin fechas clave. */
  fechasClave: FilaFechas[];
  /** Su Entrega en Hub (hubDelPaquete). Con valor, la «Fecha» del paquete se cambia en el pop up. */
  hubClave: string | null;
  /** false = no se pudieron leer sus fechas clave: el servidor no deja cambiar su «Fecha» a mano. */
  fechasOk: boolean;
  /** La siguiente fecha abierta de cada flujo con tareas vivas en el paquete (proximaDelFlujo). */
  proximas: { divisionId: string | null; f: FechaTarea }[];
};

/** La ventana en la que el trabajo ya entregado sigue A LA VISTA antes de vivir sólo
 *  en Entregas. UNA constante: la usan la columna Greenlit del tablero y la lista de
 *  briefs. Si cada pantalla tuviera la suya, un día dirían cosas distintas. */
export const MS_VENTANA_GREENLIT = 7 * 24 * 60 * 60 * 1000;

/** ¿Se entregó hace ≤7 días? (null = nunca entregado → false) */
export function esGreenlitReciente(deliveredAt: string | null | undefined, ahora = Date.now()): boolean {
  return !!deliveredAt && ahora - new Date(deliveredAt).getTime() <= MS_VENTANA_GREENLIT;
}

/**
 * El filtro por rol, como función pura y probada aparte.
 *
 * Especialista → sólo sus tareas asignadas (sin identidad, bundle vacío, no "todo").
 * LEAD → sólo sus track(s) otorgados (grant multi-track) — antes veía AMBOS tracks,
 * inconsistente con el tablero/Evaluación que sí acotan (reap S3). Admin/master → todo.
 * El cliente no llega aquí: la página lo bloquea antes.
 */
export function filtroBundle(
  role: ViewRole,
  soyId: string | null,
  tracks: Track[] | null,
  /** Tareas en in_corrections con cambios del CLIENTE sin resolver (cancha del lead):
   *  el especialista NO las ve — la MISMA exclusión que el tablero y Mi Trabajo. Sin
   *  esto la tarea desaparecía de esas dos superficies y seguía en el bundle, editable.
   *  (reap 2026-09-02, sweep S2) */
  conCambiosDelCliente: ReadonlySet<string> = new Set(),
): (t: Pick<BundleTask, "id" | "status" | "member_ids" | "track">) => boolean {
  if (role === "creative") {
    if (!soyId) return () => false;
    return (t) =>
      t.member_ids.includes(soyId) &&
      !(t.status === "in_corrections" && conCambiosDelCliente.has(t.id));
  }
  if (role === "lead") {
    if (!tracks || !tracks.length) return () => false;
    return (t) => tracks.includes(t.track);
  }
  return () => true; // admin/master: vista global; pm: todo lo de un cliente que lleva (lo revisa la página)
}

/**
 * Código de idea con el NÚMERO como número: A1, A2 … A9, A10 (no A1, A10, A2 como texto).
 * Sin código → al final. Lo usan el card de /briefs, las flechas de la tarea y el portal.
 * (Pedro 2026-12-10: el brief de 17 tareas salía A1, A10…A17, A2…)
 */
export function compararCodigoIdea(a: string | null, b: string | null): number {
  if (a === b) return 0;
  if (a === null) return 1;
  if (b === null) return -1;
  return a.localeCompare(b, "en", { numeric: true, sensitivity: "base" }) || (a < b ? -1 : a > b ? 1 : 0);
}

/**
 * Los paquetes en el orden de entrega: primero el de fecha de entrega más cercana, los
 * que aún no tienen fecha al final, y a igual fecha por nombre. (Pedro 2026-12-10)
 */
export function compararPaquetes(
  x: { nombre: string; fechaEntrega?: string | null },
  y: { nombre: string; fechaEntrega?: string | null },
): number {
  const fx = x.fechaEntrega ?? null;
  const fy = y.fechaEntrega ?? null;
  if (fx !== fy) {
    if (fx === null) return 1;
    if (fy === null) return -1;
    return fx < fy ? -1 : 1;
  }
  return x.nombre.localeCompare(y.nombre);
}

/**
 * El orden del bundle, como comparador ÚNICO.
 * Por código de idea (A1, A2 … A10, B1…) y con desempate por id: sin el desempate,
 * dos tareas sin código harían que las flechas saltaran de orden entre cargas.
 */
export function compararBundle(
  a: Pick<BundleTask, "code" | "id">,
  b: Pick<BundleTask, "code" | "id">,
): number {
  return compararCodigoIdea(a.code, b.code) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
}

export type Bundle = {
  /** El brief con que se abre/nombra el card (el primero de `brief_ids`). */
  brief_id: string;
  /** Las pestañas (filas de `briefs`) que este card junta: Real y Normal del mismo día son
   *  UN brief (Pedro 2026-11-12). Una sola cuando el brief no tiene fecha. */
  brief_ids: string[];
  brief_title: string | null;
  brief_tab: string | null;
  tasks: BundleTask[];
  /**
   * El brief está GREENLIT: todas sus tareas vivas están entregadas. Vale la fecha de
   * la ÚLTIMA entrega (la que cierra el brief) — o null si aún queda trabajo.
   * DERIVADO de las tareas, nunca guardado: si alguien reabre una entregada, el brief
   * deja de estar greenlit solo. (Pedro 2026-09-01)
   */
  greenlitAt: string | null;
  /** Los paquetes que tocan sus tareas (los llena bundle-data; vacío si ninguno). */
  paquetes: PaqueteEquipo[];
  /** «Link a Brief» (0102): el Google Sheet del brief. Lo llena bundle-data con el de
   *  cualquiera de sus pestañas (se guarda igual en todas). */
  briefUrl?: string | null;
};

/**
 * ¿El brief está entregado por completo? Sí cuando tiene AL MENOS una tarea y todas
 * están `delivered` con fecha. La condición de "al menos una" no es un detalle: sin
 * ella un brief vacío cumple "todas entregadas" por vacuidad y desaparecería de la
 * lista recién creado. Devuelve la fecha de la última entrega, o null.
 */
export function greenlitDeBundle(tasks: Pick<BundleTask, "status" | "delivered_at">[]): string | null {
  if (!tasks.length) return null;
  let ultima: string | null = null;
  for (const t of tasks) {
    if (t.status !== "delivered" || !t.delivered_at) return null;
    if (!ultima || t.delivered_at > ultima) ultima = t.delivered_at;
  }
  return ultima;
}

/**
 * ¿Este brief se sigue mostrando en /briefs? Sí mientras tenga trabajo en curso, o si
 * se cerró hace ≤7 días. Los más viejos viven en Entregas (que los agrupa por brief),
 * así que la lista deja de crecer para siempre. MISMA ventana que el tablero.
 */
export function bundleEnCurso(b: Pick<Bundle, "greenlitAt">, ahora = Date.now()): boolean {
  return !b.greenlitAt || esGreenlitReciente(b.greenlitAt, ahora);
}

/** Agrupa las tareas visibles por brief y las ordena (lógica pura, testeable). */
export function agruparBundles(visibles: BundleTask[]): Bundle[] {
  const porBrief = new Map<string, Bundle>();
  for (const t of visibles) {
    let b = porBrief.get(t.brief_id);
    if (!b) {
      b = {
        brief_id: t.brief_id, brief_ids: [t.brief_id], brief_title: t.brief_title, brief_tab: t.brief_tab,
        tasks: [], greenlitAt: null, paquetes: [],
      };
      porBrief.set(t.brief_id, b);
    }
    b.tasks.push(t);
  }
  for (const b of porBrief.values()) {
    b.tasks.sort(compararBundle);
    b.greenlitAt = greenlitDeBundle(b.tasks);
  }

  return [...porBrief.values()].sort(ordenDeBundles);
}

/** Briefs con más tareas primero; empate → por título, y luego por id (estable). */
function ordenDeBundles(a: Bundle, b: Bundle): number {
  return (
    b.tasks.length - a.tasks.length ||
    (a.brief_title ?? "").localeCompare(b.brief_title ?? "") ||
    a.brief_id.localeCompare(b.brief_id)
  );
}

/**
 * Junta en UN card las pestañas del mismo brief: Real y Normal con la misma fecha
 * (`briefs.brief_date`, 0097). La misma regla que el portal (portal-grupos.ts): un brief
 * sin fecha queda solo. El card se nombra por la pestaña Real si la hay (si no, la primera
 * por id), y queda Greenlit sólo cuando TODAS sus tareas visibles lo están.
 */
export function juntarPorFecha(bundles: Bundle[], fechaDe: ReadonlyMap<string, string | null>): Bundle[] {
  const porLlave = new Map<string, Bundle[]>();
  for (const b of bundles) {
    const fecha = fechaDe.get(b.brief_id) ?? null;
    const k = fecha ? `d:${fecha}` : `b:${b.brief_id}`;
    (porLlave.get(k) ?? porLlave.set(k, []).get(k)!).push(b);
  }
  const out: Bundle[] = [];
  for (const grupo of porLlave.values()) {
    if (grupo.length === 1) { out.push(grupo[0]); continue; }
    const esReal = (b: Bundle) => b.tasks.some((t) => t.track === "real");
    grupo.sort((a, b) => Number(esReal(b)) - Number(esReal(a)) || a.brief_id.localeCompare(b.brief_id));
    const tasks = grupo.flatMap((b) => b.tasks).sort(compararBundle);
    out.push({
      brief_id: grupo[0].brief_id,
      brief_ids: grupo.flatMap((b) => b.brief_ids),
      brief_title: grupo[0].brief_title,
      brief_tab: null, // varias pestañas: el card dice "Real N · Normal M"
      tasks,
      greenlitAt: greenlitDeBundle(tasks),
      paquetes: [],
    });
  }
  return out.sort(ordenDeBundles);
}

/** Cuántas tareas de cada pestaña trae el card: "Real 9 · Normal 3". */
export function desgloseDeBundle(tasks: Pick<BundleTask, "track">[]): string {
  const real = tasks.filter((t) => t.track === "real").length;
  const normal = tasks.length - real;
  return [real && `Real ${real}`, normal && `Normal ${normal}`].filter(Boolean).join(" · ");
}

/**
 * El orden en que el card ENSEÑA las tareas (por paquete, "Sin paquete" al final) y,
 * por eso mismo, el de las flechas ← n/N → de la tarea: si cada uno tuviera el suyo, el
 * card diría 4/12 y la tarea 7/12.
 */
export function ordenDeTarjeta<T extends { paquete_id: string | null }>(
  tasks: T[],
  paquetes: { id: string; nombre: string; fechaEntrega?: string | null }[],
): T[] {
  return gruposPorPaquete(tasks, paquetes).flatMap((g) => g.tasks);
}

/** Las columnas que la vista board_tasks expone para un bundle. */
export const BUNDLE_SELECT =
  "id, code, status, naming_base, concepto, tipo_asset, duracion, marca, plataformas, file_count, track, member_ids, members, brief_id, brief_title, brief_tab, client_slug, delivered_at";

/**
 * Las tareas de un bundle agrupadas por paquete, en el orden en que se muestran: paquetes
 * por fecha de entrega y luego nombre (compararPaquetes), y "Sin paquete" al final. Cada
 * grupo conserva el orden del bundle (A1, A2 … por número).
 */
export function gruposPorPaquete<T extends { paquete_id: string | null }>(
  tasks: T[],
  paquetes: { id: string; nombre: string; fechaEntrega?: string | null }[],
): { paqueteId: string | null; tasks: T[] }[] {
  const porId = new Map(paquetes.map((p) => [p.id, p]));
  const grupos = new Map<string | null, T[]>();
  for (const t of tasks) {
    const k = t.paquete_id && porId.has(t.paquete_id) ? t.paquete_id : null;
    (grupos.get(k) ?? grupos.set(k, []).get(k)!).push(t);
  }
  return [...grupos.entries()]
    .sort(([a], [b]) => (a === null ? 1 : b === null ? -1 : compararPaquetes(porId.get(a)!, porId.get(b)!)))
    .map(([paqueteId, ts]) => ({ paqueteId, tasks: ts }));
}

/** Dónde está esta tarea dentro de su bundle — alimenta las flechas ← n/N →. */
export function posicionEnBundle(tasks: BundleTask[], ideaId: string) {
  const i = tasks.findIndex((t) => t.id === ideaId);
  return {
    // -1 = la tarea abierta no está en el bundle filtrado (p. ej. un
    // especialista abrió por URL una tarea ajena): se enseña "— / n" y las
    // flechas se apagan. No se cae ni se cambia el filtro en silencio.
    indice: i,
    total: tasks.length,
    anterior: i > 0 ? tasks[i - 1] : null,
    siguiente: i >= 0 && i < tasks.length - 1 ? tasks[i + 1] : null,
  };
}
