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
  return nombre.normalize("NFC").trim().replace(EXTENSIONES, "").trim().toUpperCase();
}

/** Sólo extensiones de archivos de medios/diseño: «Spot_v1.10» NO pierde su «.10». */
const EXTENSIONES = /\.(png|jpe?g|gif|webp|heic|tiff?|psd|psb|ai|pdf|svg|mp4|mov|m4v|avi|webm|mxf|wav|mp3|aac|aep|prproj|zip)$/i;

// ── Estado de una pieza en Frame.io ──────────────────────────────────────────────────────────

/** El valor de un campo de Frame.io tal como lo guardamos: texto de la opción, varias opciones
 *  (select_multi), o sí/no (switch). */
export type ValorCampo = string | string[] | boolean | null;

/** Para enseñar un valor (las opciones múltiples unidas con « · »). */
export const textoValor = (v: ValorCampo): string =>
  v === true ? "Sí" : v === false ? "No" : Array.isArray(v) ? v.join(" · ") : v ?? "—";

/** Los campos de una pieza, por NOMBRE del campo en Frame.io («Fase del Proyecto»…). */
export type CamposPieza = Record<string, ValorCampo>;

/** Un renglón de `GET /v4/accounts/{a}/files/{f}/metadata` (sólo lo que usamos). */
export type MetadatoFrameio = { field_definition_name?: unknown; field_type?: unknown; value?: unknown };

/** Los tipos de campo que guardamos: los que el equipo usa para decir en qué va una pieza. */
const TIPOS_GUARDADOS = new Set(["select", "select_multi", "toggle", "text"]);

/**
 * La respuesta de metadata → { nombre del campo: valor }. Select = el texto de la opción
 * (select_multi: la lista de opciones); toggle = sí/no; texto = el texto. Lo demás (fechas,
 * números, usuarios) no decide nada y no se guarda.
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
      const lista = opciones.slice(0, 20).map((o) => o.slice(0, 120));
      out[nombre] = !lista.length ? null : tipo === "select_multi" ? lista : lista[0];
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

const igualTexto = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** Un switch compara sí/no; una lista compara texto (en una de varias opciones, basta una). */
const mismoValor = (a: ValorCampo, b: string | boolean): boolean => {
  if (typeof b === "boolean") return a === b;
  if (Array.isArray(a)) return a.some((x) => igualTexto(x, b));
  return typeof a === "string" && igualTexto(a, b);
};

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

// ── Etiquetas en la tarjeta (Pedro, captura del tablero 2026-12-15) ─────────────────────────

/**
 * Una etiqueta del cliente: cuando el campo `campo` tiene `valor`, la tarjeta de Diseño enseña
 * `etiqueta` («Interno», «Cliente») y, junto, el valor del campo `estado` («Status», «VoBo de
 * DiDi»). Se guardan en la MISMA lista que las reglas de columna (no llevan `columna`): así los
 * nombres de campos y valores siguen siendo ajustes del cliente, sin cambiar la base.
 */
export type EtiquetaFrameio = { campo: string; valor: string | boolean; etiqueta: string; estado: string | null };

/** Las etiquetas guardadas (las entradas con `etiqueta`) → sólo las bien formadas, en su orden. */
export function etiquetasValidas(x: unknown): EtiquetaFrameio[] {
  if (!Array.isArray(x)) return [];
  return x.flatMap((r): EtiquetaFrameio[] => {
    if (!r || typeof r !== "object") return [];
    const { campo, valor, etiqueta, estado } = r as Record<string, unknown>;
    if (typeof campo !== "string" || !campo.trim() || campo.length > 120) return [];
    if (typeof valor !== "boolean" && (typeof valor !== "string" || !valor.trim() || valor.length > 200)) return [];
    if (typeof etiqueta !== "string" || !etiqueta.trim() || etiqueta.trim().length > 30) return [];
    if (estado !== null && estado !== undefined && (typeof estado !== "string" || estado.length > 120)) return [];
    const est = typeof estado === "string" && estado.trim() ? estado.trim() : null;
    return [{ campo: campo.trim(), valor: typeof valor === "string" ? valor.trim() : valor, etiqueta: etiqueta.trim(), estado: est }];
  }).slice(0, 20);
}

export type PildorasTarea = { etiqueta: string; estados: string[] };

/**
 * Las píldoras de una TAREA a partir de sus piezas. Cada pieza toma la PRIMERA etiqueta que
 * cumple; la tarea enseña la más avanzada (la de más abajo en la lista, igual que «cualquier
 * pieza mueve la tarjeta»). Junto, los valores distintos del campo de estado de las piezas que
 * están en esa etiqueta (máx. 3). null = ninguna pieza tiene etiqueta.
 */
export function pildorasDeTarea(piezas: CamposPieza[], etiquetas: EtiquetaFrameio[]): PildorasTarea | null {
  let mejor = -1;
  const porPieza = piezas.map((c) => etiquetas.findIndex((e) => e.campo in c && mismoValor(c[e.campo], e.valor)));
  for (const i of porPieza) if (i > mejor) mejor = i;
  if (mejor < 0) return null;
  const e = etiquetas[mejor];
  const estados: string[] = [];
  if (e.estado) {
    piezas.forEach((c, k) => {
      if (porPieza[k] !== mejor) return;
      const v = c[e.estado!];
      if (v === null || v === undefined) return;
      const t = textoValor(v);
      if (t && !estados.includes(t)) estados.push(t);
    });
  }
  return { etiqueta: e.etiqueta, estados: estados.slice(0, 3) };
}

/**
 * Lo que dice la pantalla al regresar del login de Adobe. La liga de regreso sólo lleva el CÓDIGO
 * (?frameio=…): un texto libre en la liga dejaría a cualquiera mandar una liga de Greenlight con
 * un mensaje falso (revisión de seguridad 2026-12-14).
 */
export const MENSAJES_FRAMEIO: Record<string, { ok: boolean; texto: string }> = {
  ok: { ok: true, texto: "Frame.io conectado. Greenlight ya lo está leyendo." },
  "ok-sin-avisos": { ok: true, texto: "Frame.io conectado. Desde esta prueba no llegan avisos al momento: usa «Revisar ahora» (en vivo llegan solos)." },
  cancelado: { ok: false, texto: "Se canceló el login de Adobe. No se conectó nada." },
  liga: { ok: false, texto: "Liga de regreso inválida. Vuelve a dar Conectar." },
  config: { ok: false, texto: "Falta configurar Frame.io en Vercel." },
  sesion: { ok: false, texto: "Inicia sesión como admin para conectar Frame.io." },
  vencido: { ok: false, texto: "Este intento ya se usó o venció (10 min). Vuelve a dar Conectar." },
  dominio: { ok: false, texto: "El regreso no coincide con el dominio de inicio." },
  adobe: { ok: false, texto: "Adobe no aceptó el login. Vuelve a intentar." },
  "cuenta-leer": { ok: false, texto: "Frame.io no dejó leer la cuenta de ese login." },
  "varias-cuentas": { ok: false, texto: "Ese login ve varias cuentas de Frame.io; entra con la cuenta del cliente." },
  "sin-cuenta": { ok: false, texto: "Ese login no tiene ninguna cuenta de Frame.io." },
  "otro-cliente": { ok: false, texto: "Esa cuenta de Frame.io ya está conectada a otro cliente." },
  "otra-cuenta": { ok: false, texto: "Este cliente ya tiene otra cuenta de Frame.io. Desconéctala primero." },
  guardar: { ok: false, texto: "No se pudo guardar la conexión." },
  avisos: { ok: false, texto: "Conectado, pero Frame.io no aceptó los avisos. La revisión de cada hora lo vuelve a intentar." },
  error: { ok: false, texto: "No se pudo conectar. Intenta otra vez." },
};
