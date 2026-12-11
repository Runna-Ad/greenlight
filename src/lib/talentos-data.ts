import "server-only";
import { supabaseAdmin } from "./supabase-admin";
import { getCurrentUser } from "./identity";
import { tieneAccesoTalentos, MSG_SIN_ACCESO_TALENTOS, type ViewRole } from "./roles";
import type { ClienteCuentas, Talento } from "./talentos";

// Pool de Talentos (0103): lecturas del servidor. La puerta (`puertaTalentos`) es la MISMA para la
// página y para las acciones, así que nadie ve una lista que luego no puede tocar (ni al revés).

export const BUCKET_TALENTOS = "greenlight-talentos";
/** Las fotos se firman por 15 minutos: a quien le apagan el acceso, sus ligas copiadas mueren pronto.
 *  La página se vuelve a leer al guardar; una foto vencida cae a la inicial (FotoTalento). */
const FIRMA_SEG = 15 * 60;

export type Puerta =
  | { ok: true; role: ViewRole; miembroId: string | null }
  | { ok: false; error: string };

/** Leads y arriba con su interruptor prendido; el Master siempre. Un cliente nunca (no tiene fila en el equipo). */
export async function puertaTalentos(): Promise<Puerta> {
  const u = await getCurrentUser();
  if (!u) return { ok: false, error: MSG_SIN_ACCESO_TALENTOS };
  if (!tieneAccesoTalentos(u.role, u.member?.talentos_acceso)) return { ok: false, error: MSG_SIN_ACCESO_TALENTOS };
  return { ok: true, role: u.role, miembroId: u.member?.id ?? null };
}

/** Clientes activos con sus marcas activas, en orden alfabético: las «Cuentas aprobadas» y el filtro. */
export async function cargarCuentas(): Promise<ClienteCuentas[]> {
  const db = supabaseAdmin();
  const [{ data: clientes, error: e1 }, { data: marcas, error: e2 }] = await Promise.all([
    db.from("clients").select("id, name").eq("active", true).order("name"),
    db.from("marcas").select("id, name, client_id").eq("active", true).order("name"),
  ]);
  if (e1 || e2) throw new Error(`No se pudieron leer los clientes: ${(e1 ?? e2)?.message}`);
  const porCliente = new Map<string, { id: string; name: string }[]>();
  for (const m of (marcas ?? []) as { id: string; name: string; client_id: string }[]) {
    const l = porCliente.get(m.client_id) ?? [];
    l.push({ id: m.id, name: m.name });
    porCliente.set(m.client_id, l);
  }
  return ((clientes ?? []) as { id: string; name: string }[]).map((c) => ({ id: c.id, name: c.name, marcas: porCliente.get(c.id) ?? [] }));
}

const COLUMNAS =
  "id, nombres, apellidos, fecha_nacimiento, genero, demo_reel_url, telefono, tipos, cuenta_clientes, cuenta_marcas, disponibilidad, no_disponible_hasta, foto_path";

/** Todo el Pool (o sólo `ids`), con las fotos ya firmadas. Lee por páginas de 1000: PostgREST corta en silencio al tope.
 *  `firmar: false` (Exportar) se salta las ligas de las fotos: ése baja cada foto por su ruta. */
export async function cargarTalentos(ids?: string[], { firmar = true }: { firmar?: boolean } = {}): Promise<Talento[]> {
  if (ids && !ids.length) return [];
  const db = supabaseAdmin();
  const filas: Omit<Talento, "foto_url">[] = [];
  for (let desde = 0; ; desde += 1000) {
    const q = db.from("talentos").select(COLUMNAS);
    const { data, error } = await (ids ? q.in("id", ids) : q).order("nombres").order("id").range(desde, desde + 999);
    if (error) throw new Error(`No se pudo leer el Pool de Talentos: ${error.message}`);
    filas.push(...((data ?? []) as Omit<Talento, "foto_url">[]));
    if (!data || data.length < 1000) break;
  }

  const rutas = firmar ? filas.map((f) => f.foto_path).filter((p): p is string => !!p) : [];
  const urls = new Map<string, string>();
  if (rutas.length) {
    const { data, error } = await db.storage.from(BUCKET_TALENTOS).createSignedUrls(rutas, FIRMA_SEG);
    // Sin fotos no se cae la página: el talento sale con su inicial.
    if (error) console.error("[talentos] firmar fotos:", error.message);
    for (const d of data ?? []) if (d.path && d.signedUrl) urls.set(d.path, d.signedUrl);
  }
  return filas.map((f) => ({ ...f, foto_url: f.foto_path ? (urls.get(f.foto_path) ?? null) : null }));
}
