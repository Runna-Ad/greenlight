import "server-only";
import { supabaseAdmin } from "./supabase-admin";
import { cifrarToken, descifrarToken, llaveValida } from "./slack-cifrado";

// Hablar con Adobe (login) y con Frame.io V4 (paso 6, 0121). Sólo LEE de Frame.io.
// Datos de la API: tasks/research.md 2026-12-14 (docs oficiales leídas ese día).
// La credencial «OAuth Web App» vive en Adobe Developer Console, proyecto «Greenlight». El
// Client ID NO es secreto (va en la liga del login que ve cualquiera), por eso tiene un valor
// por defecto aquí; el Client Secret y la llave de cifrado viven SÓLO en Vercel
// (FRAMEIO_CLIENT_SECRET, FRAMEIO_TOKEN_KEY).

const IMS = "https://ims-na1.adobelogin.com/ims";
const API = "https://api.frame.io";
export const FRAMEIO_SCOPES = "openid,profile,email,offline_access,additional_info.roles";

export const frameioClientId = (): string => process.env.FRAMEIO_CLIENT_ID?.trim() || "8f7469c7f7af47d4a7b7dcf8f15fc5ab";
const secreto = (): string => process.env.FRAMEIO_CLIENT_SECRET?.trim() ?? "";
const llave = (): string => process.env.FRAMEIO_TOKEN_KEY?.trim() ?? "";

/** ¿Están el secreto y la llave en Vercel? Sin ellos no se ofrece conectar. */
export const frameioConfigurado = (): boolean => !!secreto() && llaveValida(llave());

/** La página de Adobe donde la persona entra y da permiso. */
export function urlLoginAdobe(state: string, redirectUri: string): string {
  const u = new URL(`${IMS}/authorize/v2`);
  u.searchParams.set("client_id", frameioClientId());
  u.searchParams.set("redirect_uri", redirectUri);
  u.searchParams.set("scope", FRAMEIO_SCOPES);
  u.searchParams.set("response_type", "code");
  u.searchParams.set("state", state);
  return u.toString();
}

export type Tokens = { access: string; refresh: string; expiraAt: string };

async function pedirTokens(form: Record<string, string>): Promise<{ ok: true; t: Tokens } | { ok: false; error: string }> {
  try {
    const r = await fetch(`${IMS}/token/v3`, {
      method: "POST",
      headers: {
        Authorization: `Basic ${Buffer.from(`${frameioClientId()}:${secreto()}`).toString("base64")}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams(form).toString(),
      signal: AbortSignal.timeout(15_000),
      cache: "no-store",
    });
    const j = (await r.json().catch(() => ({}))) as Record<string, unknown>;
    const access = typeof j.access_token === "string" ? j.access_token : "";
    const refresh = typeof j.refresh_token === "string" ? j.refresh_token : form.refresh_token ?? "";
    const exp = typeof j.expires_in === "number" ? j.expires_in : Number(j.expires_in) || 3600;
    if (!r.ok || !access) return { ok: false, error: `Adobe respondió ${r.status}: ${String(j.error ?? j.error_description ?? "sin token")}`.slice(0, 200) };
    if (!refresh) return { ok: false, error: "Adobe no entregó el permiso para seguir conectado (offline_access)." };
    return { ok: true, t: { access, refresh, expiraAt: new Date(Date.now() + exp * 1000).toISOString() } };
  } catch (e) {
    return { ok: false, error: `No se pudo hablar con Adobe: ${e instanceof Error ? e.message : String(e)}`.slice(0, 200) };
  }
}

export const canjearCodigo = (code: string) => pedirTokens({ grant_type: "authorization_code", code });

/** Tokens → texto cifrado; la cuenta de Frame.io va como dato autenticado (AAD). */
export const cifrarTokens = (t: Tokens, cuentaId: string): string =>
  cifrarToken(JSON.stringify({ a: t.access, r: t.refresh }), llave(), cuentaId);

function descifrarTokens(guardado: string, cuentaId: string): { a: string; r: string } | null {
  const txt = descifrarToken(guardado, llave(), cuentaId);
  if (!txt) return null;
  try {
    const j = JSON.parse(txt) as { a?: unknown; r?: unknown };
    return typeof j.a === "string" && typeof j.r === "string" ? { a: j.a, r: j.r } : null;
  } catch {
    return null;
  }
}

export type ConexionFrameio = {
  id: string;
  client_id: string;
  cuenta_id: string;
  token_cifrado: string;
  token_expira_at: string | null;
  reglas: unknown;
};

export const COLUMNAS_CONEXION = "id, client_id, cuenta_id, token_cifrado, token_expira_at, reglas";

/**
 * Un token de acceso que sirve AHORA. Si vence en menos de 5 min (o `forzar`), se renueva con el
 * refresh token y se guarda. Dos renovaciones a la vez: sólo una escribe (update condicional
 * sobre el cifrado que leímos); la otra relee y usa el de la primera.
 */
export async function tokenVigente(con: ConexionFrameio, forzar = false): Promise<{ ok: true; token: string } | { ok: false; error: string }> {
  const t = descifrarTokens(con.token_cifrado, con.cuenta_id);
  if (!t) return { ok: false, error: "No se pudo leer el login guardado (¿cambió FRAMEIO_TOKEN_KEY?). Conecta Frame.io otra vez." };
  const vence = con.token_expira_at ? Date.parse(con.token_expira_at) : 0;
  if (!forzar && vence - Date.now() > 5 * 60_000) return { ok: true, token: t.a };

  const nuevo = await pedirTokens({ grant_type: "refresh_token", refresh_token: t.r });
  const db = supabaseAdmin();
  if (!nuevo.ok) {
    // Si otro proceso renovó en medio (y Adobe cambió el refresh token), el nuestro ya no sirve
    // pero el suyo sí: se relee antes de dar la conexión por rota.
    const { data: fila } = await db.from("frameio_conexiones").select(COLUMNAS_CONEXION).eq("id", con.id).maybeSingle<ConexionFrameio>();
    if (fila && fila.token_cifrado !== con.token_cifrado) {
      const t2 = descifrarTokens(fila.token_cifrado, fila.cuenta_id);
      const vence2 = fila.token_expira_at ? Date.parse(fila.token_expira_at) : 0;
      if (t2 && vence2 - Date.now() > 60_000) { Object.assign(con, fila); return { ok: true, token: t2.a }; }
    }
    await db.from("frameio_conexiones").update({ ultimo_error: nuevo.error }).eq("id", con.id).eq("token_cifrado", con.token_cifrado);
    return { ok: false, error: `${nuevo.error} Conecta Frame.io otra vez si sigue pasando.` };
  }
  const cifrado = cifrarTokens(nuevo.t, con.cuenta_id);
  const { data } = await db
    .from("frameio_conexiones")
    .update({ token_cifrado: cifrado, token_expira_at: nuevo.t.expiraAt, ultimo_error: null })
    .eq("id", con.id)
    .eq("token_cifrado", con.token_cifrado)
    .select("id");
  if (data?.length) {
    con.token_cifrado = cifrado;
    con.token_expira_at = nuevo.t.expiraAt;
    return { ok: true, token: nuevo.t.access };
  }
  // Otro proceso renovó primero: se usa el suyo.
  const { data: fila } = await db.from("frameio_conexiones").select(COLUMNAS_CONEXION).eq("id", con.id).maybeSingle<ConexionFrameio>();
  const t2 = fila ? descifrarTokens(fila.token_cifrado, fila.cuenta_id) : null;
  if (!fila || !t2) return { ok: false, error: "La conexión con Frame.io cambió mientras se renovaba." };
  Object.assign(con, fila);
  return { ok: true, token: t2.a };
}

export type RespuestaFio<T> = { ok: true; data: T; status: number } | { ok: false; status: number; error: string };

const espera = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * GET/POST/DELETE a Frame.io V4 con el token vigente. `ruta` empieza con /v4/… (o es una liga
 * `links.next` de la misma API). 429 → espera (Retry-After o 1 s, 2 s) hasta 2 veces; 401 →
 * renueva el token una vez.
 */
export async function fio<T>(con: ConexionFrameio, ruta: string, init: { method?: string; body?: unknown } = {}): Promise<RespuestaFio<T>> {
  const url = ruta.startsWith("http") ? new URL(ruta) : new URL(ruta, API);
  if (url.origin !== API || !url.pathname.startsWith("/v4/")) return { ok: false, status: 0, error: "Ruta de Frame.io no válida." };
  let forzar = false;
  for (let intento = 0; intento < 4; intento++) {
    const tk = await tokenVigente(con, forzar);
    if (!tk.ok) return { ok: false, status: 401, error: tk.error };
    let r: Response;
    try {
      r = await fetch(url, {
        method: init.method ?? "GET",
        headers: {
          Authorization: `Bearer ${tk.token}`,
          Accept: "application/json",
          ...(init.body !== undefined ? { "Content-Type": "application/json" } : {}),
        },
        body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
        signal: AbortSignal.timeout(20_000),
        cache: "no-store",
      });
    } catch (e) {
      return { ok: false, status: 0, error: `Frame.io no respondió: ${e instanceof Error ? e.message : String(e)}`.slice(0, 200) };
    }
    if (r.status === 401 && !forzar) { forzar = true; continue; }
    if (r.status === 429 && intento < 2) {
      const ra = Number(r.headers.get("retry-after"));
      await espera(Number.isFinite(ra) && ra > 0 ? Math.min(ra, 10) * 1000 : 1000 * 2 ** intento);
      continue;
    }
    if (r.status === 204) return { ok: true, data: null as T, status: 204 };
    const j = (await r.json().catch(() => null)) as unknown;
    if (!r.ok) {
      const msg = j && typeof j === "object" ? JSON.stringify(j).slice(0, 200) : "";
      return { ok: false, status: r.status, error: `Frame.io respondió ${r.status} ${msg}`.trim() };
    }
    return { ok: true, data: j as T, status: r.status };
  }
  return { ok: false, status: 429, error: "Frame.io pidió esperar (demasiadas llamadas)." };
}

/** Todas las páginas de una lista (`data[]` + `links.next`), con tope para no quedarse dando
 *  vueltas. `truncado` = quedaron páginas sin leer (quien llama decide si eso es una falla). */
export async function fioTodo<T>(con: ConexionFrameio, ruta: string, maxPaginas = 20): Promise<{ ok: true; items: T[]; truncado: boolean } | { ok: false; error: string }> {
  const items: T[] = [];
  let siguiente: string | null = ruta;
  for (let p = 0; siguiente && p < maxPaginas; p++) {
    const r: RespuestaFio<{ data?: T[]; links?: { next?: string | null } }> = await fio(con, siguiente);
    if (!r.ok) return { ok: false, error: r.error };
    items.push(...(r.data?.data ?? []));
    siguiente = r.data?.links?.next ?? null;
  }
  return { ok: true, items, truncado: !!siguiente };
}
