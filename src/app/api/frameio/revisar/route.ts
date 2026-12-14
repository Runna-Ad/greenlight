import { timingSafeEqual } from "node:crypto";
import { supabaseAdmin, hasSupabase } from "@/lib/supabase-admin";
import { COLUMNAS_CONEXION, frameioConfigurado, type ConexionFrameio } from "@/lib/frameio-api";
import { asegurarWebhooks, drenarPendientes, revisarConexion, ORIGEN_PRODUCCION } from "@/lib/frameio-sync";

/**
 * El reloj de Frame.io (supabase/manual/0121_reloj_frameio.sql): cada hora la base llama aquí con
 * `Authorization: Bearer <CRON_SECRET>` (el mismo secreto de los otros relojes). Por cada cuenta
 * conectada de un cliente activo, empezando por la revisada hace más tiempo y mientras alcance el
 * tiempo (4 min):
 *   1) pide los avisos que falten (sólo aquí en vivo: una preview no recibe avisos);
 *   2) vacía la fila de espera de avisos;
 *   3) relee Frame.io: corrige lo que un aviso perdido no trajo y enlaza piezas nuevas.
 * Con `?solo=fila` (cada 5 min) sólo hace el paso 2: una ráfaga de avisos que el primer trabajo
 * no alcanzó a leer no espera a la hora.
 * Sin sesión (el proxy la deja pasar). Devuelve sólo conteos.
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
  const hasta = Date.now() + 240_000;
  const soloFila = new URL(req.url).searchParams.get("solo") === "fila";
  const enVivo = new URL(req.url).origin === ORIGEN_PRODUCCION;
  const db = supabaseAdmin();
  const { data, error } = await db.from("frameio_conexiones").select(`${COLUMNAS_CONEXION}, clients!inner(active)`)
    .eq("clients.active", true)
    .order("revisado_at", { ascending: true, nullsFirst: true });
  if (error) return Response.json({ ok: false, error: "no se pudo leer" }, { status: 500 });

  const resultados: { guardados: number; movidos: number; fallos: number; completa: boolean }[] = [];
  for (const con of (data ?? []) as unknown as ConexionFrameio[]) {
    if (Date.now() >= hasta - 20_000) break;
    try {
      if (soloFila) {
        const d = await drenarPendientes(db, con, hasta);
        resultados.push({ guardados: d.leidos, movidos: d.movidos, fallos: d.fallos, completa: true });
        continue;
      }
      if (enVivo) {
        const w = await asegurarWebhooks(db, con);
        if (!w.ok) console.error("[frameio/revisar] avisos:", w.error);
      }
      const d = await drenarPendientes(db, con, Math.min(hasta, Date.now() + 60_000));
      const r = await revisarConexion(db, con, hasta);
      resultados.push({ guardados: r.guardados, movidos: r.movidos + d.movidos, fallos: r.fallos + d.fallos, completa: r.completa });
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      console.error("[frameio/revisar]", msg);
      await db.from("frameio_conexiones").update({ ultimo_error: "La revisión falló; se intenta otra vez en una hora." }).eq("id", con.id);
      resultados.push({ guardados: 0, movidos: 0, fallos: 1, completa: false });
    }
  }
  return Response.json({ ok: true, conexiones: resultados.length, resultados });
}

export const POST = correr;
export const GET = correr;
