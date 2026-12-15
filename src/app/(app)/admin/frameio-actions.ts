"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { supabaseAdmin, hasSupabase } from "@/lib/supabase-admin";
import { getCurrentUser } from "@/lib/identity";
import { canAdmin } from "@/lib/roles";
import { dominioDeEstaPeticion } from "@/lib/dominios-app";
import { COLUMNAS_CONEXION, fio, fioTodo, frameioConfigurado, urlLoginAdobe, type ConexionFrameio } from "@/lib/frameio-api";
import { drenarPendientes, revisarConexion } from "@/lib/frameio-sync";
import { etiquetasValidas, reglasValidas, type EtiquetaFrameio, type ReglaFrameio } from "@/lib/frameio";

// Admin ▸ Integraciones ▸ Frame.io (paso 6, 0121). Sólo admin/master, en la pantalla Y aquí.

type Res = { ok: true } | { ok: false; error: string };

async function gate(): Promise<{ userId: string } | null> {
  if (!hasSupabase()) return null;
  const u = await getCurrentUser();
  if (!u || !canAdmin(u.role) || u.soloLectura) return null;
  return { userId: u.userId };
}

export type ConexionFrameioFila = {
  clienteId: string;
  cliente: string;
  cuenta: string | null;
  email: string | null;
  desde: string;
  revisado: string | null;
  error: string | null;
  reglas: ReglaFrameio[];
  etiquetas: EtiquetaFrameio[];
  piezas: number;
  eventos: number;
};

export type EstadoFrameio = {
  configurado: boolean;
  conexiones: ConexionFrameioFila[];
  clientes: { id: string; name: string }[];
};

export async function estadoFrameio(): Promise<{ ok: true; datos: EstadoFrameio } | { ok: false; error: string }> {
  if (!hasSupabase()) return { ok: false, error: "Base de datos no configurada." };
  const u = await getCurrentUser();
  if (!u || !canAdmin(u.role)) return { ok: false, error: "Sólo un admin ve las integraciones." };
  const db = supabaseAdmin();
  const [conRes, cliRes] = await Promise.all([
    db.from("frameio_conexiones")
      .select("id, client_id, cuenta_nombre, usuario_email, created_at, revisado_at, ultimo_error, reglas, clients(name)")
      .order("created_at"),
    db.from("clients").select("id, name").eq("active", true).order("name"),
  ]);
  if (conRes.error || cliRes.error) return { ok: false, error: "No se pudo leer la conexión con Frame.io." };
  type Fila = {
    id: string; client_id: string; cuenta_nombre: string | null; usuario_email: string | null; created_at: string;
    revisado_at: string | null; ultimo_error: string | null; reglas: unknown; clients: { name: string } | null;
  };
  const filas = (conRes.data ?? []) as unknown as Fila[];
  const conexiones: ConexionFrameioFila[] = [];
  for (const c of filas) {
    const [p, e] = await Promise.all([
      db.from("frameio_archivos").select("file_id", { count: "exact", head: true }).eq("conexion_id", c.id).not("idea_id", "is", null).eq("borrado", false),
      db.from("frameio_eventos").select("id", { count: "exact", head: true }).eq("client_id", c.client_id),
    ]);
    conexiones.push({
      clienteId: c.client_id, cliente: c.clients?.name ?? "—", cuenta: c.cuenta_nombre, email: c.usuario_email,
      desde: c.created_at, revisado: c.revisado_at, error: c.ultimo_error, reglas: reglasValidas(c.reglas), etiquetas: etiquetasValidas(c.reglas),
      piezas: p.count ?? 0, eventos: e.count ?? 0,
    });
  }
  return { ok: true, datos: { configurado: frameioConfigurado(), conexiones, clientes: (cliRes.data ?? []) as { id: string; name: string }[] } };
}

/** Empieza «Conectar Frame.io» (o «Volver a entrar» si el login guardado dejó de servir): un
 *  `state` de un solo uso (10 min) y la página de Adobe. El regreso cae en el MISMO dominio (en
 *  vivo o la preview de la rama), que tiene que estar dado de alta en la credencial de Adobe. */
export async function iniciarFrameio(clienteId: string): Promise<{ ok: true; url: string } | { ok: false; error: string }> {
  const g = await gate();
  if (!g) return { ok: false, error: "Sólo un admin conecta Frame.io." };
  if (!frameioConfigurado()) return { ok: false, error: "Falta FRAMEIO_CLIENT_SECRET o FRAMEIO_TOKEN_KEY en Vercel." };
  if (typeof clienteId !== "string" || !/^[0-9a-f-]{36}$/i.test(clienteId)) return { ok: false, error: "Elige el cliente." };
  const db = supabaseAdmin();
  const { data: cli } = await db.from("clients").select("id").eq("id", clienteId).eq("active", true).maybeSingle();
  if (!cli) return { ok: false, error: "Ese cliente no existe." };
  const host = await dominioDeEstaPeticion();
  if (!host) return { ok: false, error: "Conecta desde el dominio de Greenlight." };
  const redirectUri = `https://${host}/api/frameio/callback`;
  const { data: st, error } = await db.from("frameio_estados")
    .insert({ client_id: clienteId, creado_por: g.userId, redirect_uri: redirectUri }).select("id").single<{ id: string }>();
  if (error || !st) return { ok: false, error: "No se pudo empezar la conexión." };
  return { ok: true, url: urlLoginAdobe(st.id, redirectUri) };
}

async function conexionDe(clienteId: string): Promise<ConexionFrameio | null> {
  if (typeof clienteId !== "string" || !/^[0-9a-f-]{36}$/i.test(clienteId)) return null;
  const { data } = await supabaseAdmin().from("frameio_conexiones").select(COLUMNAS_CONEXION).eq("client_id", clienteId).maybeSingle<ConexionFrameio>();
  return data ?? null;
}

/** Quita la conexión: borra los avisos en Frame.io (lo que se pueda) y el login guardado. Lo que ya
 *  se guardó de sus piezas se va con ella; la bitácora de avisos se queda (es del cliente, para
 *  el score de Diseño). */
export async function desconectarFrameio(clienteId: string): Promise<Res> {
  const g = await gate();
  if (!g) return { ok: false, error: "Sólo un admin desconecta Frame.io." };
  const con = await conexionDe(clienteId);
  if (!con) return { ok: false, error: "Ese cliente no tiene Frame.io conectado." };
  const db = supabaseAdmin();
  const { data: ws } = await db.from("frameio_webhooks").select("id").eq("conexion_id", con.id);
  for (const w of (ws ?? []) as { id: string }[]) {
    const r = await fio(con, `/v4/accounts/${con.cuenta_id}/webhooks/${encodeURIComponent(w.id)}`, { method: "DELETE" });
    if (!r.ok && r.status !== 404) console.error("[frameio] desconectar: no se borró un webhook:", r.error);
  }
  const { error } = await db.from("frameio_conexiones").delete().eq("id", con.id);
  if (error) return { ok: false, error: "No se pudo desconectar." };
  revalidatePath("/admin");
  return { ok: true };
}

export type CampoFrameio = { nombre: string; tipo: "select" | "toggle"; opciones: string[] };

/** Los campos de la cuenta que pueden mover tarjetas (listas de opciones y switches), con sus
 *  opciones reales, para armar las reglas. */
export async function camposFrameio(clienteId: string): Promise<{ ok: true; campos: CampoFrameio[] } | { ok: false; error: string }> {
  const g = await gate();
  if (!g) return { ok: false, error: "Sólo un admin ve los campos." };
  const con = await conexionDe(clienteId);
  if (!con) return { ok: false, error: "Ese cliente no tiene Frame.io conectado." };
  type Def = { name?: string; field_type?: string; field_configuration?: { options?: { display_name?: string }[] } };
  const r = await fioTodo<Def>(con, `/v4/accounts/${con.cuenta_id}/metadata/field_definitions`);
  if (!r.ok) return { ok: false, error: r.error };
  const campos: CampoFrameio[] = r.items.flatMap((d): CampoFrameio[] => {
    const nombre = typeof d.name === "string" ? d.name.trim() : "";
    if (!nombre) return [];
    if (d.field_type === "toggle") return [{ nombre, tipo: "toggle", opciones: [] }];
    if (d.field_type !== "select" && d.field_type !== "select_multi") return [];
    const opciones = (d.field_configuration?.options ?? [])
      .map((o) => (typeof o.display_name === "string" ? o.display_name.trim() : ""))
      .filter(Boolean);
    return [{ nombre, tipo: "select", opciones }];
  });
  // Sin ningún campo que sirva: se dice qué regresó Frame.io (cuántos y de qué tipo), para no
  // adivinar si es la cuenta, el permiso o el formato.
  if (!campos.length) {
    const tipos = [...new Set(r.items.map((d) => String(d.field_type ?? "sin tipo")))].join(", ");
    return { ok: false, error: `Frame.io regresó ${r.items.length} campo${r.items.length === 1 ? "" : "s"}${tipos ? ` (tipos: ${tipos})` : ""} y ninguno es lista u opción de prendido/apagado.`.slice(0, 300) };
  }
  return { ok: true, campos };
}

/** Guarda las reglas de columna y las etiquetas de la tarjeta (en la misma lista `reglas`). */
export async function guardarReglasFrameio(clienteId: string, reglas: unknown, etiquetas: unknown = []): Promise<Res> {
  const g = await gate();
  if (!g) return { ok: false, error: "Sólo un admin cambia las reglas." };
  const con = await conexionDe(clienteId);
  if (!con) return { ok: false, error: "Ese cliente no tiene Frame.io conectado." };
  const limpias = reglasValidas(reglas);
  if (!Array.isArray(reglas) || limpias.length !== reglas.length) return { ok: false, error: "Hay una regla incompleta." };
  const etq = etiquetasValidas(etiquetas);
  if (!Array.isArray(etiquetas) || etq.length !== etiquetas.length) return { ok: false, error: "Hay una etiqueta incompleta (necesita texto, de 1 a 30 letras)." };
  const { error } = await supabaseAdmin().from("frameio_conexiones").update({ reglas: [...limpias, ...etq] }).eq("id", con.id);
  if (error) return { ok: false, error: "No se pudieron guardar las reglas." };
  revalidatePath("/admin");
  return { ok: true };
}

/** «Revisar ahora»: lo mismo que el reloj de cada hora, para un cliente. Corre después de
 *  contestar, dentro del tope de la página de Admin (60 s): unos 45 s de trabajo. Lo que no
 *  alcance sigue al picarle otra vez (va primero lo nuevo) o en la revisión de cada hora. El
 *  resultado se ve en «revisado …» o en el error de la fila. */
export async function revisarFrameioAhora(clienteId: string): Promise<Res> {
  const g = await gate();
  if (!g) return { ok: false, error: "Sólo un admin revisa Frame.io." };
  const con = await conexionDe(clienteId);
  if (!con) return { ok: false, error: "Ese cliente no tiene Frame.io conectado." };
  after(async () => {
    const db = supabaseAdmin();
    try {
      const hasta = Date.now() + 45_000;
      await drenarPendientes(db, con, Date.now() + 10_000);
      await revisarConexion(db, con, hasta);
    } catch (e) {
      console.error("[frameio] revisar ahora:", e instanceof Error ? e.message : e);
      await db.from("frameio_conexiones").update({ ultimo_error: "La revisión falló; vuelve a intentar en unos minutos." }).eq("id", con.id);
    }
  });
  return { ok: true };
}
