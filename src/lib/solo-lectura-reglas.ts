// Las reglas de Admin Jr que no dependen del servidor (las lee el proxy y las prueba test-lib).
// Sin dependencias a propósito: el proxy no debe cargar la identidad ni la base.

/** La marca que el proxy pone en la request de un Admin Jr (lib/solo-lectura.ts la lee).
 *  Sólo puede RESTRINGIR: quien la mande a mano se cierra a sí mismo. */
export const HEADER_SOLO_LECTURA = "x-gl-solo-lectura";

/** Las RPC que sólo leen (funciones `stable`). Cualquier otra RPC escribe. test-lib falla si
 *  una RPC `stable` que la app llama no está aquí (Admin Jr no la podría leer). */
export const RPC_LECTURA = new Set([
  "reglas_para_tarea",
  "prisma_actividad_proyectos",
  "prisma_actividad_personas",
  "prisma_actividad_linea",
  "prisma_gemini_resumen",
  "hue_top_snippets",
  "terminos_en_uso",
]);

export const MSG_SOLO_LECTURA = "Admin Jr es sólo de lectura: puedes ver todo, pero no cambiar nada.";

// Firmar una liga de descarga (una o varias) y listar archivos es para VER. Sólo con POST y
// sólo en nuestros buckets (todos empiezan con «greenlight-»), para que una subida a un
// bucket que se llamara «sign» o «list» no se cuele. La liga para SUBIR es
// /object/upload/sign/ y esa sí cuenta como escritura.
const STORAGE_LECTURA = /^\/storage\/v1\/object\/(sign|list)\/greenlight-[a-z0-9-]+(\/|$)/;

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
  if (m === "POST" && STORAGE_LECTURA.test(path)) return false;
  return true;
}

/** La respuesta que da la puerta: la forma de un error de PostgREST, para que la acción
 *  que llamó reciba `{ error }` con el mensaje y lo enseñe, en vez de tronar. */
function respuestaSoloLectura(): Response {
  return new Response(
    JSON.stringify({ code: "42501", message: MSG_SOLO_LECTURA, details: null, hint: null, error: "solo_lectura", statusCode: "403" }),
    { status: 403, headers: { "content-type": "application/json" } },
  );
}

/** ¿Es Admin Jr? Basta UNA de las dos lecturas (la marca del proxy o la identidad). Si una
 *  truena (fuera de una request no hay headers), se usa la otra; si las dos truenan, no hay
 *  nadie y no lo es. */
export function crearEsSoloLectura(
  leerMarca: () => Promise<boolean>,
  leerIdentidad: () => Promise<boolean>,
): () => Promise<boolean> {
  return async () => {
    try {
      if (await leerMarca()) return true;
    } catch {
      // sin request (script, reloj): sigue con la identidad
    }
    try {
      return await leerIdentidad();
    } catch {
      return false;
    }
  };
}

/** El `fetch` con candado. `esSoloLectura` dice si quien pide es Admin Jr (en la app:
 *  lib/solo-lectura.ts; en las pruebas, uno falso). Sólo se pregunta en una escritura. */
export function crearFetchConCandado(esSoloLectura: () => Promise<boolean>, base: typeof fetch = fetch): typeof fetch {
  return async (input, init) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    const method = init?.method ?? (input instanceof Request ? input.method : "GET");
    if (esEscritura(url, method) && (await esSoloLectura())) return respuestaSoloLectura();
    return base(input, init);
  };
}
