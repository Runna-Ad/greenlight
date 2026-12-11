// Fechas clave por paquete y por flujo (0118, Pedro 2026-12-11) — reglas puras, sin base de datos.
// Sin `server-only`: las usan el pop up (navegador), la acción y test-lib.
//
// Un FLUJO es una división del cliente (DiDi: Real y Normal). Un cliente sin divisiones tiene un
// solo flujo (id null). Cada paquete guarda una fila de cinco fechas por flujo; cada tarea lee la
// fila de su paquete y su división. La «Entrega en Hub» del paquete la calcula la base (0118).

export const CAMPOS_FECHA = [
  { key: "guiones", label: "Entrega de guiones" },
  { key: "handover", label: "Handover a diseño" },
  { key: "masters", label: "Entrega de Masters" },
  { key: "adaptaciones", label: "Entrega Adaptaciones" },
  { key: "hub", label: "Entrega en Hub" },
] as const;

export type CampoFecha = (typeof CAMPOS_FECHA)[number]["key"];
export type Fechas = Record<CampoFecha, string | null>;

/** Una fila guardada: las cinco fechas de un flujo en un paquete. */
export type FilaFechas = Fechas & { divisionId: string | null; aMano: boolean };

/** Un flujo del cliente, como lo pinta el pop up. */
export type Flujo = { id: string | null; nombre: string };

/** Lo que manda el pop up por flujo: sólo las fechas que se mandan se cambian. */
export type FilaEnvio = { division_id: string | null; campos: Partial<Fechas> };

/** Valor del pop up por flujo y fecha: una fecha, vacío, o «varía» (los paquetes no coinciden). */
export type Valor = { v: string; varia: boolean };

export const VACIAS: Fechas = { guiones: null, handover: null, masters: null, adaptaciones: null, hub: null };

/** Los flujos del pop up: las divisiones activas del cliente en su orden; sin divisiones, uno solo. */
export function flujosDe(divisiones: { id: string; nombre: string; activa: boolean }[]): Flujo[] {
  const activas = divisiones.filter((d) => d.activa);
  return activas.length ? activas.map((d) => ({ id: d.id, nombre: d.nombre })) : [{ id: null, nombre: "" }];
}

/** Encabezado de la columna: «Flujo Real», o «Fechas» si el cliente no tiene divisiones. */
export const tituloFlujo = (f: Flujo) => (f.id ? `Flujo ${f.nombre}` : "Fechas");

/** Una fecha YYYY-MM-DD real entre 2020 y 2100 (el navegador manda 0002-… mientras se teclea el año). */
export function fechaClaveValida(s: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s && s >= "2020-01-01" && s <= "2100-12-31";
}

const llave = (div: string | null) => div ?? "";

/**
 * Lo que el pop up enseña al abrir, para cada flujo y fecha: el valor si todos los paquetes
 * coinciden (un paquete sin fila cuenta como vacío), o «varía» si no.
 */
export function valoresIniciales(flujos: Flujo[], porPaquete: FilaFechas[][]): Record<string, Record<CampoFecha, Valor>> {
  const out: Record<string, Record<CampoFecha, Valor>> = {};
  for (const f of flujos) {
    const fila = {} as Record<CampoFecha, Valor>;
    for (const { key } of CAMPOS_FECHA) {
      const vals = porPaquete.map((filas) => filas.find((x) => x.divisionId === f.id)?.[key] ?? null);
      const distintos = new Set(vals);
      fila[key] = distintos.size <= 1 ? { v: vals[0] ?? "", varia: false } : { v: "", varia: true };
    }
    out[llave(f.id)] = fila;
  }
  return out;
}

/**
 * Lo que se manda al guardar: cada fecha del pop up, salvo las que «varían» y nadie tocó (esas se
 * quedan como están en cada paquete). Vacío = quitar la fecha. Error si alguna fecha no es válida.
 */
export function filasParaGuardar(
  flujos: Flujo[],
  valores: Record<string, Record<CampoFecha, Valor>>,
  tocados: Set<string>,
): { ok: true; filas: FilaEnvio[] } | { ok: false; error: string } {
  const filas: FilaEnvio[] = [];
  for (const f of flujos) {
    const campos: Partial<Fechas> = {};
    for (const { key, label } of CAMPOS_FECHA) {
      const val = valores[llave(f.id)]?.[key];
      if (!val) continue;
      const tocado = tocados.has(`${llave(f.id)}:${key}`);
      if (val.varia && !tocado) continue;
      if (val.v && !fechaClaveValida(val.v)) return { ok: false, error: `«${label}» (${tituloFlujo(f)}) no es una fecha válida.` };
      campos[key] = val.v || null;
    }
    if (Object.keys(campos).length) filas.push({ division_id: f.id, campos });
  }
  return { ok: true, filas };
}

/** Clave de «tocado» de una fecha de un flujo (la usa el pop up). */
export const claveTocado = (div: string | null, key: CampoFecha) => `${llave(div)}:${key}`;

/** Revisa lo que llega del navegador a la acción: divisiones como texto/null y fechas válidas o null. */
export function limpiarFilas(entrada: unknown): FilaEnvio[] | null {
  if (!Array.isArray(entrada) || entrada.length > 20) return null;
  const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const out: FilaEnvio[] = [];
  for (const e of entrada) {
    if (!e || typeof e !== "object") return null;
    const { division_id, campos } = e as { division_id?: unknown; campos?: unknown };
    if (division_id !== null && (typeof division_id !== "string" || !UUID.test(division_id))) return null;
    if (!campos || typeof campos !== "object") return null;
    const limpio: Partial<Fechas> = {};
    for (const { key } of CAMPOS_FECHA) {
      if (!(key in (campos as object))) continue;
      const v = (campos as Record<string, unknown>)[key];
      if (v === null) limpio[key] = null;
      else if (typeof v === "string" && fechaClaveValida(v)) limpio[key] = v;
      else return null;
    }
    out.push({ division_id, campos: limpio });
  }
  return out;
}

/** ¿Algún paquete tiene fechas propias (editadas desde «Ver fechas clave»)? */
export const paquetesAMano = (porPaquete: FilaFechas[][]) => porPaquete.filter((filas) => filas.some((f) => f.aMano)).length;

/** ¿El paquete ya tiene alguna fecha clave? Entonces su «Fecha» es la Entrega en Hub y se edita en el pop up. */
export const tieneFechasClave = (filas: FilaFechas[]) => filas.some((f) => CAMPOS_FECHA.some(({ key }) => !!f[key]));

/**
 * La Entrega en Hub del paquete, con LA MISMA regla que la base (0118, _hub_de_paquete): la más
 * tardía entre los flujos que tienen tareas vivas en el paquete. null = la «Fecha» del paquete
 * sigue siendo a mano (p. ej. sólo se puso Hub en Real y el paquete sólo tiene tareas Normal).
 */
export function hubDelPaquete(filas: FilaFechas[], divisionesVivas: (string | null)[]): string | null {
  const vivas = new Set(divisionesVivas);
  let max: string | null = null;
  for (const f of filas) if (f.hub && vivas.has(f.divisionId) && (!max || f.hub > max)) max = f.hub;
  return max;
}

// ── Dónde se VEN las fechas (Pedro 2026-12-11, opción 1): etiquetas con cuenta regresiva ──

/** Nombre corto para las tarjetas («Handover · en 3 días»). */
export const CORTO: Record<CampoFecha, string> = {
  guiones: "Guiones",
  handover: "Handover",
  masters: "Masters",
  adaptaciones: "Adaptaciones",
  hub: "Hub",
};
export const LARGO = Object.fromEntries(CAMPOS_FECHA.map((c) => [c.key, c.label])) as Record<CampoFecha, string>;

/** Una fecha clave de UNA tarea (la de su paquete y su flujo) y si su etapa sigue abierta. */
export type FechaTarea = { campo: CampoFecha; fecha: string; pendiente: boolean };

/** Lo que hace falta de la tarea para saber en qué etapa va. */
export type EtapaTarea = {
  status: string;
  track: string | null;
  namingKind: string | null;
  produccionEtapa: string | null;
  /** Columna guardada en el Tablero de Diseño (0119): null = todavía no llega a Masters. */
  disenoEtapa?: string | null;
};

/**
 * ¿La etapa de esa fecha sigue abierta para la tarea? Sólo mientras está abierta cuenta hacia
 * atrás (y se pone roja si se pasa): un guion entregado a tiempo no se pone rojo después.
 * - Guiones: mientras la tarea está «Por hacer» o «En progreso».
 * - Handover: video Real hasta «Enviar a diseño» en Producción; lo demás hasta Greenlit.
 * - Masters, Adaptaciones, Hub: con su señal en el Tablero de Diseño (0119). Masters se cierra al
 *   llegar a «Greenlit for adaptations»; Adaptaciones y Hub, al llegar a «Ready for Hub».
 */
export function etapaAbierta(campo: CampoFecha, t: EtapaTarea): boolean {
  if (campo === "guiones") return t.status === "todo" || t.status === "in_progress";
  if (campo === "handover") {
    const realVideo = t.track === "real" && t.namingKind !== "static";
    return realVideo ? t.produccionEtapa !== "handover" : t.status !== "delivered";
  }
  const d = t.disenoEtapa ?? null;
  if (campo === "masters") return d !== "adaptaciones" && d !== "hub";
  return d !== "hub";
}

/** Las fechas puestas de la tarea, en orden, con su etapa abierta o cerrada. */
export function fechasDeTarea(fila: Fechas | null | undefined, t: EtapaTarea): FechaTarea[] {
  if (!fila) return [];
  return CAMPOS_FECHA.flatMap(({ key }) => (fila[key] ? [{ campo: key, fecha: fila[key]!, pendiente: etapaAbierta(key, t) }] : []));
}

/** La siguiente fecha con su etapa abierta (en el orden del flujo), opcionalmente sólo de `campos`. */
export function proximaFecha(fs: FechaTarea[], campos?: readonly CampoFecha[]): FechaTarea | null {
  return fs.find((f) => f.pendiente && (!campos || campos.includes(f.campo))) ?? null;
}

/** Qué fechas enseña cada tablero (captura 3 de Pedro; Diseño, paso 5). */
export function camposDelTablero(tablero: "creativo" | "produccion" | "diseno", track: string | null): readonly CampoFecha[] {
  if (tablero === "diseno") return ["masters", "adaptaciones", "hub"];
  if (tablero === "produccion") return ["handover"];
  return track === "real" ? ["guiones"] : ["guiones", "handover"];
}

export type TonoCuenta = "ok" | "pronto" | "tarde";

/** Días que faltan de `hoy` a `fecha` (YYYY-MM-DD): negativo = ya pasó. */
export function diasHasta(fecha: string, hoy: string): number {
  return Math.round((Date.parse(`${fecha}T00:00:00Z`) - Date.parse(`${hoy}T00:00:00Z`)) / 86_400_000);
}

/** «en 5 días» (gris), «hoy» / «mañana» / «en 2 días» (ámbar), «3 días tarde» (rojo). */
export function cuentaRegresiva(fecha: string, hoy: string): { dias: number; texto: string; tono: TonoCuenta } {
  const dias = diasHasta(fecha, hoy);
  if (dias < 0) return { dias, texto: dias === -1 ? "1 día tarde" : `${-dias} días tarde`, tono: "tarde" };
  if (dias === 0) return { dias, texto: "hoy", tono: "pronto" };
  if (dias === 1) return { dias, texto: "mañana", tono: "pronto" };
  return { dias, texto: `en ${dias} días`, tono: dias <= 2 ? "pronto" : "ok" };
}

/** 2026-12-18 → «18 dic», sin correr el día por la zona horaria. */
export function fechaCorta(s: string): string {
  return new Date(`${s}T12:00:00Z`).toLocaleDateString("es-MX", { day: "numeric", month: "short", timeZone: "UTC" }).replace(".", "");
}

/**
 * La siguiente fecha de UN flujo en un paquete (para el card del brief): la primera, en el orden
 * del flujo, cuya etapa sigue abierta en al menos una de sus tareas vivas (manda la más atrasada).
 */
export function proximaDelFlujo(fila: Fechas | null | undefined, tareas: EtapaTarea[]): FechaTarea | null {
  if (!fila || !tareas.length) return null;
  for (const { key } of CAMPOS_FECHA) {
    if (fila[key] && tareas.some((t) => etapaAbierta(key, t))) return { campo: key, fecha: fila[key]!, pendiente: true };
  }
  return null;
}
