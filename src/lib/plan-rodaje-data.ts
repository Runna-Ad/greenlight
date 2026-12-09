import "server-only";
import { randomUUID } from "node:crypto";
import { supabaseAdmin } from "./supabase-admin";
import { BUCKET_TALENTOS, cargarCuentas, cargarTalentos } from "./talentos-data";
import { elegibleParaPlan, hoyMexico } from "./talentos";
import type { ContextoProduccion } from "./produccion-contexto";
import {
  aprobadoPara,
  copiarGuion,
  diferencias,
  excesoDePlan,
  nombreCorto,
  pendientes,
  type Bloque,
  type Dejado,
  type Diferencia,
  type PlanGuardado,
  type PlanoAprobado,
} from "./plan-rodaje";

// Plan de Rodaje (0105): lecturas del servidor. Quién entra lo decide `contextoProduccion`;
// aquí nadie llega sin haber pasado esa puerta.

const COLUMNAS = "idea_id, version, locacion_id, horizontal, vertical, notas, props, vestuario, llamado_fin, talento_ids, bloques, dejados";

type FilaPlan = {
  idea_id: string;
  version: number;
  locacion_id: string | null;
  horizontal: boolean;
  vertical: boolean;
  notas: string | null;
  props: string | null;
  vestuario: string | null;
  llamado_fin: string | null;
  talento_ids: string[];
  bloques: Bloque[];
  dejados: Dejado[];
};

export type Locacion = { id: string; nombre: string; maps_url: string | null; direccion: string | null };

export const COLUMNAS_LOCACION = "id, nombre, maps_url, direccion";

/** Lo mínimo de un talento para el plan: nombre y foto. Nunca teléfono ni fecha de nacimiento. */
export type TalentoPlan = {
  id: string;
  nombre: string;
  apellido: string;
  completo: string;
  foto_url: string | null;
  /** Aprobado para la cuenta de esta tarea (C1). */
  aprobado: boolean;
  /** Se puede elegir hoy; uno que ya está en el plan se queda aunque deje de estarlo. */
  elegible: boolean;
};

const aPlan = (f: FilaPlan): PlanGuardado => ({
  version: f.version,
  locacion_id: f.locacion_id,
  horizontal: f.horizontal,
  vertical: f.vertical,
  notas: f.notas ?? "",
  props: f.props ?? "",
  vestuario: f.vestuario ?? "",
  // Postgres contesta "15:00:00".
  llamado_fin: f.llamado_fin ? f.llamado_fin.slice(0, 5) : null,
  talento_ids: f.talento_ids,
  bloques: f.bloques,
  dejados: f.dejados,
});

export async function planosDe(ideaId: string): Promise<PlanoAprobado[]> {
  const { data, error } = await supabaseAdmin()
    .from("planos")
    .select("id, orden, titulo, accion, dialogo")
    .eq("idea_id", ideaId)
    .order("orden");
  if (error) throw new Error(`No se pudo leer el guion: ${error.message}`);
  return (data ?? []) as PlanoAprobado[];
}

export async function leerPlan(ideaId: string): Promise<PlanGuardado | null> {
  const { data, error } = await supabaseAdmin().from("planes_rodaje").select(COLUMNAS).eq("idea_id", ideaId).maybeSingle<FilaPlan>();
  if (error) throw new Error(`No se pudo leer el plan de rodaje: ${error.message}`);
  return data ? aPlan(data) : null;
}

/** Copia el guion a un plan nuevo. Si ya existe (o alguien ganó la carrera), no toca nada. El error es para el usuario. */
export async function crearPlanSiFalta(ideaId: string, memberId: string | null): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const bloques = copiarGuion(await planosDe(ideaId), randomUUID);
    const exceso = excesoDePlan(bloques);
    if (exceso) return { ok: false, error: `No se pudo copiar el guion. ${exceso}` };
    const { error } = await supabaseAdmin()
      .from("planes_rodaje")
      .upsert({ idea_id: ideaId, bloques, creado_por: memberId, actualizado_por: memberId }, { onConflict: "idea_id", ignoreDuplicates: true });
    if (error) throw new Error(error.message);
    return { ok: true };
  } catch (e) {
    console.error("[plan-rodaje] crear:", e instanceof Error ? e.message : e);
    return { ok: false, error: "No se pudo crear el plan. Intenta de nuevo." };
  }
}

/** Quita un plan que nadie llegó a tocar (versión 1 = sólo la copia del guion). Cada guardado sube la
 *  versión, así que un plan con trabajo nunca se borra, ni si alguien lo guarda en este instante. */
export async function quitarPlanSinTocar(ideaId: string): Promise<void> {
  const { error } = await supabaseAdmin().from("planes_rodaje").delete().eq("idea_id", ideaId).eq("version", 1);
  if (error) console.error("[plan-rodaje] quitar sin tocar:", ideaId, error.message);
}

/** Las diferencias de diálogo que faltan por decidir. */
export async function diferenciasPendientes(ideaId: string, plan: PlanGuardado): Promise<Diferencia[]> {
  return pendientes(diferencias(plan.bloques, await planosDe(ideaId)), plan.dejados);
}

export async function cargarLocaciones(): Promise<Locacion[]> {
  const { data, error } = await supabaseAdmin().from("locaciones").select(COLUMNAS_LOCACION).order("nombre").limit(1000);
  if (error) throw new Error(`No se pudieron leer las locaciones: ${error.message}`);
  return (data ?? []) as Locacion[];
}

/** «No (hasta X)» se mide contra el día de la filmación, si ya se sabe. */
export function diaDeTalentos(fechaFilmacion: string | null): string {
  const hoy = hoyMexico();
  return fechaFilmacion && fechaFilmacion > hoy ? fechaFilmacion : hoy;
}

/** Con `ids`, sólo esos (los que ya están en el plan); sin ellos, todo el Pool (el selector). */
export async function talentosDelPlan(c: ContextoProduccion, marcaId: string | null, ids?: string[]): Promise<TalentoPlan[]> {
  const [talentos, cuentas] = await Promise.all([cargarTalentos(ids), cargarCuentas()]);
  const dia = diaDeTalentos(c.filmacionFecha);
  return talentos.map((t) => {
    const { nombre, apellido } = nombreCorto(t.nombres, t.apellidos);
    return {
      id: t.id,
      nombre,
      apellido,
      completo: [t.nombres, t.apellidos].filter(Boolean).join(" "),
      foto_url: t.foto_url,
      aprobado: c.clienteId ? aprobadoPara(t, c.clienteId, marcaId, cuentas) : false,
      elegible: elegibleParaPlan(t, dia),
    };
  });
}

export type DatosPlan = {
  plan: PlanGuardado | null;
  fecha: string | null;
  hora: string | null;
  /** Creativo ya la tiene Greenlit. */
  aprobada: boolean;
  puedeFechar: boolean;
  /** Lead de Producción, admin o master: sólo ellos cambian el link de una locación ya puesta. */
  manda: boolean;
  /** Admin Jr (0113): el plan se ve y se exporta, pero no se edita. */
  soloLectura: boolean;
  locaciones: Locacion[];
  /** Sólo los que ya están en el plan; los demás se piden al abrir el selector. */
  talentos: TalentoPlan[];
  pendientes: number;
};

/** Todo lo que pinta el modo Plan de Rodaje de una tarea. */
export async function cargarDatosPlan(c: ContextoProduccion, marcaId: string | null): Promise<DatosPlan> {
  const plan = await leerPlan(c.ideaId);
  const [locaciones, talentos, difs] = await Promise.all([
    plan ? cargarLocaciones() : Promise.resolve([]),
    plan?.talento_ids.length ? talentosDelPlan(c, marcaId, plan.talento_ids) : Promise.resolve([]),
    plan ? diferenciasPendientes(c.ideaId, plan) : Promise.resolve([]),
  ]);
  return {
    plan,
    fecha: c.filmacionFecha,
    hora: c.filmacionHora,
    aprobada: c.aprobada,
    puedeFechar: c.columna !== "handover" && c.etapa !== "handover",
    manda: c.manda,
    soloLectura: c.soloLectura,
    locaciones,
    talentos,
    pendientes: difs.length,
  };
}

/** Las pastillas del tablero: qué tarjetas tienen plan y cuántos diálogos les falta decidir.
 *  Si falla, el tablero sale sin pastillas: no se cae por ellas. */
export async function resumenPlanes(ideaIds: string[]): Promise<Map<string, { pendientes: number }>> {
  const out = new Map<string, { pendientes: number }>();
  try {
    await llenarResumen(ideaIds, out);
  } catch (e) {
    console.error("[plan-rodaje] resumen:", e instanceof Error ? e.message : e);
  }
  return out;
}

async function llenarResumen(ideaIds: string[], out: Map<string, { pendientes: number }>): Promise<void> {
  const db = supabaseAdmin();
  const LOTE = 100;
  for (let i = 0; i < ideaIds.length; i += LOTE) {
    const { data, error } = await db.from("planes_rodaje").select("idea_id, bloques, dejados").in("idea_id", ideaIds.slice(i, i + LOTE));
    if (error) throw new Error(`No se pudieron leer los planes de rodaje: ${error.message}`);
    const planes = (data ?? []) as Pick<FilaPlan, "idea_id" | "bloques" | "dejados">[];
    if (!planes.length) continue;
    // PostgREST corta en 1000 filas: de a 20 guiones (hasta 50 planos cada uno).
    const porIdea = new Map<string, PlanoAprobado[]>();
    for (let j = 0; j < planes.length; j += 20) {
      const { data: ps, error: e2 } = await db
        .from("planos")
        .select("id, idea_id, orden, titulo, accion, dialogo")
        .in("idea_id", planes.slice(j, j + 20).map((p) => p.idea_id));
      if (e2) throw new Error(`No se pudieron leer los guiones: ${e2.message}`);
      for (const p of (ps ?? []) as (PlanoAprobado & { idea_id: string })[]) porIdea.set(p.idea_id, [...(porIdea.get(p.idea_id) ?? []), p]);
    }
    for (const p of planes) out.set(p.idea_id, { pendientes: pendientes(diferencias(p.bloques, porIdea.get(p.idea_id) ?? []), p.dejados).length });
  }
}

/** La foto de un talento como bytes (para el PDF). null si no hay o no se pudo leer. */
export async function fotoTalento(path: string | null): Promise<Buffer | null> {
  if (!path) return null;
  const { data, error } = await supabaseAdmin().storage.from(BUCKET_TALENTOS).download(path);
  if (error || !data) return null;
  return Buffer.from(await data.arrayBuffer());
}
