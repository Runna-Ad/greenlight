// Tipos y constantes del equipo (puro, sin "use server" — un archivo de server
// actions sólo puede exportar funciones async, así que esto vive aparte y lo
// comparten la action y los componentes cliente).

// Los roles asignables a una persona del equipo (subconjunto de app_role).
// delivery/client no aplican a un miembro del pool de producción.
// admin_jr = Admin Jr (0113): ve todo como admin y no cambia nada (lib/solo-lectura.ts).
// pm = Project Manager (0129): sólo existe en la rama Cuentas.
export const ROLES_ASIGNABLES = ["master", "admin", "admin_jr", "lead", "creative", "pm"] as const;
export type RolAsignable = (typeof ROLES_ASIGNABLES)[number];

/** Roles GLOBALES: sin track ni rama, ven todos los equipos. Una sola lista para que
 *  Admin Jr nunca quede fuera de una de las copias. */
export const esRolGlobal = (role: string | null | undefined): boolean =>
  role === "admin" || role === "master" || role === "admin_jr";

/** Roles que no viven en un track: los globales y el PM (él se acota por cliente). */
export const esSinTrack = (role: string | null | undefined): boolean => esRolGlobal(role) || role === "pm";

// La rama de cada persona (0089). Una sola por persona; dentro de ella es Lead o Especialista.
// Cuentas (0130) sólo tiene Project Managers.
export const RAMAS = ["creativo", "diseno", "produccion", "cuentas"] as const;
export type Rama = (typeof RAMAS)[number];
export const RAMA_LABEL: Record<Rama, string> = { creativo: "Creativo", diseno: "Diseño", produccion: "Producción", cuentas: "Cuentas" };
export const esRama = (v: unknown): v is Rama => (RAMAS as readonly unknown[]).includes(v);
/** La rama que cuenta: admin y master son globales y no tienen ninguna, aunque la fila guarde una. */
export const ramaDe = (m: { role: string; rama: Rama }): Rama | null => (esRolGlobal(m.role) ? null : m.rama);

/**
 * Rama y rol viajan juntos en Cuentas (la base lo exige, 0130): quien entra a Cuentas es Project
 * Manager, y un Project Manager está en Cuentas. Completa lo que falte de un cambio; la usan el
 * servidor al guardar y la pantalla para pintarlo al instante.
 *   - rama → Cuentas, o rol → PM: los dos.
 *   - sale de Cuentas por la rama: queda de Especialista (lo mínimo) si no se dijo otro rol.
 *   - sale de Cuentas por el rol: queda en Creativo si no se dijo otra rama.
 * Si el cambio se contradice (rol lead + rama cuentas), gana el rol.
 */
export function acomodarRolRama(
  actual: { role: string; rama: string },
  patch: { role?: string; rama?: string },
): { role?: string; rama?: string } {
  if (patch.role === undefined && patch.rama === undefined) return {};
  const role = patch.role ?? (patch.rama === "cuentas" ? "pm" : actual.role === "pm" ? "creative" : undefined);
  const final = role ?? actual.role;
  const rama = final === "pm" ? "cuentas" : (patch.rama ?? actual.rama) === "cuentas" ? "creativo" : patch.rama;
  return { ...(role !== undefined ? { role } : {}), ...(rama !== undefined ? { rama } : {}) };
}

export type MiembroRow = {
  id: string;
  name: string;
  /** null = rol global (admin/master): sin track, vista de todos los equipos. HOME track. */
  track: "real" | "normal" | null;
  /** Sólo rol lead: track(s) que puede tocar (grant multi-track). null/[] = usa el track
   *  home. El [0] es el home cuando hay grant. Ignorado para creative/admin/master. */
  /** Tracks OTORGADOS (lead o creative, 0059). null/vacío = usa el track HOME. */
  tracks: ("real" | "normal")[] | null;
  /** Rama guardada (0089). Para leerla usa `ramaDe`: admin y master no cuentan con ella. */
  rama: Rama;
  color: string;
  role: string;
  email: string | null;
  slack_user_id: string | null;
  es_lead: boolean;
  active: boolean;
  sort_order: number;
  /** ¿Recibe emails de notificación? (in-app siempre le llega). */
  notify_email: boolean;
  /** ¿Recibe avisos por Slack? */
  notify_slack: boolean;
  /** ¿Puede usar HÜE Prisma? (0090). Lo decide el Master; para leerlo usa `tieneAccesoPrisma`. */
  prisma_acceso: boolean;
  /** ¿Puede crear guión y copy con H.Ü.E? (0092). Lo decide el Master; para leerlo usa `tieneHueCreativo`. */
  hue_creativo: boolean;
  /** Project Manager (0130): los ids de los clientes que lleva. Vacío en los demás roles. */
  clientes: string[];
  /** ¿Puede usar el Pool de Talentos? (0103). Lo decide el Master; para leerlo usa `tieneAccesoTalentos`. */
  talentos_acceso: boolean;
  /** Tareas NO terminales asignadas a esta persona (el badge de carga). */
  carga: number;
};
