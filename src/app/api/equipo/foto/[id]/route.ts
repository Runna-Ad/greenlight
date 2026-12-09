import { supabaseAdmin, hasSupabase } from "@/lib/supabase-admin";
import { getCurrentUser } from "@/lib/identity";
import { esRolGlobal } from "@/lib/equipo";
import { BUCKET_EQUIPO, urlFotoEquipo } from "@/lib/persona-avatar";

/**
 * La foto de una persona del equipo (0115), para su círculo. El bucket es privado: sólo pasa
 * alguien del equipo con sesión (un cliente no). La liga lleva `?v=` con el nombre del archivo,
 * que cambia con cada foto nueva, así que el navegador la guarda sin volver a pedirla.
 */
export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const nada = (status: number) => new Response(null, { status, headers: { "Cache-Control": "private, no-store" } });

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UUID.test(id) || !hasSupabase()) return nada(404);
  const u = await getCurrentUser();
  if (!u) return nada(401);
  // Sólo el equipo ACTIVO (una persona desactivada queda sin `member`); admin y master siempre.
  if (u.role === "client" || (!u.member && !esRolGlobal(u.role))) return nada(403);

  const db = supabaseAdmin();
  const { data, error } = await db
    .from("track_members")
    .select("foto_path")
    .eq("id", id)
    .eq("active", true) // la foto de quien ya se fue deja de servirse
    .maybeSingle<{ foto_path: string | null }>();
  if (error) {
    console.error("[equipo] foto, leer fila:", error.message);
    return nada(500);
  }
  // Sólo la foto ACTUAL: una liga vieja (otra `v`) no sirve una foto que ya cambió.
  const actual = urlFotoEquipo(id, data?.foto_path);
  if (!actual || !data?.foto_path) return nada(404);
  if (new URL(req.url).searchParams.get("v") !== new URL(actual, "http://x").searchParams.get("v")) return nada(404);

  const { data: archivo, error: errBaja } = await db.storage.from(BUCKET_EQUIPO).download(data.foto_path);
  if (errBaja || !archivo) {
    console.error("[equipo] foto, bajar:", errBaja?.message ?? "vacía");
    return nada(404);
  }
  return new Response(archivo, {
    headers: {
      "Content-Type": "image/jpeg",
      // private: la guarda sólo el navegador de quien la pidió, nunca una caché compartida.
      // Un día: en una compu compartida no se queda un año. Una foto nueva trae otra `v`.
      "Cache-Control": "private, max-age=86400",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
