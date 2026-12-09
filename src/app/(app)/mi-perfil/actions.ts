"use server";

// La foto de Mi perfil (0115): cada quien sube, cambia o quita SU foto. Sale en su círculo en
// toda la app (components/ui/persona-avatar.tsx). Admin Jr no puede: su candado de sólo lectura
// cierra la subida y la escritura en la puerta de la base (lib/solo-lectura.ts).

import sharp from "sharp";
import { revalidatePath } from "next/cache";
import { supabaseAdmin, hasSupabase } from "@/lib/supabase-admin";
import { getSoyId } from "@/lib/soy";
import { sniffImageMime } from "@/lib/referencia";
import { BUCKET_EQUIPO, FOTO_LADO, MAX_FOTO_EQUIPO_BYTES, rutaFotoEquipo, urlFotoEquipo } from "@/lib/persona-avatar";

export type FotoResultado = { ok: true; url: string | null } | { ok: false; error: string };

const FOTOS_OK = new Set(["image/png", "image/jpeg", "image/webp"]);
const MSG_CAMBIO_AJENO = "Tu foto cambió en otra ventana. Recarga la página e intenta de nuevo.";

/** Lee la foto, la recorta en cuadrado centrado en lo importante (la cara) y la vuelve a
 *  codificar SIN metadatos (una foto de celular trae el GPS de donde se tomó). */
async function prepararFoto(f: FormDataEntryValue | null): Promise<{ ok: true; bytes: Buffer } | { ok: false; error: string }> {
  if (!(f instanceof File) || f.size === 0) return { ok: false, error: "Elige una foto." };
  if (f.size > MAX_FOTO_EQUIPO_BYTES) return { ok: false, error: "La foto pesa demasiado (máximo 4 MB)." };
  const crudo = new Uint8Array(await f.arrayBuffer());
  const mime = sniffImageMime(crudo);
  if (!mime || !FOTOS_OK.has(mime)) return { ok: false, error: "La foto debe ser JPG, PNG o WEBP." };
  try {
    const bytes = await sharp(crudo, { limitInputPixels: 50_000_000 })
      .rotate()
      .resize(FOTO_LADO, FOTO_LADO, { fit: "cover", position: sharp.strategy.attention })
      .flatten({ background: "#ffffff" })
      .jpeg({ quality: 82 })
      .toBuffer();
    return { ok: true, bytes };
  } catch {
    return { ok: false, error: "No se pudo leer esa foto. Prueba con otra (JPG o PNG)." };
  }
}

async function miFotoActual(soyId: string): Promise<{ ok: true; path: string | null } | { ok: false; error: string }> {
  const { data, error } = await supabaseAdmin()
    .from("track_members")
    .select("foto_path")
    .eq("id", soyId)
    .eq("active", true)
    .maybeSingle<{ foto_path: string | null }>();
  if (error) {
    console.error("[mi-perfil] foto, leer:", error.message);
    return { ok: false, error: "No se pudo leer tu perfil. Intenta de nuevo." };
  }
  if (!data) return { ok: false, error: "Inicia sesión para editar tu perfil." };
  return { ok: true, path: data.foto_path };
}

/** Cambia la ruta SÓLO si sigue siendo la que leímos (dos ventanas a la vez no se pisan). */
async function cambiarRuta(soyId: string, anterior: string | null, nueva: string | null): Promise<"ok" | "ajeno" | "error"> {
  let q = supabaseAdmin().from("track_members").update({ foto_path: nueva }).eq("id", soyId).eq("active", true);
  q = anterior === null ? q.is("foto_path", null) : q.eq("foto_path", anterior);
  const { data, error } = await q.select("id");
  if (error) {
    console.error("[mi-perfil] foto, guardar:", error.message);
    return "error";
  }
  return data && data.length > 0 ? "ok" : "ajeno";
}

async function borrarArchivo(path: string | null) {
  if (!path) return;
  const { error } = await supabaseAdmin().storage.from(BUCKET_EQUIPO).remove([path]);
  // La fila ya no apunta a ella: si no se borra queda huérfana, pero nadie la puede ver.
  if (error) console.error("[mi-perfil] foto, borrar la anterior:", error.message);
}

export async function guardarMiFoto(form: FormData): Promise<FotoResultado> {
  try {
    if (!hasSupabase()) return { ok: false, error: "La base de datos no está configurada." };
    const soyId = await getSoyId();
    if (!soyId) return { ok: false, error: "Inicia sesión para editar tu perfil." };

    const foto = await prepararFoto(form.get("foto"));
    if (!foto.ok) return foto;
    const actual = await miFotoActual(soyId);
    if (!actual.ok) return actual;

    const nueva = rutaFotoEquipo(soyId, crypto.randomUUID());
    const { error: errSube } = await supabaseAdmin()
      .storage.from(BUCKET_EQUIPO)
      .upload(nueva, foto.bytes, { contentType: "image/jpeg", upsert: false });
    if (errSube) {
      console.error("[mi-perfil] foto, subir:", errSube.message);
      return { ok: false, error: "No se pudo subir la foto. Intenta de nuevo." };
    }

    const r = await cambiarRuta(soyId, actual.path, nueva);
    if (r !== "ok") {
      await borrarArchivo(nueva); // la fila no la guardó: no dejar el archivo suelto
      return { ok: false, error: r === "ajeno" ? MSG_CAMBIO_AJENO : "No se pudo guardar la foto. Intenta de nuevo." };
    }
    await borrarArchivo(actual.path);
    revalidatePath("/", "layout"); // todos los círculos leen la foto del layout
    return { ok: true, url: urlFotoEquipo(soyId, nueva) };
  } catch (e) {
    console.error("[mi-perfil] foto:", e instanceof Error ? e.message : e);
    return { ok: false, error: "No se pudo guardar la foto. Intenta de nuevo." };
  }
}

export async function quitarMiFoto(): Promise<FotoResultado> {
  try {
    if (!hasSupabase()) return { ok: false, error: "La base de datos no está configurada." };
    const soyId = await getSoyId();
    if (!soyId) return { ok: false, error: "Inicia sesión para editar tu perfil." };
    const actual = await miFotoActual(soyId);
    if (!actual.ok) return actual;
    if (!actual.path) return { ok: true, url: null };

    const r = await cambiarRuta(soyId, actual.path, null);
    if (r !== "ok") return { ok: false, error: r === "ajeno" ? MSG_CAMBIO_AJENO : "No se pudo quitar la foto. Intenta de nuevo." };
    await borrarArchivo(actual.path);
    revalidatePath("/", "layout");
    return { ok: true, url: null };
  } catch (e) {
    console.error("[mi-perfil] quitar foto:", e instanceof Error ? e.message : e);
    return { ok: false, error: "No se pudo quitar la foto. Intenta de nuevo." };
  }
}
