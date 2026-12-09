// Rama Producción, paso 2 (0104) — reglas puras del Tablero de Producción. FUENTE ÚNICA para la
// página, las acciones del servidor y la tarjeta: si cada una decidiera por su cuenta, la UI
// ofrecería un botón que el servidor rechaza (el drift que ya nos mordió con las asignaciones).
// Sin `server-only`: también la usan el navegador y test-lib.

import { MS_VENTANA_GREENLIT } from "./bundle.ts";

export type EtapaProduccion = "plan" | "handover";

export type ColumnaProduccion = "wip" | "greenlit" | "plan" | "filmacion" | "editar" | "handover";

/** Las seis columnas en orden, con su nombre (el de Pedro) y su acento. */
export const COLUMNAS_PRODUCCION: { id: ColumnaProduccion; label: string; accent: string }[] = [
  { id: "wip", label: "WiP Creativo", accent: "#64748b" },
  { id: "greenlit", label: "Ideas Greenlit", accent: "#00e676" },
  { id: "plan", label: "Planes de Rodaje", accent: "#7c5cc4" },
  { id: "filmacion", label: "En Filmación", accent: "#7c5cc4" },
  { id: "editar", label: "Listo para editar", accent: "#7c5cc4" },
  { id: "handover", label: "Handover Arte", accent: "#475569" },
];

/** ¿La idea entra a Producción? Sólo Real (video): ni Normal ni estáticos (Pedro, P1). */
export const esRealParaProduccion = (track: string | null, namingKind: string | null): boolean =>
  track === "real" && namingKind !== "static";

export type IdeaProduccion = {
  status: string;
  produccion_etapa: EtapaProduccion | null;
  filmacion_fecha: string | null; // YYYY-MM-DD
};

/**
 * En qué columna va la tarjeta HOY (YYYY-MM-DD, Ciudad de México). Las columnas de fecha se
 * CALCULAN: el día de la filmación es «En Filmación» y desde el día siguiente «Listo para
 * editar». Si Creativo reabre una idea, vuelve a «WiP Creativo» aunque tenga plan.
 */
export function columnaProduccion(i: IdeaProduccion, hoy: string): ColumnaProduccion {
  if (i.status !== "delivered") return "wip";
  if (i.produccion_etapa === "handover") return "handover";
  if (i.produccion_etapa !== "plan") return "greenlit";
  if (!i.filmacion_fecha || i.filmacion_fecha > hoy) return "plan";
  return i.filmacion_fecha === hoy ? "filmacion" : "editar";
}

/** Handover Arte guarda 7 días (como Greenlit en Creativo); después sale del tablero. Cuenta
 *  desde lo más reciente entre el envío a diseño y el último Greenlit: si Creativo reabre la
 *  idea y la vuelve a aprobar, Producción la ve otra vez aunque el envío viejo ya tenga días. */
export const handoverReciente = (etapaAt: string | null, deliveredAt: string | null = null, ahora: number = Date.now()): boolean => {
  if (!etapaAt) return true;
  const desde = Math.max(Date.parse(etapaAt), deliveredAt ? Date.parse(deliveredAt) || 0 : 0);
  return ahora - desde <= MS_VENTANA_GREENLIT;
};

type Persona = { role: string | null; rama: string | null };

// admin_jr (0113) es global como admin: ve todo. Lo que no puede hacer lo cierra `soloLectura`.
const esGlobal = (role: string | null): boolean => role === "master" || role === "admin" || role === "admin_jr";

/** ¿Es de la rama Producción? Admin y master son globales: su rama guardada no cuenta. */
export const esDeProduccion = (p: Persona): boolean => !esGlobal(p.role) && p.rama === "produccion";

/** ¿Ve el Tablero de Producción? Admin/master (con el interruptor) y toda la rama Producción. */
export const veTableroProduccion = (p: Persona): boolean => esGlobal(p.role) || esDeProduccion(p);

/** ¿Ve el interruptor Creativo | Producción? Sólo admin y master (Pedro, P2). */
export const veInterruptorTableros = (role: string | null): boolean => esGlobal(role);

/** Lead de Producción, admin o master: asigna, mueve hacia atrás y ve todas las tarjetas. */
export const mandaEnProduccion = (p: Persona): boolean => esGlobal(p.role) || (esDeProduccion(p) && p.role === "lead");

export type MiembroProduccion = { role: string | null; rama: string | null; active?: boolean };

/** ¿Puede ser el LEAD de Producción de una tarea? Lead de la rama, o admin/master. */
export function puedeSerLeadProduccion(m: MiembroProduccion): boolean {
  if (m.active === false) return false;
  if (m.role === "admin_jr") return false; // sólo lee: nunca lleva una tarea
  return esGlobal(m.role) || (m.role === "lead" && m.rama === "produccion");
}

/** ¿Puede ser ESPECIALISTA de Producción? Sólo especialistas (creative) de la rama. */
export function puedeSerEspecialistaProduccion(m: MiembroProduccion): boolean {
  if (m.active === false) return false;
  return m.role === "creative" && m.rama === "produccion";
}

export type AccionProduccion = "empezar" | "enviar" | "regresar";

/** Lo que pasa con la etapa en cada acción, según la columna de hoy. null = no se puede. */
export function siguienteEtapa(accion: AccionProduccion, col: ColumnaProduccion): EtapaProduccion | null | undefined {
  if (accion === "empezar") return col === "greenlit" ? "plan" : undefined;
  if (accion === "enviar") return col === "editar" ? "handover" : undefined;
  // Regresar: Handover → plan; cualquier columna del plan → Ideas Greenlit.
  if (col === "handover") return "plan";
  if (col === "plan" || col === "filmacion" || col === "editar") return null;
  return undefined;
}

/**
 * Qué botones ofrece la tarjeta. Empezar el plan y Enviar a diseño: quien manda o el asignado.
 * Regresar una columna: sólo quien manda (Pedro, 2026-12-01).
 */
export function accionesPermitidas(col: ColumnaProduccion, manda: boolean, asignado: boolean): AccionProduccion[] {
  const out: AccionProduccion[] = [];
  if (col === "greenlit" && (manda || asignado)) out.push("empezar");
  if (col === "editar" && (manda || asignado)) out.push("enviar");
  if (manda && siguienteEtapa("regresar", col) !== undefined) out.push("regresar");
  return out;
}

/** ¿Puede poner la fecha y hora de filmación? Quien manda o el asignado, una vez empezado el plan. */
export const puedeFecharFilmacion = (col: ColumnaProduccion, manda: boolean, asignado: boolean): boolean =>
  (col === "plan" || col === "filmacion" || col === "editar") && (manda || asignado);

export const ACCION_LABEL: Record<AccionProduccion, string> = {
  empezar: "Empezar plan de rodaje",
  enviar: "Enviar a diseño",
  regresar: "Regresar",
};

const FECHA = /^\d{4}-\d{2}-\d{2}$/;
const HORA = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Limpia la fecha y hora que manda la tarjeta. Vacío = quitarla. */
export function limpiarFilmacion(
  fecha: string,
  hora: string,
): { ok: true; fecha: string | null; hora: string | null } | { ok: false; error: string } {
  if ((fecha != null && typeof fecha !== "string") || (hora != null && typeof hora !== "string")) {
    return { ok: false, error: "Fecha no válida." };
  }
  const f = (fecha ?? "").trim();
  const h = (hora ?? "").trim().slice(0, 5);
  if (!f) return h ? { ok: false, error: "Pon también el día de la filmación." } : { ok: true, fecha: null, hora: null };
  const d = new Date(`${f}T00:00:00Z`);
  if (!FECHA.test(f) || Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== f) {
    return { ok: false, error: "La fecha de filmación no es válida." };
  }
  if (f < "2020-01-01" || f > "2100-12-31") return { ok: false, error: "La fecha de filmación no es válida." };
  if (h && !HORA.test(h)) return { ok: false, error: "La hora no es válida." };
  return { ok: true, fecha: f, hora: h || null };
}
