import { after } from "next/server";
import { supabaseAdmin, hasSupabase } from "@/lib/supabase-admin";
import { getCurrentUser } from "@/lib/identity";
import { canAdmin } from "@/lib/roles";
import { canjearCodigo, cifrarTokens, frameioConfigurado, COLUMNAS_CONEXION, type ConexionFrameio } from "@/lib/frameio-api";
import { registrarWebhooks, revisarConexion } from "@/lib/frameio-sync";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

/**
 * Regreso de «Conectar Frame.io» (paso 6, 0121). Adobe manda aquí `code` y `state` (el id del
 * inicio, de un solo uso, 10 min). Pide sesión de un admin, y que sea LA MISMA persona que
 * empezó (contra CSRF). Guarda el login CIFRADO, pide los avisos (webhooks) a Frame.io y lee
 * una primera vez lo que ya hay (sin mover tarjetas: la primera lectura sólo guarda).
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const volver = (estado: "ok" | "error", msg: string) =>
    Response.redirect(new URL(`/admin?tab=integraciones&frameio=${estado}&msg=${encodeURIComponent(msg.slice(0, 160))}`, url.origin), 303);

  if (url.searchParams.get("error")) return volver("error", "Se canceló el login de Adobe. No se conectó nada.");
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state") ?? "";
  if (!code || !/^[0-9a-f-]{36}$/i.test(state)) return volver("error", "Liga de regreso inválida.");
  if (!hasSupabase() || !frameioConfigurado()) return volver("error", "Falta configurar Frame.io en Vercel.");

  const u = await getCurrentUser();
  if (!u || !canAdmin(u.role) || u.soloLectura) return volver("error", "Inicia sesión como admin para conectar Frame.io.");
  const db = supabaseAdmin();

  // Se aparta el state ANTES de hablar con Adobe: sirve una sola vez, y sólo a quien lo creó.
  const { data: st } = await db.from("frameio_estados")
    .update({ usado_at: new Date().toISOString() })
    .eq("id", state).eq("creado_por", u.userId).is("usado_at", null).gt("expira_at", new Date().toISOString())
    .select("client_id, redirect_uri")
    .maybeSingle<{ client_id: string; redirect_uri: string }>();
  if (!st) return volver("error", "Este intento ya se usó o venció (10 min). Vuelve a dar Conectar.");
  if (new URL(st.redirect_uri).origin !== url.origin) return volver("error", "El regreso no coincide con el dominio de inicio.");

  try {
    const t = await canjearCodigo(code);
    if (!t.ok) return volver("error", t.error);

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
    if (!me.ok || !cuentas.ok) return volver("error", `Frame.io no dejó leer la cuenta (${me.status}/${cuentas.status}).`);
    const lista = cuentas.j?.data ?? [];
    if (lista.length !== 1) {
      return volver("error", lista.length ? `Ese login ve ${lista.length} cuentas de Frame.io; entra con la cuenta del cliente.` : "Ese login no tiene ninguna cuenta de Frame.io.");
    }
    const cuenta = lista[0];
    if (!/^[0-9a-f-]{36}$/i.test(cuenta.id)) return volver("error", "Frame.io regresó una cuenta con un id inesperado.");

    // Una cuenta por cliente y un cliente por cuenta.
    const { data: otra } = await db.from("frameio_conexiones").select("client_id").eq("cuenta_id", cuenta.id).maybeSingle<{ client_id: string }>();
    if (otra && otra.client_id !== st.client_id) return volver("error", "Esa cuenta de Frame.io ya está conectada a otro cliente.");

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
    if (error || !guardada) return volver("error", "No se pudo guardar la conexión.");

    const w = await registrarWebhooks(db, guardada, `${url.origin}/api/frameio/webhook`);
    if (!w.ok) {
      await db.from("frameio_conexiones").update({ ultimo_error: `Avisos: ${w.error}`.slice(0, 300) }).eq("id", guardada.id);
      return volver("error", `Conectado, pero Frame.io no aceptó los avisos: ${w.error}`);
    }
    // La primera lectura va después de responder (puede tardar).
    after(async () => {
      const r = await revisarConexion(supabaseAdmin(), guardada).catch((e) => ({ error: e instanceof Error ? e.message : String(e) }));
      if ("error" in r && r.error) console.error("[frameio] primera lectura:", r.error);
    });
    return volver("ok", `Frame.io conectado: ${cuenta.display_name ?? "cuenta"} (${w.n} espacio${w.n === 1 ? "" : "s"} con avisos).`);
  } catch (e) {
    console.error("[frameio-callback]", e instanceof Error ? e.message : e);
    return volver("error", "No se pudo conectar. Intenta otra vez.");
  }
}
