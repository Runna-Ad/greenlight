// El círculo de cada persona del equipo (Pedro 2026-12-09): su foto, o sus iniciales sobre su
// color. Puro (sin server-only): lo usan el componente, la ruta de la foto y las pruebas.

/** Iniciales: la primera letra de las dos primeras palabras («Enrique Díaz Montes» → «ED»).
 *  Salta lo que no es letra («(Nils)» → «N»). Sin letras, un punto medio. */
export function inicialesDe(name: string | null | undefined): string {
  const letras = (name ?? "")
    .trim()
    .split(/\s+/)
    .map((w) => w.match(/\p{L}/u)?.[0])
    .filter((l): l is string => !!l)
    .slice(0, 2);
  return letras.length ? letras.join("").toLocaleUpperCase("es") : "·";
}

/** Bucket PRIVADO de las fotos del equipo (scripts/setup-storage.mjs). */
export const BUCKET_EQUIPO = "greenlight-equipo";
/** Lado del cuadrado guardado: el círculo más grande es de 44 px; 256 alcanza en pantallas 2x. */
export const FOTO_LADO = 256;
/** Tope de lo que llega al servidor. Vercel corta antes cualquier pedido de más de 4.5 MB, así
 *  que el navegador la achica primero; si no puede y pesa más que esto, ni se manda. */
export const MAX_FOTO_EQUIPO_BYTES = 4 * 1024 * 1024;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const RUTA = /^equipo\/([0-9a-f-]{36})\/([0-9a-f-]{36})\.jpg$/i;

/** Dónde se guarda una foto nueva: carpeta de la persona + un nombre nuevo cada vez, así la
 *  liga cambia con la foto y el navegador puede guardarla para siempre. */
export function rutaFotoEquipo(memberId: string, nombre: string): string {
  return `equipo/${memberId}/${nombre}.jpg`;
}

/** La liga con la que la app pide la foto (sólo con sesión del equipo). null si la ruta no es
 *  de esa persona o no tiene la forma que guarda la app. */
export function urlFotoEquipo(memberId: string, fotoPath: string | null | undefined): string | null {
  if (!fotoPath || !UUID.test(memberId)) return null;
  const m = fotoPath.match(RUTA);
  if (!m || m[1]!.toLowerCase() !== memberId.toLowerCase()) return null;
  return `/api/equipo/foto/${memberId}?v=${m[2]}`;
}
