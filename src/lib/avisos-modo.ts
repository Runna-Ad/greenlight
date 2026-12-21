// Cómo quiere cada persona del cliente que le avisemos (F5, equipo 2026-12-20). Reglas puras:
// las usan la acción del menú «Mis avisos», su pop up y test-lib.
//
// Por canal (correo y Slack), una de tres:
//   · "apagado"  → el interruptor de la persona (profiles.notify_email / notify_slack) en false.
//                  Apaga todo ese canal, también las respuestas del equipo a sus cambios.
//   · "pieza"    → un aviso por cada pieza que le mandamos (como siempre).
//   · "paquete"  → un solo aviso cuando el paquete completo ya está en su portal (0132).
// La campana del portal no cambia: avisa cada pieza a todos.

export const MODOS_AVISO = [
  { key: "pieza", label: "Cada pieza", hint: "Un aviso por cada pieza que te mandamos." },
  { key: "paquete", label: "Paquete completo", hint: "Un solo aviso cuando todas las piezas del paquete están en tu portal." },
  { key: "apagado", label: "Apagado", hint: "No te escribimos por aquí. Lo ves en tu portal." },
] as const;

export type ModoAviso = (typeof MODOS_AVISO)[number]["key"];
export type CanalAviso = "email" | "slack";
export type MisAvisos = Record<CanalAviso, ModoAviso>;

export const EVENTO_PIEZA = "ready_for_review";
export const EVENTO_PAQUETE = "paquete_para_revisar";

export const esModoAviso = (v: unknown): v is ModoAviso => MODOS_AVISO.some((m) => m.key === v);

/** Lo guardado de un canal → su modo. Sin fila de preferencia, cada pieza avisa (como siempre). */
export function modoDe(encendido: boolean, pieza: boolean | undefined, paquete: boolean | undefined): ModoAviso {
  if (!encendido) return "apagado";
  if (paquete) return "paquete";
  if (pieza === false) return "apagado";
  return "pieza";
}

/** Lo guardado hoy en las dos filas (para no tocar las de un canal que se apaga). */
export type PrefsAviso = { pieza?: { email: boolean; slack: boolean }; paquete?: { email: boolean; slack: boolean } };

/**
 * Lo que se guarda para los dos canales a la vez: el interruptor de cada uno y las dos filas de
 * preferencia. Un canal «apagado» sólo baja su interruptor y deja sus filas como estaban: si un
 * admin lo vuelve a encender en Admin › Notificaciones, regresa a lo que la persona tenía.
 */
export function filasDeModos(m: MisAvisos, antes: PrefsAviso = {}): {
  perfil: { notify_email: boolean; notify_slack: boolean };
  prefs: { event_type: string; email: boolean; slack: boolean }[];
} {
  return {
    perfil: { notify_email: m.email !== "apagado", notify_slack: m.slack !== "apagado" },
    prefs: [
      {
        event_type: EVENTO_PIEZA,
        email: m.email === "apagado" ? antes.pieza?.email ?? true : m.email === "pieza",
        slack: m.slack === "apagado" ? antes.pieza?.slack ?? true : m.slack === "pieza",
      },
      {
        event_type: EVENTO_PAQUETE,
        email: m.email === "apagado" ? antes.paquete?.email ?? false : m.email === "paquete",
        slack: m.slack === "apagado" ? antes.paquete?.slack ?? false : m.slack === "paquete",
      },
    ],
  };
}
