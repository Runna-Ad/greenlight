import { timingSafeEqual } from "node:crypto";
import { supabaseAdmin, hasSupabase } from "@/lib/supabase-admin";
import { COLUMNAS_CONEXION, frameioConfigurado, type ConexionFrameio } from "@/lib/frameio-api";
import { revisarConexion } from "@/lib/frameio-sync";

/**
 * El reloj de Frame.io (supabase/manual/0121_reloj_frameio.sql): cada hora la base llama aquí con
 * `Authorization: Bearer <CRON_SECRET>` (el mismo secreto de los otros relojes) y se relee cada
 * cuenta conectada: corrige lo que un aviso perdido no trajo y enlaza piezas nuevas. Sin sesión
 * (el proxy la deja pasar). Devuelve sólo conteos.
 */
export const dynamic = "force-dynamic";
export const maxDuration = 300;

function autorizado(req: Request): boolean {
  const secreto = process.env.CRON_SECRET;
  const dado = req.headers.get("authorization") ?? "";
  if (!secreto || secreto.length < 16) return false;
  const a = Buffer.from(dado);
  const b = Buffer.from(`Bearer ${secreto}`);
  return a.length === b.length && timingSafeEqual(a, b);
}

async function correr(req: Request) {
  if (!process.env.CRON_SECRET) return Response.json({ ok: false, error: "no configurado" }, { status: 503 });
  if (!autorizado(req)) return Response.json({ ok: false }, { status: 401 });
  if (!hasSupabase() || !frameioConfigurado()) return Response.json({ ok: false, error: "sin base o sin Frame.io" }, { status: 503 });
  const db = supabaseAdmin();
  const { data } = await db.from("frameio_conexiones").select(COLUMNAS_CONEXION);
  const resultados: { vistos: number; guardados: number; movidos: number; error?: string }[] = [];
  for (const con of (data ?? []) as ConexionFrameio[]) {
    try {
      const r = await revisarConexion(db, con);
      if (r.error) {
        console.error("[frameio/revisar]", r.error);
        await db.from("frameio_conexiones").update({ ultimo_error: r.error.slice(0, 300) }).eq("id", con.id);
      }
      resultados.push(r);
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      console.error("[frameio/revisar]", msg);
      resultados.push({ vistos: 0, guardados: 0, movidos: 0, error: "falló" });
    }
  }
  return Response.json({ ok: true, conexiones: resultados.length, resultados: resultados.map(({ vistos, guardados, movidos, error }) => ({ vistos, guardados, movidos, error: !!error })) });
}

export const POST = correr;
export const GET = correr;
