// Las reglas de Admin Jr que no dependen del servidor (las lee el proxy y las prueba test-lib).
// Sin dependencias a propósito: el proxy no debe cargar la identidad ni la base.

/** La marca que el proxy pone en la request de un Admin Jr (lib/solo-lectura.ts la lee).
 *  Sólo puede RESTRINGIR: quien la mande a mano se cierra a sí mismo. */
export const HEADER_SOLO_LECTURA = "x-gl-solo-lectura";

/** Las RPC que sólo leen (funciones `stable`). Cualquier otra RPC escribe. */
const RPC_LECTURA = new Set([
  "reglas_para_tarea",
  "prisma_actividad_proyectos",
  "prisma_actividad_personas",
  "prisma_actividad_linea",
  "prisma_gemini_resumen",
  "hue_top_snippets",
]);

export const MSG_SOLO_LECTURA = "Admin Jr es sólo de lectura: puedes ver todo, pero no cambiar nada.";

/** ¿Esta llamada a Supabase cambia algo? Puro, para probarlo sin red. */
export function esEscritura(url: string, method: string): boolean {
  const m = method.toUpperCase();
  if (m === "GET" || m === "HEAD" || m === "OPTIONS") return false;
  let path: string;
  try {
    path = new URL(url).pathname;
  } catch {
    return true; // sin URL legible no se sabe: se trata como escritura
  }
  const rpc = path.match(/^\/rest\/v1\/rpc\/([a-z0-9_]+)\/?$/i);
  if (rpc && RPC_LECTURA.has(rpc[1].toLowerCase())) return false;
  // Firmar una liga de descarga (una o varias) es para VER el archivo. Ojo: la liga para
  // SUBIR es /object/upload/sign/, y esa sí cuenta como escritura.
  if (path.startsWith("/storage/v1/object/sign/")) return false;
  if (path.startsWith("/storage/v1/object/list/")) return false;
  return true;
}
