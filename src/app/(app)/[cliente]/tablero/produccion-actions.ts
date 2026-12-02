"use server";

import { revalidatePath } from "next/cache";
import { supabaseAdmin, hasSupabase } from "@/lib/supabase-admin";
import { getCurrentUser } from "@/lib/identity";
import { diaLocal } from "@/lib/paquetes";
import {
  accionesPermitidas,
  columnaProduccion,
  esRealParaProduccion,
  limpiarFilmacion,
  mandaEnProduccion,
  puedeFecharFilmacion,
  puedeSerEspecialistaProduccion,
  puedeSerLeadProduccion,
  siguienteEtapa,
  veTableroProduccion,
  type AccionProduccion,
  type ColumnaProduccion,
  type EtapaProduccion,
} from "@/lib/produccion";

// Lo único que Producción ESCRIBE en este paso (0104): sus botones de etapa, la fecha de
// filmación y quién lleva cada tarjeta. Nada de esto toca el guion ni el status de Creativo.

export type ResultadoProduccion = { ok: true } | { ok: false; error: string };

type Contexto = {
  ideaId: string;
  memberId: string | null;
  manda: boolean;
  asignado: boolean;
  columna: ColumnaProduccion;
  etapa: EtapaProduccion | null;
  clienteSlug: string | null;
};

/** La puerta compartida: quién eres (sesión verificada), si la tarjeta es de Producción y en
 *  qué columna está AHORA (se recalcula aquí; nunca se confía en lo que manda el navegador). */
async function contexto(ideaId: string): Promise<{ ok: true; c: Contexto } | { ok: false; error: string }> {
  if (!hasSupabase()) return { ok: false, error: "Base de datos no configurada." };
  if (typeof ideaId !== "string" || !/^[0-9a-f-]{36}$/i.test(ideaId)) return { ok: false, error: "Tarea no válida." };
  const u = await getCurrentUser();
  if (!u) return { ok: false, error: "Inicia sesión para continuar." };
  const yo = { role: u.role, rama: u.member?.rama ?? null };
  if (!veTableroProduccion(yo)) return { ok: false, error: "Esto es del tablero de Producción." };

  const db = supabaseAdmin();
  const { data: idea } = await db
    .from("ideas")
    .select("id, status, track, naming_kind, produccion_etapa, filmacion_fecha, deleted_at, briefs(clients(slug))")
    .eq("id", ideaId)
    .maybeSingle();
  const i = idea as {
    status: string;
    track: string | null;
    naming_kind: string | null;
    produccion_etapa: EtapaProduccion | null;
    filmacion_fecha: string | null;
    deleted_at: string | null;
    briefs: { clients: { slug: string } | null } | null;
  } | null;
  if (!i || i.deleted_at) return { ok: false, error: "La tarea ya no existe." };
  if (!esRealParaProduccion(i.track, i.naming_kind)) return { ok: false, error: "Esta tarea no pasa por Producción." };

  const memberId = u.member?.id ?? null;
  let asignado = false;
  if (memberId) {
    const { data: a } = await db
      .from("asignaciones_produccion")
      .select("id")
      .eq("idea_id", ideaId)
      .eq("member_id", memberId)
      .limit(1)
      .maybeSingle();
    asignado = !!a;
  }
  const manda = mandaEnProduccion(yo);
  // Un especialista sólo trabaja lo que su lead le asignó (lo mismo que ve).
  if (!manda && !asignado) return { ok: false, error: "No estás asignado a esta tarea." };

  const columna = columnaProduccion(i, diaLocal(new Date().toISOString()));
  return {
    ok: true,
    c: { ideaId, memberId, manda, asignado, columna, etapa: i.produccion_etapa, clienteSlug: i.briefs?.clients?.slug ?? null },
  };
}

function refrescar(slug: string | null) {
  if (slug) revalidatePath(`/${slug}/tablero`);
  revalidatePath("/mi-trabajo");
}

/** Los tres botones: Empezar plan de rodaje, Enviar a diseño y Regresar (sólo Lead/admin). */
export async function moverProduccion(ideaId: string, accion: AccionProduccion): Promise<ResultadoProduccion> {
  if (accion !== "empezar" && accion !== "enviar" && accion !== "regresar") return { ok: false, error: "Acción no válida." };
  const r = await contexto(ideaId);
  if (!r.ok) return r;
  const { c } = r;
  if (!accionesPermitidas(c.columna, c.manda, c.asignado).includes(accion)) {
    return accion === "regresar" && !c.manda
      ? { ok: false, error: "Sólo el Lead de Producción regresa una tarjeta." }
      : { ok: false, error: "La tarjeta ya cambió de columna. Recarga el tablero." };
  }
  const destino = siguienteEtapa(accion, c.columna);
  if (destino === undefined) return { ok: false, error: "La tarjeta ya cambió de columna. Recarga el tablero." };

  const db = supabaseAdmin();
  // Regresar a Ideas Greenlit borra la fecha de filmación: al volver a empezar el plan no
  // debe saltar sola a «Listo para editar» con una fecha vieja.
  const cambios = {
    produccion_etapa: destino,
    produccion_etapa_at: new Date().toISOString(),
    produccion_etapa_por: c.memberId,
    ...(destino === null ? { filmacion_fecha: null, filmacion_hora: null } : {}),
  };
  // Condicional sobre lo que leímos: si otra persona la movió en medio, no se pisa.
  let q = db.from("ideas").update(cambios).eq("id", c.ideaId).eq("status", "delivered");
  q = c.etapa === null ? q.is("produccion_etapa", null) : q.eq("produccion_etapa", c.etapa);
  // «Enviar a diseño» sólo con la filmación ya hecha (alguien pudo moverla a una fecha futura).
  if (accion === "enviar") q = q.lte("filmacion_fecha", diaLocal(new Date().toISOString()));
  const { data, error } = await q.select("id");
  if (error) return { ok: false, error: `No se pudo mover: ${error.message}` };
  if (!data?.length) return { ok: false, error: "La tarjeta ya cambió de columna. Recarga el tablero." };
  refrescar(c.clienteSlug);
  return { ok: true };
}

/** Fecha (y hora opcional) de filmación. Vacío = se quita. Decide En Filmación / Listo para editar. */
export async function guardarFilmacion(ideaId: string, fecha: string, hora: string): Promise<ResultadoProduccion> {
  const limpio = limpiarFilmacion(fecha, hora);
  if (!limpio.ok) return { ok: false, error: limpio.error };
  const r = await contexto(ideaId);
  if (!r.ok) return r;
  const { c } = r;
  if (!puedeFecharFilmacion(c.columna, c.manda, c.asignado)) {
    return { ok: false, error: "La fecha se pone cuando el plan de rodaje ya empezó." };
  }
  const { data, error } = await supabaseAdmin()
    .from("ideas")
    .update({ filmacion_fecha: limpio.fecha, filmacion_hora: limpio.hora })
    .eq("id", c.ideaId)
    .eq("produccion_etapa", "plan")
    .select("id");
  if (error) return { ok: false, error: `No se pudo guardar la fecha: ${error.message}` };
  if (!data?.length) return { ok: false, error: "La tarjeta ya cambió de columna. Recarga el tablero." };
  refrescar(c.clienteSlug);
  return { ok: true };
}

/** El Lead de Producción (o admin/master) elige quién lleva la tarjeta. */
export async function asignarProduccion(ideaId: string, leadId: string | null, especialistaIds: string[]): Promise<ResultadoProduccion> {
  const r = await contexto(ideaId);
  if (!r.ok) return r;
  const { c } = r;
  if (!c.manda) return { ok: false, error: "Sólo el Lead de Producción asigna." };
  if (!Array.isArray(especialistaIds) || especialistaIds.length > 20) return { ok: false, error: "Lista no válida." };
  const esUuid = (x: unknown) => typeof x === "string" && /^[0-9a-f-]{36}$/i.test(x);
  if ((leadId !== null && !esUuid(leadId)) || !especialistaIds.every(esUuid)) return { ok: false, error: "Persona no válida." };

  const db = supabaseAdmin();
  // Sólo se revisa a quien ENTRA o cambia de papel: quien ya estaba puede quedarse o salir
  // aunque hoy no califique (lo desactivaron o cambió de rama), o la tarjeta quedaría
  // congelada sin poder guardar ningún cambio. (reap 0104)
  const { data: actuales } = await db.from("asignaciones_produccion").select("member_id, es_lead").eq("idea_id", c.ideaId);
  const filas = (actuales ?? []) as { member_id: string; es_lead: boolean }[];
  const yaLead = new Set(filas.filter((f) => f.es_lead).map((f) => f.member_id));
  const yaEsp = new Set(filas.filter((f) => !f.es_lead).map((f) => f.member_id));
  const leadNuevo = leadId && !yaLead.has(leadId) ? [leadId] : [];
  const espNuevos = especialistaIds.filter((x) => x !== leadId && !yaEsp.has(x));
  const ids = [...new Set([...leadNuevo, ...espNuevos])];
  if (ids.length) {
    const { data: rows } = await db.from("track_members").select("id, role, rama, active").in("id", ids);
    const porId = new Map(((rows ?? []) as { id: string; role: string | null; rama: string | null; active: boolean }[]).map((m) => [m.id, m]));
    if (leadNuevo.length) {
      const m = porId.get(leadNuevo[0]);
      if (!m || !puedeSerLeadProduccion(m)) return { ok: false, error: "Esa persona no puede ser Lead de Producción." };
    }
    for (const id of espNuevos) {
      const m = porId.get(id);
      if (!m || !puedeSerEspecialistaProduccion(m)) return { ok: false, error: "Alguien de la lista no es especialista de Producción." };
    }
  }

  const { error } = await db.rpc("rpc_set_asignados_produccion", {
    p_idea_id: c.ideaId,
    p_lead_id: leadId,
    p_especialista_ids: especialistaIds.filter((x) => x !== leadId),
    p_actor_member: c.memberId,
  });
  if (error) return { ok: false, error: `No se pudo asignar: ${error.message}` };
  refrescar(c.clienteSlug);
  return { ok: true };
}
