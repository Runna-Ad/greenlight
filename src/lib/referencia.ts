// Lógica pura de referencias: qué tipo de imagen es (por magic bytes, NO por
// nombre) y de qué plataforma es un link. Sin imports de servidor para poder
// probarse con el harness node.

export const MAX_BYTES = 10 * 1024 * 1024; // 10 MB

/** MIME → extensión, para los tipos que aceptamos subir. */
export const EXT_POR_MIME: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "image/gif": "gif",
  "image/avif": "avif",
};

/**
 * Detecta el tipo de imagen por los primeros bytes, NUNCA por el nombre ni por
 * el Content-Type que manda el cliente (un .exe renombrado a .png mentiría).
 * Devuelve null si no es una imagen que aceptamos.
 */
export function sniffImageMime(bytes: Uint8Array): string | null {
  const b = bytes;
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return "image/png";
  // JPEG: FF D8 FF
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  // GIF: "GIF8"
  if (b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x38) return "image/gif";
  // WEBP: "RIFF" .... "WEBP"
  if (
    b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 &&
    b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50
  ) return "image/webp";
  // AVIF: bytes 4..11 = "ftypavif"
  if (
    b[4] === 0x66 && b[5] === 0x74 && b[6] === 0x79 && b[7] === 0x70 &&
    b[8] === 0x61 && b[9] === 0x76 && b[10] === 0x69 && b[11] === 0x66
  ) return "image/avif";
  return null;
}

/** La plataforma de un link de video/referencia, para etiqueta y thumbnail. */
export function plataformaDeUrl(url: string): string {
  let host = "";
  try {
    host = new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "otro";
  }
  if (host.includes("tiktok")) return "tiktok";
  if (host.includes("instagram")) return "instagram";
  if (host.includes("youtube") || host.includes("youtu.be")) return "youtube";
  if (host.includes("pinterest")) return "pinterest";
  if (host.includes("drive.google") || host.includes("docs.google")) return "drive";
  if (host.includes("dropbox")) return "dropbox";
  if (host.includes("facebook") || host.includes("fb.watch")) return "facebook";
  return "otro";
}

/**
 * Un segmento del Trend: o es una REFERENCIA abrible (URL real → pastilla
 * "Referencia N" clicable), o es TEXTO suelto (un nombre de asset a recrear,
 * una nota) que se muestra tal cual, sin pastilla.
 */
export type TrendSegmento =
  | { tipo: "ref"; label: string; url: string }
  | { tipo: "texto"; texto: string };

/** Valores centinela del sheet para "sin valor" — no son contenido. */
const SENTINELA = new Set(["-", "–", "—", "n/a", "na", "."]);

/**
 * ¿Esta línea es un link abrible? Acepta http(s):// y también "www." o un
 * dominio pelón ("drive.google.com/…") — le antepone https:// al href. Un
 * nombre de archivo ("VIDEO_IDEA 1.mp4", con espacio) NO cuenta.
 */
export function urlDeLinea(linea: string): string | null {
  const t = linea.trim();
  if (/^https?:\/\/\S+$/i.test(t)) return t;
  if (/^www\.\S+$/i.test(t)) return `https://${t}`;
  // dominio pelón: exige un PATH con "/" para no confundir un nombre de archivo
  // ("asset.mp4") con un dominio. "drive.google.com/file/…" sí; "video.mp4" no.
  if (/^[a-z0-9-]+(\.[a-z0-9-]+)+\/\S*$/i.test(t)) return `https://${t}`;
  return null;
}

/** Una liga DENTRO de un renglón con texto ("Imagen 1: https://…"). */
const URL_EN_LINEA = /https?:\/\/[^\s<>"“”«»]+/gi;

/**
 * Ligas CORTAS en pantalla (2026-12-17, Pedro opción 1): un link largo en un cambio,
 * su cita o una respuesta se ve como «dropbox.com/…» clicable; el texto guardado no
 * cambia. Sólo http(s):// o www. (nunca «javascript:»).
 */
export type PiezaTexto = { tipo: "texto"; texto: string } | { tipo: "liga"; url: string; corta: string };

const LIGA_EN_TEXTO = /(?:https?:\/\/|www\.)[^\s<>"“”«»]+/gi;

/** «https://www.dropbox.com/scl/fo/…» → «dropbox.com/…»; sin path → «dropbox.com». */
export function ligaCorta(url: string): string {
  try {
    const u = new URL(url);
    const host = u.hostname.replace(/^www\./, "");
    return u.pathname.length > 1 || u.search || u.hash ? `${host}/…` : host;
  } catch {
    return url;
  }
}

function esUrl(u: string): boolean {
  try {
    new URL(u);
    return true;
  } catch {
    return false;
  }
}

/** Parte un texto en trozos de texto y ligas (para pintarlas cortas). */
export function partirLigas(texto: string): PiezaTexto[] {
  const out: PiezaTexto[] = [];
  let desde = 0;
  const pushTexto = (t: string) => {
    if (!t) return;
    const ultimo = out[out.length - 1];
    if (ultimo?.tipo === "texto") ultimo.texto += t;
    else out.push({ tipo: "texto", texto: t });
  };
  for (const m of texto.matchAll(LIGA_EN_TEXTO)) {
    const crudo = m[0];
    const limpio = limpiarUrl(crudo);
    const inicio = m.index ?? 0;
    pushTexto(texto.slice(desde, inicio));
    const url = /^www\./i.test(limpio) ? `https://${limpio}` : limpio;
    if (limpio.length > "www.".length && esUrl(url)) {
      out.push({ tipo: "liga", url, corta: ligaCorta(url) });
      pushTexto(crudo.slice(limpio.length));
    } else {
      pushTexto(crudo);
    }
    desde = inicio + crudo.length;
  }
  pushTexto(texto.slice(desde));
  return out;
}

/** Más largo que esto no es el nombre de una liga sino una frase (nota del equipo). */
const NOMBRE_MAX = 40;

/** "Imagen 1:" → "Imagen 1". Quita el separador que el equipo pone antes de la liga. */
function limpiarEtiqueta(t: string): string {
  return t.replace(/^[\s\-–—•*·:|[("“'«]+|[\s\-–—•*·:|=>([{\]"“”'«]+$/g, "").trim();
}

/**
 * Una liga pegada a un signo final de la frase ("…/abc)." o "…/abc,") pierde ese
 * signo. Un ")" sólo se quita si sobra: "wiki/Foo_(bar)" es parte de la liga.
 */
function limpiarUrl(u: string): string {
  let url = u;
  for (;;) {
    const antes = url;
    url = url.replace(/[,.;:!?\]'"”’»*]+$/, "");
    if (url.endsWith(")") && (url.match(/\(/g) ?? []).length < (url.match(/\)/g) ?? []).length) url = url.slice(0, -1);
    if (url === antes) return url;
  }
}

/**
 * Parte el Trend (columna Referencias del sheet) en segmentos. Cada liga real es
 * una referencia abrible; el texto que no trae liga se deja tal cual, sin inventar
 * una referencia. Un "-" (o cualquier centinela de "sin valor" del sheet) no genera
 * NADA — antes producía un falso "Referencia 1".
 *
 * NOMBRE de cada liga (2026-12-14, Pedro): el que el equipo le pone en el sheet.
 * DiDi escribe varias referencias así, una por renglón:
 *     Referencia 1: https://…
 *     Imagen 1: https://…
 *     Video para Imagen: https://…
 * Antes sólo contaba un renglón que era SÓLO la liga, así que estas tres se
 * perdían y la tarea salía sin referencias. Ahora el texto antes de la liga es su
 * nombre; también vale el nombre solo en un renglón que acaba en ":" con la liga en
 * el siguiente. Una liga sin nombre se llama "Referencia N" (N = su lugar en la lista).
 *
 * Se parte por SALTO DE LÍNEA — no por espacios — porque un nombre de archivo
 * de referencia puede llevar espacios ("...IDEA 1_TT...").
 */
export function parseReferencias(texto: string | null | undefined): TrendSegmento[] {
  const t = (texto ?? "").trim();
  if (!t) return [];
  const lineas = t
    .split(/[\n\r]+/)
    .map((s) => s.trim())
    .filter((l) => l && !SENTINELA.has(l.toLowerCase()));

  let n = 0;
  const out: TrendSegmento[] = [];
  const ref = (url: string, nombre: string) => {
    n++;
    // Una frase larga antes de la liga no es un nombre: se queda como texto y la
    // liga toma el nombre de siempre.
    if (nombre.length > NOMBRE_MAX) {
      out.push({ tipo: "texto", texto: nombre });
      nombre = "";
    }
    out.push({ tipo: "ref", label: nombre || `Referencia ${n}`, url });
  };
  // "Imagen 1:" solo en su renglón: nombre de la liga del renglón siguiente.
  // Se guarda el renglón tal cual por si no llega liga (entonces es texto).
  let pendiente: string | null = null;
  const soltar = () => {
    if (pendiente !== null) out.push({ tipo: "texto", texto: pendiente });
    pendiente = null;
  };

  for (const linea of lineas) {
    const sola = urlDeLinea(linea);
    if (sola) {
      const nombre = pendiente !== null ? limpiarEtiqueta(pendiente) : "";
      pendiente = null;
      ref(sola, nombre);
      continue;
    }
    const urls = [...linea.matchAll(URL_EN_LINEA)];
    if (urls.length) {
      soltar();
      // El nombre de cada liga es el texto entre la liga anterior y ella.
      let desde = 0;
      for (const m of urls) {
        ref(limpiarUrl(m[0]), limpiarEtiqueta(linea.slice(desde, m.index)));
        desde = (m.index ?? 0) + m[0].length;
      }
      continue;
    }
    soltar();
    if (/:\s*$/.test(linea) && limpiarEtiqueta(linea)) pendiente = linea;
    else out.push({ tipo: "texto", texto: linea });
  }
  soltar();
  return out;
}
