import { createHash } from "node:crypto";
import { after } from "next/server";
import { supabaseAdmin, hasSupabase } from "@/lib/supabase-admin";
import { descifrarToken } from "@/lib/slack-cifrado";
import { firmaValida } from "@/lib/frameio-firma";
import { COLUMNAS_CONEXION, fio, type ConexionFrameio } from "@/lib/frameio-api";
import { refrescarArchivo } from "@/lib/frameio-sync";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

/**
 * Los avisos de Frame.io (paso 6, 0121). Sin sesión (el proxy lo deja pasar): sólo se acepta un
 * aviso firmado con el secreto de SU webhook (HMAC, máx. 5 min). Frame.io manda sólo ids; se
 * contesta 200 rápido (Frame.io corta a los 5 s) y la lectura del archivo va después.
 *   - Se apunta en la bitácora (para el score de Diseño, paso 7). Comentarios y versiones nuevas
 *     llevan un id propio: un reintento del mismo aviso no se cuenta dos veces.
 *   - Si es de un archivo (o de un comentario de un archivo), se vuelve a leer ese archivo.
 */
type Aviso = {
  type?: unknown;
  account?: { id?: unknown };
  workspace?: { id?: unknown };
  resource?: { id?: unknown; type?: unknown };
  user?: { id?: unknown };
};

const CONTADOS = new Set(["comment.created", "comment.completed", "comment.uncompleted", "comment.deleted", "file.versioned"]);
const str = (x: unknown): string => (typeof x === "string" ? x : "");

export async function POST(req: Request) {
  if (!hasSupabase()) return new Response("no configurado", { status: 503 });
  const cuerpo = await req.text();
  if (cuerpo.length > 64_000) return new Response("muy grande", { status: 413 });
  let a: Aviso;
  try { a = JSON.parse(cuerpo) as Aviso; } catch { return new Response("json", { status: 400 }); }
  const cuentaId = str(a.account?.id), workspaceId = str(a.workspace?.id), tipo = str(a.type);
  if (!cuentaId || !workspaceId || !tipo) return new Response("incompleto", { status: 400 });

  const db = supabaseAdmin();
  const { data: con } = await db.from("frameio_conexiones").select(COLUMNAS_CONEXION).eq("cuenta_id", cuentaId).maybeSingle<ConexionFrameio>();
  // 4xx: Frame.io no reintenta. Una cuenta que ya no está conectada no debe insistir.
  if (!con) return new Response("sin conexión", { status: 404 });
  const { data: wh } = await db.from("frameio_webhooks").select("id, secreto_cifrado")
    .eq("conexion_id", con.id).eq("workspace_id", workspaceId).maybeSingle<{ id: string; secreto_cifrado: string }>();
  const secreto = wh ? descifrarToken(wh.secreto_cifrado, process.env.FRAMEIO_TOKEN_KEY?.trim() ?? "", wh.id) : null;
  if (!secreto || !firmaValida(secreto, req.headers.get("x-frameio-request-timestamp"), cuerpo, req.headers.get("x-frameio-signature"))) {
    return new Response("firma", { status: 401 });
  }

  const recurso = str(a.resource?.id), tipoRecurso = str(a.resource?.type);
  const { error } = await db.from("frameio_eventos").insert({
    conexion_id: con.id,
    evento_id: CONTADOS.has(tipo) ? createHash("sha256").update(cuerpo).digest("hex") : null,
    tipo: tipo.slice(0, 60),
    file_id: tipoRecurso === "file" ? recurso.slice(0, 64) || null : null,
    usuario_frameio: str(a.user?.id).slice(0, 64) || null,
  });
  // Repetido (mismo aviso otra vez): ya se apuntó, no se vuelve a procesar.
  if (error?.code === "23505") return new Response("ok", { status: 200 });
  if (error) console.error("[frameio-webhook] bitácora:", error.message);

  after(async () => {
    try {
      let fileId = tipoRecurso === "file" ? recurso : "";
      if (!fileId && tipoRecurso === "comment" && recurso && tipo !== "comment.deleted") {
        // El aviso trae el comentario, no el archivo: se pregunta de qué archivo es.
        const c = await fio<{ data?: { file_id?: string } }>(con, `/v4/accounts/${con.cuenta_id}/comments/${encodeURIComponent(recurso)}`);
        fileId = c.ok ? str(c.data?.data?.file_id) : "";
        if (fileId) {
          await db.from("frameio_eventos").update({ file_id: fileId.slice(0, 64) })
            .eq("conexion_id", con.id).eq("evento_id", createHash("sha256").update(cuerpo).digest("hex"));
        }
      }
      if (fileId && /^[0-9a-f-]{36}$/i.test(fileId)) await refrescarArchivo(supabaseAdmin(), con, fileId);
    } catch (e) {
      console.error("[frameio-webhook]", tipo, e instanceof Error ? e.message : e);
    }
  });
  return new Response("ok", { status: 200 });
}
