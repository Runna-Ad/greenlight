import "server-only";
import { after } from "next/server";
import type { supabaseAdmin } from "./supabase-admin";
import { despacharAvisos } from "./notif-dispatch";

// Aviso a admins y master cuando se borra algo que el cliente ya tenía en su portal (Pedro
// 2026-12-04): una tarea («Borrar tarea») o un brief entero («Borrar brief»). UN solo lugar para
// las dos, así nunca avisan distinto.

/** `fallo`: el borrado quedó pero nadie se enteró; la UI lo enseña como advertencia, no como éxito. */
export type AvisoBorrado = { texto: string; fallo: boolean };

export const TIPO_AVISO_BORRADO = "tarea_borrada_con_cliente";

/**
 * Campana + Slack a cada admin y master activo, menos quien borró (por miembro y por perfil: un
 * master puede no tener miembro). El borrado ya quedó: si el aviso falla, se dice y no se deshace
 * nada; un aviso a medias (campana sin Slack) se quita entero. La liga va a la Papelera.
 */
export async function avisarAdminsDeBorrado(
  db: ReturnType<typeof supabaseAdmin>,
  a: {
    actorMember: string | null;
    actorPerfil: string | null;
    entityType: "idea" | "brief";
    entityId: string;
    titulo: string;
    cuerpo: string;
    /** Lo que ya pasó, para el mensaje a quien borró: «La tarea se borró». */
    hecho: string;
  },
): Promise<AvisoBorrado> {
  let ids: string[] = [];
  try {
    let q = db.from("track_members").select("id, profile_id").eq("active", true).in("role", ["admin", "master"]).not("profile_id", "is", null);
    if (a.actorMember) q = q.neq("id", a.actorMember);
    if (a.actorPerfil) q = q.neq("profile_id", a.actorPerfil);
    const { data: gente, error } = await q;
    if (error) throw new Error(error.message);
    const destinos = (gente ?? []) as { id: string; profile_id: string }[];
    if (!destinos.length) return { texto: `${a.hecho}. No hay otro admin a quien avisar.`, fallo: false };
    const { data: notifs, error: e1 } = await db
      .from("notifications")
      .insert(
        destinos.map((p) => ({
          recipient_id: p.profile_id,
          // Con su miembro: el aviso es para ESA persona y Slack no lo filtra por tipo.
          recipient_member_id: p.id,
          type: TIPO_AVISO_BORRADO,
          entity_type: a.entityType,
          entity_id: a.entityId,
          title: a.titulo.slice(0, 300),
          body: a.cuerpo.slice(0, 2000),
          url: "/admin?tab=papelera",
        })),
      )
      .select("id");
    if (e1) throw new Error(e1.message);
    ids = ((notifs ?? []) as { id: string }[]).map((n) => n.id);
    const { error: e2 } = await db.from("notification_deliveries").insert(
      ids.flatMap((id) => [
        { notification_id: id, channel: "in_app", status: "sent", sent_at: new Date().toISOString() },
        { notification_id: id, channel: "slack", status: "pending", sent_at: null },
      ]),
    );
    if (e2) throw new Error(e2.message);
    after(() => despacharAvisos());
    return { texto: `${a.hecho} y se avisó a ${ids.length === 1 ? "1 admin" : `${ids.length} admins`} por Slack.`, fallo: false };
  } catch (e) {
    console.error("[aviso-borrado]", a.entityType, a.entityId, e instanceof Error ? e.message : e);
    if (ids.length) {
      const { error: e3 } = await db.from("notifications").delete().in("id", ids);
      if (e3) console.error("[aviso-borrado] quitar aviso a medias:", e3.message);
    }
    return { texto: `${a.hecho}, pero no se pudo avisar a los admins. Avísales tú.`, fallo: true };
  }
}
