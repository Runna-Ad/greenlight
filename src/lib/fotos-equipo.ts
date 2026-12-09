import "server-only";
import { supabaseAdmin, hasSupabase } from "./supabase-admin";
import { urlFotoEquipo } from "./persona-avatar";

/** id → liga de la foto de cada persona del equipo que subió una (0115). Una sola lectura por
 *  página, para todos los círculos. Si falla, todos salen con sus iniciales. */
export async function cargarFotosEquipo(): Promise<Record<string, string>> {
  try {
    return await leer();
  } catch (e) {
    // Nunca tumbar la app por una foto: sin base, todos salen con sus iniciales.
    console.error("[equipo] fotos:", e instanceof Error ? e.message : e);
    return {};
  }
}

async function leer(): Promise<Record<string, string>> {
  if (!hasSupabase()) return {};
  const { data, error } = await supabaseAdmin()
    .from("track_members")
    .select("id, foto_path")
    .not("foto_path", "is", null)
    .eq("active", true) // igual que la ruta: quien ya se fue sale con iniciales
    .returns<{ id: string; foto_path: string | null }[]>();
  if (error) {
    console.error("[equipo] fotos:", error.message);
    return {};
  }
  const fotos: Record<string, string> = {};
  for (const f of data ?? []) {
    const url = urlFotoEquipo(f.id, f.foto_path);
    if (url) fotos[f.id] = url;
  }
  return fotos;
}
