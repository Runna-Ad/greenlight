"use server";

import { revalidatePath } from "next/cache";
import { supabaseAdmin, hasSupabase } from "@/lib/supabase-admin";
import { getViewAs } from "@/lib/view-as";
import { getSoyId } from "@/lib/soy";
import { getCurrentUser } from "@/lib/identity";
import { EVENTOS_VALIDOS, SCOPES_VALIDOS, type MisPrefs } from "@/lib/notif-eventos";
import { CLIENT_TYPES } from "@/lib/notif-routing";
import { canAdmin, canAssignAdmins } from "@/lib/roles";
import { ESTADOS_ACTIVOS } from "@/lib/workload";
import { slugify } from "@/lib/slug";
import { normalizarPreset, presetVacio, validarPreset, type PresetGuardado } from "@/lib/prisma/preset";
import { prismaActivo } from "@/lib/prisma/flags";
import { sendEmail, hasEmail } from "@/lib/email";
import { htmlFor, textFor } from "@/lib/email-template";
import { MAX_BYTES, EXT_POR_MIME, sniffImageMime } from "@/lib/referencia";
import { TIPOGRAFIAS_BUCKET, TIPOGRAFIA_MAX_BYTES, TIPOGRAFIAS_POR_CLIENTE_MAX, archivoVisible, faltaTablaTipografias, leerTipografia, rutaTipografia } from "@/lib/prisma/formatos/tipografias";
import { acomodarRolRama, esRama, esSinTrack, type MiembroRow, type Rama, type RolAsignable } from "@/lib/equipo";
import { esSlackUserId } from "@/lib/slack-routing";
import { BUCKET_EQUIPO } from "@/lib/persona-avatar";

const SLACK_ID_INVALIDO = "Ese Slack member ID no es válido: empieza con U y viene en el perfil de Slack ▸ Copy member ID.";
import { esRangoActividad, rangoFechas } from "@/lib/prisma/formatos/actividad";
import type {
  ActividadRow,
  ClienteConMarcas,
  ConteosActividad,
  LineaActividad,
  PanelActividad,
  PersonaActividad,
  ProyectoActividad,
  IntegracionesEstado,
  MarcaLogo,
  MarcaOpt,
  SnippetKind,
  SnippetRow,
  TipografiaGuardada,
  TipografiasEstado,
} from "@/lib/admin-tipos";

const APP_URL = process.env.APP_URL ?? "https://runna-greenlight.vercel.app";

// "Carga viva" = ESTADOS_ACTIVOS (complemento de TERMINALES) — UNA sola definición,
// compartida con Workload/Performance/Clientes, en lib/workload (importada arriba).

/**
 * El equipo (track_members), activos e inactivos, con su carga de trabajo viva.
 * La carga se cuenta en JS sobre 2 queries pequeñas (≈32 ideas) en vez de pelear
 * con el embedding de PostgREST.
 */
export async function listarEquipo(): Promise<MiembroRow[]> {
  // Gate propio (no sólo el de la página): devuelve el roster con emails + Slack IDs;
  // sólo admin+. Espeja lo que ya hacían los loaders hermanos (invitaciones/HUB). (reap S2)
  if (!canAdmin(await getViewAs())) return [];
  if (!hasSupabase()) return [];
  const db = supabaseAdmin();

  const { data: miembros } = await db
    .from("track_members")
    .select("id, name, track, tracks, rama, color, role, email, slack_user_id, es_lead, active, notify_email, notify_slack, prisma_acceso, hue_creativo, talentos_acceso, sort_order")
    .order("track", { ascending: true })
    .order("sort_order", { ascending: true });

  const rows = (miembros ?? []) as Omit<MiembroRow, "carga" | "clientes">[];

  // Los clientes de cada Project Manager (0130): filas de «todo el cliente» en cliente_equipo.
  const pms = rows.filter((r) => r.role === "pm").map((r) => r.id);
  const { data: lleva, error: eLleva } = pms.length
    ? await db.from("cliente_equipo").select("member_id, client_id").in("member_id", pms).is("division_id", null)
        .returns<{ member_id: string; client_id: string }[]>()
    : { data: [], error: null };
  if (eLleva) console.error("listarEquipo (clientes de Cuentas):", eLleva.message);
  const clientesDe = new Map<string, string[]>();
  for (const f of lleva ?? []) clientesDe.set(f.member_id, [...(clientesDe.get(f.member_id) ?? []), f.client_id]);

  // Acotado al working set (patrón de cargarWorkload): sólo ideas VIVAS y activas, y
  // sólo las asignaciones de ésas. Antes se leían las dos tablas ENTERAS — crecen con el
  // histórico y PostgREST corta en silencio al tope de filas. (reap 2026-09-02)
  const { data: ideas } = await db
    .from("ideas")
    .select("id")
    .is("deleted_at", null) // Papelera 0057: una tarea borrada no le pesa a nadie.
    .in("status", ESTADOS_ACTIVOS);
  const activas = ((ideas ?? []) as { id: string }[]).map((i) => i.id);
  const { data: asigs } = activas.length
    ? await db.from("idea_assignments").select("member_id, idea_id").in("idea_id", activas).not("member_id", "is", null)
    : { data: [] as { member_id: string | null; idea_id: string }[] };
  const carga = new Map<string, number>();
  for (const a of (asigs ?? []) as { member_id: string | null; idea_id: string }[]) {
    if (!a.member_id) continue;
    carga.set(a.member_id, (carga.get(a.member_id) ?? 0) + 1);
  }

  return rows.map((r) => ({ ...r, carga: carga.get(r.id) ?? 0, clientes: clientesDe.get(r.id) ?? [] }));
}

type Guardado = { ok: boolean; error?: string };

// Sólo estos campos se pueden editar desde el panel (whitelist — nunca el id ni
// profile_id, que es el puente con auth).
const CAMPOS_EDITABLES = new Set([
  "name",
  "color",
  "track",
  "tracks",
  "rama",
  "role",
  "email",
  "slack_user_id",
  "active",
  "notify_email",
  "notify_slack",
  "prisma_acceso",
  "hue_creativo",
  "talentos_acceso",
]);

const TRACKS_VALIDOS = new Set(["real", "normal"]);

// Ser lead se DERIVA del rol: un Dept Head / Lead es lead, nadie más. (Antes era
// un toggle "Puede ser lead" aparte — redundante con el rol.)
const esLeadDeRol = (role: unknown): boolean => role === "lead";

// Sólo el Master Builder puede nombrar admins/master; un admin gestiona al
// resto del equipo pero no crea otro admin.
const ROLES_SOLO_MASTER = new Set(["admin", "master"]);

/** Edita un miembro (guardado inmediato, como en SnapTrack). Sólo admin+; y sólo
 *  el master puede poner el rol en admin/master. */
export async function guardarMiembro(
  id: string,
  patch: Record<string, unknown>,
): Promise<Guardado> {
  if (!hasSupabase()) return { ok: false, error: "La base de datos no está configurada." };
  const rol = await getViewAs();
  if (!canAdmin(rol)) return { ok: false, error: "Sólo un admin edita el equipo." };
  if (ROLES_SOLO_MASTER.has(String(patch.role)) && !canAssignAdmins(rol)) {
    return { ok: false, error: "Sólo el Master Builder puede nombrar admins." };
  }
  if ("prisma_acceso" in patch && (!canAssignAdmins(rol) || typeof patch.prisma_acceso !== "boolean")) {
    return { ok: false, error: "Sólo el Master Builder decide quién usa HÜE Prisma." };
  }
  if ("hue_creativo" in patch && (!canAssignAdmins(rol) || typeof patch.hue_creativo !== "boolean")) {
    return { ok: false, error: "Sólo el Master Builder decide quién usa HÜE Creativo." };
  }
  if ("talentos_acceso" in patch && (!canAssignAdmins(rol) || typeof patch.talentos_acceso !== "boolean")) {
    return { ok: false, error: "Sólo el Master Builder decide quién usa el Pool de Talentos." };
  }

  const db = supabaseAdmin();
  // Un admin no-master no puede TOCAR la fila de otro admin/master (ni degradarlo
  // ni desactivarlo) — el guard de arriba sólo miraba el rol NUEVO, no el actual.
  const { data: actual } = await db
    .from("track_members")
    .select("role, rama, profile_id, track, email, slack_user_id")
    .eq("id", id)
    .maybeSingle<{ role: string; rama: string; profile_id: string | null; track: string | null; email: string | null; slack_user_id: string | null }>();
  if (!actual) return { ok: false, error: "Esa persona ya no existe." };
  if (ROLES_SOLO_MASTER.has(String(actual.role)) && !canAssignAdmins(rol)) {
    return { ok: false, error: "Sólo el Master Builder puede editar a un admin." };
  }

  const limpio: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(patch)) {
    if (!CAMPOS_EDITABLES.has(k)) continue;
    // Los campos de texto opcionales se normalizan a null cuando quedan vacíos.
    if ((k === "email" || k === "slack_user_id") && typeof v === "string") {
      limpio[k] = v.trim() || null;
      if (k === "slack_user_id" && limpio[k] && !esSlackUserId(limpio[k] as string)) {
        return { ok: false, error: SLACK_ID_INVALIDO };
      }
    } else if (k === "email" || k === "slack_user_id") {
      return { ok: false, error: "Ese valor no es válido." };
    } else if (k === "tracks") {
      // Sanea el grant: array de tracks válidos, sin duplicados; vacío → null.
      const ts = Array.isArray(v)
        ? [...new Set(v.filter((x): x is "real" | "normal" => TRACKS_VALIDOS.has(x as string)))]
        : [];
      limpio.tracks = ts.length ? ts : null;
    } else if (k === "rama") {
      if (!esRama(v)) return { ok: false, error: "Esa rama no existe." };
      limpio.rama = v;
    } else {
      limpio[k] = v;
    }
  }
  if (!Object.keys(limpio).length) return { ok: false, error: "Nada que guardar." };
  // Cuentas ⇔ Project Manager (0130): se completa el que falte. La pantalla usa la misma regla.
  Object.assign(limpio, acomodarRolRama(actual, {
    ...("role" in limpio ? { role: String(limpio.role) } : {}),
    ...("rama" in limpio ? { rama: String(limpio.rama) } : {}),
  }));
  // Un Slack escrito a mano es del espacio de Runna (el bot sólo llena otro espacio solo).
  // Sólo si CAMBIÓ: volver a guardar el mismo id no le borra su espacio.
  if ("slack_user_id" in limpio && limpio.slack_user_id !== actual.slack_user_id) limpio.slack_team_id = null;
  // Cambió su correo: el Slack que el bot encontró con el correo VIEJO puede ser de otra
  // persona. Se borra y el bot lo vuelve a buscar con el nuevo.
  const mismoCorreo = (String(limpio.email ?? "")).toLowerCase() === (actual.email ?? "").toLowerCase();
  if ("email" in limpio && !("slack_user_id" in limpio) && !mismoCorreo) {
    limpio.slack_user_id = null;
    limpio.slack_team_id = null;
  }
  // es_lead se deriva del rol: si cambia el rol, se re-sincroniza la bandera.
  if ("role" in limpio) limpio.es_lead = esLeadDeRol(limpio.role);
  // Bajar a alguien de Lead apaga su Pool de Talentos (0103): si después un admin lo vuelve
  // a subir, el acceso a teléfonos y caras no regresa solo; lo decide otra vez el Master.
  if ("role" in limpio && !["lead", "admin", "admin_jr", "master"].includes(String(limpio.role))) limpio.talentos_acceso = false;

  // Invariante track ↔ rol (Pedro 2026-08-21): admin/master son GLOBALES → sin
  // track; lead/creative SÍ tienen track. Se fuerza aquí, sea cual sea la UI:
  //  - si el rol EFECTIVO es global → track = null (ignora cualquier track del patch).
  //  - si pasa de global a doer y quedaría sin track → default 'normal'.
  const rolEfectivo = ("role" in limpio ? limpio.role : actual.role) as string;
  const sinTrack = esSinTrack(rolEfectivo); // globales y Project Manager
  if (sinTrack) {
    limpio.track = null;
  } else if (limpio.track == null && actual.track == null) {
    limpio.track = "normal";
  }

  // Grant multi-track (`tracks`, 0059): ahora de CUALQUIER doer — lead o creative. Un
  // especialista que trabaja Real y Normal ya no queda atado a uno (Pedro 2026-09-01).
  // Coherencia:
  //  - global (admin/master) → sin grant: no viven en un track, lo miran todo.
  //  - doer con grant → su `track` HOME = el primero del grant, para que siempre tenga un
  //    track home DENTRO de su alcance (agrupa y ordena Equipo, y evita un home huérfano).
  if (sinTrack) {
    limpio.tracks = null;
  } else if (Array.isArray(limpio.tracks) && limpio.tracks.length) {
    limpio.track = (limpio.tracks as string[])[0];
  }

  const { error } = await db.from("track_members").update(limpio).eq("id", id);
  if (error) return { ok: false, error: error.message };

  // La fuente de permisos es profiles.role. Si esta persona YA tiene cuenta y le
  // cambiamos el rol, se propaga al profile — si no, "ascender a Lead/Admin" en
  // Equipo no le daría permisos reales (la cuenta seguiría como al hacer login).
  // Lo MISMO con `active`: la identidad (identity.ts) niega por profiles.active, y el
  // switch "Activo" sólo escribía el roster — una persona dada de baja seguía entrando
  // con su rol completo. Mismo hueco que ya se cerró para clientes ("Revocar").
  // (reap pre-lanzamiento 2026-09-02)
  if (actual.profile_id && ("role" in limpio || "active" in limpio)) {
    const patchPerfil: Record<string, unknown> = {};
    if ("role" in limpio) patchPerfil.role = limpio.role;
    if ("active" in limpio) patchPerfil.active = limpio.active;
    const { error: pErr } = await db.from("profiles").update(patchPerfil).eq("id", actual.profile_id);
    if (pErr) return { ok: false, error: `Se guardó el roster pero no la cuenta: ${pErr.message}` };
  }

  revalidatePath("/admin");
  return { ok: true };
}

/**
 * "Mi perfil" — cada persona edita LO SUYO: nombre y sus notificaciones (email
 * y/o Slack). No necesita ser admin; se identifica por su SESIÓN (getSoyId) y sólo
 * puede tocar su propia fila, con una whitelist mínima. Así un lead/especialista
 * gestiona su perfil sin entrar a Configuración.
 */
export async function guardarMiPerfil(patch: {
  name?: string;
  notify_email?: boolean;
  notify_slack?: boolean;
}): Promise<Guardado> {
  if (!hasSupabase()) return { ok: false, error: "La base de datos no está configurada." };
  const soyId = await getSoyId();
  if (!soyId) return { ok: false, error: "Inicia sesión para editar tu perfil." };

  const limpio: Record<string, unknown> = {};
  if (typeof patch.name === "string") {
    const nombre = patch.name.trim();
    if (!nombre) return { ok: false, error: "El nombre no puede quedar vacío." };
    limpio.name = nombre;
  }
  if (typeof patch.notify_email === "boolean") limpio.notify_email = patch.notify_email;
  if (typeof patch.notify_slack === "boolean") limpio.notify_slack = patch.notify_slack;
  if (!Object.keys(limpio).length) return { ok: false, error: "Nada que guardar." };

  const { error } = await supabaseAdmin()
    .from("track_members")
    .update(limpio)
    .eq("id", soyId)
    .eq("active", true); // sólo tu propia fila ACTIVA, igual que getSoy
  if (error) return { ok: false, error: error.message };
  revalidatePath("/mi-perfil");
  revalidatePath("/admin");
  return { ok: true };
}

// ── Preferencias de notificación (0050) — cada quien gestiona LAS SUYAS ─────────
// Se llavean por el PROFILE id (getCurrentUser().userId), no por el member id: las
// prefs y el scope/watch viven en profiles/notification_prefs. In-app siempre llega
// dentro del scope; esto cura el EMAIL por evento + el scope + el watch-all.

/** Carga las prefs de la persona actual (para pintar Mi perfil). null si no hay sesión. */
export async function cargarMisPrefs(): Promise<MisPrefs | null> {
  if (!hasSupabase()) return null;
  const u = await getCurrentUser();
  if (!u) return null;
  const db = supabaseAdmin();
  const [{ data: prof }, { data: rows }] = await Promise.all([
    db.from("profiles").select("notify_scope, notify_watch_all").eq("id", u.userId).maybeSingle(),
    db.from("notification_prefs").select("event_type, email").eq("profile_id", u.userId),
  ]);
  const p = prof as { notify_scope: MisPrefs["scope"]; notify_watch_all: boolean } | null;
  const prefs: Record<string, boolean> = {};
  for (const r of (rows ?? []) as { event_type: string; email: boolean }[]) prefs[r.event_type] = r.email;
  return { scope: p?.notify_scope ?? "my_track", watchAll: p?.notify_watch_all ?? false, prefs };
}

/** Enciende/apaga el EMAIL de un evento para la persona actual. */
export async function guardarPrefEvento(eventType: string, email: boolean): Promise<Guardado> {
  if (!hasSupabase()) return { ok: false, error: "La base de datos no está configurada." };
  const u = await getCurrentUser();
  if (!u) return { ok: false, error: "Inicia sesión para editar tus notificaciones." };
  if (!EVENTOS_VALIDOS.has(eventType)) return { ok: false, error: "Evento no válido." };
  // Los avisos del cliente se eligen en «Mis avisos», con correo y Slack por separado (F5).
  if (CLIENT_TYPES.has(eventType)) return { ok: false, error: "Esos avisos se cambian en «Mis avisos», en tu menú de cuenta." };
  const { error } = await supabaseAdmin()
    .from("notification_prefs")
    .upsert(
      { profile_id: u.userId, event_type: eventType, email, updated_at: new Date().toISOString() },
      { onConflict: "profile_id,event_type" },
    );
  if (error) return { ok: false, error: error.message };
  revalidatePath("/mi-perfil");
  return { ok: true };
}

/** Cambia el SCOPE (todo / mi equipo / sólo lo mío) de la persona actual. */
export async function guardarNotifScope(scope: string): Promise<Guardado> {
  if (!hasSupabase()) return { ok: false, error: "La base de datos no está configurada." };
  const u = await getCurrentUser();
  if (!u) return { ok: false, error: "Inicia sesión." };
  if (!SCOPES_VALIDOS.has(scope)) return { ok: false, error: "Scope no válido." };
  const { error } = await supabaseAdmin().from("profiles").update({ notify_scope: scope }).eq("id", u.userId);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/mi-perfil");
  return { ok: true };
}

/** Enciende/apaga "avísame de cada movimiento" (opt-in del firehose) — admin/lead. */
export async function guardarWatchAll(on: boolean): Promise<Guardado> {
  if (!hasSupabase()) return { ok: false, error: "La base de datos no está configurada." };
  const u = await getCurrentUser();
  if (!u) return { ok: false, error: "Inicia sesión." };
  if (u.role !== "admin" && u.role !== "master" && u.role !== "lead") {
    return { ok: false, error: "Sólo un lead o admin ve todo." };
  }
  const { error } = await supabaseAdmin().from("profiles").update({ notify_watch_all: on }).eq("id", u.userId);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/mi-perfil");
  return { ok: true };
}

/** Da de alta una persona nueva en el equipo. Devuelve la fila creada (carga 0). */
export async function crearMiembro(data: {
  name: string;
  /** Uno o ambos; el primero es su track de casa. */
  tracks: ("real" | "normal")[];
  rama?: Rama;
  color?: string;
  role?: RolAsignable;
  email?: string;
  slack_user_id?: string;
}): Promise<Guardado & { miembro?: MiembroRow }> {
  if (!hasSupabase()) return { ok: false, error: "La base de datos no está configurada." };
  const rol = await getViewAs();
  if (!canAdmin(rol)) return { ok: false, error: "Sólo un admin da de alta al equipo." };
  if (ROLES_SOLO_MASTER.has(String(data.role)) && !canAssignAdmins(rol)) {
    return { ok: false, error: "Sólo el Master Builder puede nombrar admins." };
  }
  if (!data.name.trim()) return { ok: false, error: "El nombre es obligatorio." };
  if (data.rama !== undefined && !esRama(data.rama)) return { ok: false, error: "Esa rama no existe." };
  const slackNuevo = typeof data.slack_user_id === "string" ? data.slack_user_id.trim() : "";
  if (slackNuevo && !esSlackUserId(slackNuevo)) return { ok: false, error: SLACK_ID_INVALIDO };

  const db = supabaseAdmin();
  // admin/master son GLOBALES → sin track (aunque la UI mande uno). lead/creative
  // conservan el suyo. (Pedro 2026-08-21.)
  // Cuentas ⇔ Project Manager (0130): elegir uno completa el otro.
  const par = acomodarRolRama({ role: "creative", rama: "creativo" }, { role: data.role, rama: data.rama });
  const rolNuevo = par.role ?? "creative";
  const rama = par.rama ?? "creativo";
  const sinTrack = esSinTrack(rolNuevo); // globales y Project Manager
  const tracks = Array.isArray(data.tracks)
    ? [...new Set(data.tracks.filter((x): x is "real" | "normal" => TRACKS_VALIDOS.has(x)))]
    : [];
  if (!sinTrack && !tracks.length) return { ok: false, error: "Elige al menos un track." };
  const track: "real" | "normal" | null = sinTrack ? null : tracks[0];

  // sort_order = siguiente en su track (para que aparezca al final). Con track
  // null (globales), `.is` — `.eq(null)` no matchea NULLs en Postgres.
  const qUltimo = db
    .from("track_members")
    .select("sort_order")
    .order("sort_order", { ascending: false })
    .limit(1);
  const { data: ultimo } = await (track == null
    ? qUltimo.is("track", null)
    : qUltimo.eq("track", track)
  ).maybeSingle();
  const sort_order = (((ultimo?.sort_order as number) ?? 0) || 0) + 1;

  const { data: creado, error } = await db
    .from("track_members")
    .insert({
      name: data.name.trim(),
      track,
      tracks: sinTrack ? null : tracks,
      rama,
      color: data.color ?? "#775cbf",
      role: rolNuevo,
      email: data.email?.trim() || null,
      slack_user_id: slackNuevo || null,
      es_lead: esLeadDeRol(rolNuevo),
      sort_order,
    })
    .select("id, name, track, tracks, rama, color, role, email, slack_user_id, es_lead, active, notify_email, notify_slack, prisma_acceso, hue_creativo, talentos_acceso, sort_order")
    .single();
  if (error) {
    // unique (track, name) — nombre repetido dentro del mismo track.
    const msg = /duplicate|unique/i.test(error.message)
      ? `Ya hay un "${data.name.trim()}" en el track ${track === "real" ? "Real" : "Normal"}.`
      : error.message;
    return { ok: false, error: msg };
  }
  revalidatePath("/admin");
  return { ok: true, miembro: { ...(creado as Omit<MiembroRow, "carga" | "clientes">), carga: 0, clientes: [] } };
}

/**
 * Pone o quita un cliente a un Project Manager (0130, F1). Sólo admin+. Es lo que decide qué ve en
 * Greenlight: sin clientes no ve ninguno. Vale para todo el cliente (sus dos equipos).
 */
export async function ponerClienteCuentas(memberId: string, clientId: string, lleva: boolean): Promise<Guardado> {
  if (!hasSupabase()) return { ok: false, error: "La base de datos no está configurada." };
  if (!canAdmin(await getViewAs())) return { ok: false, error: "Sólo un admin edita el equipo." };
  if (![memberId, clientId].every((x) => typeof x === "string" && UUID_RE.test(x)) || typeof lleva !== "boolean") {
    return { ok: false, error: "Ese valor no es válido." };
  }
  const db = supabaseAdmin();
  const { data: m } = await db.from("track_members").select("role").eq("id", memberId).maybeSingle<{ role: string }>();
  if (m?.role !== "pm") return { ok: false, error: "Esa persona no es de Cuentas. Recarga la página." };
  const { error } = lleva
    ? await db.from("cliente_equipo").insert({ client_id: clientId, member_id: memberId, division_id: null, es_lead: false })
    : await db.from("cliente_equipo").delete().eq("client_id", clientId).eq("member_id", memberId);
  if (error && error.code !== "23505") { // ya lo llevaba: queda igual
    return { ok: false, error: error.code === "23503" ? "Ese cliente ya no existe." : error.message };
  }
  revalidatePath("/admin");
  return { ok: true };
}

// ── Actividad ──────────────────────────────────────────────
// El feed de "quién hizo qué": los cambios de estado de tareas (status_events),
// con quién actuó resuelto (member o profile). Los datos ya se capturan solos.
export async function listarActividad(limit = 40): Promise<ActividadRow[]> {
  if (!canAdmin(await getViewAs())) return []; // feed interno de actividad — sólo admin+ (reap S2)
  if (!hasSupabase()) return [];
  const db = supabaseAdmin();

  const { data: eventos } = await db
    .from("status_events")
    .select("id, idea_id, from_status, to_status, actor_id, actor_member_id, reason, override, created_at")
    .not("idea_id", "is", null)
    .order("created_at", { ascending: false })
    .limit(limit);
  const rows = (eventos ?? []) as {
    id: string; idea_id: string; from_status: string | null; to_status: string;
    actor_id: string | null; actor_member_id: string | null; reason: string | null;
    override: boolean; created_at: string;
  }[];
  if (!rows.length) return [];

  const ideaIds = [...new Set(rows.map((r) => r.idea_id))];
  const memberIds = [...new Set(rows.map((r) => r.actor_member_id).filter(Boolean))] as string[];
  const profileIds = [...new Set(rows.map((r) => r.actor_id).filter(Boolean))] as string[];

  const [ideasRes, membersRes, profilesRes] = await Promise.all([
    db.from("ideas").select("id, code, naming_base").in("id", ideaIds),
    memberIds.length
      ? db.from("track_members").select("id, name, color").in("id", memberIds)
      : Promise.resolve({ data: [] as { id: string; name: string; color: string }[] }),
    profileIds.length
      ? db.from("profiles").select("id, full_name").in("id", profileIds)
      : Promise.resolve({ data: [] as { id: string; full_name: string }[] }),
  ]);

  const ideaById = new Map(
    ((ideasRes.data ?? []) as { id: string; code: string | null; naming_base: string | null }[])
      .map((i) => [i.id, i]),
  );
  const memberById = new Map(
    ((membersRes.data ?? []) as { id: string; name: string; color: string }[]).map((m) => [m.id, m]),
  );
  const profileById = new Map(
    ((profilesRes.data ?? []) as { id: string; full_name: string }[]).map((p) => [p.id, p]),
  );

  return rows.map((r) => {
    const idea = ideaById.get(r.idea_id);
    const member = r.actor_member_id ? memberById.get(r.actor_member_id) : undefined;
    const profile = r.actor_id ? profileById.get(r.actor_id) : undefined;
    return {
      id: r.id,
      ideaCode: idea?.code ?? null,
      ideaNaming: idea?.naming_base ?? null,
      from: r.from_status,
      to: r.to_status,
      actor: member?.name ?? profile?.full_name ?? null,
      actorColor: member?.color ?? null,
      override: r.override,
      reason: r.reason,
      createdAt: r.created_at,
    };
  });
}

// ── Actividad: por persona, por proyecto y línea de tiempo (0091) ──
type FilaConteos = {
  movimientos: number; cambios: number; rondas: number; respuestas: number; prompts: number; variantes: number; resultados: number;
  lotes: number; psd_abiertos: number; descargas: number; ediciones: number; ia_llamadas: number; ia_usd: number | string | null;
  ia_sin_costo: number; errores: number; ultima: string | null;
};
const conteosDe = (f: FilaConteos): ConteosActividad => ({
  movimientos: f.movimientos, cambios: f.cambios, rondas: f.rondas, respuestas: f.respuestas,
  prompts: f.prompts, variantes: f.variantes, resultados: f.resultados, lotes: f.lotes, psdAbiertos: f.psd_abiertos, descargas: f.descargas, ediciones: f.ediciones,
  iaLlamadas: f.ia_llamadas, iaUsd: f.ia_usd === null ? null : Number(f.ia_usd), iaSinCosto: f.ia_sin_costo, errores: f.errores, ultima: f.ultima,
});

/** Todo se suma en SQL; aquí sólo se le da forma. Un admin ve el gasto en esta pantalla (el HUB sigue siendo del Master). */
export async function cargarActividad(rango: unknown): Promise<PanelActividad> {
  if (!canAdmin(await getViewAs())) return { ok: false, error: "Sólo un admin ve la actividad." };
  if (!esRangoActividad(rango)) return { ok: false, error: "Ese rango de fechas no es válido." };
  if (!hasSupabase()) return { ok: false, error: "La base de datos no está configurada." };
  const { desde, hasta } = rangoFechas(rango);
  const db = supabaseAdmin();
  const params = { p_desde: desde, p_hasta: hasta };
  const [per, pro, lin] = await Promise.all([
    db.rpc("prisma_actividad_personas", params),
    db.rpc("prisma_actividad_proyectos", params),
    db.rpc("prisma_actividad_linea", { ...params, p_limite: 200 }),
  ]);
  const error = per.error ?? pro.error ?? lin.error;
  if (error) {
    if (/^(PGRST202|PGRST205|42883|42P01)$/.test(error.code ?? "")) return { ok: false, error: "Esta vista se activa cuando se aplique la migración 0091.", sinMigracion: true };
    console.error("[admin] actividad:", error.message);
    return { ok: false, error: "No se pudo leer la actividad. Reintenta." };
  }

  const filasPer = (per.data ?? []) as (FilaConteos & { es_total: boolean; persona_id: string | null; persona: string; color: string | null })[];
  const filasPro = (pro.data ?? []) as (FilaConteos & { nivel: "total" | "cliente" | "elemento"; client_id: string | null; cliente: string; tipo_elemento: "archivo" | "tarea" | null; elemento: string | null })[];
  const totalPer = filasPer.find((f) => f.es_total);
  const totalPro = filasPro.find((f) => f.nivel === "total");
  const proyecto = (f: (typeof filasPro)[number]): ProyectoActividad => ({ ...conteosDe(f), clienteId: f.client_id, cliente: f.cliente, tipoElemento: f.tipo_elemento, elemento: f.elemento });
  return {
    ok: true,
    personas: filasPer.filter((f) => !f.es_total).map((f): PersonaActividad => ({ ...conteosDe(f), personaId: f.persona_id, persona: f.persona, color: f.color })),
    totalPersonas: totalPer ? conteosDe(totalPer) : null,
    proyectos: filasPro.filter((f) => f.nivel === "cliente").map((c) => ({
      ...proyecto(c),
      elementos: filasPro.filter((f) => f.nivel === "elemento" && f.client_id === c.client_id && f.cliente === c.cliente).map(proyecto),
    })),
    totalProyectos: totalPro ? conteosDe(totalPro) : null,
    linea: ((lin.data ?? []) as { fila_id: string; tipo: string; persona_id?: string | null; persona: string; color: string | null; cliente: string; tipo_elemento: "archivo" | "tarea" | null; elemento: string | null; usd: number | string | null; ruta: string | null; de: string | null; a: string | null; override: boolean; detalle: string | null; created_at: string }[]).map((f): LineaActividad => ({
      id: f.fila_id, tipo: f.tipo, personaId: f.persona_id ?? null, persona: f.persona, color: f.color, cliente: f.cliente, tipoElemento: f.tipo_elemento, elemento: f.elemento,
      usd: f.usd === null ? null : Number(f.usd), ruta: f.ruta, de: f.de, a: f.a, override: f.override, detalle: f.detalle, createdAt: f.created_at,
    })),
  };
}

// ── Integraciones ──────────────────────────────────────────
export async function estadoIntegraciones(): Promise<IntegracionesEstado> {
  if (!canAdmin(await getViewAs())) // config de integraciones — sólo admin+ (reap S2)
    return { sheetConfigurado: false, notionConfigurado: false, ultimaSync: null, tareasImportadas: 0 };
  const sheetConfigurado = Boolean(
    process.env.SHEETS_SCRIPT_URL && process.env.SHEETS_SCRIPT_SECRET,
  );
  // El ID de la página de legales es una constante en código (NOTION_LEGALES_PAGE_ID,
  // override por env) — así basta con setear el NOTION_TOKEN (secreto) en Vercel.
  const notionConfigurado = Boolean(process.env.NOTION_TOKEN);

  let ultimaSync: string | null = null;
  let tareasImportadas = 0;
  if (hasSupabase()) {
    const db = supabaseAdmin();
    const { data: ult } = await db
      .from("staged_rows")
      .select("reviewed_at")
      .not("reviewed_at", "is", null)
      .order("reviewed_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    ultimaSync = (ult?.reviewed_at as string) ?? null;
    const { count } = await db
      .from("staged_rows")
      .select("id", { count: "exact", head: true })
      .not("idea_id", "is", null);
    tareasImportadas = count ?? 0;
  }

  return { sheetConfigurado, ultimaSync, tareasImportadas, notionConfigurado };
}

// ── Biblioteca (snippets) ──────────────────────────────────
export async function listarBiblioteca(): Promise<{ snippets: SnippetRow[]; marcas: MarcaOpt[] }> {
  if (!canAdmin(await getViewAs())) return { snippets: [], marcas: [] }; // sólo admin+ (reap S2)
  if (!hasSupabase()) return { snippets: [], marcas: [] };
  const db = supabaseAdmin();
  const [snipRes, marcaRes] = await Promise.all([
    db.from("snippets").select("id, kind, title, body, scope, marca_id, active, sort_order")
      .order("kind", { ascending: true })
      .order("sort_order", { ascending: true }),
    db.from("marcas").select("id, name").order("name", { ascending: true }),
  ]);
  return {
    snippets: (snipRes.data ?? []) as SnippetRow[],
    marcas: (marcaRes.data ?? []) as MarcaOpt[],
  };
}

type SnipGuardado = { ok: boolean; error?: string; snippet?: SnippetRow };

export async function crearSnippet(data: {
  kind: SnippetKind;
  title: string;
  body: string;
  marca_id?: string | null;
}): Promise<SnipGuardado> {
  if (!hasSupabase()) return { ok: false, error: "La base de datos no está configurada." };
  if (!canAdmin(await getViewAs())) return { ok: false, error: "Sólo un admin edita la biblioteca." };
  if (!data.title.trim() || !data.body.trim()) {
    return { ok: false, error: "Título y texto son obligatorios." };
  }
  const db = supabaseAdmin();
  // scope = 'marca' si se ata a una marca; si no, 'global'.
  const scope = data.marca_id ? "marca" : "global";
  const { data: creado, error } = await db
    .from("snippets")
    .insert({
      kind: data.kind,
      title: data.title.trim(),
      body: data.body.trim(),
      scope,
      marca_id: data.marca_id ?? null,
    })
    .select("id, kind, title, body, scope, marca_id, active, sort_order")
    .single();
  if (error) return { ok: false, error: error.message };
  revalidatePath("/admin");
  return { ok: true, snippet: creado as SnippetRow };
}

export async function editarSnippet(
  id: string,
  patch: { title?: string; body?: string; marca_id?: string | null },
): Promise<SnipGuardado> {
  if (!hasSupabase()) return { ok: false, error: "La base de datos no está configurada." };
  if (!canAdmin(await getViewAs())) return { ok: false, error: "Sólo un admin edita la biblioteca." };
  const limpio: Record<string, unknown> = {};
  if (typeof patch.title === "string") limpio.title = patch.title.trim();
  if (typeof patch.body === "string") limpio.body = patch.body.trim();
  if (patch.marca_id !== undefined) {
    limpio.marca_id = patch.marca_id;
    limpio.scope = patch.marca_id ? "marca" : "global";
  }
  if (!Object.keys(limpio).length) return { ok: false, error: "Nada que guardar." };
  const { error } = await supabaseAdmin().from("snippets").update(limpio).eq("id", id);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/admin");
  return { ok: true };
}

export async function alternarSnippetActivo(id: string, active: boolean): Promise<SnipGuardado> {
  if (!hasSupabase()) return { ok: false, error: "La base de datos no está configurada." };
  if (!canAdmin(await getViewAs())) return { ok: false, error: "Sólo un admin edita la biblioteca." };
  const { error } = await supabaseAdmin().from("snippets").update({ active }).eq("id", id);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/admin");
  return { ok: true };
}

/**
 * Borra un snippet de la biblioteca (HARD delete). Sólo admin+. Guarda de uso: si
 * está atado a alguna tarea (idea_snippets) se BLOQUEA — quítalo de esas tareas o
 * desactívalo primero (mismo patrón que eliminarMarca; no se pierde trabajo en
 * silencio). Nota: un legal que sigue en Notion RE-APARECE en el próximo sync —
 * para retirarlo de forma permanente, bórralo también en Notion.
 */
export async function eliminarSnippet(id: string): Promise<SnipGuardado> {
  if (!hasSupabase()) return { ok: false, error: "La base de datos no está configurada." };
  if (!canAdmin(await getViewAs())) return { ok: false, error: "Sólo un admin edita la biblioteca." };
  const db = supabaseAdmin();
  const { count } = await db
    .from("idea_snippets")
    .select("idea_id", { count: "exact", head: true })
    .eq("snippet_id", id);
  if ((count ?? 0) > 0) {
    return {
      ok: false,
      error: `Está en uso en ${count} tarea(s). Quítalo de ellas o desactívalo antes de borrarlo.`,
    };
  }
  const { error } = await db.from("snippets").delete().eq("id", id);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/admin");
  return { ok: true };
}

// ── Marcas: logos de sub-marca ─────────────────────────────
// Un cliente tiene varias marcas (DiDi → Card / Préstamos), cada una con su
// logo. El logo se muestra en la cabecera de la tarea (marcas.logo_url). El
// bucket "greenlight-logos" es PÚBLICO (assets de marca, sin PII); se guarda la
// URL pública en logo_url y se lee directo, sin firmar por render.
const LOGOS_BUCKET = "greenlight-logos";

/**
 * El path dentro del bucket, extraído de una URL pública NUESTRA (o null). Se
 * valida host + prefijo exacto con `new URL` (no un substring suelto), para no
 * intentar borrar por una URL externa que casualmente contenga el nombre del
 * bucket, ni confundir un bucket con prefijo parecido.
 */
function pathEnBucketLogos(publicUrl: string | null): string | null {
  if (!publicUrl) return null;
  let u: URL;
  try {
    u = new URL(publicUrl);
  } catch {
    return null;
  }
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (base) {
    try {
      if (u.host !== new URL(base).host) return null;
    } catch {
      /* base mal formado — se ignora el chequeo de host */
    }
  }
  const prefijo = `/storage/v1/object/public/${LOGOS_BUCKET}/`;
  return u.pathname.startsWith(prefijo)
    ? decodeURIComponent(u.pathname.slice(prefijo.length))
    : null;
}

/** Los clientes con sus marcas (y logo) para el panel de Marcas. */
export async function listarMarcasPorCliente(): Promise<ClienteConMarcas[]> {
  if (!canAdmin(await getViewAs())) return []; // sólo admin+ (reap S2)
  if (!hasSupabase()) return [];
  const db = supabaseAdmin();
  const [cliRes, marcaRes, tipoRes] = await Promise.all([
    db.from("clients").select("id, name, slug, logo_url").order("name", { ascending: true }),
    db.from("marcas").select("id, client_id, name, slug, logo_url, prisma_presets").order("name", { ascending: true }),
    // Sin HÜE Prisma la sección no se enseña: ni se pregunta.
    prismaActivo() ? db.from("tipografias").select(`client_id, ${COLS_TIPO}`).not("client_id", "is", null).order("archivo", { ascending: true }) : null,
  ]);
  const clientes = (cliRes.data ?? []) as { id: string; name: string; slug: string; logo_url: string | null }[];
  const marcas = (marcaRes.data ?? []) as {
    id: string; client_id: string; name: string; slug: string; logo_url: string | null; prisma_presets: unknown;
  }[];
  // Antes de aplicar la 0079 la tabla no existe: el panel dice que falta, en vez de romperse. Otro error se dice como error.
  if (tipoRes?.error && !faltaTablaTipografias(tipoRes.error)) console.error("[admin] leer tipografias:", tipoRes.error.message);
  const estadoTipos: "sin-tabla" | "error" | null = !tipoRes?.error ? null : faltaTablaTipografias(tipoRes.error) ? "sin-tabla" : "error";
  const tipos = (tipoRes?.data ?? []) as (TipografiaGuardada & { client_id: string })[];
  return clientes.map((c) => ({
    id: c.id,
    name: c.name,
    slug: c.slug,
    logo_url: c.logo_url,
    marcas: marcas
      .filter((m) => m.client_id === c.id)
      // El preset se normaliza con la MISMA función que usa el writer al leerlo.
      .map((m) => ({ id: m.id, name: m.name, slug: m.slug, logo_url: m.logo_url, prisma_preset: normalizarPreset(m.prisma_presets) })),
    tipografias: estadoTipos ?? tipos.filter((t) => t.client_id === c.id).map(({ id, archivo, nombres, bytes, exclusiva }) => ({ id, archivo, nombres, bytes, exclusiva })),
  }));
}

/** Las gratuitas que Formatos trajo solo de Google Fonts (de nadie, para todos), para verlas y borrarlas en Marcas. */
export async function listarTipografiasGoogle(): Promise<TipografiasEstado> {
  if (!canAdmin(await getViewAs()) || !hasSupabase() || !prismaActivo()) return [];
  const { data, error } = await supabaseAdmin().from("tipografias").select(COLS_TIPO).is("client_id", null).order("archivo", { ascending: true });
  if (!error) return (data ?? []) as TipografiaGuardada[];
  if (faltaTablaTipografias(error)) return "sin-tabla";
  console.error("[admin] leer tipografias de Google:", error.message);
  return "error";
}

// ── Tipografías para HÜE Prisma › Formatos ─────────────
// Una biblioteca para todos los clientes: bucket PRIVADO, sólo la sube un admin y sólo la baja el equipo con sesión
// (por URL firmada, en prisma/tipografias-actions.ts). Se valida por sus bytes, nunca por el nombre del archivo.
// `exclusiva` = sólo para su cliente (Formatos la entrega únicamente cuando se eligió ese cliente).
const SIN_TABLA_TIPOS = "La base todavía no guarda tipografías: falta aplicar el cambio 0079.";
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const COLS_TIPO = "id, archivo, nombres, bytes, exclusiva";

/** `todas`: el error no es de ESE archivo (permiso, tope del cliente, falta la tabla): no vale la pena intentar los demás. */
type TipoGuardada = { ok: true; tipografia: TipografiaGuardada; repetida: boolean } | { ok: false; error: string; todas?: boolean };

/**
 * Sube UNA tipografía al cliente. Sólo admin. El mismo archivo dos veces en un cliente queda una vez (y se queda
 * como estaba: lo exclusiva se cambia en su fila, no subiéndola otra vez).
 */
export async function subirTipografiaCliente(clientId: string, form: FormData, exclusiva: boolean): Promise<TipoGuardada> {
  if (!hasSupabase()) return { ok: false, error: "La base de datos no está configurada.", todas: true };
  if (!canAdmin(await getViewAs())) return { ok: false, error: "Sólo un admin sube tipografías.", todas: true };
  if (!UUID_RE.test(clientId)) return { ok: false, error: "Cliente inválido.", todas: true };
  const file = form.get("file");
  if (!(file instanceof File)) return { ok: false, error: "No llegó ningún archivo." };
  if (file.size > TIPOGRAFIA_MAX_BYTES) return { ok: false, error: `«${archivoVisible(file.name)}» pasa de 4 MB.` };
  const buf = await file.arrayBuffer();
  const leida = leerTipografia(buf);
  if (!leida) return { ok: false, error: `«${archivoVisible(file.name)}» no es una tipografía .otf o .ttf que se pueda usar.` };

  const db = supabaseAdmin();
  const { data: cli } = await db.from("clients").select("id").eq("id", clientId).maybeSingle();
  if (!cli) return { ok: false, error: "Ese cliente ya no existe.", todas: true };
  const sha256 = [...new Uint8Array(await crypto.subtle.digest("SHA-256", buf))].map((b) => b.toString(16).padStart(2, "0")).join("");
  const cols = COLS_TIPO;
  const ya = await db.from("tipografias").select(cols).eq("client_id", clientId).eq("sha256", sha256).maybeSingle();
  if (ya.error) {
    if (faltaTablaTipografias(ya.error)) return { ok: false, error: SIN_TABLA_TIPOS, todas: true };
    console.error("[admin] leer tipografias:", ya.error.message);
    return { ok: false, error: "No se pudo guardar. Inténtalo otra vez.", todas: true };
  }
  if (ya.data) return { ok: true, tipografia: ya.data as TipografiaGuardada, repetida: true };
  // El tope se revisa sin "count ?? 0": si la cuenta falla, no se sube (nada de pasar el tope por un error).
  const { count, error: errCuenta } = await db.from("tipografias").select("id", { count: "exact", head: true }).eq("client_id", clientId);
  if (errCuenta || count === null) {
    console.error("[admin] contar tipografías:", errCuenta?.message ?? "sin cuenta");
    return { ok: false, error: "No se pudo guardar. Inténtalo otra vez.", todas: true };
  }
  if (count >= TIPOGRAFIAS_POR_CLIENTE_MAX) return { ok: false, error: `Este cliente ya tiene ${TIPOGRAFIAS_POR_CLIENTE_MAX} tipografías: borra las que ya no se usen.`, todas: true };

  const ruta = rutaTipografia(clientId, sha256, leida.ext);
  // upsert: si quedó un archivo de un intento anterior sin su fila, es el MISMO (misma huella): se reemplaza.
  const up = await db.storage.from(TIPOGRAFIAS_BUCKET).upload(ruta, buf, { contentType: `font/${leida.ext}`, upsert: true });
  if (up.error) {
    console.error("[admin] subir tipografía:", up.error.message);
    return { ok: false, error: "No se pudo guardar el archivo. Inténtalo otra vez." };
  }
  const ins = await db
    .from("tipografias")
    .insert({ client_id: clientId, origen: "subida", exclusiva: exclusiva === true, archivo: archivoVisible(file.name), ruta, sha256, bytes: buf.byteLength, nombres: leida.nombres, created_by: await getSoyId() })
    .select(cols)
    .single();
  if (ins.error) {
    // Dos subidas del mismo archivo a la vez: la otra ganó y su fila apunta al mismo archivo, que se queda.
    const otra = await db.from("tipografias").select(cols).eq("client_id", clientId).eq("sha256", sha256).maybeSingle();
    if (otra.data) return { ok: true, tipografia: otra.data as TipografiaGuardada, repetida: true };
    console.error("[admin] guardar tipografía:", ins.error.message);
    await db.storage.from(TIPOGRAFIAS_BUCKET).remove([ruta]);
    return { ok: false, error: "No se pudo guardar. Inténtalo otra vez." };
  }
  return { ok: true, tipografia: ins.data as TipografiaGuardada, repetida: false };
}

/** Marca una tipografía de un cliente como sólo suya (o la abre a todos). Sólo admin; las de Google no tienen dueño. */
export async function cambiarExclusiva(id: string, exclusiva: boolean): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!hasSupabase()) return { ok: false, error: "La base de datos no está configurada." };
  if (!canAdmin(await getViewAs())) return { ok: false, error: "Sólo un admin cambia tipografías." };
  if (!UUID_RE.test(id) || typeof exclusiva !== "boolean") return { ok: false, error: "Tipografía inválida." };
  const { data, error } = await supabaseAdmin().from("tipografias").update({ exclusiva }).eq("id", id).not("client_id", "is", null).select("id");
  if (error) {
    console.error("[admin] cambiar exclusiva de tipografía:", error.message);
    return { ok: false, error: "No se pudo cambiar. Inténtalo otra vez." };
  }
  if (!data?.length) return { ok: false, error: "Esa tipografía ya no existe." };
  return { ok: true };
}

/** Borra una tipografía de la biblioteca (su fila y su archivo): de un cliente o de Google. Sólo admin. */
export async function borrarTipografia(id: string): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!hasSupabase()) return { ok: false, error: "La base de datos no está configurada." };
  if (!canAdmin(await getViewAs())) return { ok: false, error: "Sólo un admin borra tipografías." };
  if (!UUID_RE.test(id)) return { ok: false, error: "Tipografía inválida." };
  const db = supabaseAdmin();
  const { data, error } = await db.from("tipografias").select("ruta").eq("id", id).maybeSingle();
  if (error) {
    console.error("[admin] leer tipografía:", error.message);
    return { ok: false, error: "No se pudo borrar. Inténtalo otra vez." };
  }
  if (!data) return { ok: false, error: "Esa tipografía ya no existe." };
  // Primero el ARCHIVO: si no se puede borrar, la fila se queda y el admin lo ve (nada de "borrada" con la letra
  // del cliente todavía guardada). Una fila sin archivo no hace daño: Formatos la cuenta como faltante.
  const rm = await db.storage.from(TIPOGRAFIAS_BUCKET).remove([(data as { ruta: string }).ruta]);
  if (rm.error) {
    console.error("[admin] borrar archivo de tipografía:", rm.error.message);
    return { ok: false, error: "No se pudo borrar el archivo. Inténtalo otra vez." };
  }
  const del = await db.from("tipografias").delete().eq("id", id);
  if (del.error) {
    console.error("[admin] borrar fila de tipografía (su archivo ya no está):", del.error.message);
    return { ok: false, error: "Se borró el archivo pero no su registro. Inténtalo otra vez." };
  }
  return { ok: true };
}

type LogoGuardado = { ok: true; logoUrl: string } | { ok: false; error: string };

/**
 * Sube (o reemplaza) el logo de una MARCA. Sólo admin. Valida por magic bytes
 * (no por nombre), corta a 10 MB, sube al bucket público y guarda la URL pública
 * en marcas.logo_url. Si había un logo anterior nuestro, borra ese archivo para
 * no dejar huérfanos. Sólo raster (PNG/JPG/WebP/GIF/AVIF) — el mismo sniff seguro
 * que las referencias (SVG no, por el riesgo de script embebido).
 */
export async function subirLogoMarca(marcaId: string, form: FormData): Promise<LogoGuardado> {
  if (!hasSupabase()) return { ok: false, error: "La base de datos no está configurada." };
  if (!canAdmin(await getViewAs())) return { ok: false, error: "Sólo un admin sube logos." };

  const file = form.get("file");
  if (!(file instanceof File)) return { ok: false, error: "No llegó ningún archivo." };
  if (file.size > MAX_BYTES) return { ok: false, error: "El logo pasa de 10 MB." };

  const bytes = new Uint8Array(await file.arrayBuffer());
  const mime = sniffImageMime(bytes);
  if (!mime) return { ok: false, error: "Sólo imágenes (PNG, JPG, WebP, GIF, AVIF)." };

  const db = supabaseAdmin();
  // La marca DEBE existir ANTES de subir: un id válido pero inexistente subiría
  // el archivo y el UPDATE tocaría 0 filas SIN error → un huérfano público que
  // ninguna fila referencia. Se comprueba primero (y de paso se lee el logo
  // anterior para borrarlo después).
  const { data: prev } = await db
    .from("marcas").select("id, logo_url").eq("id", marcaId).maybeSingle();
  if (!prev) return { ok: false, error: "La marca ya no existe." };
  const prevPath = pathEnBucketLogos((prev as { logo_url: string | null }).logo_url ?? null);

  const ext = EXT_POR_MIME[mime];
  const nombre = `${marcaId}/${crypto.randomUUID()}.${ext}`;
  const { error: upErr } = await db.storage
    .from(LOGOS_BUCKET)
    .upload(nombre, bytes, { contentType: mime, upsert: false });
  if (upErr) return { ok: false, error: `No se pudo subir: ${upErr.message}` };

  const { data: pub } = db.storage.from(LOGOS_BUCKET).getPublicUrl(nombre);
  const logoUrl = pub.publicUrl;

  // El UPDATE debe PROBAR que tocó la fila (.select). 0 filas (p. ej. la marca
  // se borró en la carrera) → se revierte el archivo recién subido, sin huérfano.
  const { data: updRow, error: updErr } = await db
    .from("marcas").update({ logo_url: logoUrl }).eq("id", marcaId).select("id").maybeSingle();
  if (updErr || !updRow) {
    await db.storage.from(LOGOS_BUCKET).remove([nombre]); // rollback, sin huérfanos
    return { ok: false, error: updErr?.message ?? "La marca ya no existe." };
  }

  // Ya guardado el nuevo: limpiar el archivo viejo (best-effort).
  if (prevPath && prevPath !== nombre) {
    await db.storage.from(LOGOS_BUCKET).remove([prevPath]);
  }

  revalidatePath("/admin");
  return { ok: true, logoUrl };
}

/** Quita el logo de una marca (borra el archivo y pone logo_url = null). Sólo admin. */
export async function quitarLogoMarca(marcaId: string): Promise<Guardado> {
  if (!hasSupabase()) return { ok: false, error: "La base de datos no está configurada." };
  if (!canAdmin(await getViewAs())) return { ok: false, error: "Sólo un admin quita logos." };

  const db = supabaseAdmin();
  const { data: prev } = await db.from("marcas").select("logo_url").eq("id", marcaId).maybeSingle();
  const path = pathEnBucketLogos((prev as { logo_url: string | null } | null)?.logo_url ?? null);

  const { error } = await db.from("marcas").update({ logo_url: null }).eq("id", marcaId);
  if (error) return { ok: false, error: error.message };
  if (path) await db.storage.from(LOGOS_BUCKET).remove([path]);

  revalidatePath("/admin");
  return { ok: true };
}

// ── Marcas: alta y baja (Phase 4) ───────────────────────────
type MarcaGuardada = { ok: true; marca: MarcaLogo } | { ok: false; error: string };

/** Crea una marca de un cliente. Respeta unique(client_id, slug). Sólo admin+. */
export async function crearMarca(clientId: string, name: string): Promise<MarcaGuardada> {
  if (!hasSupabase()) return { ok: false, error: "La base de datos no está configurada." };
  if (!canAdmin(await getViewAs())) return { ok: false, error: "Sólo un admin crea marcas." };
  const nombre = name.trim();
  if (!nombre) return { ok: false, error: "Escribe el nombre de la marca." };
  const slug = slugify(nombre);
  if (!slug) return { ok: false, error: "Ese nombre no genera un identificador válido." };

  const { data, error } = await supabaseAdmin()
    .from("marcas")
    .insert({ client_id: clientId, name: nombre, slug })
    .select("id, name, slug, logo_url")
    .single();
  if (error) {
    if (error.code === "23505") return { ok: false, error: "Ya existe una marca con ese nombre en este cliente." };
    return { ok: false, error: error.message };
  }
  revalidatePath("/admin");
  return { ok: true, marca: { ...(data as Omit<MarcaLogo, "prisma_preset">), prisma_preset: normalizarPreset(null) } };
}

/** Borra una marca. Sólo admin+. Los FK de la marca son SET NULL (ideas) / CASCADE
 *  (snippets, reglas), así que un delete "tiene éxito" aunque haya cosas colgando y
 *  se pierden en silencio — por eso se BLOQUEA a nivel app si la marca está en uso. */
export async function eliminarMarca(marcaId: string): Promise<Guardado> {
  if (!hasSupabase()) return { ok: false, error: "La base de datos no está configurada." };
  if (!canAdmin(await getViewAs())) return { ok: false, error: "Sólo un admin borra marcas." };

  const db = supabaseAdmin();
  const [ideas, snippets, reglas] = await Promise.all([
    // A PROPÓSITO sin filtrar la papelera: una tarea borrada pero AÚN RECUPERABLE
    // sigue apuntando a esta marca. Si dejáramos borrar la marca, al restaurar la
    // tarea volvería sin marca (o peor, se la llevaría la cascada). Bloquear de más
    // aquí es reversible — vaciar la papelera libera la marca. (0057)
    db.from("ideas").select("id", { count: "exact", head: true }).eq("marca_id", marcaId),
    db.from("snippets").select("id", { count: "exact", head: true }).eq("marca_id", marcaId),
    db.from("reglas").select("id", { count: "exact", head: true }).eq("marca_id", marcaId),
  ]);
  const enUso = (ideas.count ?? 0) + (snippets.count ?? 0) + (reglas.count ?? 0);
  if (enUso > 0) {
    return { ok: false, error: "Esta marca tiene tareas, legales o reglas — quítalos antes de borrarla." };
  }

  const { error } = await db.from("marcas").delete().eq("id", marcaId);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/admin");
  return { ok: true };
}

/**
 * Borra a una persona del equipo (hard delete). Guarda: un admin borra miembros
 * regulares, pero SÓLO el Master Builder borra a otro admin/master. Si la persona
 * tiene historial referenciado, se bloquea y se sugiere desactivarla.
 */
export async function eliminarMiembro(id: string): Promise<Guardado> {
  if (!hasSupabase()) return { ok: false, error: "La base de datos no está configurada." };
  const rol = await getViewAs();
  if (!canAdmin(rol)) return { ok: false, error: "Sólo un admin borra personas." };

  const db = supabaseAdmin();
  const { data: target } = await db
    .from("track_members")
    .select("role")
    .eq("id", id)
    .maybeSingle<{ role: string }>();
  if (!target) return { ok: false, error: "Esa persona ya no existe." };
  if (ROLES_SOLO_MASTER.has(String(target.role)) && !canAssignAdmins(rol)) {
    return { ok: false, error: "Sólo el Master Builder puede borrar a un admin." };
  }

  // Sus FK son CASCADE/SET NULL: borrar "tiene éxito" aunque tenga trabajo o autoría,
  // y se pierde en silencio (asignaciones borradas, autoría desligada). Se bloquea a
  // nivel app si tiene historial; para eso está el toggle "desactivar".
  // Y lo que alguien de Cuentas escribió A NOMBRE del cliente (0130): sin su autor se leería como
  // si lo hubiera escrito el cliente.
  const historial = await Promise.all([
    db.from("idea_assignments").select("id", { count: "exact", head: true }).eq("member_id", id),
    db.from("field_edits").select("id", { count: "exact", head: true }).eq("member_id", id),
    db.from("comments").select("id", { count: "exact", head: true }).eq("author_member_id", id).eq("kind", "client_change"),
    db.from("correccion_respuestas").select("id", { count: "exact", head: true }).eq("author_member_id", id).eq("de_cliente", true),
  ]);
  if (historial.some((h) => h.error)) return { ok: false, error: "No se pudo revisar su historial. Intenta de nuevo." };
  if (historial.some((h) => (h.count ?? 0) > 0)) {
    return { ok: false, error: "Esta persona tiene tareas o autoría — desactívala en vez de borrarla." };
  }

  // Su foto (0115) se borra con ella: no se queda la cara de alguien que ya no está. Lectura
  // aparte y sin bloquear: si la columna aún no existe, borrar a la persona sigue funcionando.
  const { data: conFoto } = await db.from("track_members").select("foto_path").eq("id", id).maybeSingle<{ foto_path: string | null }>();

  const { error } = await db.from("track_members").delete().eq("id", id);
  if (error) return { ok: false, error: error.message };
  if (conFoto?.foto_path) {
    const { error: errFoto } = await db.storage.from(BUCKET_EQUIPO).remove([conFoto.foto_path]);
    if (errFoto) console.error("[equipo] borrar foto de la persona borrada:", errFoto.message);
  }
  revalidatePath("/admin");
  return { ok: true };
}

/**
 * Envía (o RE-envía) la invitación a una persona del equipo: el mismo correo de
 * bienvenida que manda el brief builder, pero A PROPÓSITO manual — un admin lo dispara
 * desde Equipo cuando la persona está lista para entrar. No hay envío automático al
 * darla de alta (decisión de Pedro 2026-09-02). Sólo admin+. Requiere email.
 */
export async function enviarInvitacion(memberId: string): Promise<Guardado> {
  if (!hasSupabase()) return { ok: false, error: "La base de datos no está configurada." };
  if (!canAdmin(await getViewAs())) return { ok: false, error: "Sólo un admin envía invitaciones." };
  if (!hasEmail()) return { ok: false, error: "El correo no está configurado en este entorno." };

  const db = supabaseAdmin();
  const { data: m } = await db
    .from("track_members").select("name, email").eq("id", memberId).maybeSingle<{ name: string; email: string | null }>();
  if (!m) return { ok: false, error: "Esa persona ya no existe." };
  if (!m.email) return { ok: false, error: "Agrégale un correo antes de invitarla." };

  const title = "Te agregaron a Greenlight";
  const body =
    "Ya eres parte del equipo en Greenlight. Entra con tu correo @runna.com.mx para ver y trabajar tus tareas.";
  const ctaUrl = `${APP_URL}/mi-trabajo`;
  const res = await sendEmail({
    to: m.email,
    subject: "Greenlight · Te agregaron al equipo",
    text: textFor(title, body, ctaUrl),
    html: htmlFor({ type: "team_welcome", title, body, ctaUrl }),
  });
  if (!res.ok) return { ok: false, error: res.error ?? "No se pudo enviar el correo." };
  return { ok: true };
}

// ── HÜE Prisma: preset de marca ─────────────────────────────
/** Guarda lo que la marca aporta a TODO prompt de HÜE Prisma (marcas.prisma_presets).
 *  Sólo admin+. Se normaliza con la MISMA función que usa el writer al leer
 *  (lib/prisma/preset.ts): lo que se guarda es exactamente lo que H.Ü.E va a ver. */
export async function guardarPrismaPreset(marcaId: string, raw: PresetGuardado): Promise<{ ok: true; preset: PresetGuardado } | { ok: false; error: string }> {
  if (!hasSupabase()) return { ok: false, error: "La base de datos no está configurada." };
  if (!prismaActivo()) return { ok: false, error: "HÜE Prisma todavía no está activo." };
  if (!canAdmin(await getViewAs())) return { ok: false, error: "Sólo un admin edita el preset de Prisma." };
  // ESTRICTO al guardar: lo que no cabe se rechaza con motivo, no se recorta en silencio.
  const v = validarPreset(raw);
  if (!v.ok) return v;
  const preset = v.preset;
  // Vacío se guarda como NULL (= "sin preset": el writer cae al color de marca), no como {}.
  // El UPDATE debe PROBAR que tocó la fila (.select): 0 filas = la marca ya no existe.
  const { data, error } = await supabaseAdmin()
    .from("marcas")
    .update({ prisma_presets: presetVacio(preset) ? null : preset })
    .eq("id", marcaId)
    .select("id")
    .maybeSingle();
  if (error) {
    console.error("[admin] guardarPrismaPreset:", error.message);
    return { ok: false, error: "No se pudo guardar el preset. Inténtalo otra vez." };
  }
  if (!data) return { ok: false, error: "La marca ya no existe." };
  revalidatePath("/admin");
  revalidatePath("/prisma");
  return { ok: true, preset };
}
