import "server-only";

import type { supabaseAdmin } from "@/lib/supabase-admin";
import type { Track } from "@/lib/vocab";
import { fold } from "@/lib/intake-crear";
import { limpiarFormula } from "@/lib/ajustes-cliente";
import type { ClienteHue } from "@/lib/hue-cliente";
import type {
  DivisionForm,
  EntradaLista,
  FormularioCliente,
  TablaTamanos,
} from "@/lib/formulario-cliente";

type Db = ReturnType<typeof supabaseAdmin>;

/**
 * Lee de la base todo lo que el Nuevo brief necesita de UN cliente. Lo usan la
 * página (para dibujar) y `crearBrief` (para validar): una sola fuente, para que
 * lo que se ve y lo que se guarda nunca discrepen.
 */
export async function leerFormularioCliente(db: Db, clientId: string): Promise<FormularioCliente> {
  const [divs, vocab, marcas, tamanos, ajustes] = await Promise.all([
    db.from("divisiones")
      .select("id, nombre, slug, descripcion, legacy_track")
      .eq("client_id", clientId).eq("activa", true).order("orden").order("created_at"),
    db.from("vocab_terms")
      .select("set, code, label_es, division_id")
      .eq("client_id", clientId).eq("active", true)
      .order("sort_order", { nullsFirst: false }).order("code"),
    // Todas (activas o no) para leer la tabla por marca; el formulario sólo ofrece las activas.
    db.from("marcas").select("id, name, active").eq("client_id", clientId).order("name"),
    db.from("cliente_tamanos").select("marca_id, tabla").eq("client_id", clientId),
    db.from("cliente_ajustes")
      .select("prefijo_brief, plataformas_con_regla, ejemplos, formula_nombre")
      .eq("client_id", clientId).maybeSingle(),
  ]);
  const error = divs.error ?? vocab.error ?? marcas.error ?? tamanos.error ?? ajustes.error;
  if (error) throw new Error(`No se pudieron leer los ajustes del cliente: ${error.message}`);

  const marcaRows = (marcas.data ?? []) as { id: string; name: string; active: boolean }[];
  const nombreMarca = new Map(marcaRows.map((m) => [m.id, m.name]));

  const porMarca: Record<string, TablaTamanos> = {};
  let base: TablaTamanos | null = null;
  for (const t of (tamanos.data ?? []) as { marca_id: string | null; tabla: TablaTamanos }[]) {
    if (t.marca_id === null) base = t.tabla;
    else {
      const nombre = nombreMarca.get(t.marca_id);
      if (nombre) porMarca[fold(nombre)] = t.tabla;
    }
  }

  const aj = ajustes.data as
    | {
        prefijo_brief: string | null; plataformas_con_regla: string[] | null;
        ejemplos: Record<string, string> | null; formula_nombre: unknown;
      }
    | null;

  return {
    clientId,
    prefijo: aj?.prefijo_brief ?? null,
    divisiones: ((divs.data ?? []) as {
      id: string; nombre: string; slug: string; descripcion: string | null; legacy_track: Track | null;
    }[]).map((d): DivisionForm => ({
      id: d.id, nombre: d.nombre, slug: d.slug, descripcion: d.descripcion, track: d.legacy_track,
    })),
    marcas: marcaRows.filter((m) => m.active).map((m) => m.name),
    listas: ((vocab.data ?? []) as { set: string; code: string; label_es: string; division_id: string | null }[])
      .map((v): EntradaLista => ({ set: v.set, code: v.code, label: v.label_es, divisionId: v.division_id })),
    reglas: { porMarca, base, conRegla: aj?.plataformas_con_regla ?? [] },
    ejemplos: aj?.ejemplos ?? {},
    // Mismas piezas que guarda Ajustes; vacía = null = la de DiDi (igual que la base, 0114).
    formula: (() => { const f = limpiarFormula(aj?.formula_nombre); return f.length ? f : null; })(),
  };
}

/**
 * La segunda pastilla de «Tipo de contenido» de una tarea (junto a Video/Imagen).
 *
 * DiDi: undefined → la pestaña decide como siempre (Real Person / Animado, que es lo que
 * significan Real y Normal en DiDi). Otro cliente: el FORMATO elegido en el brief (Stock,
 * Ilustración), con la etiqueta de su lista; null si no tiene. (Pedro 2026-12-10: en
 * Quiksilver «Animado» no quería decir nada.)
 */
/**
 * ¿Es DiDi? = tiene divisiones con Real/Normal heredado (legacy_track), la misma regla que
 * Ajustes del cliente. Si no se puede saber, true: se queda como siempre se vio.
 */
export async function esClienteDidi(db: ReturnType<typeof supabaseAdmin>, clientId: string): Promise<boolean> {
  const { count, error } = await db.from("divisiones").select("id", { count: "exact", head: true })
    .eq("client_id", clientId).not("legacy_track", "is", null);
  return !!error || (count ?? 0) > 0;
}

/** De quién es una tarea, para las instrucciones de H.Ü.E (hue-cliente.ts). Si algo falla
 *  o la tarea no tiene cliente: DiDi, el comportamiento de siempre. */
export async function clienteHueDeTarea(
  db: ReturnType<typeof supabaseAdmin>,
  ideaId: string,
): Promise<ClienteHue> {
  const didi: ClienteHue = { esDidi: true, cliente: null, marca: null };
  const { data: idea, error } = await db.from("ideas").select("brief_id, marca_id").eq("id", ideaId).maybeSingle();
  const fila = idea as { brief_id: string | null; marca_id: string | null } | null;
  if (error || !fila) return didi;
  const [{ data: brief }, { data: marca }] = await Promise.all([
    fila.brief_id ? db.from("briefs").select("client_id").eq("id", fila.brief_id).maybeSingle() : Promise.resolve({ data: null }),
    fila.marca_id ? db.from("marcas").select("name, client_id").eq("id", fila.marca_id).maybeSingle() : Promise.resolve({ data: null }),
  ]);
  // Igual que el writer (hue-writer.ts): el cliente de la marca y, si no, el del brief.
  const clientId = (marca as { client_id: string | null } | null)?.client_id
    ?? (brief as { client_id: string | null } | null)?.client_id;
  if (!clientId || (await esClienteDidi(db, clientId))) return didi;
  const { data: cli } = await db.from("clients").select("name").eq("id", clientId).maybeSingle();
  return {
    esDidi: false,
    cliente: (cli as { name: string | null } | null)?.name ?? null,
    marca: (marca as { name: string | null } | null)?.name ?? null,
  };
}

export async function varianteDeTarea(
  db: ReturnType<typeof supabaseAdmin>,
  clientId: string,
  formatoCode: string | null,
): Promise<string | null | undefined> {
  if (await esClienteDidi(db, clientId)) return undefined; // DiDi (o no se pudo saber): como siempre
  if (!formatoCode) return null;
  const { data } = await db.from("vocab_terms").select("label_es")
    .eq("client_id", clientId).eq("set", "formato").eq("code", formatoCode)
    .limit(1).maybeSingle<{ label_es: string | null }>();
  return data?.label_es?.trim() || formatoCode;
}

/** esClienteDidi desde el slug de la URL (las páginas de tablero, briefs y portal sólo tienen eso). */
export async function esDidiPorSlug(db: ReturnType<typeof supabaseAdmin>, slug: string): Promise<boolean> {
  const { data, error } = await db.from("clients").select("id").eq("slug", slug).maybeSingle<{ id: string }>();
  if (error || !data) return true; // no se pudo saber: como siempre
  return esClienteDidi(db, data.id);
}
