import { after } from "next/server";
import { supabaseAdmin, hasSupabase } from "@/lib/supabase-admin";
import { getCurrentUser } from "@/lib/identity";
import { canAdmin } from "@/lib/roles";
import { canjearCodigo, cifrarTokens, frameioConfigurado, COLUMNAS_CONEXION, type ConexionFrameio } from "@/lib/frameio-api";
import { asegurarWebhooks, revisarConexion, ORIGEN_PRODUCCION } from "@/lib/frameio-sync";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

/**
 * Regreso de «Conectar Frame.io» (paso 6, 0121). Adobe manda aquí `code` y `state` (el id del
 * inicio, de un solo uso, 10 min). Pide sesión de un admin, y que sea LA MISMA persona que
 * empezó (contra CSRF). Guarda el login CIFRADO, pide los avisos (webhooks) a Frame.io si esto
 * es el sitio en vivo, y lee una primera vez lo que ya hay (sin mover tarjetas: la primera
 * lectura sólo guarda). Volver a entrar con la MISMA cuenta renueva el login; con otra cuenta se
 * pide desconectar primero (lo guardado es de la cuenta vieja).
 * La pantalla recibe sólo un código (?frameio=…); el texto vive en MENSAJES_FRAMEIO.
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const volver = (codigo: string) =>
    Response.redirect(new URL(`/admin?tab=integraciones&frameio=${codigo}`, url.origin), 303);

  if (url.searchParams.get("error")) return volver("cancelado");
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state") ?? "";
  if (!code || !/^[0-9a-f-]{36}$/i.test(state)) return volver("liga");
  if (!hasSupabase() || !frameioConfigurado()) return volver("config");

  const u = await getCurrentUser();
  if (!u || !canAdmin(u.role) || u.soloLectura) return volver("sesion");
  const db = supabaseAdmin();

  // Se aparta el state ANTES de hablar con Adobe: sirve una sola vez, y sólo a quien lo creó.
  const { data: st } = await db.from("frameio_estados")
    .update({ usado_at: new Date().toISOString() })
    .eq("id", state).eq("creado_por", u.userId).is("usado_at", null).gt("expira_at", new Date().toISOString())
    .select("client_id, redirect_uri")
    .maybeSingle<{ client_id: string; redirect_uri: string }>();
  if (!st) return volver("vencido");
  if (new URL(st.redirect_uri).origin !== url.origin) return volver("dominio");

  try {
    const t = await canjearCodigo(code);
    if (!t.ok) { console.error("[frameio-callback] Adobe:", t.error); return volver("adobe"); }

    // Con el token recién dado (aún sin guardar), quién es y qué cuentas de Frame.io ve.
    const conToken = async <T,>(ruta: string) => {
      const r = await fetch(new URL(ruta, "https://api.frame.io"), {
        headers: { Authorization: `Bearer ${t.t.access}`, Accept: "application/json" },
        signal: AbortSignal.timeout(20_000), cache: "no-store",
      });
      return { ok: r.ok, status: r.status, j: (await r.json().catch(() => null)) as T | null };
    };
    const me = await conToken<{ data?: { email?: string } }>("/v4/me");
    const cuentas = await conToken<{ data?: { id: string; display_name?: string }[] }>("/v4/accounts");
    if (!me.ok || !cuentas.ok) { console.error("[frameio-callback] leer cuenta:", me.status, cuentas.status); return volver("cuenta-leer"); }
    const lista = cuentas.j?.data ?? [];
    if (lista.length !== 1) return volver(lista.length ? "varias-cuentas" : "sin-cuenta");
    const cuenta = lista[0];
    if (!/^[0-9a-f-]{36}$/i.test(cuenta.id)) return volver("cuenta-leer");

    // Una cuenta por cliente y un cliente por cuenta.
    const { data: otra } = await db.from("frameio_conexiones").select("client_id").eq("cuenta_id", cuenta.id).maybeSingle<{ client_id: string }>();
    if (otra && otra.client_id !== st.client_id) return volver("otro-cliente");
    const { data: suya } = await db.from("frameio_conexiones").select("cuenta_id").eq("client_id", st.client_id).maybeSingle<{ cuenta_id: string }>();
    if (suya && suya.cuenta_id !== cuenta.id) return volver("otra-cuenta");

    const { data: guardada, error } = await db.from("frameio_conexiones").upsert({
      client_id: st.client_id,
      cuenta_id: cuenta.id,
      cuenta_nombre: cuenta.display_name ?? null,
      usuario_email: me.j?.data?.email ?? null,
      token_cifrado: cifrarTokens(t.t, cuenta.id),
      token_expira_at: t.t.expiraAt,
      conectado_por: u.userId,
      ultimo_error: null,
    }, { onConflict: "client_id" }).select(COLUMNAS_CONEXION).single<ConexionFrameio>();
    if (error || !guardada) return volver("guardar");

    // Los avisos sólo apuntan al sitio en vivo. Desde una preview no se piden: el reloj de cada
    // hora (que corre en vivo) los pide cuando falten.
    let codigo = "ok";
    if (url.origin === ORIGEN_PRODUCCION) {
      const w = await asegurarWebhooks(db, guardada);
      if (!w.ok) {
        console.error("[frameio-callback] avisos:", w.error);
        await db.from("frameio_conexiones").update({ ultimo_error: `Avisos: ${w.error}`.slice(0, 300) }).eq("id", guardada.id);
        codigo = "avisos";
      }
    } else {
      codigo = "ok-sin-avisos";
    }
    // La primera lectura va después de responder (puede tardar).
    after(async () => {
      try {
        await revisarConexion(supabaseAdmin(), guardada, Date.now() + 240_000);
      } catch (e) {
        console.error("[frameio] primera lectura:", e instanceof Error ? e.message : e);
      }
    });
    return volver(codigo);
  } catch (e) {
    console.error("[frameio-callback]", e instanceof Error ? e.message : e);
    return volver("error");
  }
}
