"use server";

// Ajustes de un cliente (fase 3): lo que pregunta el onboarding y se puede editar después.
// Cada acción: puerta de admin → confirma que lo que toca es de ESE cliente → guarda →
// revalida su página y su Nuevo brief. Nada se borra: divisiones y términos se desactivan
// (las tareas guardan sus códigos); la base no deja cambiar slugs ni códigos (0111).

import { revalidatePath } from "next/cache";

import { supabaseAdmin, hasSupabase } from "@/lib/supabase-admin";
import { soloAdmin } from "./gate";
import { fold } from "@/lib/intake-crear";
import {
  CAMPOS_EJEMPLO,
  LISTAS,
  codigoDesdeEtiqueta,
  codigoPlataformaValido,
  limpiarFormula,
  lineas,
  normalizarTabla,
  prefijoValido,
  slugDivision,
  zonaValida,
  type Lista,
  type Media,
} from "@/lib/ajustes-cliente";

export type Resultado = { ok: true } | { ok: false; error: string };

// Una acción del servidor es un POST público: los argumentos se revisan aquí, no se confía en el tipo.
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const esId = (v: unknown): v is string => typeof v === "string" && UUID.test(v);
const esIdONulo = (v: unknown): v is string | null => v === null || esId(v);
const esTexto = (v: unknown, max: number): v is string => typeof v === "string" && v.length <= max;
const esBool = (v: unknown): v is boolean => typeof v === "boolean";
const esListaIds = (v: unknown): v is string[] => Array.isArray(v) && v.length <= 500 && v.every(esId);
const MAL = { ok: false as const, error: "Datos inválidos. Recarga la página." };
const MAX_RENGLONES = 200;

type Cliente = { id: string; slug: string; esDidi: boolean };

/** Puerta + el cliente (por id). Lo comparten todas las acciones de este archivo. */
async function abrir(clientId: unknown): Promise<Cliente | { ok: false; error: string }> {
  if (!hasSupabase()) return { ok: false, error: "La base de datos no está configurada." };
  if (!(await soloAdmin())) return { ok: false, error: "Sólo un admin edita los ajustes de un cliente." };
  if (!esId(clientId)) return MAL;
  const db = supabaseAdmin();
  const [{ data: c, error }, { count, error: e2 }] = await Promise.all([
    db.from("clients").select("id, slug").eq("id", clientId).maybeSingle(),
    db.from("divisiones").select("id", { count: "exact", head: true }).eq("client_id", clientId).not("legacy_track", "is", null),
  ]);
  if (error ?? e2) return { ok: false, error: (error ?? e2)!.message };
  if (!c) return { ok: false, error: "Ese cliente no existe." };
  return { id: c.id as string, slug: c.slug as string, esDidi: (count ?? 0) > 0 };
}

const fallo = (r: unknown): r is { ok: false; error: string } =>
  typeof r === "object" && r !== null && (r as { ok?: unknown }).ok === false;

function refrescar(c: Cliente) {
  revalidatePath(`/admin/clientes/${c.slug}`);
  revalidatePath(`/${c.slug}/briefs/nuevo`);
}

const MSG_LLAVE = "Eso ya no se puede cambiar (lo guardan tareas o briefs). Desactívalo y agrega uno nuevo.";
const MSG_LISTA_CAMBIO = "Alguien más cambió esta lista. Recarga la página y vuelve a intentarlo.";
const traducir = (e: { code?: string; message: string }): string =>
  e.code === "23514" ? MSG_LLAVE : e.code === "23505" ? "Ya existe uno igual." : e.message;

// ── Datos generales ───────────────────────────────────────────────────────────

export async function guardarGenerales(
  clientId: string,
  input: { prefijo: string; zona: string; usaHoja: boolean; ejemplos: Record<string, string> },
): Promise<Resultado> {
  const c = await abrir(clientId);
  if (fallo(c)) return c;
  if (!input || !esTexto(input.prefijo, 20) || !esTexto(input.zona, 60) || !esBool(input.usaHoja)
      || typeof input.ejemplos !== "object" || input.ejemplos === null) return MAL;
  const prefijo = input.prefijo.trim().toUpperCase();
  if (prefijo && !prefijoValido(prefijo)) {
    return { ok: false, error: "El prefijo lleva de 2 a 8 letras o números, sin espacios (por ejemplo QS)." };
  }
  // Un prefijo que ya existe se puede cambiar, no borrar (sus briefs lo llevan en el código).
  if (!prefijo) {
    const { data: antes } = await supabaseAdmin().from("cliente_ajustes").select("prefijo_brief").eq("client_id", c.id).maybeSingle();
    if (antes?.prefijo_brief) return { ok: false, error: "El prefijo se puede cambiar, pero no dejar vacío." };
  }
  if (!zonaValida(input.zona)) return { ok: false, error: "Esa zona horaria no existe." };
  const ejemplos: Record<string, string> = {};
  for (const k of CAMPOS_EJEMPLO) {
    const crudo = input.ejemplos[k] ?? "";
    if (typeof crudo !== "string") return MAL;
    const v = crudo.trim();
    if (v.length > 200) return { ok: false, error: "Cada texto de ejemplo cabe en 200 caracteres." };
    if (v) ejemplos[k] = v;
  }
  const { error } = await supabaseAdmin().from("cliente_ajustes").upsert(
    { client_id: c.id, prefijo_brief: prefijo || null, zona_horaria: input.zona, usa_hoja: input.usaHoja, ejemplos },
    { onConflict: "client_id" },
  );
  if (error) return { ok: false, error: traducir(error) };
  refrescar(c);
  return { ok: true };
}

// ── Divisiones ────────────────────────────────────────────────────────────────

const nombreValido = (n: string) => n.length >= 1 && n.length <= 40;

export async function crearDivision(
  clientId: string,
  input: { nombre: string; descripcion: string; entraProduccion: boolean },
): Promise<Resultado> {
  const c = await abrir(clientId);
  if (fallo(c)) return c;
  if (!input || !esTexto(input.nombre, 200) || !esTexto(input.descripcion, 500) || !esBool(input.entraProduccion)) return MAL;
  const nombre = input.nombre.trim();
  const descripcion = input.descripcion.trim();
  if (!nombreValido(nombre)) return { ok: false, error: "El nombre de la división lleva de 1 a 40 caracteres." };
  if (descripcion.length > 120) return { ok: false, error: "La descripción cabe en 120 caracteres." };
  const db = supabaseAdmin();
  const { data: hay, error: e1 } = await db.from("divisiones").select("slug, orden").eq("client_id", c.id);
  if (e1) return { ok: false, error: e1.message };
  const filas = (hay ?? []) as { slug: string; orden: number }[];
  const { error } = await db.from("divisiones").insert({
    client_id: c.id,
    nombre,
    descripcion: descripcion || null,
    entra_produccion: input.entraProduccion,
    slug: slugDivision(nombre, filas.map((f) => f.slug)),
    orden: Math.max(0, ...filas.map((f) => f.orden)) + 1,
  });
  if (error) return { ok: false, error: traducir(error) };
  refrescar(c);
  return { ok: true };
}

export async function editarDivision(
  clientId: string,
  divisionId: string,
  input: { nombre?: string; descripcion?: string; entraProduccion?: boolean; activa?: boolean },
): Promise<Resultado> {
  const c = await abrir(clientId);
  if (fallo(c)) return c;
  if (!esId(divisionId) || !input
      || (input.nombre !== undefined && !esTexto(input.nombre, 200))
      || (input.descripcion !== undefined && !esTexto(input.descripcion, 500))
      || (input.entraProduccion !== undefined && !esBool(input.entraProduccion))
      || (input.activa !== undefined && !esBool(input.activa))) return MAL;
  const cambio: Record<string, unknown> = {};
  if (input.nombre !== undefined) {
    const n = input.nombre.trim();
    if (!nombreValido(n)) return { ok: false, error: "El nombre de la división lleva de 1 a 40 caracteres." };
    cambio.nombre = n;
  }
  if (input.descripcion !== undefined) {
    const d = input.descripcion.trim();
    if (d.length > 120) return { ok: false, error: "La descripción cabe en 120 caracteres." };
    cambio.descripcion = d || null;
  }
  if (input.entraProduccion !== undefined) cambio.entra_produccion = input.entraProduccion;
  if (input.activa !== undefined) cambio.activa = input.activa;
  if (!Object.keys(cambio).length) return { ok: true };
  const { data, error } = await supabaseAdmin()
    .from("divisiones").update(cambio).eq("id", divisionId).eq("client_id", c.id).select("id");
  if (error) {
    return { ok: false, error: error.code === "23514" ? "Real y Normal de DiDi no se desactivan ni cambian Producción todavía." : traducir(error) };
  }
  if (!data?.length) return { ok: false, error: "Esa división no es de este cliente." };
  refrescar(c);
  return { ok: true };
}

export async function ordenarDivisiones(clientId: string, ids: string[]): Promise<Resultado> {
  const c = await abrir(clientId);
  if (fallo(c)) return c;
  if (!esListaIds(ids)) return MAL;
  const { error } = await supabaseAdmin().rpc("rpc_ordenar_divisiones", { p_client: c.id, p_ids: ids });
  if (error) return { ok: false, error: error.code === "22023" ? MSG_LISTA_CAMBIO : error.message };
  refrescar(c);
  return { ok: true };
}

// ── Listas (Tipo de Asset, Formato, Tamaño, Duración, Género, Plataforma) ───────

const esLista = (s: string): s is Lista => (LISTAS as readonly string[]).includes(s);

/** Agrega varios a la vez (uno por renglón). `divisionId` null = para todas las divisiones. */
export async function agregarTerminos(
  clientId: string,
  set: string,
  divisionId: string | null,
  texto: string,
  media: Media | null,
  /** Sólo Plataforma: el código corto que va en el nombre de archivo (FB). Se agrega de una en una. */
  codigo: string | null = null,
): Promise<Resultado & { agregados?: number }> {
  const c = await abrir(clientId);
  if (fallo(c)) return c;
  if (typeof set !== "string" || !esIdONulo(divisionId) || !esTexto(texto, 20000)) return MAL;
  if (!esLista(set)) return { ok: false, error: "Esa lista no existe." };
  if (set === "tipo" && media !== "video" && media !== "static") {
    return { ok: false, error: "Di si es video o imagen." };
  }
  const nuevos = lineas(texto);
  if (!nuevos.length) return { ok: false, error: "Escribe al menos uno (uno por renglón)." };
  if (nuevos.length > MAX_RENGLONES) return { ok: false, error: `Máximo ${MAX_RENGLONES} a la vez.` };
  let codigoPlat: string | null = null;
  if (set === "plataforma") {
    codigoPlat = typeof codigo === "string" ? codigo.trim().toUpperCase() : "";
    if (!codigoPlataformaValido(codigoPlat)) return { ok: false, error: "El código de la plataforma lleva de 1 a 6 letras o números (FB, TT, GG)." };
    if (nuevos.length > 1) return { ok: false, error: "Las plataformas se agregan de una en una (cada una con su código)." };
  }
  const db = supabaseAdmin();
  if (divisionId) {
    const { data: d } = await db.from("divisiones").select("id").eq("id", divisionId).eq("client_id", c.id).maybeSingle();
    if (!d) return { ok: false, error: "Esa división no es de este cliente." };
  }
  const { data: hay, error: e1 } = await db.from("vocab_terms").select("code, label_es, sort_order, active").eq("client_id", c.id).eq("set", set);
  if (e1) return { ok: false, error: e1.message };
  const filas = (hay ?? []) as { code: string; label_es: string; sort_order: number | null; active: boolean }[];
  // Misma etiqueta sin importar acentos ni mayúsculas = ya existe (activa o desactivada).
  const porEtiqueta = new Map(filas.map((f) => [fold(f.label_es), f]));
  const codigos = filas.map((f) => f.code);
  if (codigoPlat && codigos.includes(codigoPlat)) return { ok: false, error: `Ya hay una plataforma con el código ${codigoPlat}.` };
  const apagadas = nuevos.filter((l) => porEtiqueta.get(fold(l))?.active === false);
  let orden = Math.max(0, ...filas.map((f) => f.sort_order ?? 0));
  const insertar = nuevos
    .filter((l) => !porEtiqueta.has(fold(l)))
    .map((label) => {
      const code = codigoPlat ?? codigoDesdeEtiqueta(label, codigos);
      codigos.push(code);
      return {
        client_id: c.id, set, code, label_es: label, sort_order: ++orden, track: "both",
        division_id: divisionId, meta: set === "tipo" ? { media } : {},
      };
    });
  if (!insertar.length) {
    return {
      ok: false,
      error: apagadas.length
        ? `Ya existe${apagadas.length > 1 ? "n" : ""}, desactivado${apagadas.length > 1 ? "s" : ""}: ${apagadas.join(", ")}. Actívalo${apagadas.length > 1 ? "s" : ""} en «Desactivados».`
        : "Ya estaban en la lista.",
    };
  }
  const { error } = await db.from("vocab_terms").insert(insertar);
  if (error) return { ok: false, error: traducir(error) };
  refrescar(c);
  return { ok: true, agregados: insertar.length };
}

/**
 * Agrega con un clic lo que otro cliente ya usa: copia texto, código y (Tipo de Asset)
 * video/imagen, para que los nombres de archivo salgan iguales entre clientes. Se vuelve a
 * leer cada origen en la base (no se confía en lo que manda el navegador).
 */
export async function agregarSugeridos(
  clientId: string,
  set: string,
  divisionId: string | null,
  ids: string[],
): Promise<Resultado & { agregados?: number }> {
  const c = await abrir(clientId);
  if (fallo(c)) return c;
  if (typeof set !== "string" || !esIdONulo(divisionId) || !esListaIds(ids) || !ids.length) return MAL;
  if (!esLista(set)) return { ok: false, error: "Esa lista no existe." };
  const db = supabaseAdmin();
  if (divisionId) {
    const { data: d } = await db.from("divisiones").select("id").eq("id", divisionId).eq("client_id", c.id).maybeSingle();
    if (!d) return { ok: false, error: "Esa división no es de este cliente." };
  }
  const [{ data: origen, error: e1 }, { data: hay, error: e2 }] = await Promise.all([
    db.from("vocab_terms").select("id, code, label_es, meta")
      .in("id", ids).eq("set", set).eq("active", true)
      .not("client_id", "is", null).neq("client_id", c.id),
    db.from("vocab_terms").select("code, label_es, sort_order").eq("client_id", c.id).eq("set", set),
  ]);
  if (e1 ?? e2) return { ok: false, error: (e1 ?? e2)!.message };
  const filas = (hay ?? []) as { code: string; label_es: string; sort_order: number | null }[];
  const codigos = new Set(filas.map((f) => f.code));
  const textos = new Set(filas.map((f) => fold(f.label_es)));
  let orden = Math.max(0, ...filas.map((f) => f.sort_order ?? 0));
  // En el orden en que se pidieron; sin repetir código ni texto.
  const porId = new Map(((origen ?? []) as { id: string; code: string; label_es: string; meta: Record<string, unknown> | null }[]).map((o) => [o.id, o]));
  const insertar: Record<string, unknown>[] = [];
  for (const id of ids) {
    const o = porId.get(id);
    if (!o || codigos.has(o.code) || textos.has(fold(o.label_es))) continue;
    const media = o.meta?.media;
    if (set === "tipo" && media !== "video" && media !== "static") continue;
    codigos.add(o.code);
    textos.add(fold(o.label_es));
    insertar.push({
      client_id: c.id, set, code: o.code, label_es: o.label_es, sort_order: ++orden, track: "both",
      division_id: divisionId, meta: set === "tipo" ? { media } : {},
    });
  }
  if (!insertar.length) return { ok: false, error: "Ya estaban en la lista." };
  const { error } = await db.from("vocab_terms").insert(insertar);
  if (error) return { ok: false, error: traducir(error) };
  refrescar(c);
  return { ok: true, agregados: insertar.length };
}

export async function editarTermino(
  clientId: string,
  terminoId: string,
  input: { label?: string; activo?: boolean; media?: Media },
): Promise<Resultado> {
  const c = await abrir(clientId);
  if (fallo(c)) return c;
  if (!esId(terminoId) || !input || (input.label !== undefined && !esTexto(input.label, 500))
      || (input.activo !== undefined && !esBool(input.activo))) return MAL;
  const db = supabaseAdmin();
  const { data: t, error: e1 } = await db.from("vocab_terms").select("set, meta").eq("id", terminoId).eq("client_id", c.id).maybeSingle();
  if (e1) return { ok: false, error: e1.message };
  if (!t) return { ok: false, error: "Ese elemento no es de este cliente." };
  const cambio: Record<string, unknown> = {};
  if (input.label !== undefined) {
    // La tabla de tamaños usa la ETIQUETA del tamaño como llave: cambiarla la rompería.
    if (t.set === "tamano") return { ok: false, error: "Un tamaño no se renombra: desactívalo y agrega el nuevo." };
    // DiDi: su Google Sheet y sus nombres de archivo leen estos textos tal cual (namingKindForTipo,
    // import-lote). Hasta que la hoja y la fórmula sean por cliente, sus textos no cambian.
    if (c.esDidi) return { ok: false, error: "Los textos de DiDi no se renombran todavía (su Google Sheet los usa tal cual)." };
    const l = input.label.replace(/\s+/g, " ").trim();
    if (!l || l.length > 60) return { ok: false, error: "El texto lleva de 1 a 60 caracteres." };
    cambio.label_es = l;
  }
  if (input.activo !== undefined) cambio.active = input.activo;
  if (input.media !== undefined) {
    if (t.set !== "tipo" || (input.media !== "video" && input.media !== "static")) return { ok: false, error: "Sólo un Tipo de Asset es video o imagen." };
    cambio.meta = { ...((t.meta as Record<string, unknown>) ?? {}), media: input.media };
  }
  if (!Object.keys(cambio).length) return { ok: true };
  const { error } = await db.from("vocab_terms").update(cambio).eq("id", terminoId).eq("client_id", c.id);
  if (error) return { ok: false, error: traducir(error) };
  refrescar(c);
  return { ok: true };
}

/** Borra de verdad un elemento que ninguna tarea ni archivo usa (0112 lo revisa y borra junto). */
export async function borrarTermino(clientId: string, terminoId: string): Promise<Resultado> {
  const c = await abrir(clientId);
  if (fallo(c)) return c;
  if (!esId(terminoId)) return MAL;
  const { error } = await supabaseAdmin().rpc("rpc_borrar_termino", { p_client: c.id, p_id: terminoId });
  if (error) {
    if (error.code === "23503") return { ok: false, error: "Ya lo usa una tarea o un archivo: desactívalo en lugar de borrarlo." };
    if (error.code === "22023") return { ok: false, error: "Ese elemento no es de este cliente." };
    return { ok: false, error: error.message };
  }
  refrescar(c);
  return { ok: true };
}

export async function ordenarTerminos(clientId: string, set: string, ids: string[]): Promise<Resultado> {
  const c = await abrir(clientId);
  if (fallo(c)) return c;
  if (typeof set !== "string" || !esLista(set)) return { ok: false, error: "Esa lista no existe." };
  if (!esListaIds(ids)) return MAL;
  const { error } = await supabaseAdmin().rpc("rpc_ordenar_vocab", { p_client: c.id, p_set: set, p_ids: ids });
  if (error) return { ok: false, error: error.code === "22023" ? MSG_LISTA_CAMBIO : error.message };
  refrescar(c);
  return { ok: true };
}

// ── Tabla tamaño ↔ plataforma ───────────────────────────────────────────────────

/** Guarda la tabla base (marcaId null) o la de una marca, y qué plataformas tienen regla. */
export async function guardarTabla(
  clientId: string,
  marcaId: string | null,
  tabla: unknown,
  conRegla: string[],
): Promise<Resultado> {
  const c = await abrir(clientId);
  if (fallo(c)) return c;
  if (!esIdONulo(marcaId) || !Array.isArray(conRegla) || conRegla.length > 50 || !conRegla.every((p) => esTexto(p, 20))) return MAL;
  const db = supabaseAdmin();
  const { data: voc, error: e1 } = await db.from("vocab_terms").select("set, code, label_es").eq("client_id", c.id).in("set", ["tamano", "plataforma"]);
  if (e1) return { ok: false, error: e1.message };
  const filas = (voc ?? []) as { set: string; code: string; label_es: string }[];
  const plataformas = [...new Set(filas.filter((f) => f.set === "plataforma").map((f) => f.code))];
  // Tamaños activos y desactivados: la tabla guardada conserva lo de un tamaño apagado.
  const limpia = normalizarTabla(tabla, filas.filter((f) => f.set === "tamano").map((f) => f.label_es), plataformas);
  const regla = [...new Set(conRegla)].filter((p) => plataformas.includes(p));
  // Tabla y plataformas con regla en una sola transacción (0111).
  const { error } = await db.rpc("rpc_guardar_tabla", { p_client: c.id, p_marca: marcaId, p_tabla: limpia, p_regla: regla });
  if (error) return { ok: false, error: error.code === "22023" ? "Esa marca no es de este cliente." : error.message };
  refrescar(c);
  return { ok: true };
}

/** Quita la tabla propia de una marca: vuelve a usar la base. */
export async function quitarTablaMarca(clientId: string, marcaId: string): Promise<Resultado> {
  const c = await abrir(clientId);
  if (fallo(c)) return c;
  if (!esId(marcaId)) return MAL;
  const { error } = await supabaseAdmin().from("cliente_tamanos").delete().eq("client_id", c.id).eq("marca_id", marcaId);
  if (error) return { ok: false, error: error.message };
  refrescar(c);
  return { ok: true };
}

// ── Fórmula del nombre de archivo ───────────────────────────────────────────────

export async function guardarFormula(clientId: string, piezas: string[]): Promise<Resultado> {
  const c = await abrir(clientId);
  if (fallo(c)) return c;
  if (c.esDidi) return { ok: false, error: "La fórmula de DiDi no se cambia: su Google Sheet y sus entregas usan esos nombres tal cual." };
  if (!Array.isArray(piezas) || piezas.length > 20) return MAL;
  const limpia = limpiarFormula(piezas);
  if (!limpia.length) return { ok: false, error: "La fórmula necesita al menos una pieza." };
  const { error } = await supabaseAdmin().from("cliente_ajustes").update({ formula_nombre: limpia }).eq("client_id", c.id);
  if (error) return { ok: false, error: error.message };
  refrescar(c);
  return { ok: true };
}

// ── Equipo ─────────────────────────────────────────────────────────────────────

const MSG_DIDI = "El equipo de DiDi se sigue editando en Admin › Equipo hasta la siguiente fase.";
const MSG_NO_ELEGIBLE = "Esa persona no puede estar en el equipo de un cliente (sólo leads y creativos activos de Creativo o Diseño).";

type Persona = { role: string; rama: string | null; active: boolean };
/** Misma regla que puedeSerLead/puedeSerEspecialista (roles.ts): activo, lead o creativo, no rama Producción. */
const elegible = (p: Persona | null): p is Persona =>
  Boolean(p && p.active && (p.role === "lead" || p.role === "creative") && p.rama !== "produccion");

export async function agregarAlEquipo(
  clientId: string,
  input: { memberId: string; divisionId: string | null; esLead: boolean },
): Promise<Resultado> {
  const c = await abrir(clientId);
  if (fallo(c)) return c;
  if (c.esDidi) return { ok: false, error: MSG_DIDI };
  if (!input || !esId(input.memberId) || !esIdONulo(input.divisionId) || !esBool(input.esLead)) return MAL;
  const db = supabaseAdmin();
  const [{ data: m, error: e1 }, div] = await Promise.all([
    db.from("track_members").select("id, role, rama, active").eq("id", input.memberId).maybeSingle(),
    input.divisionId
      ? db.from("divisiones").select("id").eq("id", input.divisionId).eq("client_id", c.id).maybeSingle()
      : Promise.resolve({ data: { id: null } }),
  ]);
  if (e1) return { ok: false, error: e1.message };
  const p = m as Persona | null;
  if (!elegible(p)) return { ok: false, error: MSG_NO_ELEGIBLE };
  if (input.esLead && p.role !== "lead") return { ok: false, error: "Sólo alguien con rol de lead puede ser lead." };
  if (!div.data) return { ok: false, error: "Esa división no es de este cliente." };
  // Todo el cliente ya incluye cada división: no se repite a la misma persona en los dos niveles.
  const { data: ya } = await db.from("cliente_equipo").select("division_id").eq("client_id", c.id).eq("member_id", input.memberId);
  const filasYa = (ya ?? []) as { division_id: string | null }[];
  if (filasYa.some((f) => f.division_id === null)) return { ok: false, error: "Esa persona ya está en todo el cliente." };
  if (input.divisionId === null && filasYa.length) {
    return { ok: false, error: "Esa persona ya está en una división; quítala de ahí antes de ponerla en todo el cliente." };
  }
  const { error } = await db.from("cliente_equipo").insert({
    client_id: c.id, member_id: input.memberId, division_id: input.divisionId, es_lead: input.esLead,
  });
  if (error) return { ok: false, error: error.code === "23505" ? "Esa persona ya está ahí." : error.message };
  refrescar(c);
  return { ok: true };
}

export async function cambiarLead(clientId: string, equipoId: string, esLead: boolean): Promise<Resultado> {
  const c = await abrir(clientId);
  if (fallo(c)) return c;
  if (c.esDidi) return { ok: false, error: MSG_DIDI };
  if (!esId(equipoId) || !esBool(esLead)) return MAL;
  const db = supabaseAdmin();
  const { data: fila } = await db.from("cliente_equipo").select("member_id").eq("id", equipoId).eq("client_id", c.id).maybeSingle();
  if (!fila) return { ok: false, error: "Esa persona no está en este cliente." };
  if (esLead) {
    const { data: m } = await db.from("track_members").select("role, rama, active").eq("id", fila.member_id).maybeSingle();
    const p = m as Persona | null;
    if (!elegible(p)) return { ok: false, error: MSG_NO_ELEGIBLE };
    if (p.role !== "lead") return { ok: false, error: "Sólo alguien con rol de lead puede ser lead." };
  }
  const { error } = await db.from("cliente_equipo").update({ es_lead: esLead }).eq("id", equipoId).eq("client_id", c.id);
  if (error) return { ok: false, error: error.message };
  refrescar(c);
  return { ok: true };
}

export async function quitarDelEquipo(clientId: string, equipoId: string): Promise<Resultado> {
  const c = await abrir(clientId);
  if (fallo(c)) return c;
  if (c.esDidi) return { ok: false, error: MSG_DIDI };
  if (!esId(equipoId)) return MAL;
  const { error } = await supabaseAdmin().from("cliente_equipo").delete().eq("id", equipoId).eq("client_id", c.id);
  if (error) return { ok: false, error: error.message };
  refrescar(c);
  return { ok: true };
}
