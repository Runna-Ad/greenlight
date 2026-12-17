import "server-only";

import type { supabaseAdmin } from "@/lib/supabase-admin";
import { legalesDelCliente } from "@/lib/cortinilla";
import {
  LISTAS,
  limpiarFormula,
  sugerenciasPara,
  type Sugerencia,
  type Lista,
  type Media,
  type Pieza,
  type Tabla,
} from "@/lib/ajustes-cliente";

type Db = ReturnType<typeof supabaseAdmin>;

export type DivisionAjuste = {
  id: string;
  nombre: string;
  slug: string;
  descripcion: string | null;
  activa: boolean;
  entraProduccion: boolean;
  /** Real/Normal de DiDi: no se desactivan ni cambian Producción hasta la fase 5. */
  legacy: boolean;
};

export type TerminoAjuste = {
  id: string;
  set: Lista;
  code: string;
  label: string;
  activo: boolean;
  divisionId: string | null;
  /** Sólo Tipo de Asset. */
  media: Media | null;
  /** Ninguna tarea ni archivo lo usa (0112): se puede borrar de verdad, no sólo desactivar. */
  borrable: boolean;
};

export type EquipoAjuste = { id: string; memberId: string; nombre: string; divisionId: string | null; esLead: boolean; /** Project Manager (0130): se pone en Admin › Equipo. */ esPm: boolean };
export type Candidato = { id: string; nombre: string; esLeadDeRol: boolean };

export type AjustesCliente = {
  cliente: { id: string; name: string; slug: string };
  /** DiDi (tiene Real/Normal): su equipo lo sigue llenando Admin › Equipo hasta la fase 5. */
  esDidi: boolean;
  prefijo: string | null;
  zona: string;
  usaHoja: boolean;
  ejemplos: Record<string, string>;
  formula: Pieza[] | null;
  conRegla: string[];
  divisiones: DivisionAjuste[];
  terminos: TerminoAjuste[];
  marcas: { id: string; name: string; active: boolean }[];
  tablas: { marcaId: string | null; tabla: Tabla }[];
  equipo: EquipoAjuste[];
  candidatos: Candidato[];
  reglasHue: number;
  legales: number;
  /** Por lista: lo que otros clientes ya usan y éste no tiene (un clic para agregarlo). */
  sugerencias: Record<Lista, Sugerencia[]>;
};

const esMedia = (v: unknown): v is Media => v === "video" || v === "static";
const LISTAS_SET = new Set<string>(LISTAS);

/** Todo lo de un cliente para su página de ajustes. null = no existe ese slug. Truena si la base falla. */
export async function leerAjustesCliente(db: Db, slug: string): Promise<AjustesCliente | null> {
  const { data: c, error: ec } = await db.from("clients").select("id, name, slug").eq("slug", slug).maybeSingle();
  if (ec) throw new Error(`No se pudo leer el cliente: ${ec.message}`);
  if (!c) return null;
  const cliente = c as { id: string; name: string; slug: string };

  const [aj, divs, voc, mar, tam, eq, gente, ajenos, uso] = await Promise.all([
    db.from("cliente_ajustes")
      .select("prefijo_brief, zona_horaria, usa_hoja, ejemplos, formula_nombre, plataformas_con_regla")
      .eq("client_id", cliente.id).maybeSingle(),
    db.from("divisiones")
      .select("id, nombre, slug, descripcion, activa, entra_produccion, legacy_track")
      .eq("client_id", cliente.id).order("orden").order("created_at"),
    db.from("vocab_terms")
      .select("id, set, code, label_es, active, division_id, meta")
      .eq("client_id", cliente.id)
      .order("sort_order", { nullsFirst: false }).order("code"),
    db.from("marcas").select("id, name, active").eq("client_id", cliente.id).order("name"),
    db.from("cliente_tamanos").select("marca_id, tabla").eq("client_id", cliente.id),
    db.from("cliente_equipo").select("id, member_id, division_id, es_lead").eq("client_id", cliente.id),
    // Quién puede entrar a un equipo de cliente: activo, lead o creativo, no de la rama Producción
    // (misma regla que puedeSerLead/puedeSerEspecialista en roles.ts).
    db.from("track_members").select("id, name, role, rama, active").eq("active", true).in("role", ["lead", "creative"]).order("name"),
    // Lo que ya usan los OTROS clientes: las sugerencias (Pedro 2026-12-09, opción 1).
    db.from("vocab_terms")
      .select("id, set, code, label_es, meta")
      .not("client_id", "is", null).neq("client_id", cliente.id)
      .eq("active", true).in("set", [...LISTAS])
      .order("sort_order", { nullsFirst: false }).order("code"),
    // Los que ya usa una tarea o un archivo: ésos sólo se desactivan.
    db.rpc("terminos_en_uso", { p_client: cliente.id }),
  ]);
  const error = aj.error ?? divs.error ?? voc.error ?? mar.error ?? tam.error ?? eq.error ?? gente.error ?? ajenos.error;
  if (error) throw new Error(`No se pudieron leer los ajustes del cliente: ${error.message}`);

  const marcas = (mar.data ?? []) as { id: string; name: string; active: boolean }[];
  const marcaIds = marcas.map((m) => m.id);
  // Reglas de marca (HÜE) del cliente y de sus marcas. Un doc de MARCA guarda
  // client_id null a propósito (hue-actions.ts: aislamiento por marca), por eso el «o».
  // Legales = textos «legal» de la Biblioteca, que siempre van por marca (crearSnippet).
  const filtro = marcaIds.length ? `client_id.eq.${cliente.id},marca_id.in.(${marcaIds.join(",")})` : `client_id.eq.${cliente.id}`;
  // Legales: la MISMA cuenta que decide si la cortinilla es obligatoria (lib/cortinilla).
  const [hue, nLegales] = await Promise.all([
    db.from("hue_instructions").select("id", { count: "exact", head: true }).or(filtro),
    legalesDelCliente(db, cliente.id),
  ]);
  if (hue.error) throw new Error(`No se pudieron contar las reglas: ${hue.error.message}`);

  const a = (aj.data ?? {}) as {
    prefijo_brief?: string | null; zona_horaria?: string; usa_hoja?: boolean;
    ejemplos?: Record<string, string>; formula_nombre?: unknown; plataformas_con_regla?: string[];
  };
  const divisiones = ((divs.data ?? []) as {
    id: string; nombre: string; slug: string; descripcion: string | null; activa: boolean;
    entra_produccion: boolean; legacy_track: string | null;
  }[]).map((d) => ({
    id: d.id, nombre: d.nombre, slug: d.slug, descripcion: d.descripcion, activa: d.activa,
    entraProduccion: d.entra_produccion, legacy: d.legacy_track !== null,
  }));
  // setof uuid llega como lista de ids (o de filas con la columna de la función). Si la
  // consulta falla (p. ej. 0112 todavía sin aplicar), nada se ofrece para borrar: la página
  // sigue sirviendo y lo único que falta es el bote.
  const enUso = uso.error ? null : new Set(((uso.data ?? []) as unknown[]).map((x) =>
    typeof x === "string" ? x : String((x as Record<string, unknown>).terminos_en_uso ?? (x as Record<string, unknown>).id)));
  const terminos = ((voc.data ?? []) as {
    id: string; set: string; code: string; label_es: string; active: boolean;
    division_id: string | null; meta: Record<string, unknown> | null;
  }[])
    .filter((t) => LISTAS_SET.has(t.set))
    .map((t) => ({
      id: t.id, set: t.set as Lista, code: t.code, label: t.label_es, activo: t.active, divisionId: t.division_id,
      media: t.set === "tipo" && esMedia(t.meta?.media) ? t.meta!.media as Media : null,
      borrable: enUso !== null && !enUso.has(t.id),
    }));
  const personas = ((gente.data ?? []) as { id: string; name: string; role: string; rama: string | null }[])
    .filter((p) => p.rama !== "produccion");
  const nombre = new Map(personas.map((p) => [p.id, p.name]));
  const filasEq = (eq.data ?? []) as { id: string; member_id: string; division_id: string | null; es_lead: boolean }[];
  const pms = new Set<string>(); // Cuentas (0130): se ven aquí, se ponen en Admin › Equipo
  // Quien ya no puede estar (desactivado, otro rol o rama Producción) se ve con la razón.
  const faltan = [...new Set(filasEq.map((e) => e.member_id).filter((id) => !nombre.has(id)))];
  if (faltan.length) {
    const { data: otros, error: eo } = await db.from("track_members").select("id, name, role, rama, active").in("id", faltan);
    if (eo) throw new Error(`No se pudo leer el equipo: ${eo.message}`);
    for (const o of (otros ?? []) as { id: string; name: string; role: string; rama: string | null; active: boolean }[]) {
      if (o.role === "pm" && o.active) {
        pms.add(o.id);
        nombre.set(o.id, o.name);
        continue;
      }
      const razon = !o.active ? "desactivado" : o.rama === "produccion" ? "rama Producción" : "rol sin equipo";
      nombre.set(o.id, `${o.name} (${razon})`);
    }
  }
  const equipo = filasEq
    .map((e) => ({ id: e.id, memberId: e.member_id, nombre: nombre.get(e.member_id) ?? "Persona borrada", divisionId: e.division_id, esLead: e.es_lead, esPm: pms.has(e.member_id) }))
    .sort((x, y) => Number(y.esLead) - Number(x.esLead) || x.nombre.localeCompare(y.nombre, "es"));

  const otros: Sugerencia[] = ((ajenos.data ?? []) as {
    id: string; set: string; code: string; label_es: string; meta: Record<string, unknown> | null;
  }[]).map((t) => ({
    id: t.id, set: t.set as Lista, code: t.code, label: t.label_es,
    media: t.set === "tipo" && esMedia(t.meta?.media) ? t.meta!.media as Media : null,
  }));
  const sugerencias = Object.fromEntries(
    LISTAS.map((set) => [set, sugerenciasPara(terminos, otros, set)]),
  ) as Record<Lista, Sugerencia[]>;

  return {
    cliente,
    esDidi: divisiones.some((d) => d.legacy),
    prefijo: a.prefijo_brief ?? null,
    zona: a.zona_horaria ?? "America/Mexico_City",
    usaHoja: a.usa_hoja ?? false,
    ejemplos: a.ejemplos ?? {},
    formula: a.formula_nombre == null ? null : limpiarFormula(a.formula_nombre),
    conRegla: a.plataformas_con_regla ?? [],
    divisiones,
    terminos,
    marcas,
    tablas: ((tam.data ?? []) as { marca_id: string | null; tabla: Tabla }[]).map((t) => ({ marcaId: t.marca_id, tabla: t.tabla })),
    equipo,
    candidatos: personas.map((p) => ({ id: p.id, nombre: p.name, esLeadDeRol: p.role === "lead" })),
    reglasHue: hue.count ?? 0,
    legales: nLegales,
    sugerencias,
  };
}
