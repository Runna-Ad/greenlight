"use server";

import { revalidatePath } from "next/cache";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { contextoDiseno } from "@/lib/diseno-contexto";
import { avisarDiseno, type AvisoDiseno } from "@/lib/aviso-diseno";
import {
  COLUMNAS_DISENO,
  avisoAlLlegar,
  esColumnaDiseno,
  etapaDeColumna,
  puedeMoverDiseno,
  puedeSerEspecialistaDiseno,
  puedeSerLeadDiseno,
  type ColumnaDiseno,
} from "@/lib/diseno";

// Lo único que Diseño ESCRIBE (0119): en qué columna va cada tarjeta y quién la lleva. Nada de
// esto toca el guion, el status de Creativo ni la etapa de Producción.

export type ResultadoDiseno = { ok: true; aviso?: AvisoDiseno } | { ok: false; error: string };

const YA_CAMBIO = "La tarjeta ya cambió de columna. Recarga el tablero.";

function refrescar(slug: string | null) {
  if (slug) revalidatePath(`/${slug}/tablero`);
  revalidatePath("/mi-trabajo");
}

const nombreColumna = (c: ColumnaDiseno) => COLUMNAS_DISENO.find((x) => x.id === c)?.label ?? c;

/** Mover la tarjeta a otra columna (arrastrando o con «Mover a»). */
export async function moverDiseno(ideaId: string, hacia: ColumnaDiseno): Promise<ResultadoDiseno> {
  if (!esColumnaDiseno(hacia) || hacia === "wip") return { ok: false, error: "Columna no válida." };
  const r = await contextoDiseno(ideaId);
  if (!r.ok) return r;
  const { c } = r;
  if (c.columna === "wip") return { ok: false, error: "Esta tarjeta todavía la trabaja Creativo o Producción." };
  if (!puedeMoverDiseno(c.columna, hacia, c.manda, c.asignado)) {
    if (c.columna === hacia) return { ok: false, error: YA_CAMBIO };
    return c.asignado ? { ok: false, error: "Sólo el Lead de Diseño regresa una tarjeta." } : { ok: false, error: "No puedes mover esta tarjeta." };
  }

  const db = supabaseAdmin();
  // Condicional sobre lo que leímos: si otra persona la movió en medio, no se pisa; y la idea
  // debe seguir lista para Diseño (Greenlit y, si es video Real, ya enviada por Producción).
  let q = db
    .from("ideas")
    .update({ diseno_etapa: etapaDeColumna(hacia), diseno_etapa_at: new Date().toISOString(), diseno_etapa_por: c.memberId })
    .eq("id", c.ideaId)
    .eq("status", "delivered")
    .is("deleted_at", null);
  q = c.etapa === null ? q.is("diseno_etapa", null) : q.eq("diseno_etapa", c.etapa);
  if (c.realVideo) q = q.eq("produccion_etapa", "handover");
  const { data, error } = await q.select("id");
  if (error) return { ok: false, error: `No se pudo mover: ${error.message}` };
  if (!data?.length) return { ok: false, error: YA_CAMBIO };

  // Avisos de Pedro: col. 4 → Diseño de la tarea; col. 5 → admins y Admin Jr.
  let aviso: AvisoDiseno | undefined;
  const para = avisoAlLlegar(c.columna, hacia);
  if (para) {
    const quien = c.memberName ?? "Alguien";
    const cliente = c.clienteNombre ? ` de ${c.clienteNombre}` : "";
    aviso = await avisarDiseno(db, {
      para,
      ideaId: c.ideaId,
      actorMember: c.memberId,
      actorPerfil: c.perfilId,
      titulo: `${c.nombre} pasó a ${nombreColumna(hacia)}`,
      cuerpo:
        para === "diseno"
          ? `${quien} la movió en el tablero de Diseño${cliente}: ya se pueden hacer las adaptaciones.`
          : `${quien} la movió en el tablero de Diseño${cliente}: está lista para subirse a Hub.`,
      url: c.clienteSlug ? `/${c.clienteSlug}/tareas/${c.ideaId}` : "/mi-trabajo",
    });
  }
  refrescar(c.clienteSlug);
  return { ok: true, aviso };
}

/** El Lead de Diseño (o admin/master) elige quién lleva la tarjeta. También en WiP (Pedro: «the
 *  only thing they can do is assign the design specialist»). */
export async function asignarDiseno(ideaId: string, leadId: string | null, especialistaIds: string[]): Promise<ResultadoDiseno> {
  const r = await contextoDiseno(ideaId);
  if (!r.ok) return r;
  const { c } = r;
  if (!c.manda) return { ok: false, error: "Sólo el Lead de Diseño asigna." };
  if (!Array.isArray(especialistaIds) || especialistaIds.length > 20) return { ok: false, error: "Lista no válida." };
  const esUuid = (x: unknown) => typeof x === "string" && /^[0-9a-f-]{36}$/i.test(x);
  if ((leadId !== null && !esUuid(leadId)) || !especialistaIds.every(esUuid)) return { ok: false, error: "Persona no válida." };

  const db = supabaseAdmin();
  // Sólo se revisa a quien ENTRA o cambia de papel: quien ya estaba puede quedarse o salir
  // aunque hoy no califique, o la tarjeta quedaría congelada (mismo criterio que Producción).
  const { data: actuales } = await db.from("asignaciones_diseno").select("member_id, es_lead").eq("idea_id", c.ideaId);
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
      if (!m || !puedeSerLeadDiseno(m)) return { ok: false, error: "Esa persona no puede ser Lead de Diseño." };
    }
    for (const id of espNuevos) {
      const m = porId.get(id);
      if (!m || !puedeSerEspecialistaDiseno(m)) return { ok: false, error: "Alguien de la lista no es especialista de Diseño." };
    }
  }

  const { error } = await db.rpc("rpc_set_asignados_diseno", {
    p_idea_id: c.ideaId,
    p_lead_id: leadId,
    p_especialista_ids: especialistaIds.filter((x) => x !== leadId),
    p_actor_member: c.memberId,
  });
  if (error) return { ok: false, error: `No se pudo asignar: ${error.message}` };
  refrescar(c.clienteSlug);
  return { ok: true };
}
