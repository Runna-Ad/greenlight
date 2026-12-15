// La cola del autoguardado de un campo: UN guardado a la vez (equipo, 2026-12-15).
//
// El servidor hace compare-and-set contra el valor que la persona vio por última vez
// (`base`). Si un segundo guardado salía mientras el primero seguía en camino, mandaba
// la base de ANTES del primero; la base de datos ya tenía el primero → conflicto falso
// con tu propio texto («Alguien más cambió este campo… Ahora dice: Per»). Aquí el que
// llega mientras otro vuela espera y sale con la base ya actualizada; si llegan varios,
// sólo cuenta el último. Lógica pura (sin React) para probarla con un servidor lento.

export type ResultadoCola =
  | { ok: true }
  | { ok: false; conflicto: true; valorActual: string | null }
  | { ok: false; conflicto?: false; error: string };

export type EventosCola = {
  guardando: () => void;
  guardado: () => void;
  fallo: (res: Exclude<ResultadoCola, { ok: true }>) => void;
};

/** Igual que el servidor (guardarCampo): sólo espacios = vacío. */
export const normalizaCampo = (v: string): string | null => (v.trim() ? v : null);

export function colaDeGuardado(
  baseInicial: string | null,
  guardar: (anterior: string | null, nuevo: string | null) => Promise<ResultadoCola>,
  ev: EventosCola,
) {
  let base = baseInicial;
  let enVuelo = false;
  let siguiente: string | null = null;

  const persistir = async (v: string): Promise<void> => {
    if (enVuelo) {
      siguiente = v;
      return;
    }
    const nuevo = normalizaCampo(v);
    if ((base ?? "") === (nuevo ?? "")) return;
    enVuelo = true;
    ev.guardando();
    let res: ResultadoCola;
    try {
      res = await guardar(base, nuevo);
    } catch {
      res = { ok: false, error: "No se pudo guardar." };
    } finally {
      enVuelo = false;
    }
    if (res.ok) {
      base = nuevo;
      const sig = siguiente;
      siguiente = null;
      if (sig !== null) return persistir(sig);
      ev.guardado();
      return;
    }
    siguiente = null; // con conflicto o error, decide la persona
    ev.fallo(res);
  };

  return {
    persistir,
    /** La base contra la que compara el servidor (lo último que esta pantalla guardó o aceptó). */
    getBase: () => base,
    setBase: (v: string | null) => {
      base = v;
    },
  };
}
