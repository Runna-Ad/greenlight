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
