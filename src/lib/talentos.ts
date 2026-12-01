// Pool de Talentos (0103) — reglas puras, compartidas por la página, la tarjeta y la acción
// que guarda. Sin `server-only`: también las usa el navegador (filtros, orden) y test-lib.

export const TIPOS_TALENTO = ["ugc", "inhouse", "influencer"] as const;
export type TipoTalento = (typeof TIPOS_TALENTO)[number];
export const TIPO_LABEL: Record<TipoTalento, string> = { ugc: "UGC", inhouse: "INHOUSE", influencer: "INFLUENCER" };

export const GENEROS = ["mujer", "hombre", "otro"] as const;
export type Genero = (typeof GENEROS)[number];
export const GENERO_LABEL: Record<Genero, string> = { mujer: "Mujer", hombre: "Hombre", otro: "Otro" };

export type Disponibilidad = "si" | "no" | "congelado";

/** Una fila del Pool, como la lee la página (la foto ya viene firmada). */
export type Talento = {
  id: string;
  nombres: string;
  apellidos: string | null;
  fecha_nacimiento: string | null; // YYYY-MM-DD
  genero: Genero | null;
  demo_reel_url: string | null;
  telefono: string | null;
  tipos: TipoTalento[];
  cuenta_clientes: string[];
  cuenta_marcas: string[];
  disponibilidad: Disponibilidad;
  no_disponible_hasta: string | null; // YYYY-MM-DD
  foto_path: string | null;
  foto_url: string | null;
};

/** Los clientes activos con sus marcas activas: de aquí salen las «Cuentas aprobadas» y el filtro. */
export type ClienteCuentas = { id: string; name: string; marcas: { id: string; name: string }[] };

/** Lo que manda la tarjeta al guardar (sin foto: la foto viaja aparte, como archivo). */
export type TalentoEntrada = {
  nombres: string;
  apellidos: string;
  fecha_nacimiento: string;
  genero: string;
  demo_reel_url: string;
  telefono: string;
  tipos: string[];
  cuenta_clientes: string[];
  cuenta_marcas: string[];
  disponibilidad: string;
  no_disponible_hasta: string;
};

/** Lo que se escribe en la base, ya limpio. */
export type TalentoLimpio = Omit<Talento, "id" | "foto_path" | "foto_url">;

const FECHA = /^\d{4}-\d{2}-\d{2}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Una fecha YYYY-MM-DD que existe de verdad (no 2026-02-31). */
export function fechaValida(s: string): boolean {
  if (!FECHA.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

/** Hoy en la zona del equipo (Ciudad de México), como YYYY-MM-DD. */
export function hoyMexico(ahora: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Mexico_City", year: "numeric", month: "2-digit", day: "2-digit" }).format(ahora);
}

/** Edad cumplida a la fecha `hoy` (YYYY-MM-DD). null sin fecha de nacimiento. */
export function edad(fechaNacimiento: string | null, hoy: string): number | null {
  if (!fechaNacimiento || !fechaValida(fechaNacimiento)) return null;
  const [ay, am, ad] = fechaNacimiento.split("-").map(Number);
  const [hy, hm, hd] = hoy.split("-").map(Number);
  let e = hy - ay;
  if (hm < am || (hm === am && hd < ad)) e -= 1;
  return e >= 0 ? e : null;
}

/** La disponibilidad que cuenta HOY: «No (hasta fecha)» vuelve sola a «Sí» el día después de esa fecha. */
export function disponibilidadEfectiva(t: Pick<Talento, "disponibilidad" | "no_disponible_hasta">, hoy: string): Disponibilidad {
  if (t.disponibilidad === "no" && (!t.no_disponible_hasta || t.no_disponible_hasta < hoy)) return "si";
  return t.disponibilidad;
}

/** ¿Sale en el selector de talentos del plan de rodaje? Congelado nunca; «No» mientras dure su fecha tampoco. */
export const elegibleParaPlan = (t: Pick<Talento, "disponibilidad" | "no_disponible_hasta">, hoy: string): boolean =>
  disponibilidadEfectiva(t, hoy) === "si";

const texto = (v: unknown, max: number): string => (typeof v === "string" ? v.trim().slice(0, max) : "");

/**
 * Limpia y valida lo que manda la tarjeta. Devuelve el error para el usuario, o la fila lista
 * para guardar. Las cuentas sólo se aceptan si existen en `cuentas` (clientes activos y sus marcas):
 * un cliente CON marcas se aprueba por marca, nunca entero.
 */
export function limpiarTalento(
  e: TalentoEntrada,
  cuentas: ClienteCuentas[],
  hoy: string,
): { ok: true; fila: TalentoLimpio } | { ok: false; error: string } {
  const nombres = texto(e.nombres, 80);
  if (!nombres) return { ok: false, error: "Escribe el nombre del talento." };
  const apellidos = texto(e.apellidos, 80) || null;

  const fecha = texto(e.fecha_nacimiento, 10);
  if (fecha && (!fechaValida(fecha) || fecha < "1900-01-01" || fecha > hoy)) {
    return { ok: false, error: "La fecha de nacimiento no es válida." };
  }

  const generoRaw = texto(e.genero, 20);
  if (generoRaw && !(GENEROS as readonly string[]).includes(generoRaw)) return { ok: false, error: "Elige un género de la lista." };
  const genero = (generoRaw || null) as Genero | null;

  let demo = typeof e.demo_reel_url === "string" ? e.demo_reel_url.trim() : "";
  if (demo && !/^https?:\/\//i.test(demo)) demo = `https://${demo}`;
  if (demo.length > 500) return { ok: false, error: "El link del demo reel es demasiado largo." };
  if (demo && !/^https?:\/\/[^\s/]+\.[^\s]+$/i.test(demo)) return { ok: false, error: "El link del demo reel no parece una dirección web." };

  const telefono = texto(e.telefono, 40) || null;

  const tiposIn = Array.isArray(e.tipos) ? e.tipos : [];
  const tipos = TIPOS_TALENTO.filter((t) => tiposIn.includes(t));

  const conMarcas = new Set(cuentas.filter((c) => c.marcas.length > 0).map((c) => c.id));
  const clientesOk = new Set(cuentas.map((c) => c.id));
  const marcasOk = new Set(cuentas.flatMap((c) => c.marcas.map((m) => m.id)));
  const lista = (v: unknown): string[] => (Array.isArray(v) ? [...new Set(v.filter((x): x is string => typeof x === "string" && UUID.test(x)))] : []);
  const cuenta_clientes = lista(e.cuenta_clientes).filter((id) => clientesOk.has(id) && !conMarcas.has(id));
  const cuenta_marcas = lista(e.cuenta_marcas).filter((id) => marcasOk.has(id));

  const disp = texto(e.disponibilidad, 12);
  if (disp !== "si" && disp !== "no" && disp !== "congelado") return { ok: false, error: "Elige la disponibilidad." };
  let hasta: string | null = null;
  if (disp === "no") {
    hasta = texto(e.no_disponible_hasta, 10);
    if (!hasta || !fechaValida(hasta)) return { ok: false, error: "Pon hasta qué fecha no está disponible." };
    if (hasta < hoy) return { ok: false, error: "La fecha de «No disponible» ya pasó. Ponla en el futuro o marca «Sí»." };
  }

  return {
    ok: true,
    fila: {
      nombres,
      apellidos,
      fecha_nacimiento: fecha || null,
      genero,
      demo_reel_url: demo || null,
      telefono,
      tipos,
      cuenta_clientes,
      cuenta_marcas,
      disponibilidad: disp,
      no_disponible_hasta: hasta,
    },
  };
}

/**
 * Al editar, las aprobaciones que la tarjeta NO enseña (un cliente o una marca apagados, o un
 * cliente aprobado entero que después estrenó marcas) se conservan tal cual: la tarjeta sólo
 * puede poner o quitar lo que se ve. Sin esto, cambiar un teléfono borraría esas aprobaciones.
 */
export function conservarCuentasOcultas(
  guardado: Pick<Talento, "cuenta_clientes" | "cuenta_marcas">,
  nuevo: Pick<Talento, "cuenta_clientes" | "cuenta_marcas">,
  cuentas: ClienteCuentas[],
): Pick<Talento, "cuenta_clientes" | "cuenta_marcas"> {
  const clientesVisibles = new Set(cuentas.filter((c) => c.marcas.length === 0).map((c) => c.id));
  const marcasVisibles = new Set(cuentas.flatMap((c) => c.marcas.map((m) => m.id)));
  return {
    cuenta_clientes: [...new Set([...nuevo.cuenta_clientes, ...guardado.cuenta_clientes.filter((id) => !clientesVisibles.has(id))])],
    cuenta_marcas: [...new Set([...nuevo.cuenta_marcas, ...guardado.cuenta_marcas.filter((id) => !marcasVisibles.has(id))])],
  };
}

/** Los nombres de las cuentas aprobadas, para la columna «Aliados». Ignora ids que ya no existen.
 *  Con un solo cliente basta la marca («Card»); con varios lleva el cliente delante («DiDi Card»). */
export function nombresCuentas(t: Pick<Talento, "cuenta_clientes" | "cuenta_marcas">, cuentas: ClienteCuentas[]): string[] {
  const out: string[] = [];
  for (const c of cuentas) {
    if (t.cuenta_clientes.includes(c.id)) out.push(c.name);
    for (const m of c.marcas) if (t.cuenta_marcas.includes(m.id)) out.push(cuentas.length > 1 ? `${c.name} ${m.name}` : m.name);
  }
  return out;
}

export type FiltroTalentos = {
  clienteId: string | null;
  marcaId: string | null;
  tipo: TipoTalento | null;
  genero: Genero | null;
  disponibilidad: Disponibilidad | null;
};

export const FILTRO_VACIO: FiltroTalentos = { clienteId: null, marcaId: null, tipo: null, genero: null, disponibilidad: null };

/** ¿El talento pasa el filtro? Cliente sin marca elegida = aprobado para el cliente entero O para cualquiera de sus marcas. */
export function pasaFiltro(t: Talento, f: FiltroTalentos, cuentas: ClienteCuentas[], hoy: string): boolean {
  if (f.marcaId) {
    if (!t.cuenta_marcas.includes(f.marcaId)) return false;
  } else if (f.clienteId) {
    const marcas = cuentas.find((c) => c.id === f.clienteId)?.marcas.map((m) => m.id) ?? [];
    if (!t.cuenta_clientes.includes(f.clienteId) && !marcas.some((m) => t.cuenta_marcas.includes(m))) return false;
  }
  if (f.tipo && !t.tipos.includes(f.tipo)) return false;
  if (f.genero && t.genero !== f.genero) return false;
  if (f.disponibilidad && disponibilidadEfectiva(t, hoy) !== f.disponibilidad) return false;
  return true;
}

export type OrdenTalentos = { campo: "nombres" | "apellidos" | "edad"; dir: "asc" | "desc" };

/** Ordena sin mutar. Sin edad (o sin apellido) va siempre al final, en cualquier dirección. */
export function ordenarTalentos(lista: Talento[], o: OrdenTalentos, hoy: string): Talento[] {
  const signo = o.dir === "asc" ? 1 : -1;
  const col = new Intl.Collator("es", { sensitivity: "base", numeric: true });
  const clave = (t: Talento): string | number | null =>
    o.campo === "edad" ? edad(t.fecha_nacimiento, hoy) : o.campo === "apellidos" ? t.apellidos || null : t.nombres;
  // La clave se calcula UNA vez por talento, no en cada comparación.
  return lista
    .map((t) => ({ t, k: clave(t) }))
    .sort(({ t: a, k: ka }, { t: b, k: kb }) => {
      if (ka === null && kb === null) return col.compare(a.nombres, b.nombres);
      if (ka === null) return 1;
      if (kb === null) return -1;
      const c = typeof ka === "number" && typeof kb === "number" ? ka - kb : col.compare(String(ka), String(kb));
      return c !== 0 ? c * signo : col.compare(a.nombres, b.nombres);
    })
    .map(({ t }) => t);
}

export const TALENTOS_POR_PAGINA = 20;
/** Lo que acepta la acción al recibir la foto (el navegador ya la achica; el servidor la vuelve a codificar). */
export const MAX_FOTO_BYTES = 8 * 1024 * 1024;
