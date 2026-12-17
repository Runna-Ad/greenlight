"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { supabaseAdmin, hasSupabase } from "@/lib/supabase-admin";
import { despacharAvisos } from "@/lib/notif-dispatch";
import { getCurrentUser } from "@/lib/identity";
import type { CorreccionTarget } from "@/app/(app)/[cliente]/tareas/[id]/correcciones-actions";
import { RESPUESTA_MAX } from "@/lib/correcciones";
import { ESTADOS_PORTAL } from "@/lib/portal-bucket";
import { puedeVerCliente } from "@/lib/cuentas-db";

export type PortalResultado = { ok: true } | { ok: false; error: string };

/** Tope de un cambio pedido por el cliente (se guarda, se pinta y va al modelo). */
const MAX_CAMBIO_CHARS = 4000;

/** Quién actúa en el portal. `pm` = su id de miembro cuando es de Cuentas escribiendo A NOMBRE del
 *  cliente (F1): lo que haga queda con su nombre. null = el cliente mismo, o el Master probando. */
type ActorPortal = { pm: string | null };

/**
 * ¿El usuario autenticado puede ACTUAR en el portal de ESTE slug (fijar/quitar/
 * enviar cambios, contestar)? Regresa quién es, o null si no. Sí cuando:
 *   · ES el cliente de esta marca (Partner — no otro tenant), o
 *   · es el MASTER BUILDER (Pedro), que puede actuar como cliente para reproducir
 *     o probar una queja ("el portal no me deja X"), o
 *   · es el PROJECT MANAGER que lleva este cliente: el cliente a veces pide ajustes fuera de
 *     Greenlight y él los pone a su nombre. APROBAR no: eso sólo el cliente (`clienteAprobar`).
 * Los demás roles de agencia (admin/lead) NO actúan: admin ve el portal en modo
 * SÓLO-LECTURA; lead ni siquiera entra (canSee). Cierra el hueco de que el path de
 * ESCRITURA confiaba en el slug de la URL. Con el login apagado no hay sesión → no
 * procede (correcto).
 */
async function quienActua(
  db: ReturnType<typeof supabaseAdmin>,
  clienteSlug: string,
): Promise<ActorPortal | null> {
  const u = await getCurrentUser();
  if (!u) return null;
  if (u.role === "master") return { pm: null }; // master actúa como cliente (test/soporte)
  if (u.role === "pm") return u.member && (await puedeVerCliente(clienteSlug)) ? { pm: u.member.id } : null;
  if (u.role !== "client" || !u.clientId) return null;
  const { data } = await db.from("clients").select("id").eq("slug", clienteSlug).maybeSingle();
  return (data as { id: string } | null)?.id === u.clientId ? { pm: null } : null;
}

/**
 * ¿La idea es de ESTE cliente y está publicada? El server action no confía en el
 * slug de la URL a ciegas — verifica el vínculo idea→brief→cliente. (Hoy es la
 * única protección real: sin login, RLS no participa. Al lanzar, el guard será la
 * sesión del cliente.)
 */
async function esDelCliente(
  db: ReturnType<typeof supabaseAdmin>,
  clienteSlug: string,
  ideaId: string,
): Promise<boolean> {
  const { data: idea } = await db
    .from("ideas")
    .select("brief_id, published_at, deleted_at")
    .eq("id", ideaId)
    .maybeSingle<{ brief_id: string; published_at: string | null; deleted_at: string | null }>();
  // En la papelera (0057) → el cliente no puede aprobar ni pedir cambios sobre ella,
  // aunque tuviera la pantalla abierta cuando la borraron.
  if (!idea || !idea.published_at || idea.deleted_at) return false;
  const { data: brief } = await db
    .from("briefs")
    .select("clients(slug)")
    .eq("id", idea.brief_id)
    .maybeSingle<{ clients: { slug: string } | null }>();
  return brief?.clients?.slug === clienteSlug;
}

/** Tras una acción del cliente que CAMBIA el estado (enviar cambios / aprobar), refresca
 *  el portal Y las superficies internas (tablero, Mi Trabajo, Entregas) — igual que las
 *  mutaciones internas (revalidateFor). Sin esto, "cliente aprobó → Greenlit" / "cliente
 *  pidió cambios" no llegaba al caché del router del equipo en una navegación suave. */
function revalidarPortalYEquipo(clienteSlug: string) {
  revalidatePath(`/${clienteSlug}/portal`);
  revalidatePath(`/${clienteSlug}/tablero`);
  revalidatePath("/mi-trabajo");
  revalidatePath("/entregas");
}

/**
 * El cliente FIJA un cambio localizado (selección de texto → nota), igual que un
 * lead pide una corrección, pero sin tipo de cambio. Se guarda al instante como
 * un "pin" pendiente; NO mueve el estado ni avisa hasta "Pedir cambios".
 */
export async function clienteFijarCambio(
  clienteSlug: string,
  ideaId: string,
  target: CorreccionTarget,
  body: string,
): Promise<PortalResultado> {
  if (!hasSupabase()) return { ok: false, error: "La base de datos no está configurada." };
  if (!body.trim()) return { ok: false, error: "Escribe qué quieres cambiar." };
  // Tope: el body de las server actions admite 10 MB y este texto se guarda, se pinta y
  // se manda al modelo de H.Ü.E. Un cambio pedido no necesita más de un par de párrafos.
  if (body.length > MAX_CAMBIO_CHARS) {
    return { ok: false, error: `El cambio es muy largo (máximo ${MAX_CAMBIO_CHARS} caracteres).` };
  }

  const db = supabaseAdmin();
  const actor = await quienActua(db, clienteSlug);
  if (!actor) return { ok: false, error: "No tienes acceso a este portal." };
  if (!(await esDelCliente(db, clienteSlug, ideaId))) {
    return { ok: false, error: "Esta idea no está disponible para revisión." };
  }
  const { error } = await db.rpc("rpc_client_add_change", {
    p_idea_id: ideaId,
    p_target_tabla: target.tabla,
    p_target_fila: target.filaId,
    p_target_campo: target.campo,
    p_target_label: target.label,
    p_body: body.trim(),
    p_target_quote: target.quote ?? null,
    p_target_start: target.start ?? null,
    p_target_end: target.end ?? null,
    p_actor_member: actor.pm,
  });
  if (error) return { ok: false, error: error.message };

  revalidatePath(`/${clienteSlug}/portal`);
  return { ok: true };
}

/** Quita un cambio aún sin enviar (borra el pin). Cada quien los suyos: el cliente los del cliente,
 *  un PM los que puso él. */
export async function clienteQuitarCambio(
  clienteSlug: string,
  ideaId: string,
  commentId: string,
): Promise<PortalResultado> {
  if (!hasSupabase()) return { ok: false, error: "La base de datos no está configurada." };

  const db = supabaseAdmin();
  const actor = await quienActua(db, clienteSlug);
  if (!actor) return { ok: false, error: "No tienes acceso a este portal." };
  if (!(await esDelCliente(db, clienteSlug, ideaId))) {
    return { ok: false, error: "Esta idea no está disponible para revisión." };
  }
  const { error } = await db
    .from("comments")
    .delete()
    .eq("id", commentId)
    .eq("idea_id", ideaId)
    .eq("kind", "client_change")
    .filter("author_member_id", actor.pm ? "eq" : "is", actor.pm)
    .is("ronda", null); // sólo BORRADORES sin enviar (0038: enviado = ronda asignada,
                        // ya no es borrador y no se puede quitar — sigue el lifecycle interno)
  if (error) return { ok: false, error: error.message };

  revalidatePath(`/${clienteSlug}/portal`);
  return { ok: true };
}

/**
 * El cliente CONTESTA en el hilo de un cambio suyo ya enviado (0083). Le llega al lead
 * (bell + email). Sólo en sus cambios, sólo con la pieza a la vista en su portal; la RPC
 * vuelve a exigir que el cambio sea suyo (client_change enviado de ESTA idea).
 */
export async function clienteResponderCambio(
  clienteSlug: string,
  ideaId: string,
  commentId: string,
  body: string,
): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  if (!hasSupabase()) return { ok: false, error: "La base de datos no está configurada." };
  const texto = body.trim();
  if (!texto) return { ok: false, error: "Escribe tu respuesta." };
  if (texto.length > RESPUESTA_MAX) {
    return { ok: false, error: `La respuesta pasa de ${RESPUESTA_MAX} caracteres.` };
  }

  const db = supabaseAdmin();
  const actor = await quienActua(db, clienteSlug);
  if (!actor) return { ok: false, error: "No tienes acceso a este portal." };
  if (!(await esDelCliente(db, clienteSlug, ideaId))) {
    return { ok: false, error: "Esta idea no está disponible para revisión." };
  }
  // La pieza tiene que estar A LA VISTA en su portal (pestaña vieja de una tarea que el
  // equipo ya regresó a producción interna → no).
  const { data: idea } = await db.from("ideas").select("status").eq("id", ideaId).maybeSingle<{ status: string }>();
  if (!idea || !(ESTADOS_PORTAL as string[]).includes(idea.status)) {
    return { ok: false, error: "Esta pieza ya no está en tu portal. Recarga la página." };
  }

  // Sólo cambios que el cliente VE en su portal: suyos, enviados y anclados a un campo
  // (mismo filtro que portal-data). Un client_change legacy sin campo no se lista allá.
  const { data: cambio } = await db
    .from("comments")
    .select("id")
    .eq("id", commentId)
    .eq("idea_id", ideaId)
    .eq("kind", "client_change")
    .not("ronda", "is", null)
    .not("target_campo", "is", null)
    .maybeSingle();
  if (!cambio) return { ok: false, error: "Ese cambio ya no existe." };

  const u = await getCurrentUser();
  const { data, error } = await db.rpc("rpc_responder_cambio", {
    p_comment_id: commentId,
    p_idea_id: ideaId,
    p_body: texto,
    p_de_cliente: true,
    p_para_cliente: false,
    p_actor_member: actor.pm,
    p_actor_profile: u?.userId ?? null,
  });
  if (error?.code === "23503") return { ok: false, error: "Ese cambio ya no existe." };
  if (error) return { ok: false, error: error.message };

  revalidatePath(`/${clienteSlug}/portal`);
  revalidatePath("/[cliente]/tareas/[id]", "page");
  after(() => despacharAvisos());
  return { ok: true, id: data as string };
}

/** El cliente ENVÍA todos sus cambios pendientes al equipo (published→in_corrections). Un PM, los que
 *  puso él (0130). */
export async function clienteEnviarCambios(
  clienteSlug: string,
  ideaId: string,
): Promise<PortalResultado> {
  if (!hasSupabase()) return { ok: false, error: "La base de datos no está configurada." };

  const db = supabaseAdmin();
  const actor = await quienActua(db, clienteSlug);
  if (!actor) return { ok: false, error: "No tienes acceso a este portal." };
  if (!(await esDelCliente(db, clienteSlug, ideaId))) {
    return { ok: false, error: "Esta idea no está disponible para revisión." };
  }
  const { error } = await db.rpc("rpc_client_submit_changes", { p_idea_id: ideaId, p_actor_member: actor.pm });
  if (error) return { ok: false, error: error.message };

  revalidarPortalYEquipo(clienteSlug);
  after(() => despacharAvisos());
  return { ok: true };
}

/** El cliente aprueba una idea publicada. Sólo él (o el Master probando): Cuentas pide cambios a su
 *  nombre, pero no aprueba por él. */
export async function clienteAprobar(
  clienteSlug: string,
  ideaId: string,
): Promise<PortalResultado> {
  if (!hasSupabase()) return { ok: false, error: "La base de datos no está configurada." };

  const db = supabaseAdmin();
  const actor = await quienActua(db, clienteSlug);
  if (!actor) return { ok: false, error: "No tienes acceso a este portal." };
  if (actor.pm) return { ok: false, error: "Aprobar le toca al cliente." };
  if (!(await esDelCliente(db, clienteSlug, ideaId))) {
    return { ok: false, error: "Esta idea no está disponible para revisión." };
  }
  const { error } = await db.rpc("rpc_client_approve", { p_idea_id: ideaId });
  if (error) return { ok: false, error: error.message };

  revalidarPortalYEquipo(clienteSlug);
  after(() => despacharAvisos());
  return { ok: true };
}
