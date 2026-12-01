"use server";

// Pool de Talentos (0103) — la ÚNICA puerta para crear, editar y borrar talentos. Las reglas de
// los campos viven en src/lib/talentos.ts (las mismas que usa la tarjeta); aquí se valida y se
// vuelve a codificar la foto, se escribe y se limpia el bucket.

import sharp from "sharp";
import { revalidatePath } from "next/cache";
import { supabaseAdmin, hasSupabase } from "@/lib/supabase-admin";
import { sniffImageMime } from "@/lib/referencia";
import { conservarCuentasOcultas, hoyMexico, limpiarTalento, MAX_FOTO_BYTES, type TalentoEntrada } from "@/lib/talentos";
import { BUCKET_TALENTOS, cargarCuentas, puertaTalentos } from "@/lib/talentos-data";

export type TalentoResultado = { ok: true; id: string } | { ok: false; error: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const FOTOS_OK = new Set(["image/png", "image/jpeg", "image/webp"]);
const MSG_REINTENTA = "No se pudo guardar el talento. Intenta de nuevo.";
const MSG_CAMBIO_AJENO = "Alguien más cambió este talento mientras lo editabas. Cierra la tarjeta, recarga y vuelve a intentarlo.";

/**
 * Lee la foto del formulario y la vuelve a codificar en el servidor: JPEG de 800 px como máximo,
 * SIN metadatos (una foto de celular trae el GPS de donde se tomó). null = no mandaron foto.
 */
async function prepararFoto(f: FormDataEntryValue | null): Promise<{ ok: true; bytes: Buffer } | { ok: false; error: string } | null> {
  if (!(f instanceof File) || f.size === 0) return null;
  if (f.size > MAX_FOTO_BYTES) return { ok: false, error: "La foto pesa demasiado (máximo 8 MB)." };
  const crudo = new Uint8Array(await f.arrayBuffer());
  const mime = sniffImageMime(crudo);
  if (!mime || !FOTOS_OK.has(mime)) return { ok: false, error: "La foto debe ser JPG, PNG o WEBP." };
  try {
    const bytes = await sharp(crudo, { limitInputPixels: 50_000_000 })
      .rotate()
      .resize(800, 800, { fit: "inside", withoutEnlargement: true })
      .flatten({ background: "#ffffff" })
      .jpeg({ quality: 85 })
      .toBuffer();
    return { ok: true, bytes };
  } catch {
    return { ok: false, error: "No se pudo leer esa foto. Prueba con otra (JPG o PNG)." };
  }
}

/**
 * Crea (id null) o edita un talento. FormData: `datos` (JSON de TalentoEntrada), `foto` (archivo,
 * opcional) y `quitarFoto` ("1" para borrar la que tiene).
 */
export async function guardarTalento(id: string | null, form: FormData): Promise<TalentoResultado> {
  try {
    return await guardar(id, form);
  } catch (e) {
    console.error("[talentos] guardar:", e instanceof Error ? e.message : e);
    return { ok: false, error: MSG_REINTENTA };
  }
}

async function guardar(id: string | null, form: FormData): Promise<TalentoResultado> {
  if (!hasSupabase()) return { ok: false, error: "La base de datos no está configurada." };
  const puerta = await puertaTalentos();
  if (!puerta.ok) return puerta;
  if (id !== null && !UUID.test(id)) return { ok: false, error: "Ese talento ya no existe." };

  let entrada: TalentoEntrada;
  try {
    entrada = JSON.parse(String(form.get("datos") ?? "")) as TalentoEntrada;
  } catch {
    return { ok: false, error: "No se pudo leer la tarjeta. Recarga e intenta de nuevo." };
  }
  if (!entrada || typeof entrada !== "object") return { ok: false, error: "No se pudo leer la tarjeta. Recarga e intenta de nuevo." };

  const cuentas = await cargarCuentas();
  const limpio = limpiarTalento(entrada, cuentas, hoyMexico());
  if (!limpio.ok) return limpio;

  const foto = await prepararFoto(form.get("foto"));
  if (foto && !foto.ok) return foto;
  const quitarFoto = form.get("quitarFoto") === "1";

  const db = supabaseAdmin();
  type Actual = { foto_path: string | null; cuenta_clientes: string[]; cuenta_marcas: string[]; updated_at: string };
  let actual: Actual | null = null;
  if (id) {
    const { data, error } = await db.from("talentos").select("foto_path, cuenta_clientes, cuenta_marcas, updated_at").eq("id", id).maybeSingle<Actual>();
    if (error) throw new Error(error.message);
    if (!data) return { ok: false, error: "Ese talento ya no existe." };
    actual = data;
  }

  // La foto nueva se sube ANTES de escribir la fila; si la fila falla, se borra para no dejar huérfanas.
  let fotoNueva: string | null = null;
  if (foto) {
    fotoNueva = `talentos/${crypto.randomUUID()}.jpg`;
    const { error } = await db.storage.from(BUCKET_TALENTOS).upload(fotoNueva, foto.bytes, { contentType: "image/jpeg", upsert: false });
    if (error) {
      console.error("[talentos] subir foto:", error.message);
      return { ok: false, error: "No se pudo subir la foto. Intenta de nuevo." };
    }
  }
  const soltarFotoNueva = async () => {
    if (!fotoNueva) return;
    const { error } = await db.storage.from(BUCKET_TALENTOS).remove([fotoNueva]);
    if (error) console.error("[talentos] borrar foto sin usar:", fotoNueva, error.message);
  };

  const fotoAnterior = actual?.foto_path ?? null;
  const fotoPath = fotoNueva ?? (quitarFoto ? null : fotoAnterior);
  const fila = {
    ...limpio.fila,
    ...(actual ? conservarCuentasOcultas(actual, limpio.fila, cuentas) : {}),
    foto_path: fotoPath,
    actualizado_por: puerta.miembroId,
  };

  let guardadoId: string;
  if (id && actual) {
    // Sólo si nadie la cambió desde que la leímos (misma updated_at): si no, dos ediciones
    // a la vez se pisarían, y una foto subida por el otro quedaría huérfana en el bucket.
    const { data, error } = await db.from("talentos").update(fila).eq("id", id).eq("updated_at", actual.updated_at).select("id").maybeSingle<{ id: string }>();
    if (error || !data) {
      await soltarFotoNueva();
      if (error) throw new Error(error.message);
      return { ok: false, error: MSG_CAMBIO_AJENO };
    }
    guardadoId = data.id;
  } else {
    const { data, error } = await db.from("talentos").insert({ ...fila, creado_por: puerta.miembroId }).select("id").single<{ id: string }>();
    if (error || !data) {
      await soltarFotoNueva();
      throw new Error(error?.message ?? "insert sin fila");
    }
    guardadoId = data.id;
  }

  // La foto vieja sale del bucket sólo cuando la fila ya apunta a otra cosa.
  if (fotoAnterior && fotoAnterior !== fotoPath) {
    const { error: e } = await db.storage.from(BUCKET_TALENTOS).remove([fotoAnterior]);
    if (e) console.error("[talentos] borrar foto vieja:", fotoAnterior, e.message);
  }

  revalidatePath("/talentos");
  return { ok: true, id: guardadoId };
}

/** Borra el talento y su foto. */
export async function eliminarTalento(id: string): Promise<TalentoResultado> {
  try {
    if (!hasSupabase()) return { ok: false, error: "La base de datos no está configurada." };
    const puerta = await puertaTalentos();
    if (!puerta.ok) return puerta;
    if (!UUID.test(id)) return { ok: false, error: "Ese talento ya no existe." };

    const db = supabaseAdmin();
    const { data, error } = await db.from("talentos").delete().eq("id", id).select("id, foto_path").maybeSingle<{ id: string; foto_path: string | null }>();
    if (error) throw new Error(error.message);
    if (!data) return { ok: false, error: "Ese talento ya no existe." };
    // Queda registro de quién borró (sin datos de la persona).
    console.info("[talentos] eliminado", data.id, "por", puerta.miembroId ?? "master sin fila");
    if (data.foto_path) {
      const { error: e } = await db.storage.from(BUCKET_TALENTOS).remove([data.foto_path]);
      if (e) console.error("[talentos] borrar foto:", data.foto_path, e.message);
    }
    revalidatePath("/talentos");
    return { ok: true, id: data.id };
  } catch (e) {
    console.error("[talentos] eliminar:", e instanceof Error ? e.message : e);
    return { ok: false, error: "No se pudo eliminar el talento. Intenta de nuevo." };
  }
}
