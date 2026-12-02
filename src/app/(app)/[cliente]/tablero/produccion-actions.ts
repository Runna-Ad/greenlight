"use server";

import { revalidatePath } from "next/cache";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { diaLocal } from "@/lib/paquetes";
import { contextoProduccion } from "@/lib/produccion-contexto";
import { crearPlanSiFalta, quitarPlanSinTocar } from "@/lib/plan-rodaje-data";
import {
  accionesPermitidas,
  limpiarFilmacion,
  puedeSerEspecialistaProduccion,
  puedeSerLeadProduccion,
  siguienteEtapa,
  type AccionProduccion,
} from "@/lib/produccion";

// Lo único que Producción ESCRIBE en este paso (0104): sus botones de etapa, la fecha de
// filmación y quién lleva cada tarjeta. Nada de esto toca el guion ni el status de Creativo.

export type ResultadoProduccion = { ok: true } | { ok: false; error: string };

function refrescar(slug: string | null) {
  if (slug) revalidatePath(`/${slug}/tablero`);
  revalidatePath("/mi-trabajo");
}

/** Los tres botones: Empezar plan de rodaje, Enviar a diseño y Regresar (sólo Lead/admin). */
export async function moverProduccion(ideaId: string, accion: AccionProduccion): Promise<ResultadoProduccion> {
  if (accion !== "empezar" && accion !== "enviar" && accion !== "regresar") return { ok: false, error: "Acción no válida." };
  const r = await contextoProduccion(ideaId);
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
  // debe saltar sola a «Listo para editar» con una fecha vieja (ni una fecha vencida puesta en
  // un plan que se empezó antes del Greenlit).
  const hoy = diaLocal(new Date().toISOString());
  const cambios = {
    produccion_etapa: destino,
    produccion_etapa_at: new Date().toISOString(),
    produccion_etapa_por: c.memberId,
    ...(destino === null || (accion === "empezar" && c.filmacionFecha !== null && c.filmacionFecha < hoy)
      ? { filmacion_fecha: null, filmacion_hora: null }
      : {}),
  };
  // Condicional sobre lo que leímos: si otra persona la movió en medio, no se pisa.
  let q = db.from("ideas").update(cambios).eq("id", c.ideaId).eq("status", "delivered");
  q = c.etapa === null ? q.is("produccion_etapa", null) : q.eq("produccion_etapa", c.etapa);
  // La fecha vencida que se va a borrar debe seguir siendo la que leímos.
  if (cambios.filmacion_fecha === null && accion === "empezar") q = q.eq("filmacion_fecha", c.filmacionFecha);
  // «Enviar a diseño» sólo con la filmación ya hecha (alguien pudo moverla a una fecha futura).
  if (accion === "enviar") q = q.lte("filmacion_fecha", hoy);
  const { data, error } = await q.select("id");
  if (error) return { ok: false, error: `No se pudo mover: ${error.message}` };
  if (!data?.length) return { ok: false, error: "La tarjeta ya cambió de columna. Recarga el tablero." };
  // El plan nace copiando el guion. Si falla, la tarjeta ya se movió y el editor lo vuelve a ofrecer.
  if (accion === "empezar") {
    const plan = await crearPlanSiFalta(c.ideaId, c.memberId);
    if (!plan.ok) console.error("[plan-rodaje] no se pudo crear al empezar:", plan.error);
  }
  // De vuelta en Ideas Greenlit, un plan que nadie tocó no cuenta como iniciado (Pedro, 2026-12-02).
  if (destino === null) {
    await quitarPlanSinTocar(c.ideaId);
    if (c.clienteSlug) revalidatePath(`/${c.clienteSlug}/tareas/${c.ideaId}`);
  }
  refrescar(c.clienteSlug);
  return { ok: true };
}

/** Fecha (y hora opcional) de filmación. Vacío = se quita. Decide En Filmación / Listo para editar. */
export async function guardarFilmacion(ideaId: string, fecha: string, hora: string): Promise<ResultadoProduccion> {
  const limpio = limpiarFilmacion(fecha, hora);
  if (!limpio.ok) return { ok: false, error: limpio.error };
  const r = await contextoProduccion(ideaId);
  if (!r.ok) return r;
  const { c } = r;
  // También desde un plan que se arma antes del Greenlit; ya en Handover la filmación pasó.
  if (c.columna === "handover" || c.etapa === "handover") return { ok: false, error: "La tarjeta ya se envió a diseño." };
  const q = supabaseAdmin()
    .from("ideas")
    .update({ filmacion_fecha: limpio.fecha, filmacion_hora: limpio.hora })
    .eq("id", c.ideaId);
  const { data, error } = await (c.etapa === null ? q.is("produccion_etapa", null) : q.eq("produccion_etapa", c.etapa)).select("id");
  if (error) return { ok: false, error: `No se pudo guardar la fecha: ${error.message}` };
  if (!data?.length) return { ok: false, error: "La tarjeta ya cambió de columna. Recarga el tablero." };
  refrescar(c.clienteSlug);
  return { ok: true };
}

/** El Lead de Producción (o admin/master) elige quién lleva la tarjeta. */
export async function asignarProduccion(ideaId: string, leadId: string | null, especialistaIds: string[]): Promise<ResultadoProduccion> {
  const r = await contextoProduccion(ideaId);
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
