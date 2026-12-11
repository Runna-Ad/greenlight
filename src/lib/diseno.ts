// Tablero de Diseño (0119, paso 5 del plan del 2026-12-11) — reglas puras. FUENTE ÚNICA para la
// página, las acciones del servidor y la tarjeta (mismo molde que lib/produccion.ts): si cada
// una decidiera por su cuenta, la UI ofrecería un movimiento que el servidor rechaza.
// Sin `server-only`: también la usan el navegador y test-lib.

import { MS_VENTANA_GREENLIT } from "./bundle.ts";
import { esRealParaProduccion } from "./produccion.ts";

export type EtapaDiseno = "masters" | "adaptaciones" | "hub";

export type ColumnaDiseno = "wip" | "greenlit" | EtapaDiseno;

/** Las cinco columnas en orden, con el nombre de Pedro y su acento. */
export const COLUMNAS_DISENO: { id: ColumnaDiseno; label: string; accent: string }[] = [
  { id: "wip", label: "WiP Creativo/Producción", accent: "#64748b" },
  { id: "greenlit", label: "Ideas/Content Greenlit", accent: "#00e676" },
  { id: "masters", label: "Masters in progress", accent: "#de5a5f" },
  { id: "adaptaciones", label: "Greenlit for adaptations", accent: "#de5a5f" },
  { id: "hub", label: "Ready for Hub", accent: "#475569" },
];

const ORDEN: Record<ColumnaDiseno, number> = { wip: 0, greenlit: 1, masters: 2, adaptaciones: 3, hub: 4 };

export const esEtapaDiseno = (x: unknown): x is EtapaDiseno => x === "masters" || x === "adaptaciones" || x === "hub";
export const esColumnaDiseno = (x: unknown): x is ColumnaDiseno => typeof x === "string" && x in ORDEN;

export type IdeaDiseno = {
  status: string;
  track: string | null;
  naming_kind: string | null;
  produccion_etapa: string | null;
  diseno_etapa: EtapaDiseno | null;
};

/**
 * ¿Ya le toca a Diseño? Video Real: cuando Producción lo manda con «Enviar a diseño».
 * Todo lo demás (Normal, imágenes Real, clientes sin divisiones): al llegar a Greenlit.
 * Si Creativo reabre la idea, vuelve a WiP; la etapa guardada se conserva para cuando regrese.
 */
export const listaParaDiseno = (i: Pick<IdeaDiseno, "status" | "track" | "naming_kind" | "produccion_etapa">): boolean =>
  i.status === "delivered" && (!esRealParaProduccion(i.track, i.naming_kind) || i.produccion_etapa === "handover");

/** En qué columna va la tarjeta. */
export function columnaDiseno(i: IdeaDiseno): ColumnaDiseno {
  if (!listaParaDiseno(i)) return "wip";
  return i.diseno_etapa ?? "greenlit";
}

/** En WiP: ¿la trabaja todavía Creativo o ya Producción? (sólo para la etiqueta de la tarjeta). */
export const enProduccion = (i: Pick<IdeaDiseno, "status" | "track" | "naming_kind">): boolean =>
  i.status === "delivered" && esRealParaProduccion(i.track, i.naming_kind);

/** Ready for Hub guarda 7 días (como Greenlit en Creativo y Handover en Producción); después sale.
 *  Cuenta desde lo más reciente entre la llegada a Ready for Hub y el último Greenlit: si Creativo
 *  reabre la idea y la vuelve a aprobar, Diseño la ve otra vez (igual que handoverReciente). */
export const hubReciente = (etapaAt: string | null, deliveredAt: string | null = null, ahora: number = Date.now()): boolean => {
  if (!etapaAt) return true;
  const desde = Math.max(Date.parse(etapaAt), deliveredAt ? Date.parse(deliveredAt) || 0 : 0);
  return ahora - desde <= MS_VENTANA_GREENLIT;
};

/** La etapa que se guarda al dejar la tarjeta en esa columna. */
export const etapaDeColumna = (c: Exclude<ColumnaDiseno, "wip">): EtapaDiseno | null => (c === "greenlit" ? null : c);

type Persona = { role: string | null; rama: string | null };

// admin_jr (0113) es global como admin: ve todo. Lo que no puede hacer lo cierra `soloLectura`.
const esGlobal = (role: string | null): boolean => role === "master" || role === "admin" || role === "admin_jr";

/** ¿Es de la rama Diseño? Admin y master son globales: su rama guardada no cuenta. */
export const esDeDiseno = (p: Persona): boolean => !esGlobal(p.role) && p.rama === "diseno";

/** Producción y Diseño LEEN lo de Creativo pero no lo cambian (0104, 0119). */
export const leeCreativoSinCambiar = (p: Persona): boolean => esDeDiseno(p) || (!esGlobal(p.role) && p.rama === "produccion");

/** ¿Ve el Tablero de Diseño? Admin/master (con el interruptor) y toda la rama Diseño. */
export const veTableroDiseno = (p: Persona): boolean => esGlobal(p.role) || esDeDiseno(p);

/** Lead de Diseño, admin o master: asigna, regresa tarjetas y ve todas. */
export const mandaEnDiseno = (p: Persona): boolean => esGlobal(p.role) || (esDeDiseno(p) && p.role === "lead");

export type MiembroDiseno = { role: string | null; rama: string | null; active?: boolean };

/** ¿Puede ser el LEAD de Diseño de una tarea? Lead de la rama, o admin/master. */
export function puedeSerLeadDiseno(m: MiembroDiseno): boolean {
  if (m.active === false) return false;
  if (m.role === "admin_jr") return false; // sólo lee: nunca lleva una tarea
  return esGlobal(m.role) || (m.role === "lead" && m.rama === "diseno");
}

/** ¿Puede ser ESPECIALISTA de Diseño? Sólo especialistas (creative) de la rama. */
export function puedeSerEspecialistaDiseno(m: MiembroDiseno): boolean {
  if (m.active === false) return false;
  return m.role === "creative" && m.rama === "diseno";
}

/**
 * ¿Puede mover la tarjeta de `desde` a `hacia`? WiP no se mueve (lo decide Creativo/Producción).
 * Hacia adelante: quien manda o el asignado (Pedro: «design can move a task to any column after
 * it»). Hacia atrás: sólo quien manda (Lead de Diseño o admin), como «Regresar» en Producción.
 */
export function puedeMoverDiseno(desde: ColumnaDiseno, hacia: ColumnaDiseno, manda: boolean, asignado: boolean): boolean {
  if (desde === "wip" || hacia === "wip" || desde === hacia) return false;
  return ORDEN[hacia] > ORDEN[desde] ? manda || asignado : manda;
}

/** Las columnas a las que la tarjeta puede ir hoy (para el menú «Mover a» y para soltarla). */
export const destinosDiseno = (desde: ColumnaDiseno, manda: boolean, asignado: boolean): ColumnaDiseno[] =>
  COLUMNAS_DISENO.map((c) => c.id).filter((h) => puedeMoverDiseno(desde, h, manda, asignado));

/** ¿Llegar a esta columna avisa por Slack? 4 → Diseño de la tarea; 5 → admins y Admin Jr. */
export const avisoAlLlegar = (desde: ColumnaDiseno, hacia: ColumnaDiseno): "diseno" | "admins" | null => {
  if (ORDEN[hacia] <= ORDEN[desde]) return null; // regresar no avisa
  if (hacia === "adaptaciones") return "diseno";
  if (hacia === "hub") return "admins";
  return null;
};
