import "server-only";
import { after } from "next/server";
import type { supabaseAdmin } from "./supabase-admin";
import { despacharAvisos } from "./notif-dispatch";

// Avisos del Tablero de Diseño (0119, Pedro 2026-12-11):
//   - «Greenlit for adaptations» → el Lead de Diseño y los especialistas de Diseño de la tarea
//     (si la tarea no tiene Lead de Diseño, los leads de la rama Diseño).
//   - «Ready for Hub» → admins, master y Admin Jr.
// Campana + Slack, como aviso-borrado.ts. La tarjeta ya se movió: si el aviso falla, se dice y no
// se deshace nada; un aviso a medias (campana sin Slack) se quita entero.

export type AvisoDiseno = { texto: string; fallo: boolean };

export const TIPO_DISENO_ADAPTACIONES = "diseno_adaptaciones";
export const TIPO_DISENO_HUB = "diseno_listo_hub";

type Db = ReturnType<typeof supabaseAdmin>;
type Destino = { id: string; profile_id: string };

async function destinosDe(db: Db, a: { para: "diseno" | "admins"; ideaId: string; actorMember: string | null }): Promise<Destino[]> {
  if (a.para === "admins") {
    const { data, error } = await db
      .from("track_members")
      .select("id, profile_id")
      .eq("active", true)
      .in("role", ["admin", "master", "admin_jr"])
      .not("profile_id", "is", null);
    if (error) throw new Error(error.message);
    return (data ?? []) as Destino[];
  }
  const { data: asig, error } = await db
    .from("asignaciones_diseno")
    .select("member_id, es_lead, track_members!member_id(id, profile_id, active)")
    .eq("idea_id", a.ideaId);
  if (error) throw new Error(error.message);
  type Fila = { es_lead: boolean; track_members: { id: string; profile_id: string | null; active: boolean } | { id: string; profile_id: string | null; active: boolean }[] | null };
  const filas = (asig ?? []) as Fila[];
  const personas = filas
    .map((f) => ({ lead: f.es_lead, m: Array.isArray(f.track_members) ? f.track_members[0] : f.track_members }))
    .filter((x) => x.m?.active && x.m.profile_id)
    .map((x) => ({ lead: x.lead, d: { id: x.m!.id, profile_id: x.m!.profile_id! } }));
  const salida = personas.map((p) => p.d);
  // Sin Lead de Diseño en la tarea: el aviso va a los leads de la rama, para que alguien lo vea.
  if (!personas.some((p) => p.lead)) {
    const { data: leads, error: e2 } = await db
      .from("track_members")
      .select("id, profile_id")
      .eq("active", true)
      .eq("role", "lead")
      .eq("rama", "diseno")
      .not("profile_id", "is", null);
    if (e2) throw new Error(e2.message);
    salida.push(...((leads ?? []) as Destino[]));
  }
  return salida;
}

export async function avisarDiseno(
  db: Db,
  a: {
    para: "diseno" | "admins";
    ideaId: string;
    actorMember: string | null;
    actorPerfil: string | null;
    titulo: string;
    cuerpo: string;
    url: string;
  },
): Promise<AvisoDiseno> {
  const quien = a.para === "admins" ? "los admins" : "Diseño";
  let ids: string[] = [];
  try {
    const vistos = new Set<string>();
    const destinos = (await destinosDe(db, a)).filter((d) => {
      if (d.id === a.actorMember || d.profile_id === a.actorPerfil || vistos.has(d.id)) return false;
      vistos.add(d.id);
      return true;
    });
    if (!destinos.length) return { texto: `No hay a quién avisar en ${quien}.`, fallo: false };
    const { data: notifs, error: e1 } = await db
      .from("notifications")
      .insert(
        destinos.map((p) => ({
          recipient_id: p.profile_id,
          // Con su miembro: el aviso es para ESA persona y Slack no lo filtra por tipo.
          recipient_member_id: p.id,
          type: a.para === "admins" ? TIPO_DISENO_HUB : TIPO_DISENO_ADAPTACIONES,
          entity_type: "idea",
          entity_id: a.ideaId,
          title: a.titulo.slice(0, 300),
          body: a.cuerpo.slice(0, 2000),
          url: a.url,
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
    return { texto: `Se avisó por Slack a ${ids.length === 1 ? "1 persona" : `${ids.length} personas`} de ${quien}.`, fallo: false };
  } catch (e) {
    console.error("[aviso-diseno]", a.para, a.ideaId, e instanceof Error ? e.message : e);
    if (ids.length) {
      const { error: e3 } = await db.from("notifications").delete().in("id", ids);
      if (e3) console.error("[aviso-diseno] quitar aviso a medias:", e3.message);
    }
    return { texto: `La tarjeta se movió, pero no se pudo avisar a ${quien}. Avísales tú.`, fallo: true };
  }
}
