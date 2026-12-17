/**
 * Qué ve y qué puede hacer cada rol.
 *
 * Una sola fuente para el menú Y para los permisos: si vivieran en dos sitios,
 * acabarían discrepando y la vista previa dejaría de probar nada.
 *
 * OJO — el login está ENCENDIDO (identity.ts + middleware exigen sesión y perfil
 * vigente; AUTH_ENABLED=true es obligatorio en producción), pero las server actions
 * siguen usando la service-role key, que se salta RLS. Así que esto gobierna las
 * PANTALLAS de verdad y los permisos hasta donde el código los respeta (gate +
 * puedeTocar / assertCanActOnRow en cada acción); RLS es el candado de la BD para
 * clientes directos, no el árbitro dentro de la app.
 */
// `master` = Master Builder: el dueño de la plataforma (Pedro), el tier superior
// por encima de admin. Espeja el valor de enum produccion.app_role 'master'
// (migración 0023). Hoy, con el login apagado, es sobre todo etiqueta + jerarquía
// lista para cuando el login entre; en permisos se comporta como admin.
// El antiguo `specialist_lead` se FUSIONÓ con `lead` (Dept Head / Lead): el lead
// ya asigna Y revisa/aprueba/envía al cliente, así que no hacía falta un rol
// aparte. El valor sigue en el enum de la base (histórico, sin filas) pero la app
// ya no lo usa.
// `client` es el rol EXTERNO. Se MUESTRA como "Partner"; el id interno sigue
// siendo `client` a propósito, para no tocar el enum ni las policies de la base —
// sólo cambia la etiqueta de cara al usuario.
import type { Track } from "./vocab";
import { esRolGlobal } from "./equipo.ts";

// `pm` = Project Manager, el área «Cuentas» (0129, F1 del equipo 2026-12-17). NO es un lead de otra
// área: nace sin permisos y sólo tiene los suyos (fechas, cambios a nombre del cliente), siempre en
// los clientes que lleva (lib/cuentas-db). Una puerta nueva que pregunte «¿no es cliente?» o «¿no es
// especialista?» lo dejaría pasar: pregunta por quién SÍ.
export type ViewRole = "master" | "admin" | "lead" | "creative" | "pm" | "client";

export const VIEW_ROLES: ViewRole[] = ["master", "admin", "lead", "creative", "pm", "client"];

export const ROLE_LABEL: Record<ViewRole, string> = {
  master: "Master Builder",
  admin: "Admin",
  lead: "Dept Head / Lead",
  creative: "Especialista",
  pm: "Project Manager",
  client: "Partner",
};

export const ROLE_HINT: Record<ViewRole, string> = {
  master: "El dueño de la plataforma — ve y hace todo, incluso asignar admins",
  admin: "Ve y hace todo, incluida la configuración",
  lead: "Asigna, revisa, aprueba y envía al cliente",
  creative: "Sólo sus tareas asignadas",
  pm: "Fechas clave y cambios a nombre del cliente, en los clientes que lleva",
  client: "Sólo lo publicado para su marca (Partner)",
};

/**
 * Fallback role for client-component PROPS only (the server always passes the real
 * role down). This is NOT an auth fallback anymore: with login on, the role comes
 * from the authenticated session (see lib/identity.ts). No session ⇒ least
 * privilege, NEVER admin — the old `= "admin"` default meant "no identity = admin",
 * which is exactly the hole login closes. Kept at 'creative' (least internal role).
 */
export const DEFAULT_ROLE: ViewRole = "creative";

// ── Secciones del menú ──────────────────────────────────────
// Los ids son estables; el orden y las etiquetas viven en el sidebar.
export type NavKey =
  | "clientes"
  | "mi-trabajo"
  | "performance"
  | "tablero"
  | "briefs"
  | "sync"
  | "entregas"
  | "admin"
  | "mi-perfil"
  | "portal"
  // El Archivo del cliente (paquetes aprobados + carpeta de Drive), con su propio lugar en el
  // menú (Pedro 2026-11-19). Lo ven quienes ven el portal.
  | "portal-archivo"
  // HÜE Prisma: el estudio de prompts (imagen/video/edición). Lo ve todo el equipo
  // interno — es una herramienta de trabajo, no de administración. El cliente no.
  | "prisma"
  // Pool de Talentos (0103): la base de actores de Producción, para todos los clientes.
  // Leads y arriba, con interruptor por persona (Pedro 2026-12-01). Nunca clientes.
  | "talentos";

const NAV_ALL: NavKey[] = [
  "clientes",
  "mi-trabajo",
  "prisma",
  "talentos",
  "performance",
  "tablero",
  "briefs",
  "sync",
  "entregas",
  "portal",
  "portal-archivo",
  "admin",
  // `mi-perfil` se queda en los sets de rol para el GUARD de la página (canSee), pero ya
  // NO se muestra en la nav lateral: se accede desde el menú del avatar (Topbar). (Pedro)
  "mi-perfil",
];

const NAV_BY_ROLE: Record<ViewRole, NavKey[]> = {
  // El Master Builder ve todo, igual que admin.
  master: NAV_ALL,
  admin: NAV_ALL,
  // El lead reparte y revisa, pero no toca la configuración del sistema.
  // NO ve el "Portal": es el portal FUNCIONAL del cliente (actuar como cliente),
  // reservado a master/admin (Pedro 2026-08-21). La preview del cliente vive en la
  // tarea (Vista cliente/editor). `canSee(role,'portal')` gatea nav Y la ruta
  // /{slug}/portal (server component), así que quitarlo aquí cierra ambas.
  lead: [
    "clientes",
    "mi-trabajo",
    "prisma",
    "talentos",
    "performance",
    "tablero",
    "briefs",
    "sync",
    "entregas",
    "mi-perfil",
  ],
  // El especialista entra a trabajar lo suyo: su lista, el tablero y los
  // bundles (donde sólo ve las tareas que tiene asignadas) + su Mi perfil.
  creative: ["mi-trabajo", "prisma", "tablero", "briefs", "mi-perfil"],
  // Cuentas (F1): sus clientes, y de cada uno el tablero (sólo lectura), los briefs con sus fechas,
  // el portal (para pedir cambios a nombre del cliente) y lo entregado.
  pm: ["clientes", "tablero", "briefs", "entregas", "portal", "portal-archivo", "mi-perfil"],
  // El cliente no entra a la app interna en absoluto — sólo a su portal.
  client: ["portal", "portal-archivo"],
};

export const canSee = (role: ViewRole, key: NavKey): boolean =>
  NAV_BY_ROLE[role].includes(key);

/** El menú de la rama Producción (Pedro, P3: Tablero, Briefs y Pool de Talentos; más cómo
 *  llegar a cada cliente, Mi trabajo y su perfil). Lo demás es de Creativo. */
const NAV_PRODUCCION: NavKey[] = ["clientes", "mi-trabajo", "tablero", "briefs", "talentos", "mi-perfil"];

/** `canSee` + la rama: a la gente de Producción (no admin/master) se le recorta el menú. */
export const canSeeEn = (role: ViewRole, rama: string | null | undefined, key: NavKey): boolean =>
  canSee(role, key) && (!esDeProduccionRol({ role, rama: rama ?? null }) || NAV_PRODUCCION.includes(key));

// ── Permisos ────────────────────────────────────────────────

/** Nivel admin o superior (master/admin). */
const esNivelAdmin = (role: ViewRole): boolean =>
  role === "master" || role === "admin";

/** Quién puede sacar una tarea de las transiciones permitidas (queda auditado). */
export const canOverrideStatus = (role: ViewRole): boolean =>
  esNivelAdmin(role) || role === "lead";

/** Quién puede cambiar quién trabaja una tarea (asignar). El Dept Head / Lead
 *  asigna; el especialista no. */
export const canAssign = (role: ViewRole): boolean =>
  esNivelAdmin(role) || role === "lead";

/** Quién manda una tarea entera a la Papelera: Lead de Creativo y arriba (Pedro 2026-12-04, «si
 *  estás en Creativo… sólo un lead o arriba»; antes sólo master/admin). Un lead de Diseño o de
 *  Producción no (sin rama cuenta como Creativo, como antes de las ramas). El servidor además pide
 *  que el lead pueda actuar sobre ESA tarea (su equipo Real/Normal). */
export const canDeleteTask = (role: ViewRole, rama: string | null | undefined): boolean =>
  esNivelAdmin(role) || (role === "lead" && (rama ?? "creativo") === "creativo");

/** Quién escribe en «Notas Leads» (0125, F3): los leads de las tres áreas y admin/master; nunca
 *  Admin Jr (`soloLectura`) ni el especialista. Sobre QUÉ tarea lo decide assertCanViewTask (un
 *  lead de Producción o Diseño escribe en las tareas que su tablero le deja abrir). */
export const canNotasLeads = (role: ViewRole, soloLectura: boolean): boolean =>
  !soloLectura && canOverrideStatus(role);

/** Quién puede mover una tarea por el flujo normal. También es la puerta de casi toda edición de la
 *  tarea: ni el cliente ni Cuentas. */
export const canMoveStatus = (role: ViewRole): boolean => role !== "client" && role !== "pm";

/**
 * Quién puede CREAR un brief. Aparte de canSee("briefs"): el especialista ahora
 * ve los bundles, pero capturar un brief sigue siendo del lead. De Creativo: los leads de
 * Producción (0104) y de Diseño (0119) no.
 */
export const canCreateBrief = (role: ViewRole, rama?: string | null): boolean =>
  (esNivelAdmin(role) || role === "lead") && !esDeOtroTablero({ role, rama: rama ?? null });

/** Quién entra al panel de administración. Sólo master/admin. */
export const canAdmin = (role: ViewRole): boolean => esNivelAdmin(role);

/**
 * Quién puede CREAR o ASCENDER admins (o master). Sólo el Master Builder — un
 * admin gestiona al equipo pero no puede nombrar a otro admin. (Pedro.)
 */
export const canAssignAdmins = (role: ViewRole): boolean => role === "master";

/**
 * Quién crea el login de un cliente a mano (correo + contraseña + empresa) en
 * Admin › Clientes. Sólo el Master Builder (Pedro, 2026-11-12): poner contraseñas
 * es más delicado que aprobar una solicitud, que sí puede cualquier admin.
 */
export const canCrearLogins = (role: ViewRole): boolean => role === "master";

/**
 * HÜE Prisma: quién ve y puede tocar los prompts de TODOS (historial completo, refinar
 * o recompilar lo de otra persona). Lead/admin/master sí; el especialista sólo lo suyo.
 * FUENTE ÚNICA para la página (qué lista) y las actions (qué deja tocar): si cada una
 * decidiera por su cuenta, el historial enseñaría prompts que la action rechaza.
 */
export const canVerTodoPrisma = (role: ViewRole): boolean =>
  esNivelAdmin(role) || role === "lead";

/** HÜE Prisma se abre persona por persona (0090). El Master siempre entra; los demás, si su rol
 *  lo permite y tienen el acceso prendido. Sin dato (sin fila en el equipo), no entra. */
export const tieneAccesoPrisma = (role: ViewRole, acceso: boolean | null | undefined): boolean =>
  canSee(role, "prisma") && (role === "master" || acceso === true);

export const MSG_SIN_ACCESO_PRISMA = "No tienes acceso a HÜE Prisma. Pídeselo a tu Master Builder.";

/** HÜE Creativo (crear guión y copy con H.Ü.E) se abre persona por persona (0092), igual que Prisma:
 *  el Master siempre entra; los demás, si su rol edita y tienen el interruptor prendido. */
export const tieneHueCreativo = (role: ViewRole, acceso: boolean | null | undefined): boolean =>
  canMoveStatus(role) && (role === "master" || acceso === true);

export const MSG_SIN_HUE_CREATIVO = "No tienes acceso a HÜE Creativo. Pídeselo a tu Master Builder.";

/** Pool de Talentos (0103): leads y arriba (`canSee`), persona por persona como Prisma. El Master
 *  siempre entra. FUENTE ÚNICA para el menú, la página, las acciones y las fotos. */
export const tieneAccesoTalentos = (role: ViewRole, acceso: boolean | null | undefined): boolean =>
  canSee(role, "talentos") && (role === "master" || acceso === true);

export const MSG_SIN_ACCESO_TALENTOS = "No tienes acceso al Pool de Talentos. Pídeselo a tu Master Builder.";

/**
 * Quién entra al H.Ü.E HUB. Sólo el Master Builder — el HUB entrena y mide a
 * H.Ü.E (Cerebro, KB, ganadores, adopción) y es exclusivo del master. `canAdmin`
 * dejaría entrar a admins, por eso el HUB tiene su propio gate. (Pedro.)
 */
export const canHue = (role: ViewRole): boolean => role === "master";

/**
 * ¿Este miembro puede ser el LEAD de una tarea de `trackTarea`?
 *
 * FUENTE ÚNICA — la usan el gate del SERVIDOR (`asignarTarea`) y los DOS pickers
 * (el de la tarea y el del tablero). Si cada uno decidiera por su cuenta, la UI
 * ofrecería a alguien que el servidor rechaza (o al revés): exactamente el drift de
 * asignación que ya nos mordió una vez.
 *
 * Reglas:
 *  · `lead` → sí, pero SÓLO en su track (es departamental).
 *  · `admin`/`master` → sí, en CUALQUIER track: son globales (track = null), así que
 *    exigirles coincidencia de track los dejaría fuera de todo.
 *    [PEDRO 2026-09-01, cambia su decisión del 2026-08-21 de "admins/master NO son
 *    asignables": un admin puede llevar tareas como lead si así lo decide.]
 *  · `creative` → nunca lead (va de especialista); inactivos, nunca.
 *
 * `tracks` es OBLIGATORIO a propósito (aunque acepte null): cuando era opcional, tres
 * llamadas se quedaron sin traerlo de la BD, el fallback las mandó al track HOME y un
 * especialista multi-track sólo aparecía en un equipo — sin un solo error de tipos.
 * Obligatorio, el compilador señala a quien no lo pase. (Pedro lo cazó, 2026-09-01)
 */
/** Lo mínimo que hay que traer de `track_members` para decidir si alguien es asignable. */
export type MiembroAsignable = {
  role: string | null;
  track: Track | null;
  tracks: Track[] | null;
  active?: boolean;
  /** Rama (0089). OBLIGATORIA por la misma razón que `tracks`: la gente de Producción no
   *  entra a las tareas de Creativo (0104), y una consulta que no la trajera los dejaría
   *  colarse sin un solo error de tipos. null = sin dato (cuenta como Creativo). */
  rama: string | null;
};

/** La rama Producción no trabaja tareas de Creativo (0104). Admin/master son globales. */
const esDeProduccionRol = (m: { role: string | null; rama: string | null }): boolean =>
  !esRolGlobal(m.role) && m.rama === "produccion";

/** Diseño (0119) y Producción (0104) tienen su propio tablero y su propia lista por tarea: ni uno
 *  ni otro sale en los selectores de Creativo. Admin/master son globales. */
const esDeOtroTablero = (m: { role: string | null; rama: string | null }): boolean =>
  !esRolGlobal(m.role) && (m.rama === "produccion" || m.rama === "diseno");

/**
 * ¿Puede esta persona trabajar una tarea de `trackTarea` en ALGÚN papel (lead o
 * especialista)? Es la UNIÓN de las dos reglas de abajo — el pool que ofrecen el brief
 * builder y la sync, que asignan sin distinguir papel. Antes cada uno filtraba por
 * `track === track` a mano: se saltaban el grant multi-track y dejaban a un lead de OTRO
 * track colarse como especialista. (reap pre-lanzamiento 2026-09-02, sweep C1)
 */
export function puedeSerAsignado(m: MiembroAsignable, trackTarea: Track | null): boolean {
  return puedeSerLead(m, trackTarea) || puedeSerEspecialista(m, trackTarea);
}

export function puedeSerLead(
  m: MiembroAsignable,
  trackTarea: Track | null,
): boolean {
  if (m.active === false) return false;
  if (m.role === "admin" || m.role === "master") return true; // globales, sin track
  if (m.role !== "lead" || esDeOtroTablero(m)) return false;
  // Mismo grant multi-track que los especialistas (0059): pertenencia, no igualdad.
  const suyos = m.tracks && m.tracks.length ? m.tracks : m.track ? [m.track] : [];
  return trackTarea !== null && suyos.includes(trackTarea);
}

/** ¿Puede ser ESPECIALISTA (doer) de una tarea de `trackTarea`? Sólo `creative` de su
 *  track — los globales llevan, no ejecutan. Espejo de `puedeSerLead`. */
export function puedeSerEspecialista(
  m: MiembroAsignable,
  trackTarea: Track | null,
): boolean {
  if (m.active === false) return false;
  if (m.role !== "creative" || esDeOtroTablero(m)) return false;
  // PERTENENCIA, no igualdad: un creativo puede tener grant de varios tracks (0059).
  // Sin grant se cae a su track HOME — mismo comportamiento que antes.
  const suyos = m.tracks && m.tracks.length ? m.tracks : m.track ? [m.track] : [];
  return trackTarea !== null && suyos.includes(trackTarea);
}

/**
 * Qué EQUIPOS (tracks) ve un rol en Performance/Evaluación. `null` = todos.
 * Admin y Master ven todos los equipos; el Lead sólo los SUYOS — su alcance efectivo
 * de tracks (`member.tracks`/`soy.tracks`), que con el grant multi-track puede ser uno
 * o ambos. Sin identidad (tracks vacío) el lead no ve a nadie — mejor vacío honesto que
 * enseñar a todos por error.
 */
export function tracksVisibles(role: ViewRole, soyTracks: Track[] | null): Track[] | null {
  if (esNivelAdmin(role)) return null;
  if (role === "lead") return soyTracks && soyTracks.length ? soyTracks : [];
  // creative/client no entran a la Evaluación. Un PM no se acota por equipo sino por CLIENTE
  // (lib/cuentas-db): aquí nada, para que una pantalla que olvide ese filtro salga vacía.
  return [];
}
