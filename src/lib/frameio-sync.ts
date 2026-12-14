import "server-only";
import { supabaseAdmin } from "./supabase-admin";
import { cifrarToken } from "./slack-cifrado";
import { fio, fioTodo, type ConexionFrameio } from "./frameio-api";
import {
  camposDeMetadata,
  claveNombre,
  columnaDeTarea,
  leerLinkFrameio,
  movimientoPorCambio,
  reglasValidas,
  type CamposPieza,
} from "./frameio";
import { columnaDiseno, type EtapaDiseno } from "./diseno";
import { esRealParaProduccion } from "./produccion";
import { aplicarMovimientoDiseno } from "./diseno-mover";

// Lo que Greenlight hace con lo que lee de Frame.io (paso 6, 0121):
//   - enlaza cada archivo (o pila de versiones) con una PIEZA por nombre, o con una TAREA por el
//     link pegado en la tarea (P1 de Pedro);
//   - guarda sus campos, cuántos comentarios y versiones tiene (las píldoras, y el score del paso 7);
//   - si un campo CAMBIÓ y el cliente tiene reglas, mueve la tarjeta de Diseño con la misma
//     función que «Mover a» (P2: cualquier pieza; P3: en los dos sentidos).
// Nunca escribe en Frame.io.

type Db = ReturnType<typeof supabaseAdmin>;

/** Los avisos que pedimos a Frame.io por cada espacio de trabajo. */
export const EVENTOS_WEBHOOK = [
  "file.upload.completed",
  "file.versioned",
  "file.updated",
  "file.deleted",
  "metadata.value.updated",
  "comment.created",
  "comment.completed",
  "comment.uncompleted",
  "comment.deleted",
] as const;

const llave = (): string => process.env.FRAMEIO_TOKEN_KEY?.trim() ?? "";

// ── Webhooks ─────────────────────────────────────────────────────────────────────────────────

/**
 * Pide a Frame.io un aviso por espacio de trabajo hacia `url` (el /api/frameio/webhook del mismo
 * dominio donde se conectó). Borra antes los que esta conexión tenía (al reconectar). El secreto
 * de firma sólo llega aquí: se guarda cifrado.
 */
export async function registrarWebhooks(db: Db, con: ConexionFrameio, url: string): Promise<{ ok: true; n: number } | { ok: false; error: string }> {
  const { data: viejos } = await db.from("frameio_webhooks").select("id").eq("conexion_id", con.id);
  for (const w of (viejos ?? []) as { id: string }[]) {
    const r = await fio(con, `/v4/accounts/${con.cuenta_id}/webhooks/${encodeURIComponent(w.id)}`, { method: "DELETE" });
    if (!r.ok && r.status !== 404) console.error("[frameio] no se pudo borrar un webhook viejo:", r.error);
    await db.from("frameio_webhooks").delete().eq("id", w.id);
  }
  const ws = await fioTodo<{ id: string; name?: string }>(con, `/v4/accounts/${con.cuenta_id}/workspaces`);
  if (!ws.ok) return { ok: false, error: ws.error };
  let n = 0;
  for (const w of ws.items) {
    const r = await fio<{ data?: { id?: string; secret?: string } }>(con, `/v4/accounts/${con.cuenta_id}/workspaces/${w.id}/webhooks`, {
      method: "POST",
      body: { data: { name: "Greenlight (Rünna)", url, events: [...EVENTOS_WEBHOOK] } },
    });
    const id = r.ok ? r.data?.data?.id : undefined;
    const secreto = r.ok ? r.data?.data?.secret : undefined;
    if (!r.ok || !id || !secreto) return { ok: false, error: r.ok ? "Frame.io no regresó el secreto del webhook." : r.error };
    const { error } = await db.from("frameio_webhooks").insert({
      id, conexion_id: con.id, workspace_id: w.id, secreto_cifrado: cifrarToken(secreto, llave(), id),
    });
    if (error) return { ok: false, error: `No se pudo guardar el webhook: ${error.message}` };
    n++;
  }
  return { ok: true, n };
}

// ── Enlaces: pieza por nombre, tarea por link ───────────────────────────────────────────────

type Pieza = { assetId: string; ideaId: string };

/** Nombres de pieza del cliente (sus tareas vivas) → pieza. Si dos piezas se llaman igual, no
 *  se adivina: ese nombre no enlaza solo (se usa la caja de link). */
async function piezasPorNombre(db: Db, clientId: string): Promise<Map<string, Pieza | null>> {
  const mapa = new Map<string, Pieza | null>();
  for (let desde = 0; desde < 20_000; desde += 1000) {
    const { data, error } = await db
      .from("assets")
      .select("id, idea_id, filename, ideas!inner(deleted_at, briefs!inner(client_id))")
      .eq("ideas.briefs.client_id", clientId)
      .is("ideas.deleted_at", null)
      .range(desde, desde + 999);
    if (error) throw new Error(`piezas: ${error.message}`);
    const filas = (data ?? []) as unknown as { id: string; idea_id: string; filename: string | null }[];
    for (const f of filas) {
      if (!f.filename) continue;
      const k = claveNombre(f.filename);
      mapa.set(k, mapa.has(k) ? null : { assetId: f.id, ideaId: f.idea_id });
    }
    if (filas.length < 1000) break;
  }
  return mapa;
}

/** Links de Frame.io pegados en tareas vivas del cliente → carpeta o archivo → tarea. */
async function tareasPorLink(db: Db, clientId: string): Promise<{ carpetas: Map<string, string>; archivos: Map<string, string> }> {
  const carpetas = new Map<string, string>();
  const archivos = new Map<string, string>();
  const { data, error } = await db
    .from("ideas")
    .select("id, entrega_url, briefs!inner(client_id)")
    .eq("briefs.client_id", clientId)
    .is("deleted_at", null)
    .not("entrega_url", "is", null)
    .limit(5000);
  if (error) throw new Error(`links: ${error.message}`);
  for (const f of (data ?? []) as unknown as { id: string; entrega_url: string }[]) {
    const l = leerLinkFrameio(f.entrega_url);
    if (l?.tipo === "carpeta") carpetas.set(l.id, f.id);
    else if (l?.tipo === "archivo") archivos.set(l.id, f.id);
  }
  return { carpetas, archivos };
}

export type Enlazador = {
  nombres: Map<string, Pieza | null>;
  carpetas: Map<string, string>;
  archivos: Map<string, string>;
};

export async function enlazador(db: Db, clientId: string): Promise<Enlazador> {
  const [nombres, links] = await Promise.all([piezasPorNombre(db, clientId), tareasPorLink(db, clientId)]);
  return { nombres, ...links };
}

/** Pieza por nombre > archivo pegado > carpeta pegada (la más cercana hacia arriba). */
function enlazar(e: Enlazador, a: { nombre: string; ids: string[]; carpetas: string[] }):
  { assetId: string | null; ideaId: string; enlace: "nombre" | "link" } | null {
  const p = e.nombres.get(claveNombre(a.nombre));
  if (p) return { assetId: p.assetId, ideaId: p.ideaId, enlace: "nombre" };
  for (const id of a.ids) {
    const t = e.archivos.get(id);
    if (t) return { assetId: null, ideaId: t, enlace: "link" };
  }
  for (const c of a.carpetas) {
    const t = e.carpetas.get(c);
    if (t) return { assetId: null, ideaId: t, enlace: "link" };
  }
  return null;
}

// ── Leer un archivo ──────────────────────────────────────────────────────────────────────────

type Archivo = { id: string; name?: string; parent_id?: string | null; project_id?: string | null; type?: string };
type Pila = { id: string; name?: string; parent_id?: string | null; project_id?: string | null; head_version?: Archivo | null };

/** Sube por las carpetas (hasta 4) para que un link a la carpeta del paquete alcance subcarpetas. */
async function carpetasArriba(con: ConexionFrameio, desde: string | null | undefined): Promise<string[]> {
  const out: string[] = [];
  let id = desde ?? null;
  for (let i = 0; id && i < 4; i++) {
    out.push(id);
    const r = await fio<{ data?: { parent_id?: string | null } }>(con, `/v4/accounts/${con.cuenta_id}/folders/${id}`);
    id = r.ok ? r.data?.data?.parent_id ?? null : null;
  }
  return out;
}

type Lectura = {
  clave: string;
  nombre: string;
  proyectoId: string | null;
  carpetaId: string | null;
  campos: CamposPieza;
  comentarios: number;
  version: number;
  ids: string[];
};

/**
 * Lee un archivo de Frame.io. Si está dentro de una pila de versiones, la CLAVE es la pila (un
 * archivo nuevo por versión cambiaría el id) y los campos son los de la versión de arriba.
 * null si ya no existe.
 */
async function leerArchivo(con: ConexionFrameio, fileId: string): Promise<Lectura | null> {
  const a = await fio<{ data?: Archivo }>(con, `/v4/accounts/${con.cuenta_id}/files/${encodeURIComponent(fileId)}`);
  if (!a.ok) {
    if (a.status === 404) return null;
    throw new Error(a.error);
  }
  const f = a.data?.data;
  if (!f?.id) return null;
  let clave = f.id, nombre = f.name ?? "", cabeza = f.id, carpeta = f.parent_id ?? null, proyecto = f.project_id ?? null;
  let versiones: string[] = [f.id];
  if (f.parent_id) {
    const p = await fio<{ data?: Pila }>(con, `/v4/accounts/${con.cuenta_id}/version_stacks/${f.parent_id}`);
    if (p.ok && p.data?.data?.id) {
      const pila = p.data.data;
      clave = pila.id;
      nombre = pila.name || nombre;
      cabeza = pila.head_version?.id ?? f.id;
      carpeta = pila.parent_id ?? null;
      proyecto = pila.project_id ?? proyecto;
      const hijos = await fioTodo<Archivo>(con, `/v4/accounts/${con.cuenta_id}/version_stacks/${pila.id}/children`, 5);
      if (hijos.ok && hijos.items.length) versiones = hijos.items.map((h) => h.id);
    }
  }
  const md = await fio<{ data?: { metadata?: unknown } }>(con, `/v4/accounts/${con.cuenta_id}/files/${cabeza}/metadata`);
  if (!md.ok) throw new Error(md.error);
  let comentarios = 0;
  for (const v of versiones) {
    const c = await fio<{ total_count?: number; data?: unknown[] }>(
      con, `/v4/accounts/${con.cuenta_id}/files/${v}/comments?include_total_count=true&page_size=1`,
    );
    if (c.ok) comentarios += typeof c.data?.total_count === "number" ? c.data.total_count : (c.data?.data?.length ?? 0);
  }
  return {
    clave, nombre, proyectoId: proyecto, carpetaId: carpeta,
    campos: camposDeMetadata(md.data?.data?.metadata),
    comentarios, version: versiones.length,
    ids: [...new Set([clave, f.id, cabeza])],
  };
}

// ── Guardar y mover ──────────────────────────────────────────────────────────────────────────

type FilaArchivo = { file_id: string; idea_id: string | null; campos: CamposPieza; borrado: boolean };

/** Para comparar campos: jsonb reordena las llaves, así que se ordenan antes. */
const huella = (c: CamposPieza): string => JSON.stringify(Object.entries(c ?? {}).sort(([a], [b]) => a.localeCompare(b)));

/** Tras un cambio de campos en una pieza de `ideaId`, ¿se mueve la tarjeta? */
async function moverSiToca(db: Db, con: ConexionFrameio, ideaId: string, clave: string, antes: CamposPieza, despues: CamposPieza): Promise<string | null> {
  const reglas = reglasValidas(con.reglas);
  if (!reglas.length) return null;
  const { data: hermanos } = await db.from("frameio_archivos").select("file_id, campos, borrado").eq("idea_id", ideaId);
  const otros = ((hermanos ?? []) as FilaArchivo[]).filter((h) => h.file_id !== clave && !h.borrado).map((h) => h.campos);
  const pedia = columnaDeTarea([...otros, antes], reglas);
  const pide = columnaDeTarea([...otros, despues], reglas);
  if (pedia === pide) return null;

  const { data: idea } = await db
    .from("ideas")
    .select("id, code, naming_base, status, track, naming_kind, produccion_etapa, diseno_etapa, deleted_at, briefs(client_id, clients(slug, name))")
    .eq("id", ideaId)
    .maybeSingle();
  const i = idea as unknown as {
    code: string | null; naming_base: string | null; status: string; track: string | null; naming_kind: string | null;
    produccion_etapa: string | null; diseno_etapa: EtapaDiseno | null; deleted_at: string | null;
    briefs: { client_id: string; clients: { slug: string; name: string } | null } | null;
  } | null;
  // La tarea tiene que ser del MISMO cliente que la cuenta de Frame.io.
  if (!i || i.deleted_at || i.briefs?.client_id !== con.client_id) return null;
  const actual = columnaDiseno(i);
  const hacia = movimientoPorCambio(actual, pedia, pide);
  if (!hacia) return null;
  const r = await aplicarMovimientoDiseno(db, {
    ideaId, desde: actual, etapa: i.diseno_etapa, hacia,
    realVideo: esRealParaProduccion(i.track, i.naming_kind),
    nombre: i.naming_base ?? i.code ?? "Una tarea",
    clienteSlug: i.briefs?.clients?.slug ?? null,
    clienteNombre: i.briefs?.clients?.name ?? null,
    actorMember: null, actorPerfil: null,
    quien: "Frame.io", donde: "desde Frame.io",
  });
  if (!r.ok) console.error("[frameio] no se movió", ideaId, r.error);
  return r.ok ? hacia : null;
}

/**
 * Lee un archivo y guarda lo que importa. Si no se enlaza con ninguna pieza ni tarea, sólo se
 * guarda si ya lo teníamos (para no llenar la tabla con todo Frame.io).
 */
export async function refrescarArchivo(db: Db, con: ConexionFrameio, fileId: string, e?: Enlazador): Promise<{ guardado: boolean; movio: string | null }> {
  const l = await leerArchivo(con, fileId);
  if (!l) {
    await db.from("frameio_archivos").update({ borrado: true, actualizado_at: new Date().toISOString() })
      .eq("conexion_id", con.id).in("file_id", [fileId]);
    return { guardado: false, movio: null };
  }
  const enl = e ?? (await enlazador(db, con.client_id));
  const carpetas = enl.carpetas.size ? await carpetasArriba(con, l.carpetaId) : l.carpetaId ? [l.carpetaId] : [];
  const destino = enlazar(enl, { nombre: l.nombre, ids: l.ids, carpetas });

  const { data: previa } = await db.from("frameio_archivos").select("file_id, idea_id, campos, borrado")
    .eq("file_id", l.clave).maybeSingle<FilaArchivo>();
  if (!destino && !previa) return { guardado: false, movio: null };

  const { error } = await db.from("frameio_archivos").upsert({
    file_id: l.clave,
    conexion_id: con.id,
    proyecto_id: l.proyectoId,
    carpeta_id: l.carpetaId,
    nombre: l.nombre.slice(0, 300),
    asset_id: destino?.assetId ?? null,
    idea_id: destino?.ideaId ?? null,
    enlace: destino?.enlace ?? null,
    campos: l.campos,
    comentarios: l.comentarios,
    version: l.version,
    borrado: false,
    actualizado_at: new Date().toISOString(),
  }, { onConflict: "file_id" });
  if (error) throw new Error(`guardar archivo: ${error.message}`);

  // Mueve sólo si cambió un campo de una pieza que YA conocíamos en esta tarea. La primera vez que
  // se ve (al conectar, o al enlazarse) sólo se guarda: conectar Frame.io no reacomoda el tablero
  // ni manda una ráfaga de Slack con lo que ya estaba así.
  let movio: string | null = null;
  if (destino && previa && previa.idea_id === destino.ideaId && !previa.borrado
      && huella(previa.campos) !== huella(l.campos)) {
    movio = await moverSiToca(db, con, destino.ideaId, l.clave, previa.campos, l.campos);
  }
  return { guardado: true, movio };
}

// ── La revisión de cada hora ─────────────────────────────────────────────────────────────────

type Hijo = { id: string; type?: string; name?: string };

/**
 * Recorre las carpetas de todos los proyectos (hasta `tope` elementos) y refresca cada archivo
 * que se enlaza por nombre o link, o que ya teníamos. Corrige lo que un aviso perdido no trajo.
 */
export async function revisarConexion(db: Db, con: ConexionFrameio, tope = 1500): Promise<{ vistos: number; guardados: number; movidos: number; error?: string }> {
  const enl = await enlazador(db, con.client_id);
  const { data: yaTenemos } = await db.from("frameio_archivos").select("file_id").eq("conexion_id", con.id).eq("borrado", false);
  const conocidos = new Set(((yaTenemos ?? []) as { file_id: string }[]).map((f) => f.file_id));

  const ws = await fioTodo<{ id: string }>(con, `/v4/accounts/${con.cuenta_id}/workspaces`);
  if (!ws.ok) return { vistos: 0, guardados: 0, movidos: 0, error: ws.error };
  const pendientes: { id: string; tipo: "folder" | "candidato"; carpetas: string[] }[] = [];
  for (const w of ws.items) {
    const ps = await fioTodo<{ id: string; root_folder_id?: string }>(con, `/v4/accounts/${con.cuenta_id}/workspaces/${w.id}/projects`);
    if (!ps.ok) return { vistos: 0, guardados: 0, movidos: 0, error: ps.error };
    for (const p of ps.items) if (p.root_folder_id) pendientes.push({ id: p.root_folder_id, tipo: "folder", carpetas: [] });
  }

  let vistos = 0, guardados = 0, movidos = 0;
  const candidatos: string[] = [];
  while (pendientes.length && vistos < tope) {
    const c = pendientes.shift()!;
    const hijos = await fioTodo<Hijo>(con, `/v4/accounts/${con.cuenta_id}/folders/${c.id}/children?page_size=100`, 10);
    if (!hijos.ok) continue;
    const ruta = [c.id, ...c.carpetas].slice(0, 6);
    for (const h of hijos.items) {
      vistos++;
      if (h.type === "folder") { pendientes.push({ id: h.id, tipo: "folder", carpetas: ruta }); continue; }
      // Archivo o pila: sólo se lee completo si se enlaza (nombre, link al archivo o a una carpeta
      // de arriba) o si ya lo teníamos. Para una pila, se lee su versión de arriba.
      const porNombre = h.name ? enl.nombres.get(claveNombre(h.name)) : undefined;
      const porLink = enl.archivos.has(h.id) || ruta.some((x) => enl.carpetas.has(x));
      if (porNombre || porLink || conocidos.has(h.id)) candidatos.push(h.type === "version_stack" ? `pila:${h.id}` : h.id);
    }
  }
  for (const k of candidatos) {
    try {
      let fileId = k;
      if (k.startsWith("pila:")) {
        const p = await fio<{ data?: Pila }>(con, `/v4/accounts/${con.cuenta_id}/version_stacks/${k.slice(5)}`);
        fileId = p.ok ? p.data?.data?.head_version?.id ?? "" : "";
        if (!fileId) continue;
      }
      const r = await refrescarArchivo(db, con, fileId, enl);
      if (r.guardado) guardados++;
      if (r.movio) movidos++;
    } catch (e) {
      console.error("[frameio] revisión:", k, e instanceof Error ? e.message : e);
    }
  }
  await db.from("frameio_conexiones").update({ revisado_at: new Date().toISOString() }).eq("id", con.id);
  return { vistos, guardados, movidos };
}
