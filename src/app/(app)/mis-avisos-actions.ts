"use server";

import { getCurrentUser } from "@/lib/identity";
import { hasSupabase, supabaseAdmin } from "@/lib/supabase-admin";
import {
  EVENTO_PAQUETE, EVENTO_PIEZA, esModoAviso, filasDeModos, modoDe, type MisAvisos,
} from "@/lib/avisos-modo";

type FilaPref = { event_type: string; email: boolean; slack: boolean };

/** Las dos filas de preferencia de la persona (la del aviso por pieza y la del paquete). */
const leerFilas = (userId: string) =>
  supabaseAdmin().from("notification_prefs").select("event_type, email, slack").eq("profile_id", userId)
    .in("event_type", [EVENTO_PIEZA, EVENTO_PAQUETE]).returns<FilaPref[]>();

export type LeerMisAvisos =
  | { ok: true; modos: MisAvisos; correo: string | null; slackConectado: boolean }
  | { ok: false; error: string };

/**
 * «Mis avisos» del menú de cuenta del CLIENTE (F5, equipo 2026-12-20): cómo quiere que le
 * avisemos por correo y por Slack. Sólo una cuenta de cliente de verdad, y sólo la suya: la
 * identidad sale del servidor, nunca del navegador.
 */
export async function leerMisAvisos(): Promise<LeerMisAvisos> {
  if (!hasSupabase()) return { ok: false, error: "La base de datos no está configurada." };
  const yo = await getCurrentUser();
  if (!yo) return { ok: false, error: "Tu sesión venció. Vuelve a entrar." };
  if (yo.role !== "client" || !yo.clientId) return { ok: false, error: "Esto es para las cuentas de cliente." };
  const db = supabaseAdmin();
  const [perfil, prefs, slack] = await Promise.all([
    db.from("profiles").select("email, notify_email, notify_slack").eq("id", yo.userId)
      .maybeSingle<{ email: string | null; notify_email: boolean; notify_slack: boolean }>(),
    leerFilas(yo.userId),
    db.from("slack_conexiones").select("id", { count: "exact", head: true }).eq("client_id", yo.clientId).eq("active", true),
  ]);
  const error = perfil.error ?? prefs.error ?? slack.error;
  if (error || !perfil.data) {
    if (error) console.error("[mis-avisos] no se pudieron leer:", error.message);
    return { ok: false, error: "No se pudieron leer tus avisos. Intenta de nuevo." };
  }
  const pref = (evento: string) => prefs.data?.find((r) => r.event_type === evento);
  const pieza = pref(EVENTO_PIEZA), paquete = pref(EVENTO_PAQUETE);
  return {
    ok: true,
    modos: {
      email: modoDe(perfil.data.notify_email, pieza?.email, paquete?.email),
      slack: modoDe(perfil.data.notify_slack, pieza?.slack, paquete?.slack),
    },
    correo: perfil.data.email,
    slackConectado: (slack.count ?? 0) > 0,
  };
}

export async function guardarMisAvisos(entrada: MisAvisos): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!hasSupabase()) return { ok: false, error: "La base de datos no está configurada." };
  if (!esModoAviso(entrada?.email) || !esModoAviso(entrada?.slack)) return { ok: false, error: "Elige una opción para cada canal." };
  const yo = await getCurrentUser();
  if (!yo) return { ok: false, error: "Tu sesión venció. Vuelve a entrar." };
  if (yo.role !== "client" || !yo.clientId) return { ok: false, error: "Esto es para las cuentas de cliente." };
  const db = supabaseAdmin();
  const actuales = await leerFilas(yo.userId);
  if (actuales.error) {
    console.error("[mis-avisos] no se pudieron leer:", actuales.error.message);
    return { ok: false, error: "No se pudieron guardar tus avisos. Intenta de nuevo." };
  }
  const fila = (evento: string) => actuales.data?.find((r) => r.event_type === evento);
  const { perfil, prefs } = filasDeModos(
    { email: entrada.email, slack: entrada.slack },
    { pieza: fila(EVENTO_PIEZA), paquete: fila(EVENTO_PAQUETE) },
  );
  const ahora = new Date().toISOString();
  // Primero las preferencias y después el interruptor. Un canal que se apaga no toca sus filas:
  // si lo segundo falla, ese canal sigue avisando como antes.
  const { error: e1 } = await db.from("notification_prefs").upsert(
    prefs.map((p) => ({ profile_id: yo.userId, ...p, updated_at: ahora })),
    { onConflict: "profile_id,event_type" },
  );
  const { error: e2 } = e1 ? { error: null } : await db.from("profiles").update(perfil).eq("id", yo.userId).eq("role", "client");
  const error = e1 ?? e2;
  if (error) {
    console.error("[mis-avisos] no se pudieron guardar:", error.message);
    return { ok: false, error: "No se pudieron guardar tus avisos. Intenta de nuevo." };
  }
  return { ok: true };
}
