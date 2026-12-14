// El link de Frame.io de una tarea (Pedro 2026-11-19): reusa la columna `ideas.entrega_url`,
// que nadie llenaba. Sólo lo ve el equipo. Puro, sin BD, para probarlo en test-lib.
//
// Paso 6 (2026-12-14): además, las reglas puras de la conexión con Frame.io — cómo se enlaza un
// archivo de Frame.io con una pieza de Greenlight y a qué columna de Diseño manda su estado.
// Una sola fuente para el webhook, la revisión de cada hora y la pantalla de ajustes.

import type { ColumnaDiseno, EtapaDiseno } from "./diseno.ts";

/** ¿El link es de Frame.io? (frame.io, cualquier subdominio, o el corto f.io). */
export function esLinkFrameio(raw: string): boolean {
  try {
    const host = new URL(raw.trim()).hostname.toLowerCase();
    return host === "frame.io" || host.endsWith(".frame.io") || host === "f.io";
  } catch {
    return false;
  }
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Lo que dice un link pegado en la tarea. `corto` (f.io) y `share` se resuelven con la API. */
export type LinkFrameio =
  | { tipo: "archivo"; proyectoId: string; id: string }
  | { tipo: "carpeta"; proyectoId: string; id: string }
  | { tipo: "proyecto"; proyectoId: string }
  | { tipo: "share"; id: string }
  | { tipo: "corto"; codigo: string };

/**
 * Lee un link de Frame.io (visto en next.frame.io el 2026-12-14):
 *  /project/<proyecto>                → el proyecto entero
 *  /project/<proyecto>/<carpeta>      → una carpeta (en DiDi, una por paquete)
 *  /project/<proyecto>/view/<id>      → un archivo (o su pila de versiones)
 *  /share/<id>/…                      → un link para compartir
 *  f.io/<código>                      → link corto
 * null si no es de Frame.io o no se entiende.
 */
export function leerLinkFrameio(raw: string): LinkFrameio | null {
  if (!esLinkFrameio(raw)) return null;
  const u = new URL(raw.trim());
  const partes = u.pathname.split("/").filter(Boolean);
  if (u.hostname.toLowerCase() === "f.io") {
    return partes.length === 1 && /^[A-Za-z0-9_-]{3,64}$/.test(partes[0]) ? { tipo: "corto", codigo: partes[0] } : null;
  }
  if (partes[0] === "share" && partes[1] && UUID.test(partes[1])) return { tipo: "share", id: partes[1].toLowerCase() };
  if (partes[0] !== "project" || !partes[1] || !UUID.test(partes[1])) return null;
  const proyectoId = partes[1].toLowerCase();
  if (partes.length === 2) return { tipo: "proyecto", proyectoId };
  if (partes[2] === "view" && partes[3] && UUID.test(partes[3])) return { tipo: "archivo", proyectoId, id: partes[3].toLowerCase() };
  if (UUID.test(partes[2])) return { tipo: "carpeta", proyectoId, id: partes[2].toLowerCase() };
  return null;
}

/**
 * La clave para comparar el nombre de un archivo de Frame.io con el de una pieza de Greenlight
 * (decisión de Pedro 2026-12-14: «nombres + caja de link»): sin mayúsculas/minúsculas, sin la
 * extensión y sin espacios a los lados. `CMX_4x5_…_RN.png` = `CMX_4X5_…_RN`.
 */
export function claveNombre(nombre: string): string {
  return nombre.trim().replace(/\.[A-Za-z0-9]{2,5}$/, "").toUpperCase();
}

// ── Estado de una pieza en Frame.io ──────────────────────────────────────────────────────────

/** El valor de un campo de Frame.io tal como lo guardamos: texto de la opción o sí/no (switch). */
export type ValorCampo = string | boolean | null;

/** Los campos de una pieza, por NOMBRE del campo en Frame.io («Fase del Proyecto»…). */
export type CamposPieza = Record<string, ValorCampo>;

/** Un renglón de `GET /v4/accounts/{a}/files/{f}/metadata` (sólo lo que usamos). */
export type MetadatoFrameio = { field_definition_name?: unknown; field_type?: unknown; value?: unknown };

/** Los tipos de campo que guardamos: los que el equipo usa para decir en qué va una pieza. */
const TIPOS_GUARDADOS = new Set(["select", "select_multi", "toggle", "text"]);

/**
 * La respuesta de metadata → { nombre del campo: valor }. Select = el texto de la opción
 * (select_multi: las opciones unidas con « · »); toggle = sí/no; texto = el texto. Lo demás
 * (fechas, números, usuarios) no decide nada y no se guarda.
 */
export function camposDeMetadata(metadata: unknown): CamposPieza {
  const out: CamposPieza = {};
  if (!Array.isArray(metadata)) return out;
  for (const m of metadata as MetadatoFrameio[]) {
    const nombre = typeof m?.field_definition_name === "string" ? m.field_definition_name.trim() : "";
    const tipo = typeof m?.field_type === "string" ? m.field_type : "";
    if (!nombre || !TIPOS_GUARDADOS.has(tipo)) continue;
    const v = m.value;
    if (tipo === "toggle") out[nombre] = v === true;
    else if (tipo === "text") out[nombre] = typeof v === "string" && v.trim() ? v.trim().slice(0, 200) : null;
    else {
      const opciones = (Array.isArray(v) ? v : v ? [v] : [])
        .map((o) => (o && typeof o === "object" && typeof (o as { display_name?: unknown }).display_name === "string" ? (o as { display_name: string }).display_name.trim() : ""))
        .filter(Boolean);
      out[nombre] = opciones.length ? opciones.join(" · ").slice(0, 200) : null;
    }
  }
  return out;
}

/**
 * Una regla del cliente: cuando el campo `campo` tiene `valor`, la tarjeta va a `columna`.
 * Para un switch, `valor` es true/false. Se guarda en los ajustes de cada cliente: los nombres de
 * campos y valores son del cliente, no de Greenlight (regla multi-cliente del 2026-12-07).
 */
export type ReglaFrameio = { campo: string; valor: string | boolean; columna: EtapaDiseno };

const ORDEN_ETAPA: Record<EtapaDiseno, number> = { masters: 1, adaptaciones: 2, hub: 3 };

/** Las reglas guardadas en la conexión (jsonb) → sólo las que están bien formadas. */
export function reglasValidas(x: unknown): ReglaFrameio[] {
  if (!Array.isArray(x)) return [];
  return x.flatMap((r): ReglaFrameio[] => {
    if (!r || typeof r !== "object") return [];
    const { campo, valor, columna } = r as Record<string, unknown>;
    if (typeof campo !== "string" || !campo.trim() || campo.length > 120) return [];
    if (typeof valor !== "boolean" && (typeof valor !== "string" || !valor.trim() || valor.length > 200)) return [];
    if (columna !== "masters" && columna !== "adaptaciones" && columna !== "hub") return [];
    return [{ campo: campo.trim(), valor: typeof valor === "string" ? valor.trim() : valor, columna }];
  }).slice(0, 50);
}

const mismoValor = (a: ValorCampo, b: string | boolean): boolean =>
  typeof b === "boolean" ? a === b : typeof a === "string" && a.trim().toLowerCase() === b.trim().toLowerCase();

/** La columna a la que manda UNA pieza (la más avanzada de las reglas que cumple), o null. */
export function columnaDePieza(campos: CamposPieza, reglas: ReglaFrameio[]): EtapaDiseno | null {
  let mejor: EtapaDiseno | null = null;
  for (const r of reglas) {
    if (!(r.campo in campos) || !mismoValor(campos[r.campo], r.valor)) continue;
    if (!mejor || ORDEN_ETAPA[r.columna] > ORDEN_ETAPA[mejor]) mejor = r.columna;
  }
  return mejor;
}

/**
 * La columna de la TAREA (Pedro 2026-12-14, P2: «cuando cualquier pieza llega»): la más avanzada
 * que pida alguna de sus piezas. null = ninguna pieza cumple ninguna regla → Frame.io no mueve.
 */
export function columnaDeTarea(piezas: CamposPieza[], reglas: ReglaFrameio[]): EtapaDiseno | null {
  let mejor: EtapaDiseno | null = null;
  for (const p of piezas) {
    const c = columnaDePieza(p, reglas);
    if (c && (!mejor || ORDEN_ETAPA[c] > ORDEN_ETAPA[mejor])) mejor = c;
  }
  return mejor;
}

/**
 * ¿Frame.io mueve la tarjeta? Sólo cuando un campo CAMBIÓ (Pedro P3: en los dos sentidos, pero
 * un «Mover a» a mano no se deshace solo por volver a leer un valor que no cambió):
 *  - antes y después = columnas que pedía la tarea ANTES y DESPUÉS del cambio;
 *  - si no cambió lo que pide, no se mueve (aunque la tarjeta esté en otra columna);
 *  - nunca mueve una tarjeta que sigue en WiP (Creativo o Producción la tienen).
 */
export function movimientoPorCambio(
  actual: ColumnaDiseno,
  antes: EtapaDiseno | null,
  despues: EtapaDiseno | null,
): EtapaDiseno | null {
  if (actual === "wip") return null;
  if (despues === antes || despues === null) return null;
  return despues === actual ? null : despues;
}
