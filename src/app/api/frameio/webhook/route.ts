import { createHash } from "node:crypto";
import { after } from "next/server";
import { supabaseAdmin, hasSupabase } from "@/lib/supabase-admin";
import { descifrarToken } from "@/lib/slack-cifrado";
import { firmaValida } from "@/lib/frameio-firma";
import { COLUMNAS_CONEXION, type ConexionFrameio } from "@/lib/frameio-api";
import { drenarPendientes, encolar } from "@/lib/frameio-sync";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

/**
 * Los avisos de Frame.io (paso 6, 0121). Sin sesión (el proxy lo deja pasar): sólo se acepta un
 * aviso firmado con el secreto de SU webhook (HMAC, máx. 5 min). Frame.io manda sólo ids y corta
 * a los 5 s, así que aquí sólo se apunta y se contesta:
 *   - en la bitácora del cliente (para el score de Diseño, paso 7);
 *   - en la fila de espera «hay que leer este archivo». Un solo trabajo la vacía (después de
 *     contestar), así una subida de cientos de archivos no dispara cientos de lecturas.
 * Cuenta desconocida y firma mala reciben la MISMA respuesta: nadie de fuera averigua qué cuentas
 * están conectadas.
 */
type Aviso = {
  type?: unknown;
  account?: { id?: unknown };
  workspace?: { id?: unknown };
  resource?: { id?: unknown; type?: unknown };
  user?: { id?: unknown };
};

const MAX = 64_000;
const str = (x: unknown): string => (typeof x === "string" ? x : "");
const rechazo = () => new Response("no autorizado", { status: 401 });

export async function POST(req: Request) {
  if (!hasSupabase()) return new Response("no configurado", { status: 503 });
  const largo = Number(req.headers.get("content-length"));
  if (Number.isFinite(largo) && largo > MAX) return new Response("muy grande", { status: 413 });
  const cuerpo = await req.text();
  if (cuerpo.length > MAX) return new Response("muy grande", { status: 413 });
  let a: Aviso;
  try { a = JSON.parse(cuerpo) as Aviso; } catch { return new Response("json", { status: 400 }); }
  const cuentaId = str(a.account?.id), workspaceId = str(a.workspace?.id), tipo = str(a.type);
  if (!cuentaId || !workspaceId || !tipo) return new Response("incompleto", { status: 400 });

  const db = supabaseAdmin();
  const { data: con } = await db.from("frameio_conexiones").select(`${COLUMNAS_CONEXION}, clients(active)`)
    .eq("cuenta_id", cuentaId).maybeSingle<ConexionFrameio & { clients: { active: boolean } | null }>();
  const { data: wh } = con
    ? await db.from("frameio_webhooks").select("id, secreto_cifrado")
      .eq("conexion_id", con.id).eq("workspace_id", workspaceId).maybeSingle<{ id: string; secreto_cifrado: string }>()
    : { data: null };
  const secreto = wh ? descifrarToken(wh.secreto_cifrado, process.env.FRAMEIO_TOKEN_KEY?.trim() ?? "", wh.id) : null;
  const ts = req.headers.get("x-frameio-request-timestamp");
  if (!con || !secreto || !firmaValida(secreto, ts, cuerpo, req.headers.get("x-frameio-signature"))) return rechazo();
  // Un cliente dado de baja: se contesta bien (que Frame.io no insista) pero no se lee nada.
  if (con.clients?.active === false) return new Response("ok", { status: 200 });

  const recurso = str(a.resource?.id), tipoRecurso = str(a.resource?.type);
  // El id del aviso: su cuerpo + su hora firmada. Un reintento idéntico no se cuenta dos veces, y
  // dos avisos iguales en momentos distintos (resolver, reabrir, resolver) sí cuentan.
  const { error } = await db.from("frameio_eventos").insert({
    client_id: con.client_id,
    conexion_id: con.id,
    evento_id: createHash("sha256").update(`${ts}\n${cuerpo}`).digest("hex"),
    tipo: tipo.slice(0, 60),
    file_id: tipoRecurso === "file" || tipoRecurso === "version_stack" ? recurso.slice(0, 64) || null : null,
    usuario_frameio: str(a.user?.id).slice(0, 64) || null,
  });
  if (error?.code === "23505") return new Response("ok", { status: 200 });
  if (error) console.error("[frameio-webhook] bitácora:", error.message);

  // Un comentario borrado ya no dice de qué archivo era: la revisión de cada hora recuenta.
  if (tipoRecurso === "file" || tipoRecurso === "version_stack") await encolar(db, con.id, recurso, tipoRecurso);
  else if (tipoRecurso === "comment" && tipo !== "comment.deleted") await encolar(db, con.id, recurso, "comment");
  else return new Response("ok", { status: 200 });

  after(async () => {
    try {
      // 80 s de trabajo dentro del tope de 120 s (una sola lectura puede tardar ~30 s con esperas).
      await drenarPendientes(supabaseAdmin(), con, Date.now() + 80_000);
    } catch (e) {
      console.error("[frameio-webhook]", tipo, e instanceof Error ? e.message : e);
    }
  });
  return new Response("ok", { status: 200 });
}
