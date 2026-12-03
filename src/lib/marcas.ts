// Palabras marcadas dentro de un texto del plan de rodaje: negrita (`**así**`, igual que el guion de
// Creativo) y resaltado (`==así==`). Lógica pura, sin React: la usan el editor, el PDF y test-lib.
// El texto se guarda CON sus signos; en pantalla y en el PDF se pinta sin ellos.

export type Marca = "negrita" | "resaltado";
/** [start, end) en letras del texto SIN signos. */
export type Rango = { start: number; end: number };
export type Tramo = { texto: string; on: boolean };

const SIGNO: Record<Marca, string> = { negrita: "**", resaltado: "==" };
// Un par no cruza renglones (`.` no pasa un salto), como en `negrita.ts`.
const PAR: Record<Marca, RegExp> = { negrita: /\*\*(.+?)\*\*/g, resaltado: /==(.+?)==/g };

/** El texto sin signos y qué partes iban marcadas. */
export function leerMarcas(s: string | null | undefined, marca: Marca): { texto: string; rangos: Rango[] } {
  const crudo = s ?? "";
  const re = new RegExp(PAR[marca]);
  let texto = "";
  let ultimo = 0;
  const rangos: Rango[] = [];
  let m: RegExpExecArray | null;
  while ((m = re.exec(crudo)) !== null) {
    texto += crudo.slice(ultimo, m.index);
    rangos.push({ start: texto.length, end: texto.length + m[1].length });
    texto += m[1];
    ultimo = m.index + m[0].length;
  }
  return { texto: texto + crudo.slice(ultimo), rangos };
}

/** Ordenados, dentro del texto, sin vacíos y sin encimarse (dos que se tocan son uno). */
export function ordenarRangos(rangos: Rango[], largo: number): Rango[] {
  const limpios = rangos
    .map((r) => ({ start: Math.max(0, Math.min(r.start, largo)), end: Math.max(0, Math.min(r.end, largo)) }))
    .filter((r) => r.end > r.start)
    .sort((a, b) => a.start - b.start);
  const out: Rango[] = [];
  for (const r of limpios) {
    const u = out[out.length - 1];
    if (u && r.start <= u.end) u.end = Math.max(u.end, r.end);
    else out.push({ ...r });
  }
  return out;
}

/** El texto en tramos marcado / sin marcar, en orden. */
export function tramosDe(texto: string, rangos: Rango[]): Tramo[] {
  const out: Tramo[] = [];
  let i = 0;
  for (const r of ordenarRangos(rangos, texto.length)) {
    if (r.start > i) out.push({ texto: texto.slice(i, r.start), on: false });
    out.push({ texto: texto.slice(r.start, r.end), on: true });
    i = r.end;
  }
  if (i < texto.length) out.push({ texto: texto.slice(i), on: false });
  return out;
}

/** El texto con sus signos, listo para guardar. Una marca de varios renglones se escribe renglón por renglón. */
export function ponerMarcas(texto: string, rangos: Rango[], marca: Marca): string {
  const signo = SIGNO[marca];
  return tramosDe(texto, rangos)
    .map((t) =>
      t.on
        ? t.texto
            .split("\n")
            .map((l) => (l ? `${signo}${l}${signo}` : l))
            .join("\n")
        : t.texto,
    )
    .join("");
}

/** El botón: si TODO lo elegido ya estaba marcado, lo desmarca; si no, lo marca entero. */
export function alternarRango(rangos: Rango[], start: number, end: number, largo: number): Rango[] {
  const a = Math.max(0, Math.min(start, end));
  const b = Math.min(largo, Math.max(start, end));
  const actuales = ordenarRangos(rangos, largo);
  if (b <= a) return actuales;
  if (actuales.some((r) => r.start <= a && r.end >= b)) {
    return ordenarRangos(
      actuales.flatMap((r) => (r.end <= a || r.start >= b ? [r] : [{ start: r.start, end: Math.max(r.start, a) }, { start: Math.min(r.end, b), end: r.end }])),
      largo,
    );
  }
  return ordenarRangos([...actuales, { start: a, end: b }], largo);
}

/** Se cambió [a, b) por un texto de `largo` letras (pegar): los rangos se recorren. Lo pegado DENTRO
 *  de una marca queda marcado; lo demás entra sin marca. */
export function recorrerRangos(rangos: Rango[], a: number, b: number, largo: number): Rango[] {
  const d = largo - (b - a);
  return rangos
    .map((r) => {
      if (r.end <= a) return r;
      if (r.start >= b) return { start: r.start + d, end: r.end + d };
      if (r.start < a && r.end > b) return { start: r.start, end: r.end + d };
      if (r.start < a) return { start: r.start, end: a };
      if (r.end > b) return { start: a + largo, end: r.end + d };
      return { start: 0, end: 0 };
    })
    .filter((r) => r.end > r.start);
}

/** Quita los signos (para contar o comparar el texto a secas). */
export const sinMarcas = (s: string | null | undefined, marca: Marca): string => leerMarcas(s, marca).texto;
