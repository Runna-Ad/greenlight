import "server-only";
import { HEADER_SOLO_LECTURA, MSG_SOLO_LECTURA, esEscritura } from "./solo-lectura-reglas";

export { MSG_SOLO_LECTURA };

// ── Admin Jr: el candado de sólo lectura ────────────────────────────────────────
//
// Admin Jr ve TODO lo que ve un admin y no puede cambiar NADA (Pedro 2026-12-09).
//
// La app escribe con la llave de servicio (supabaseAdmin), que se salta RLS, y tiene
// cientos de server actions: un candado botón por botón dejaría huecos. Por eso el
// candado vive en la PUERTA: el `fetch` del cliente de la base. Todo lo que lee (GET,
// las RPC `stable`, firmar una liga para VER un archivo) pasa; todo lo demás, si quien
// pide es Admin Jr, regresa un 403 con un mensaje claro, sin llegar a la base.
//
// Lo que NO pasa por la base (la IA de Anthropic y Gemini, los mensajes de Slack) se
// cierra con `assertPuedeEscribir()` en su propio punto único (lib/ia.ts, proveedor.ts,
// slack-api.ts, email.ts). Las pruebas (test-lib) fallan si otro archivo crea su propio cliente de IA.
//
// Quién es Admin Jr se sabe por DOS lecturas independientes — la marca que pone el proxy
// y la identidad de la sesión —, así que un tropiezo de una no abre el candado.

export class SoloLecturaError extends Error {
  constructor() {
    super(MSG_SOLO_LECTURA);
    this.name = "SoloLecturaError";
  }
}

/** ¿Quien hace esta request es Admin Jr? Fuera de una request (scripts, relojes sin
 *  sesión) no hay nadie, y no lo es. */
export async function esSoloLectura(): Promise<boolean> {
  try {
    const { headers } = await import("next/headers");
    if ((await headers()).get(HEADER_SOLO_LECTURA) === "1") return true;
  } catch {
    // fuera de una request: sigue con la identidad
  }
  try {
    const { getCurrentUser } = await import("./identity");
    return (await getCurrentUser())?.soloLectura === true;
  } catch {
    return false;
  }
}

/** Para lo que no pasa por la base (IA, Slack): lanza si quien pide es Admin Jr. */
export async function assertPuedeEscribir(): Promise<void> {
  if (await esSoloLectura()) throw new SoloLecturaError();
}

/** La respuesta que da la puerta: la forma de un error de PostgREST, para que la acción
 *  que llamó reciba `{ error }` con el mensaje y lo enseñe, en vez de tronar. */
function respuestaSoloLectura(): Response {
  return new Response(
    JSON.stringify({ code: "42501", message: MSG_SOLO_LECTURA, details: null, hint: null, error: "solo_lectura", statusCode: "403" }),
    { status: 403, headers: { "content-type": "application/json" } },
  );
}

/** El `fetch` con candado que usa supabaseAdmin(). */
export function fetchConCandado(base: typeof fetch = fetch): typeof fetch {
  return async (input, init) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    const method = init?.method ?? (input instanceof Request ? input.method : "GET");
    if (esEscritura(url, method) && (await esSoloLectura())) return respuestaSoloLectura();
    return base(input, init);
  };
}
