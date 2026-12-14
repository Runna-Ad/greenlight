import "server-only";
import type { supabaseAdmin } from "./supabase-admin";
import { avisarDiseno, type AvisoDiseno } from "./aviso-diseno";
import { COLUMNAS_DISENO, avisoAlLlegar, etapaDeColumna, type ColumnaDiseno, type EtapaDiseno } from "./diseno";

// EL movimiento de una tarjeta en el Tablero de Diseño (0119), con su aviso. Una sola
// implementación para «Mover a»/arrastrar (diseno-actions.ts, con la puerta de la persona) y para
// Frame.io (frameio-sync.ts, paso 6, sin persona): mismo update condicional, mismas reglas de
// cuándo está lista para Diseño, mismos avisos de Slack.

type Db = ReturnType<typeof supabaseAdmin>;

export type ResultadoDiseno = { ok: true; aviso?: AvisoDiseno } | { ok: false; error: string };

export const YA_CAMBIO_DISENO = "La tarjeta ya cambió de columna. Recarga el tablero.";

const nombreColumna = (c: ColumnaDiseno) => COLUMNAS_DISENO.find((x) => x.id === c)?.label ?? c;

export type Movimiento = {
  ideaId: string;
  /** Columna y etapa que se leyeron: si otra persona la movió en medio, no se pisa. */
  desde: ColumnaDiseno;
  etapa: EtapaDiseno | null;
  hacia: Exclude<ColumnaDiseno, "wip">;
  realVideo: boolean;
  nombre: string;
  clienteSlug: string | null;
  clienteNombre: string | null;
  actorMember: string | null;
  actorPerfil: string | null;
  /** Quién lo movió, para el aviso: el nombre de la persona o «Frame.io». */
  quien: string;
  /** Dónde lo movió (para el texto del aviso). */
  donde: string;
};

export async function aplicarMovimientoDiseno(db: Db, m: Movimiento): Promise<ResultadoDiseno> {
  // Condicional sobre lo que leímos, y la idea debe seguir lista para Diseño (Greenlit y, si es
  // video Real, ya enviada por Producción).
  let q = db
    .from("ideas")
    .update({ diseno_etapa: etapaDeColumna(m.hacia), diseno_etapa_at: new Date().toISOString(), diseno_etapa_por: m.actorMember })
    .eq("id", m.ideaId)
    .eq("status", "delivered")
    .is("deleted_at", null);
  q = m.etapa === null ? q.is("diseno_etapa", null) : q.eq("diseno_etapa", m.etapa);
  if (m.realVideo) q = q.eq("produccion_etapa", "handover");
  const { data, error } = await q.select("id");
  if (error) return { ok: false, error: `No se pudo mover: ${error.message}` };
  if (!data?.length) return { ok: false, error: YA_CAMBIO_DISENO };

  // Avisos de Pedro: col. 4 → Diseño de la tarea; col. 5 → admins y Admin Jr.
  let aviso: AvisoDiseno | undefined;
  const para = avisoAlLlegar(m.desde, m.hacia);
  if (para) {
    const cliente = m.clienteNombre ? ` de ${m.clienteNombre}` : "";
    aviso = await avisarDiseno(db, {
      para,
      ideaId: m.ideaId,
      actorMember: m.actorMember,
      actorPerfil: m.actorPerfil,
      titulo: `${m.nombre} pasó a ${nombreColumna(m.hacia)}`,
      cuerpo:
        para === "diseno"
          ? `${m.quien} la movió ${m.donde}${cliente}: ya se pueden hacer las adaptaciones.`
          : `${m.quien} la movió ${m.donde}${cliente}: está lista para subirse a Hub.`,
      url: m.clienteSlug ? `/${m.clienteSlug}/tareas/${m.ideaId}` : "/mi-trabajo",
    });
  }
  return { ok: true, aviso };
}
