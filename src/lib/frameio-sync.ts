import "server-only";
import { revalidatePath } from "next/cache";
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
import { aplicarMovimientoDiseno, YA_CAMBIO_DISENO } from "./diseno-mover";

// Lo que Greenlight hace con lo que lee de Frame.io (paso 6, 0121):
//   - enlaza cada archivo (o pila de versiones) con una PIEZA por nombre, o con una TAREA por el
//     link pegado en la tarea (P1 de Pedro);
//   - guarda sus campos, cuántos comentarios y versiones tiene (las píldoras, y el score del paso 7);
//   - si un campo CAMBIÓ y el cliente tiene reglas, mueve la tarjeta de Diseño con la misma
//     función que «Mover a» (P2: cualquier pieza; P3: en los dos sentidos).
// Nunca escribe en Frame.io.
//
// Frame.io no pasa por la puerta de «quién puede mover» (puedeMoverDiseno): la decisión P3 de
// Pedro es que el estado en Frame.io manda. Cada movimiento queda en la bitácora y el aviso dice
// «Frame.io la movió».

type Db = ReturnType<typeof supabaseAdmin>;

/** Los avisos sólo van al dominio en vivo: una preview está detrás del candado de Vercel y su
 *  dirección cambia. Al conectar desde una preview no se piden; el reloj de cada hora (que corre
 *  en vivo) los pide cuando falten. */
export const ORIGEN_PRODUCCION = "https://greenlight.runna.agency";
export const URL_WEBHOOK = `${ORIGEN_PRODUCCION}/api/frameio/webhook`;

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
const UUID = /^[0-9a-f-]{36}$/i;

// ── Webhooks ─────────────────────────────────────────────────────────────────────────────────

/**
 * Pide a Frame.io un aviso (hacia el dominio en vivo) por cada espacio de trabajo que aún no lo
 * tenga: al conectar, y cada hora (un espacio nuevo en Frame.io también queda cubierto). El
 * secreto de firma sólo llega aquí: se guarda cifrado.
 */
export async function asegurarWebhooks(db: Db, con: ConexionFrameio): Promise<{ ok: true; nuevos: number; total: number } | { ok: false; error: string }> {
  const ws = await fioTodo<{ id: string }>(con, `/v4/accounts/${con.cuenta_id}/workspaces`);
  if (!ws.ok) return { ok: false, error: ws.error };
  const { data: hay, error: e0 } = await db.from("frameio_webhooks").select("workspace_id").eq("conexion_id", con.id);
  if (e0) return { ok: false, error: `webhooks: ${e0.message}` };
  const tienen = new Set(((hay ?? []) as { workspace_id: string }[]).map((w) => w.workspace_id));
  let nuevos = 0;
  for (const w of ws.items) {
    if (tienen.has(w.id)) continue;
    const r = await fio<{ data?: { id?: string; secret?: string } }>(con, `/v4/accounts/${con.cuenta_id}/workspaces/${w.id}/webhooks`, {
      method: "POST",
      body: { data: { name: "Greenlight (Rünna)", url: URL_WEBHOOK, events: [...EVENTOS_WEBHOOK] } },
    });
    const id = r.ok ? r.data?.data?.id : undefined;
    const secreto = r.ok ? r.data?.data?.secret : undefined;
    if (!r.ok || !id || !secreto) return { ok: false, error: r.ok ? "Frame.io no regresó el secreto del webhook." : r.error };
    const { error } = await db.from("frameio_webhooks").insert({
      id, conexion_id: con.id, workspace_id: w.id, secreto_cifrado: cifrarToken(secreto, llave(), id),
    });
    if (error) return { ok: false, error: `No se pudo guardar el webhook: ${error.message}` };
    nuevos++;
  }
  return { ok: true, nuevos, total: tienen.size + nuevos };
}

// ── Enlaces: pieza por nombre, tarea por link ───────────────────────────────────────────────

type Pieza = { assetId: string; ideaId: string };

/** Nombres de pieza del cliente (sus tareas vivas) → pieza. Si dos TAREAS tienen una pieza con el
 *  mismo nombre, no se adivina: ese nombre no enlaza solo (se usa la caja de link). Dos piezas
 *  iguales en la misma tarea enlazan con la primera. */
async function piezasPorNombre(db: Db, clientId: string): Promise<Map<string, Pieza | null>> {
  const mapa = new Map<string, Pieza | null>();
  for (let desde = 0; desde < 20_000; desde += 1000) {
    const { data, error } = await db
      .from("assets")
      .select("id, idea_id, filename, ideas!inner(deleted_at, briefs!inner(client_id))")
      .eq("ideas.briefs.client_id", clientId)
      .is("ideas.deleted_at", null)
      .order("id")
      .range(desde, desde + 999);
    if (error) throw new Error(`piezas: ${error.message}`);
    const filas = (data ?? []) as unknown as { id: string; idea_id: string; filename: string | null }[];
    for (const f of filas) {
      if (!f.filename) continue;
      const k = claveNombre(f.filename);
      if (!k) continue;
      if (!mapa.has(k)) mapa.set(k, { assetId: f.id, ideaId: f.idea_id });
      else if (mapa.get(k)?.ideaId !== f.idea_id) mapa.set(k, null);
    }
    if (filas.length < 1000) break;
  }
  return mapa;
}

/** Links de Frame.io pegados en tareas vivas del cliente → carpeta o archivo → tarea. Las ligas
 *  cortas (f.io/…, /share/…) no dicen la carpeta: no enlazan solas (la tarea enseña el aviso). */
async function tareasPorLink(db: Db, clientId: string): Promise<{ carpetas: Map<string, string>; archivos: Map<string, string> }> {
  const carpetas = new Map<string, string>();
  const archivos = new Map<string, string>();
  for (let desde = 0; desde < 20_000; desde += 1000) {
    const { data, error } = await db
      .from("ideas")
      .select("id, entrega_url, briefs!inner(client_id)")
      .eq("briefs.client_id", clientId)
      .is("deleted_at", null)
      .ilike("entrega_url", "%frame.io%")
      .order("id")
      .range(desde, desde + 999);
    if (error) throw new Error(`links: ${error.message}`);
    const filas = (data ?? []) as unknown as { id: string; entrega_url: string }[];
    for (const f of filas) {
      const l = leerLinkFrameio(f.entrega_url);
      if (l?.tipo === "carpeta") carpetas.set(l.id, f.id);
      else if (l?.tipo === "archivo") archivos.set(l.id, f.id);
    }
    if (filas.length < 1000) break;
  }
  return { carpetas, archivos };
}

export type Enlazador = {
  nombres: Map<string, Pieza | null>;
  carpetas: Map<string, string>;
  archivos: Map<string, string>;
};

// Una ráfaga de avisos (cientos de archivos subidos juntos) no relee todas las piezas del
// cliente por cada uno: el enlazador se guarda 60 s por cliente en esta instancia.
const cacheEnl = new Map<string, { t: number; e: Enlazador }>();

export async function enlazador(db: Db, clientId: string, fresco = false): Promise<Enlazador> {
  const c = cacheEnl.get(clientId);
  if (!fresco && c && Date.now() - c.t < 60_000) return c.e;
  const [nombres, links] = await Promise.all([piezasPorNombre(db, clientId), tareasPorLink(db, clientId)]);
  const e = { nombres, ...links };
  cacheEnl.set(clientId, { t: Date.now(), e });
  return e;
}

type Destino = { assetId: string | null; ideaId: string; enlace: "nombre" | "link" };

/** Pieza por nombre > archivo pegado > carpeta pegada (la más cercana hacia arriba). */
function enlazar(e: Enlazador, a: { nombre: string; ids: string[]; carpetas: string[] }): Destino | null {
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

type Archivo = { id: string; name?: string; parent_id?: string | null; project_id?: string | null };
type Pila = { id: string; name?: string; parent_id?: string | null; project_id?: string | null; head_version?: Archivo | null };

export type Recurso = { id: string; tipo: "file" | "version_stack" };

/** Lo barato de un archivo: quién es, en qué pila y carpeta está. Sin campos ni comentarios. */
type Base = {
  clave: string;
  nombre: string;
  proyectoId: string | null;
  carpetaId: string | null;
  cabeza: string;
  versiones: string[];
};

/** «No es una pila»: el padre de un archivo suelto es una carpeta y Frame.io dice que no existe
 *  como pila. Cualquier otra falla (límite, caída, permiso) se lanza: no se adivina. */
const noEsPila = (status: number) => status === 404 || status === 400 || status === 422;

async function leerPila(con: ConexionFrameio, pila: Pila, f: Archivo | null): Promise<Base> {
  const hijos = await fioTodo<Archivo>(con, `/v4/accounts/${con.cuenta_id}/version_stacks/${pila.id}/children`, 5);
  if (!hijos.ok) throw new Error(hijos.error);
  const versiones = hijos.items.map((h) => h.id).filter(Boolean);
  const cabeza = pila.head_version?.id ?? f?.id ?? versiones[versiones.length - 1];
  if (!cabeza) throw new Error("pila sin versiones");
  return {
    clave: pila.id,
    nombre: pila.name || f?.name || pila.head_version?.name || "",
    proyectoId: pila.project_id ?? f?.project_id ?? null,
    carpetaId: pila.parent_id ?? null,
    cabeza,
    versiones: versiones.length ? versiones : [cabeza],
  };
}

/** null = ya no existe en Frame.io (404 del mismo recurso). */
async function leerBase(con: ConexionFrameio, rec: Recurso): Promise<Base | null> {
  const cta = `/v4/accounts/${con.cuenta_id}`;
  if (rec.tipo === "version_stack") {
    const p = await fio<{ data?: Pila }>(con, `${cta}/version_stacks/${encodeURIComponent(rec.id)}`);
    if (!p.ok) { if (p.status === 404) return null; throw new Error(p.error); }
    if (!p.data?.data?.id) return null;
    return leerPila(con, p.data.data, null);
  }
  const a = await fio<{ data?: Archivo }>(con, `${cta}/files/${encodeURIComponent(rec.id)}`);
  if (!a.ok) { if (a.status === 404) return null; throw new Error(a.error); }
  const f = a.data?.data;
  if (!f?.id) return null;
  if (f.parent_id) {
    const p = await fio<{ data?: Pila }>(con, `${cta}/version_stacks/${encodeURIComponent(f.parent_id)}`);
    if (p.ok && p.data?.data?.id) return leerPila(con, p.data.data, f);
    if (!p.ok && !noEsPila(p.status)) throw new Error(p.error);
  }
  return { clave: f.id, nombre: f.name ?? "", proyectoId: f.project_id ?? null, carpetaId: f.parent_id ?? null, cabeza: f.id, versiones: [f.id] };
}

/** Hasta cuántas carpetas arriba alcanza un link a una carpeta (la del paquete y 3 de sus
 *  subcarpetas). La revisión de cada hora usa el MISMO número. */
const PROFUNDIDAD = 4;

/** Sube por las carpetas (hasta PROFUNDIDAD) para que un link a la carpeta del paquete alcance subcarpetas. */
async function carpetasArriba(con: ConexionFrameio, desde: string | null): Promise<string[]> {
  const out: string[] = [];
  let id = desde;
  for (let i = 0; id && i < PROFUNDIDAD; i++) {
    out.push(id);
    const r = await fio<{ data?: { parent_id?: string | null } }>(con, `/v4/accounts/${con.cuenta_id}/folders/${encodeURIComponent(id)}`);
    if (!r.ok) { if (r.status === 404) break; throw new Error(r.error); }
    id = r.data?.data?.parent_id ?? null;
  }
  return out;
}

/** Lo caro: los campos de la versión de arriba y los comentarios de TODAS las versiones. */
async function leerDetalle(con: ConexionFrameio, b: Base): Promise<{ campos: CamposPieza; comentarios: number }> {
  const cta = `/v4/accounts/${con.cuenta_id}`;
  const md = await fio<{ data?: { metadata?: unknown } }>(con, `${cta}/files/${b.cabeza}/metadata`);
  if (!md.ok) throw new Error(md.error);
  let comentarios = 0;
  for (const v of b.versiones) {
    const c = await fio<{ total_count?: number; data?: unknown[] }>(con, `${cta}/files/${v}/comments?include_total_count=true&page_size=1`);
    if (!c.ok) {
      if (c.status === 404) continue; // esa versión se borró mientras leíamos
      throw new Error(c.error);
    }
    comentarios += typeof c.data?.total_count === "number" ? c.data.total_count : (c.data?.data?.length ?? 0);
  }
  return { campos: camposDeMetadata(md.data?.data?.metadata), comentarios };
}

// ── Guardar y mover ──────────────────────────────────────────────────────────────────────────

type FilaArchivo = { file_id: string; idea_id: string | null; campos: CamposPieza; borrado: boolean };

/** Para comparar campos: jsonb reordena las llaves, así que se ordenan antes. */
const huella = (c: CamposPieza): string => JSON.stringify(Object.entries(c ?? {}).sort(([a], [b]) => a.localeCompare(b)));

type Mov = { hacia: string | null; reintentar: boolean };

/** Tras un cambio de campos en una pieza de `ideaId`, ¿se mueve la tarjeta? `reintentar` = la base
 *  falló al mover: no se guardan los campos nuevos, para que la próxima lectura lo intente otra vez. */
async function moverSiToca(db: Db, con: ConexionFrameio, ideaId: string, clave: string, propios: string[], antes: CamposPieza, despues: CamposPieza): Promise<Mov> {
  const nada: Mov = { hacia: null, reintentar: false };
  const reglas = reglasValidas(con.reglas);
  if (!reglas.length) return nada;
  const { data: hermanos, error: eh } = await db.from("frameio_archivos").select("file_id, campos, borrado")
    .eq("conexion_id", con.id).eq("idea_id", ideaId);
  if (eh) return { hacia: null, reintentar: true };
  // Fuera TODAS las filas de este mismo archivo (la pila y sus versiones sueltas de antes): si no,
  // la fila vieja de la v1 contaría como otra pieza y taparía el cambio de la v2.
  const mias = new Set(propios);
  const otros = ((hermanos ?? []) as FilaArchivo[]).filter((h) => !mias.has(h.file_id) && !h.borrado).map((h) => h.campos);
  const pedia = columnaDeTarea([...otros, antes], reglas);
  const pide = columnaDeTarea([...otros, despues], reglas);
  if (pedia === pide) return nada;

  const { data: idea, error: ei } = await db
    .from("ideas")
    .select("id, code, naming_base, status, track, naming_kind, produccion_etapa, diseno_etapa, deleted_at, briefs(client_id, clients(slug, name))")
    .eq("id", ideaId)
    .maybeSingle();
  if (ei) return { hacia: null, reintentar: true };
  const i = idea as unknown as {
    code: string | null; naming_base: string | null; status: string; track: string | null; naming_kind: string | null;
    produccion_etapa: string | null; diseno_etapa: EtapaDiseno | null; deleted_at: string | null;
    briefs: { client_id: string; clients: { slug: string; name: string } | null } | null;
  } | null;
  // La tarea tiene que ser del MISMO cliente que la cuenta de Frame.io.
  if (!i || i.deleted_at || i.briefs?.client_id !== con.client_id) return nada;
  const actual = columnaDiseno(i);
  const hacia = movimientoPorCambio(actual, pedia, pide);
  if (!hacia) return nada;
  const slug = i.briefs?.clients?.slug ?? null;
  const r = await aplicarMovimientoDiseno(db, {
    ideaId, desde: actual, etapa: i.diseno_etapa, hacia,
    realVideo: esRealParaProduccion(i.track, i.naming_kind),
    nombre: i.naming_base ?? i.code ?? "Una tarea",
    clienteSlug: slug,
    clienteNombre: i.briefs?.clients?.name ?? null,
    actorMember: null, actorPerfil: null,
    quien: "Frame.io", donde: "desde Frame.io",
  });
  if (!r.ok) {
    // «Ya cambió» = otra persona la movió en medio, o aún no está lista para Diseño: no se
    // reintenta (gana lo que hay). Cualquier otra falla sí.
    if (r.error === YA_CAMBIO_DISENO) return nada;
    console.error("[frameio] no se movió", ideaId, r.error);
    return { hacia: null, reintentar: true };
  }
  await db.from("frameio_eventos").insert({ client_id: con.client_id, conexion_id: con.id, tipo: `greenlight.movida.${hacia}`, file_id: clave });
  try {
    if (slug) revalidatePath(`/${slug}/tablero`);
    revalidatePath("/mi-trabajo");
  } catch { /* fuera de una petición (no debería pasar): el tablero se pone al día al recargar */ }
  return { hacia, reintentar: false };
}

/**
 * Lee un archivo (o pila) y guarda lo que importa. Primero lo barato (nombre, pila, carpeta): si
 * no se enlaza con ninguna pieza ni tarea y no lo teníamos, ahí para (no se piden campos ni
 * comentarios de todo Frame.io).
 */
export async function refrescarArchivo(db: Db, con: ConexionFrameio, rec: Recurso, e?: Enlazador): Promise<{ guardado: boolean; movio: string | null }> {
  const b = await leerBase(con, rec);
  if (!b) {
    // Confirmado por Frame.io (404): ya no existe.
    await db.from("frameio_archivos").update({ borrado: true, actualizado_at: new Date().toISOString() })
      .eq("conexion_id", con.id).eq("file_id", rec.id);
    return { guardado: false, movio: null };
  }
  const enl = e ?? (await enlazador(db, con.client_id));
  const ids = [...new Set([b.clave, b.cabeza, ...b.versiones])];
  let destino = enlazar(enl, { nombre: b.nombre, ids, carpetas: [] });
  if (!destino && enl.carpetas.size && b.carpetaId) {
    destino = enlazar(enl, { nombre: "", ids: [], carpetas: await carpetasArriba(con, b.carpetaId) });
  }

  // Lo que ya teníamos: bajo la pila, o bajo una de sus versiones (era un archivo suelto antes
  // de que le subieran la versión 2).
  const { data: filas, error: ep } = await db.from("frameio_archivos").select("file_id, idea_id, campos, borrado")
    .eq("conexion_id", con.id).in("file_id", ids);
  if (ep) throw new Error(`leer archivo guardado: ${ep.message}`);
  const previas = (filas ?? []) as FilaArchivo[];
  const previa = previas.find((p) => p.file_id === b.clave) ?? previas.find((p) => !p.borrado) ?? previas[0] ?? null;
  if (!destino && !previa) return { guardado: false, movio: null };

  const d = await leerDetalle(con, b);

  // Mueve sólo si cambió un campo de una pieza que YA conocíamos en esta tarea. La primera vez que
  // se ve (al conectar, o al enlazarse) sólo se guarda: conectar Frame.io no reacomoda el tablero
  // ni manda una ráfaga de Slack con lo que ya estaba así. Se mueve ANTES de guardar los campos:
  // si la base falla al mover, se quedan los viejos y la próxima lectura lo intenta otra vez.
  let mov: Mov = { hacia: null, reintentar: false };
  if (destino && previa && previa.idea_id === destino.ideaId && !previa.borrado && huella(previa.campos) !== huella(d.campos)) {
    mov = await moverSiToca(db, con, destino.ideaId, b.clave, ids, previa.campos, d.campos);
  }

  const { error } = await db.from("frameio_archivos").upsert({
    file_id: b.clave,
    conexion_id: con.id,
    proyecto_id: b.proyectoId,
    carpeta_id: b.carpetaId,
    nombre: b.nombre.slice(0, 300),
    asset_id: destino?.assetId ?? null,
    idea_id: destino?.ideaId ?? null,
    enlace: destino?.enlace ?? null,
    campos: mov.reintentar && previa ? previa.campos : d.campos,
    comentarios: d.comentarios,
    version: b.versiones.length,
    borrado: false,
    actualizado_at: new Date().toISOString(),
  }, { onConflict: "file_id" });
  if (error) throw new Error(`guardar archivo: ${error.message}`);

  // La fila vieja de la versión suelta ya vive bajo la pila.
  const sobran = previas.map((p) => p.file_id).filter((id) => id !== b.clave);
  if (sobran.length) await db.from("frameio_archivos").delete().eq("conexion_id", con.id).in("file_id", sobran);

  return { guardado: true, movio: mov.hacia };
}

// ── La fila de espera de los avisos ─────────────────────────────────────────────────────────

export type TipoPendiente = Recurso["tipo"] | "comment";

/** Un aviso sólo apunta «hay que leer esto» y contesta. Si ya estaba (o alguien lo está leyendo),
 *  se reinicia: se vuelve a leer con lo más nuevo. */
export async function encolar(db: Db, conexionId: string, recursoId: string, tipo: TipoPendiente): Promise<void> {
  if (!UUID.test(recursoId)) return;
  const { error } = await db.from("frameio_pendientes").upsert(
    { conexion_id: conexionId, recurso_id: recursoId, tipo_recurso: tipo, created_at: new Date().toISOString(), tomado_at: null, intentos: 0 },
    { onConflict: "conexion_id,recurso_id" },
  );
  if (error) console.error("[frameio] fila de espera:", error.message);
}

type Pendiente = { recurso_id: string; tipo_recurso: TipoPendiente; tomado_at: string | null; intentos: number };

/** Un comentario → el archivo al que pertenece (el aviso trae el comentario, no el archivo). */
async function archivoDeComentario(con: ConexionFrameio, comentarioId: string): Promise<string | null> {
  const c = await fio<{ data?: { file_id?: string } }>(con, `/v4/accounts/${con.cuenta_id}/comments/${encodeURIComponent(comentarioId)}`);
  if (!c.ok) { if (c.status === 404) return null; throw new Error(c.error); }
  const id = c.data?.data?.file_id;
  return typeof id === "string" && UUID.test(id) ? id : null;
}

/**
 * Vacía la fila de espera de una conexión hasta `hastaMs`. Sólo UN trabajo a la vez por conexión
 * (`drenando_hasta`): una subida de cientos de archivos no dispara cientos de lecturas en
 * paralelo contra el límite de Frame.io. Si alguien más ya está vaciando, no hace nada.
 */
export async function drenarPendientes(db: Db, con: ConexionFrameio, hastaMs: number): Promise<{ leidos: number; movidos: number; fallos: number }> {
  let leidos = 0, movidos = 0, fallos = 0;
  for (let vuelta = 0; vuelta < 3 && Date.now() < hastaMs; vuelta++) {
    const ahora = new Date().toISOString();
    const miCandado = new Date(hastaMs + 30_000).toISOString();
    const { data: lock } = await db.from("frameio_conexiones")
      .update({ drenando_hasta: miCandado })
      .eq("id", con.id)
      .or(`drenando_hasta.is.null,drenando_hasta.lt.${ahora}`)
      .select("id");
    if (!lock?.length) break;
    try {
      const enl = await enlazador(db, con.client_id);
      while (Date.now() < hastaMs) {
        const vencido = new Date(Date.now() - 5 * 60_000).toISOString();
        const { data, error } = await db.from("frameio_pendientes")
          .select("recurso_id, tipo_recurso, tomado_at, intentos")
          .eq("conexion_id", con.id)
          .or(`tomado_at.is.null,tomado_at.lt.${vencido}`)
          .order("created_at")
          .limit(10);
        if (error) throw new Error(error.message);
        const lote = (data ?? []) as Pendiente[];
        if (!lote.length) break;
        for (const p of lote) {
          if (Date.now() >= hastaMs) break;
          const marca = new Date().toISOString();
          let q = db.from("frameio_pendientes").update({ tomado_at: marca }).eq("conexion_id", con.id).eq("recurso_id", p.recurso_id);
          q = p.tomado_at === null ? q.is("tomado_at", null) : q.eq("tomado_at", p.tomado_at);
          const { data: mio } = await q.select("recurso_id");
          if (!mio?.length) continue;
          const soltar = () => db.from("frameio_pendientes").delete().eq("conexion_id", con.id).eq("recurso_id", p.recurso_id).eq("tomado_at", marca);
          try {
            let rec: Recurso | null = p.tipo_recurso === "comment" ? null : { id: p.recurso_id, tipo: p.tipo_recurso };
            if (p.tipo_recurso === "comment") {
              const fileId = await archivoDeComentario(con, p.recurso_id);
              rec = fileId ? { id: fileId, tipo: "file" } : null;
            }
            if (rec) {
              const r = await refrescarArchivo(db, con, rec, enl);
              leidos++;
              if (r.movio) movidos++;
            }
            await soltar();
          } catch (e) {
            fallos++;
            console.error("[frameio] fila de espera:", p.tipo_recurso, e instanceof Error ? e.message : e);
            // Se reintenta en 5 min; a la 5.ª falla se suelta (la revisión de cada hora lo corrige).
            if (p.intentos + 1 >= 5) await soltar();
            else await db.from("frameio_pendientes").update({ intentos: p.intentos + 1 }).eq("conexion_id", con.id).eq("recurso_id", p.recurso_id).eq("tomado_at", marca);
          }
        }
      }
    } finally {
      // Sólo si sigue siendo nuestro: si nos pasamos del tiempo y otro lo tomó, no se le quita.
      await db.from("frameio_conexiones").update({ drenando_hasta: null }).eq("id", con.id).eq("drenando_hasta", miCandado);
    }
    // Lo que llegó justo cuando se soltaba el candado: otra vuelta.
    const { count } = await db.from("frameio_pendientes").select("recurso_id", { count: "exact", head: true })
      .eq("conexion_id", con.id).is("tomado_at", null);
    if (!count) break;
  }
  return { leidos, movidos, fallos };
}

// ── La revisión de cada hora ─────────────────────────────────────────────────────────────────

type Hijo = { id: string; type?: string; name?: string };

export type ResultadoRevision = { vistos: number; guardados: number; movidos: number; fallos: number; completa: boolean; error?: string };

/**
 * Recorre las carpetas de todos los proyectos y refresca cada archivo que se enlaza por nombre o
 * link, o que ya teníamos. Corrige lo que un aviso perdido no trajo. Para en `hastaMs`: los que
 * no alcanzó van primero la siguiente vez (nuevos primero, luego los leídos hace más tiempo).
 * Sólo marca «revisado» si terminó sin fallas.
 */
export async function revisarConexion(db: Db, con: ConexionFrameio, hastaMs: number, tope = 20_000): Promise<ResultadoRevision> {
  const enl = await enlazador(db, con.client_id, true);
  const conocidos = new Map<string, string>();
  for (let desde = 0; desde < 50_000; desde += 1000) {
    const { data, error } = await db.from("frameio_archivos").select("file_id, actualizado_at")
      .eq("conexion_id", con.id).eq("borrado", false).order("file_id").range(desde, desde + 999);
    if (error) throw new Error(`archivos: ${error.message}`);
    const filas = (data ?? []) as { file_id: string; actualizado_at: string }[];
    for (const f of filas) conocidos.set(f.file_id, f.actualizado_at);
    if (filas.length < 1000) break;
  }

  let parada: "tiempo" | "tope" | "pagina" = "tiempo";
  const fin = async (r: ResultadoRevision): Promise<ResultadoRevision> => {
    const ok = r.completa && r.fallos === 0 && !r.error;
    const corte = { tiempo: "se acabó el tiempo", tope: `llegó al tope de ${tope} elementos`, pagina: "una carpeta tiene más de 1000 elementos" }[parada];
    const motivo = r.error ?? (r.fallos ? `Revisión con ${r.fallos} falla${r.fallos === 1 ? "" : "s"} al leer Frame.io.` : `Revisión incompleta (${r.vistos} vistos): ${corte}; sigue en la próxima revisión.`);
    await db.from("frameio_conexiones")
      .update(ok ? { revisado_at: new Date().toISOString(), ultimo_error: null } : { ultimo_error: motivo.slice(0, 300) })
      .eq("id", con.id);
    return r;
  };

  const ws = await fioTodo<{ id: string }>(con, `/v4/accounts/${con.cuenta_id}/workspaces`);
  if (!ws.ok) return fin({ vistos: 0, guardados: 0, movidos: 0, fallos: 1, completa: false, error: ws.error });
  const carpetas: { id: string; ruta: string[] }[] = [];
  for (const w of ws.items) {
    const ps = await fioTodo<{ id: string; root_folder_id?: string }>(con, `/v4/accounts/${con.cuenta_id}/workspaces/${w.id}/projects`);
    if (!ps.ok) return fin({ vistos: 0, guardados: 0, movidos: 0, fallos: 1, completa: false, error: ps.error });
    for (const p of ps.items) if (p.root_folder_id) carpetas.push({ id: p.root_folder_id, ruta: [] });
  }

  let vistos = 0, guardados = 0, movidos = 0, fallos = 0, completa = true;
  const candidatos: Recurso[] = [];
  while (carpetas.length) {
    if (vistos >= tope) { completa = false; parada = "tope"; break; }
    if (Date.now() >= hastaMs) { completa = false; parada = "tiempo"; break; }
    const c = carpetas.shift()!;
    const hijos = await fioTodo<Hijo>(con, `/v4/accounts/${con.cuenta_id}/folders/${c.id}/children?page_size=100`, 10);
    if (!hijos.ok) { fallos++; continue; }
    if (hijos.truncado) { completa = false; parada = "pagina"; }
    const ruta = [c.id, ...c.ruta].slice(0, PROFUNDIDAD);
    for (const h of hijos.items) {
      vistos++;
      if (h.type === "folder") { carpetas.push({ id: h.id, ruta }); continue; }
      // Archivo o pila: sólo se lee si se enlaza (nombre, link al archivo o a una carpeta de
      // arriba) o si ya lo teníamos.
      const porNombre = h.name ? enl.nombres.get(claveNombre(h.name)) : undefined;
      const porLink = enl.archivos.has(h.id) || ruta.some((x) => enl.carpetas.has(x));
      if (porNombre || porLink || conocidos.has(h.id)) candidatos.push({ id: h.id, tipo: h.type === "version_stack" ? "version_stack" : "file" });
    }
  }
  // Un archivo (o pila) que teníamos y que el recorrido COMPLETO y sin fallas ya no encontró se
  // borró en Frame.io (un aviso de borrado trae el id de la versión, no el de la pila).
  if (completa && fallos === 0) {
    const vistosIds = new Set(candidatos.map((c) => c.id));
    const idos = [...conocidos.keys()].filter((id) => !vistosIds.has(id));
    for (let i = 0; i < idos.length; i += 200) {
      await db.from("frameio_archivos").update({ borrado: true, actualizado_at: new Date().toISOString() })
        .eq("conexion_id", con.id).in("file_id", idos.slice(i, i + 200));
    }
  }
  // Nuevos primero; luego los que llevan más tiempo sin leerse.
  candidatos.sort((a, b) => (conocidos.get(a.id) ?? "").localeCompare(conocidos.get(b.id) ?? ""));
  for (const rec of candidatos) {
    if (Date.now() >= hastaMs) { completa = false; parada = "tiempo"; break; }
    try {
      const r = await refrescarArchivo(db, con, rec, enl);
      if (r.guardado) guardados++;
      if (r.movio) movidos++;
    } catch (e) {
      fallos++;
      console.error("[frameio] revisión:", rec.id, e instanceof Error ? e.message : e);
    }
  }
  return fin({ vistos, guardados, movidos, fallos, completa });
}
