// Fechas clave por paquete y por flujo (0118, Pedro 2026-12-11) — reglas puras, sin base de datos.
// Sin `server-only`: las usan el pop up (navegador), la acción y test-lib.
//
// Un FLUJO es una división del cliente (DiDi: Real y Normal). Un cliente sin divisiones tiene un
// solo flujo (id null). Cada paquete guarda una fila de fechas por flujo; cada tarea lee la fila de
// su paquete y su división. La «Entrega en Hub» del paquete la calcula la base (0118).
//
// Handover (F4, Pedro 2026-12-20, opción 1): en Real hay dos, «de UGC» y «de in-house», y cada
// tarea usa la suya según su formato. En los demás flujos hay uno solo, «Handover a diseño». El de
// UGC y el único se guardan en la misma columna (`handover`): sólo cambia el letrero.

export const CAMPOS_FECHA = [
  { key: "guiones", label: "Entrega de guiones" },
  { key: "handover", label: "Handover a diseño" },
  { key: "handover_inhouse", label: "Handover de in-house a diseño" },
  { key: "revision", label: "Revisión de cliente" },
  { key: "masters", label: "Entrega de Masters" },
  { key: "adaptaciones", label: "Entrega Adaptaciones" },
  { key: "hub", label: "Entrega en Hub" },
] as const;

export type CampoFecha = (typeof CAMPOS_FECHA)[number]["key"];
/** Todo lo que se guarda por flujo: las fechas y la hora (opcional) de la Revisión de cliente. */
export type LlaveFecha = CampoFecha | "revision_hora";
export type Fechas = Record<LlaveFecha, string | null>;

const LLAVES: readonly LlaveFecha[] = CAMPOS_FECHA.flatMap(({ key }): LlaveFecha[] => (key === "revision" ? ["revision", "revision_hora"] : [key]));

/** Las columnas de `fechas_clave` que se leen para armar `Fechas` (los dos loaders). */
export const COLUMNAS_FECHAS = "guiones, handover, handover_inhouse, revision, revision_hora, masters, adaptaciones, hub";

/** Una fila de la base como `Fechas`: Postgres contesta la hora con segundos («17:00:00»). */
export const aFechas = (f: Fechas): Fechas => ({
  guiones: f.guiones, handover: f.handover, handover_inhouse: f.handover_inhouse,
  revision: f.revision, revision_hora: f.revision_hora?.slice(0, 5) ?? null,
  masters: f.masters, adaptaciones: f.adaptaciones, hub: f.hub,
});

/** Una fila guardada: las fechas de un flujo en un paquete. */
export type FilaFechas = Fechas & { divisionId: string | null; aMano: boolean };

/** Un flujo del cliente, como lo pinta el pop up. `dosHandovers`: Real, con UGC e in-house aparte. */
export type Flujo = { id: string | null; nombre: string; dosHandovers: boolean };

/** Lo que manda el pop up por flujo: sólo las fechas que se mandan se cambian. */
export type FilaEnvio = { division_id: string | null; campos: Partial<Fechas> };

/** Valor del pop up por flujo y fecha: una fecha, vacío, o «varía» (los paquetes no coinciden). */
export type Valor = { v: string; varia: boolean };

export const VACIAS: Fechas = {
  guiones: null, handover: null, handover_inhouse: null, revision: null, revision_hora: null, masters: null, adaptaciones: null, hub: null,
};

/**
 * Los flujos del pop up: las divisiones activas del cliente en su orden; sin divisiones, uno solo.
 * `legacy_track` = 'real' es la misma señal que usan las tareas (`track`).
 */
export function flujosDe(divisiones: { id: string; nombre: string; activa: boolean; legacy_track: string | null }[]): Flujo[] {
  const activas = divisiones.filter((d) => d.activa);
  return activas.length
    ? activas.map((d) => ({ id: d.id, nombre: d.nombre, dosHandovers: d.legacy_track === "real" }))
    : [{ id: null, nombre: "", dosHandovers: false }];
}

/** Encabezado de la columna: «Flujo Real», o «Fechas» si el cliente no tiene divisiones. */
export const tituloFlujo = (f: Flujo) => (f.id ? `Flujo ${f.nombre}` : "Fechas");

const LABEL = Object.fromEntries(CAMPOS_FECHA.map((c) => [c.key, c.label])) as Record<CampoFecha, string>;

/** El nombre completo de una fecha. `dosHandovers`: si es del flujo Real, el de UGC se nombra aparte. */
export const nombreFecha = (campo: CampoFecha, dosHandovers: boolean): string =>
  campo === "handover" && dosHandovers ? "Handover de UGC a diseño" : LABEL[campo];

/** ¿Ese flujo tiene esa fecha? Sólo Real tiene handover de in-house. */
const flujoTiene = (campo: CampoFecha, f: Flujo): boolean => campo !== "handover_inhouse" || f.dosHandovers;

type Renglon = { key: CampoFecha; label: string; aplica: (f: Flujo) => boolean };

/**
 * Los renglones del pop up, en orden, con los flujos que llevan cada uno. «Handover a diseño» y
 * «Handover de UGC a diseño» son la misma columna guardada, pero renglones distintos: en cada uno
 * sólo escribe el flujo que le toca.
 */
export function renglonesDe(flujos: Flujo[]): Renglon[] {
  return CAMPOS_FECHA.flatMap(({ key }): Renglon[] =>
    key === "handover"
      ? [false, true].map((dos) => ({ key, label: nombreFecha(key, dos), aplica: (f: Flujo) => f.dosHandovers === dos }))
      : [{ key, label: LABEL[key], aplica: (f: Flujo) => flujoTiene(key, f) }],
  ).filter((r) => flujos.some(r.aplica));
}

/** Una fecha YYYY-MM-DD real entre 2020 y 2100 (el navegador manda 0002-… mientras se teclea el año). */
export function fechaClaveValida(s: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s && s >= "2020-01-01" && s <= "2100-12-31";
}

const valida = (key: LlaveFecha, s: string): boolean =>
  key === "revision_hora" ? /^([01]\d|2[0-3]):[0-5]\d$/.test(s) : fechaClaveValida(s);

const llave = (div: string | null) => div ?? "";

/**
 * Lo que el pop up enseña al abrir, para cada flujo y fecha: el valor si todos los paquetes
 * coinciden (un paquete sin fila cuenta como vacío), o «varía» si no.
 */
export function valoresIniciales(flujos: Flujo[], porPaquete: FilaFechas[][]): Record<string, Record<LlaveFecha, Valor>> {
  const out: Record<string, Record<LlaveFecha, Valor>> = {};
  for (const f of flujos) {
    const fila = {} as Record<LlaveFecha, Valor>;
    for (const key of LLAVES) {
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
  valores: Record<string, Record<LlaveFecha, Valor>>,
  tocados: Set<string>,
): { ok: true; filas: FilaEnvio[] } | { ok: false; error: string } {
  const filas: FilaEnvio[] = [];
  for (const f of flujos) {
    const campos: Partial<Fechas> = {};
    for (const key of LLAVES) {
      const val = valores[llave(f.id)]?.[key];
      if (!val || (key !== "revision_hora" && !flujoTiene(key, f))) continue;
      if (val.varia && !tocados.has(claveTocado(f.id, key))) continue;
      if (val.v && !valida(key, val.v)) {
        return {
          ok: false,
          error:
            key === "revision_hora"
              ? `La hora de «${LABEL.revision}» (${tituloFlujo(f)}) no es válida.`
              : `«${nombreFecha(key, f.dosHandovers)}» (${tituloFlujo(f)}) no es una fecha válida.`,
        };
      }
      campos[key] = val.v || null;
    }
    // Una hora sin su día no dice nada (si el día varía entre paquetes, cada uno ya tiene el suyo).
    if (campos.revision === null) campos.revision_hora = null;
    if (Object.keys(campos).length) filas.push({ division_id: f.id, campos });
  }
  return { ok: true, filas };
}

/** Clave de «tocado» de una fecha de un flujo (la usa el pop up). */
export const claveTocado = (div: string | null, key: LlaveFecha) => `${llave(div)}:${key}`;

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
    for (const key of LLAVES) {
      if (!(key in (campos as object))) continue;
      const v = (campos as Record<string, unknown>)[key];
      if (v === null) limpio[key] = null;
      else if (typeof v === "string" && valida(key, v)) limpio[key] = v;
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
  handover_inhouse: "Handover in-house",
  revision: "Revisión de cliente",
  masters: "Masters",
  adaptaciones: "Adaptaciones",
  hub: "Hub",
};

/** Una fecha clave de UNA tarea (la de su paquete y su flujo) y si su etapa sigue abierta. */
export type FechaTarea = {
  campo: CampoFecha;
  fecha: string;
  /** Sólo en la Revisión de cliente: «17:00», o null sin hora. */
  hora: string | null;
  pendiente: boolean;
  /** Su nombre completo («Handover de UGC a diseño»). */
  nombre: string;
};

/** Lo que hace falta de la tarea para saber en qué etapa va. */
export type EtapaTarea = {
  status: string;
  track: string | null;
  namingKind: string | null;
  produccionEtapa: string | null;
  /** Columna guardada en el Tablero de Diseño (0119): null = todavía no llega a Masters. */
  disenoEtapa?: string | null;
  /** UGC / IN-HOUSE: cuál de los dos handovers de Real es el suyo. */
  formatoCode?: string | null;
};

const esVideoReal = (t: EtapaTarea): boolean => t.track === "real" && t.namingKind !== "static";

/**
 * ¿Esa fecha es de esta tarea? Sólo importa en el handover: un video Real in-house usa el suyo;
 * todo lo demás (UGC, Normal, imágenes, un Real sin formato), el de `handover`.
 */
export function fechaEsDeTarea(campo: CampoFecha, t: EtapaTarea): boolean {
  if (campo !== "handover" && campo !== "handover_inhouse") return true;
  // Misma lectura del código que el filtro «Tipo de asset» (filtro-tablero): IN-HOUSE, In House…
  const inHouse = esVideoReal(t) && (t.formatoCode ?? "").toUpperCase().replace(/[\s_-]/g, "") === "INHOUSE";
  return inHouse === (campo === "handover_inhouse");
}

/**
 * ¿La etapa de esa fecha sigue abierta para la tarea? Sólo mientras está abierta cuenta hacia
 * atrás (y se pone roja si se pasa): un guion entregado a tiempo no se pone rojo después.
 * - Guiones: mientras la tarea está «Por hacer» o «En progreso».
 * - Handover: video Real hasta «Enviar a diseño» en Producción; lo demás hasta Greenlit.
 * - Revisión de cliente: hasta que el cliente aprueba (Greenlit).
 * - Masters, Adaptaciones, Hub: con su señal en el Tablero de Diseño (0119). Masters se cierra al
 *   llegar a «Greenlit for adaptations»; Adaptaciones y Hub, al llegar a «Ready for Hub».
 */
export function etapaAbierta(campo: CampoFecha, t: EtapaTarea): boolean {
  if (campo === "guiones") return t.status === "todo" || t.status === "in_progress";
  if (campo === "revision") return t.status !== "delivered";
  if (campo === "handover" || campo === "handover_inhouse") {
    return esVideoReal(t) ? t.produccionEtapa !== "handover" : t.status !== "delivered";
  }
  const d = t.disenoEtapa ?? null;
  if (campo === "masters") return d !== "adaptaciones" && d !== "hub";
  return d !== "hub";
}

const fechaTarea = (campo: CampoFecha, fila: Fechas, t: EtapaTarea, pendiente: boolean): FechaTarea => ({
  campo,
  fecha: fila[campo]!,
  hora: campo === "revision" ? fila.revision_hora : null,
  pendiente,
  nombre: nombreFecha(campo, t.track === "real"),
});

/** Las fechas puestas de la tarea, en orden, con su etapa abierta o cerrada. */
export function fechasDeTarea(fila: Fechas | null | undefined, t: EtapaTarea): FechaTarea[] {
  if (!fila) return [];
  return CAMPOS_FECHA.flatMap(({ key }) =>
    fila[key] && fechaEsDeTarea(key, t) ? [fechaTarea(key, fila, t, etapaAbierta(key, t))] : [],
  );
}

/** La más cercana en el calendario; si empatan, la que va antes en el flujo. La Revisión de cliente
 *  cae antes que el handover de Real aunque se escriba debajo: por eso no basta el orden de la lista. */
const masCercana = (fs: FechaTarea[]): FechaTarea | null =>
  fs.reduce<FechaTarea | null>((m, f) => (!m || f.fecha < m.fecha ? f : m), null);

/** La siguiente fecha con su etapa abierta, opcionalmente sólo de `campos`. */
export function proximaFecha(fs: FechaTarea[], campos?: readonly CampoFecha[]): FechaTarea | null {
  return masCercana(fs.filter((f) => f.pendiente && (!campos || campos.includes(f.campo))));
}

/** Qué fechas enseña cada tablero (captura 3 de Pedro; Diseño, paso 5). Una tarea sólo tiene uno de los dos handovers. */
export function camposDelTablero(tablero: "creativo" | "produccion" | "diseno", track: string | null): readonly CampoFecha[] {
  if (tablero === "diseno") return ["masters", "adaptaciones", "hub"];
  if (tablero === "produccion") return ["handover", "handover_inhouse"];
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

/** «17:00» → «5:00 pm». */
export function hora12(h: string): string {
  const [hh, mm] = h.split(":").map(Number);
  return `${hh % 12 || 12}:${String(mm).padStart(2, "0")} ${hh < 12 ? "am" : "pm"}`;
}

/**
 * La siguiente fecha de UN flujo en un paquete (para el card del brief): la más cercana cuya etapa
 * sigue abierta en al menos una de sus tareas vivas (manda la más atrasada).
 */
export function proximaDelFlujo(fila: Fechas | null | undefined, tareas: EtapaTarea[]): FechaTarea | null {
  if (!fila) return null;
  return masCercana(
    CAMPOS_FECHA.flatMap(({ key }) => {
      const t = fila[key] ? tareas.find((x) => fechaEsDeTarea(key, x) && etapaAbierta(key, x)) : undefined;
      return t ? [fechaTarea(key, fila, t, true)] : [];
    }),
  );
}

// ── Lo que ve el CLIENTE en su portal (F4): hasta cuándo tiene para revisar ──

/** El límite de una pieza por revisar. Es lo ÚNICO de las fechas clave que viaja al cliente. */
export type LimiteRevision = { fecha: string; hora: string | null };

/** El día y la hora de ese instante en México: «2026-12-18T17:05». */
export function ahoraMexico(ahora: Date = new Date()): string {
  const partes = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Mexico_City", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).formatToParts(ahora);
  const p = Object.fromEntries(partes.map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
}

/** «jue 18 dic». */
function diaCorto(s: string): string {
  const d = new Date(`${s}T12:00:00Z`).toLocaleDateString("es-MX", { weekday: "short", timeZone: "UTC" }).replace(".", "");
  return `${d} ${fechaCorta(s)}`;
}

/**
 * «Revisar antes del jue 18 dic, 5:00 pm · en 2 días». Sin hora, el día cuenta completo («a más
 * tardar el…»). Ya pasado se dice cuándo era, sin contar los días de retraso.
 */
export function textoLimite(l: LimiteRevision, ahora: string = ahoraMexico()): { texto: string; tono: TonoCuenta } {
  const cuando = `${diaCorto(l.fecha)}${l.hora ? `, ${hora12(l.hora)}` : ""}`;
  // Con hora, el límite es esa hora en punto; sin hora, el último minuto del día.
  if (ahora >= (l.hora ? `${l.fecha}T${l.hora}` : `${l.fecha}T24:00`)) return { texto: `La fecha límite era el ${cuando}`, tono: "tarde" };
  const c = cuentaRegresiva(l.fecha, ahora.slice(0, 10));
  return { texto: `Revisar ${l.hora ? "antes del" : "a más tardar el"} ${cuando} · ${c.texto}`, tono: c.tono };
}

/**
 * El límite que se le enseña. Una pieza que regresó después de sus cambios conserva su fecha, pero si
 * ya pasó no se le dice: contestó, y el tiempo se fue en aplicar lo que pidió.
 */
export const limiteVisible = (l: LimiteRevision | null, reReview: boolean, ahora: string = ahoraMexico()): LimiteRevision | null =>
  l && reReview && textoLimite(l, ahora).tono === "tarde" ? null : l;

/** El límite más próximo de varias piezas (la tarjeta de un paquete); null si ninguna tiene. */
export function limiteMasCercano(ls: (LimiteRevision | null)[]): LimiteRevision | null {
  const orden = (l: LimiteRevision) => `${l.fecha}T${l.hora ?? "24:00"}`;
  return ls.reduce<LimiteRevision | null>((m, l) => (l && (!m || orden(l) < orden(m)) ? l : m), null);
}
