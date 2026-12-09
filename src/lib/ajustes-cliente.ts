// Ajustes de UN cliente (fase 3, Admin › Clientes › Ajustes): reglas puras que comparten
// la página, las acciones del servidor y las pruebas. Sin Supabase y sin `@/` en imports
// de valor, para que test-lib las corra con node directo.

import { fold } from "./intake-crear.ts";
import { slugify } from "./slug.ts";
import { EJEMPLOS_NEUTROS, type CampoEjemplo } from "./formulario-cliente.ts";

/** Las listas del brief que se editan por cliente (la de marcas vive en Admin › Marcas). */
export const LISTAS = ["tipo", "formato", "tamano", "duracion", "genero", "plataforma"] as const;
export type Lista = (typeof LISTAS)[number];

export const NOMBRE_LISTA: Record<Lista, string> = {
  tipo: "Tipo de Asset",
  formato: "Formato",
  tamano: "Tamaño",
  duracion: "Duración",
  genero: "Género",
  plataforma: "Plataforma",
};

/** Los 8 textos grises de ejemplo del Nuevo brief (formulario-cliente.ts). */
export const CAMPOS_EJEMPLO = Object.keys(EJEMPLOS_NEUTROS) as CampoEjemplo[];

/** Un tipo de asset es video o imagen fija; decide la tabla de tamaños y (fase 4) el nombre. */
export type Media = "video" | "static";

/**
 * El código que se guarda en las tareas a partir de lo que se ve en pantalla.
 * «16:9» → «16X9», «2736 x 1260» → «2736X1260», «15-30s» → «15-30S», «Niño» → «NINO».
 * Si choca con uno que ya existe en la lista, lleva 2, 3… al final.
 */
export function codigoDesdeEtiqueta(etiqueta: string, existentes: Iterable<string> = []): string {
  const base =
    etiqueta
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .toUpperCase()
      .replace(/:/g, "X")
      .replace(/[^A-Z0-9.-]/g, "")
      .replace(/^[.-]+|[.-]+$/g, "")
      .slice(0, 30) || "OTRO";
  const usados = new Set(existentes);
  if (!usados.has(base)) return base;
  for (let n = 2; ; n++) if (!usados.has(`${base}${n}`)) return `${base}${n}`;
}

/** El slug de una división nueva: único dentro del cliente, nunca cambia después. */
export function slugDivision(nombre: string, existentes: Iterable<string> = []): string {
  const base = slugify(nombre).slice(0, 30).replace(/-+$/g, "") || "division";
  const usados = new Set(existentes);
  if (!usados.has(base)) return base;
  for (let n = 2; ; n++) if (!usados.has(`${base}-${n}`)) return `${base}-${n}`;
}

/** Lo que se pega en «Agregar»: un elemento por renglón, sin vacíos ni repetidos (sin importar mayúsculas). */
export function lineas(texto: string): string[] {
  const vistos = new Set<string>();
  const fuera: string[] = [];
  for (const crudo of texto.split(/\r?\n/)) {
    const l = crudo.replace(/\s+/g, " ").trim().slice(0, 60);
    const k = fold(l);
    if (!l || vistos.has(k)) continue;
    vistos.add(k);
    fuera.push(l);
  }
  return fuera;
}

/** Un elemento que ya existe en OTRO cliente y se le ofrece a éste con un clic (mismo código = nombres de archivo parejos). */
export type Sugerencia = { id: string; set: Lista; code: string; label: string; media: Media | null };

/**
 * Las sugerencias de una lista para un cliente: lo que otros clientes ya usan (activo) y
 * éste todavía no tiene. Fuera lo que choca por código o por texto (sin acentos ni
 * mayúsculas) con lo suyo, activo o desactivado; sin repetidos entre clientes.
 */
export function sugerenciasPara(
  propios: { set: string; code: string; label: string }[],
  otros: Sugerencia[],
  set: Lista,
): Sugerencia[] {
  const mios = propios.filter((t) => t.set === set);
  const codigos = new Set(mios.map((t) => t.code));
  const textos = new Set(mios.map((t) => fold(t.label)));
  const fuera: Sugerencia[] = [];
  for (const o of otros) {
    if (o.set !== set || codigos.has(o.code) || textos.has(fold(o.label))) continue;
    codigos.add(o.code);
    textos.add(fold(o.label));
    fuera.push(o);
  }
  return fuera;
}

/** Código de una plataforma (va en el nombre de archivo): FB, TT, GG, YT. */
export const codigoPlataformaValido = (c: string): boolean => /^[A-Z0-9]{1,6}$/.test(c);

/** Primera parte del código del brief (DiDi: «DIDI»). Misma regla que la base (0109). */
export const prefijoValido = (p: string): boolean => /^[A-Z0-9]{2,8}$/.test(p);

/** Zonas horarias que se ofrecen; la guardada se respeta aunque no esté aquí. */
export const ZONAS: { id: string; nombre: string }[] = [
  { id: "America/Mexico_City", nombre: "Ciudad de México" },
  { id: "America/Tijuana", nombre: "Tijuana" },
  { id: "America/Cancun", nombre: "Cancún" },
  { id: "America/Bogota", nombre: "Bogotá" },
  { id: "America/Lima", nombre: "Lima" },
  { id: "America/Santiago", nombre: "Santiago de Chile" },
  { id: "America/Argentina/Buenos_Aires", nombre: "Buenos Aires" },
  { id: "America/Los_Angeles", nombre: "Los Ángeles" },
  { id: "America/New_York", nombre: "Nueva York" },
  { id: "Europe/Madrid", nombre: "Madrid" },
];

/** ¿Es una zona horaria que el sistema conoce? */
export function zonaValida(id: string): boolean {
  try {
    new Intl.DateTimeFormat("es-MX", { timeZone: id });
    return true;
  } catch {
    return false;
  }
}

/** Las piezas posibles del nombre de archivo (las de 0109), con un ejemplo de cada una. */
export const PIEZAS = [
  { id: "naming", nombre: "Naming", ejemplo: "NOMBRE" },
  { id: "tamano", nombre: "Tamaño", ejemplo: "9X16" },
  { id: "duracion", nombre: "Duración", ejemplo: "15-30S" },
  { id: "genero", nombre: "Género", ejemplo: "WOMAN" },
  { id: "formato", nombre: "Formato o división", ejemplo: "REAL" },
  { id: "media", nombre: "Video o imagen", ejemplo: "VIDEO" },
  { id: "idea", nombre: "# Idea", ejemplo: "IDEAA1" },
  { id: "plataforma", nombre: "Plataforma", ejemplo: "FB" },
  { id: "version", nombre: "Versión", ejemplo: "V1" },
  { id: "mes", nombre: "Mes y año", ejemplo: "AUG26" },
  { id: "firma", nombre: "Firma de Rünna", ejemplo: "RN" },
] as const;
export type Pieza = (typeof PIEZAS)[number]["id"];

/** La fórmula de DiDi (la de hoy). Un cliente sin fórmula guardada usa ésta. */
export const FORMULA_DIDI: Pieza[] = PIEZAS.map((p) => p.id);

const IDS_PIEZA = new Set<string>(FORMULA_DIDI);

/** Sólo piezas conocidas, sin repetir, en el orden dado. */
export function limpiarFormula(piezas: unknown): Pieza[] {
  if (!Array.isArray(piezas)) return [];
  const vistas = new Set<string>();
  return piezas.filter(
    (p): p is Pieza => typeof p === "string" && IDS_PIEZA.has(p) && !vistas.has(p) && Boolean(vistas.add(p)),
  );
}

/** Un nombre de ejemplo con esa fórmula: DiDi → NOMBRE_9X16_15-30S_WOMAN_REAL_VIDEO_IDEAA1_FB_V1_AUG26_RN. */
export function ejemploNombre(piezas: Pieza[]): string {
  return piezas.map((id) => PIEZAS.find((p) => p.id === id)!.ejemplo).join("_");
}

/** Tabla tamaño↔plataforma, igual que formulario-cliente.ts: llaves = etiqueta del tamaño, valores = códigos de plataforma. */
export type Tabla = Record<Media, Record<string, string[]>>;

/** Deja sólo tamaños y plataformas que existen; un tamaño sin ninguna plataforma se queda (= «ninguna con regla»). */
export function normalizarTabla(tabla: unknown, tamanos: string[], plataformas: string[]): Tabla {
  const tam = new Set(tamanos);
  const plat = new Set(plataformas);
  const fuera: Tabla = { video: {}, static: {} };
  const t = (tabla ?? {}) as Partial<Record<Media, Record<string, unknown>>>;
  for (const media of ["video", "static"] as const) {
    for (const [size, lista] of Object.entries(t[media] ?? {})) {
      if (!tam.has(size) || !Array.isArray(lista)) continue;
      fuera[media][size] = [...new Set(lista.filter((p): p is string => typeof p === "string" && plat.has(p)))];
    }
  }
  return fuera;
}

/** Lo que el onboarding necesita saber para decir qué falta. */
export type EstadoOnboarding = {
  marcasActivas: number;
  prefijo: string | null;
  tipos: { activo: boolean; media: Media | null }[];
  tamanos: number;
  plataformas: number;
  formula: Pieza[] | null;
  leads: number;
  /** Divisiones activas, y de ellas las que tienen Real/Normal (sólo DiDi). */
  divisionesActivas: number;
  divisionesConEquipo: number;
};

/** Lo que falta para que el cliente pueda recibir briefs; vacío = listo. */
export function pendientes(e: EstadoOnboarding): string[] {
  const falta: string[] = [];
  const tipos = e.tipos.filter((t) => t.activo);
  if (e.marcasActivas === 0) falta.push("Al menos una marca (en Admin › Marcas)");
  if (!e.prefijo) falta.push("El prefijo del código del brief");
  if (tipos.length === 0) falta.push("Al menos un Tipo de Asset");
  else if (tipos.some((t) => !t.media)) falta.push("Decir si cada Tipo de Asset es video o imagen");
  if (e.tamanos === 0) falta.push("Al menos un Tamaño");
  if (e.plataformas === 0) falta.push("Al menos una Plataforma");
  if (!e.formula || e.formula.length === 0) falta.push("La fórmula del nombre de archivo");
  if (e.leads === 0) falta.push("Al menos un lead en el equipo");
  // Misma puerta que el Nuevo brief (divisionesConBrief) hasta la fase 5.
  if (e.divisionesActivas > 0 && e.divisionesConEquipo === 0) {
    falta.push("Desactivar sus divisiones: por ahora un cliente con divisiones propias no captura briefs (sin divisiones, sus briefs usan el equipo Normal)");
  }
  return falta;
}
