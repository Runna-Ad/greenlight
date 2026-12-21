// Negrita y RESALTADO en el copy (C5, equipo 2026-12-20: `==así==` resalta para el equipo; el
// cliente nunca lo ve, sólo la negrita) — lógica pura (sin React, sin imports de servidor ni alias
// `@/`) para probarse con el harness de node y para poder importarse desde el
// bundle del cliente sin arrastrar dependencias pesadas.
//
// El copy del guión puede traer marcadores markdown `**negrita**` (vienen
// LITERALES en el texto pegado del deck — no es formato rico de Google Docs).
// `limpiarPegado` (guion.ts) ya NO los borra: los conserva dentro del campo, y
// aquí los convertimos en runs para pintarlos en <strong> en las vistas de
// lectura/cliente. Las cajas de edición (textarea) muestran los `**` tal cual —
// un textarea no puede pintar media-línea en negrita.

/** Un tramo de texto: `fuerte` = iba entre `**…**` (negrita); `resaltado` = entre `==…==`. */
export type RunNegrita = { texto: string; fuerte: boolean; resaltado?: boolean };

// Pares `**…**` en UNA línea (`.` no cruza saltos, así una negrita no atraviesa
// renglones — como en markdown). Lazy (`.+?`) para que `**a** **b**` sean dos
// runs, no uno. Un `*` SUELTO (p. ej. "CASHBACK*") no forma par y sobrevive como
// texto normal.
const NEGRITA_RE = /\*\*(.+?)\*\*/g;

/**
 * Parte un texto en runs según sus pares `**…**` y `==…==` (cada tramo con sus dos marcas).
 * Reconstruir con `runs.map(r => r.texto).join("")` da el texto sin marcadores. Nunca pierde
 * contenido: un `*` o un `=` sin par queda como texto normal.
 */
export function partirNegrita(texto: string): RunNegrita[] {
  const { texto: limpio, negritas, resaltados } = desmarcarNegrita(texto ?? "");
  const cortes = new Set<number>([0, limpio.length]);
  for (const r of [...negritas, ...resaltados]) { cortes.add(r.start); cortes.add(r.end); }
  const orden = [...cortes].sort((x, y) => x - y);
  const dentro = (rs: RangoNegrita[], i: number) => rs.some((r) => r.start <= i && i < r.end);
  const runs: RunNegrita[] = [];
  for (let k = 0; k + 1 < orden.length; k++) {
    const [a, b] = [orden[k], orden[k + 1]];
    if (b <= a) continue;
    const fuerte = dentro(negritas, a), resaltado = dentro(resaltados, a);
    const ult = runs[runs.length - 1];
    if (ult && ult.fuerte === fuerte && !!ult.resaltado === resaltado) ult.texto += limpio.slice(a, b);
    else runs.push({ texto: limpio.slice(a, b), fuerte, ...(resaltado ? { resaltado } : {}) });
  }
  return runs;
}

/**
 * Quita los marcadores `**` y `==` (deja un `*` o `=` suelto intacto). Se usa ANTES de mandar
 * copy a H.Ü.E (ortografía / validador / reglas de marca): la IA debe ver el copy limpio.
 */
export const sinNegrita = (s: string | null | undefined): string => desmarcarNegrita(s ?? "").texto;

/** Lo mismo con su nombre de hoy: el texto sin ninguna marca. */
export const sinMarcas = sinNegrita;

/**
 * Lo que recibe el CLIENTE: conserva la negrita y quita el resaltado (es sólo del equipo). Se
 * aplica en el SERVIDOR antes de mandar el texto al portal: el `==` nunca viaja a su navegador.
 */
export function sinResaltado(s: string | null | undefined): string {
  const t = s ?? "";
  if (!t.includes("==")) return t;
  return partirNegrita(t).map((r) => (r.fuerte ? `**${r.texto}**` : r.texto)).join("");
}

/** Un rango [start, end) —en coordenadas del texto LIMPIO— que iba en negrita. */
export type RangoNegrita = { start: number; end: number };

// Un par de una sola línea (`.` no cruza saltos), el más cercano primero. `\1` cierra con el
// mismo signo que abrió: `**a == b**` es una negrita con un `==` suelto adentro.
const PAR_RE = /(\*\*|==)(.+?)\1/g;

/**
 * Quita los marcadores `**` y `==` y devuelve el texto LIMPIO + los rangos en negrita y los
 * resaltados, EN COORDENADAS DEL TEXTO LIMPIO. Para superficies que anclan por offset (las
 * correcciones de CampoLectura): el DOM muestra el texto sin signos y cada marca se aplica POR
 * RANGO. Una marca puede ir dentro de la otra (`**==así==**`), un nivel.
 */
export function desmarcarNegrita(
  texto: string,
  permitidos: readonly string[] = ["**", "=="],
): { texto: string; negritas: RangoNegrita[]; resaltados: RangoNegrita[] } {
  const s = texto ?? "";
  let out = "";
  let last = 0;
  const negritas: RangoNegrita[] = [];
  const resaltados: RangoNegrita[] = [];
  const re = new RegExp(PAR_RE.source, "g");
  let m: RegExpExecArray | null;
  while ((m = re.exec(s)) !== null) {
    if (!permitidos.includes(m[1])) { re.lastIndex = m.index + 1; continue; }
    out += s.slice(last, m.index); // texto normal antes del par
    const start = out.length;
    const dentro = desmarcarNegrita(m[2], permitidos.filter((x) => x !== m![1]));
    for (const r of dentro.negritas) negritas.push({ start: start + r.start, end: start + r.end });
    for (const r of dentro.resaltados) resaltados.push({ start: start + r.start, end: start + r.end });
    out += dentro.texto;
    (m[1] === "**" ? negritas : resaltados).push({ start, end: out.length });
    last = m.index + m[0].length;
  }
  out += s.slice(last);
  const orden = (rs: RangoNegrita[]) => unirRangos(rs, []);
  return { texto: out, negritas: orden(negritas), resaltados: orden(resaltados) };
}

export type SignoMarca = "**" | "==";

/**
 * Los botones «Negrita» y «Resaltar» de una caja de texto: pone (o quita) el signo alrededor de
 * lo elegido. Sin espacios en las orillas (`** hola**` no sería negrita); varios renglones van
 * cada uno con su par. Si lo elegido ya estaba marcado con ese signo, lo quita. Devuelve el texto
 * nuevo y la selección para dejarla sobre el mismo texto.
 */
export function alternarSigno(
  valor: string,
  inicio: number,
  fin: number,
  signo: SignoMarca,
): { valor: string; inicio: number; fin: number } | null {
  let a = Math.max(0, Math.min(inicio, fin, valor.length));
  let b = Math.min(valor.length, Math.max(inicio, fin));
  while (a < b && /\s/.test(valor[a])) a++;
  while (b > a && /\s/.test(valor[b - 1])) b--;
  if (b <= a) return null;
  const n = signo.length;
  // Ya marcado por fuera (`**|hola|**`) o por dentro (`|**hola**|`): se quita.
  if (valor.slice(a - n, a) === signo && valor.slice(b, b + n) === signo && a - n >= 0) {
    return { valor: valor.slice(0, a - n) + valor.slice(a, b) + valor.slice(b + n), inicio: a - n, fin: b - n };
  }
  const elegido = valor.slice(a, b);
  if (elegido.length > 2 * n && elegido.startsWith(signo) && elegido.endsWith(signo) && !elegido.includes("\n")) {
    const sin = elegido.slice(n, -n);
    return { valor: valor.slice(0, a) + sin + valor.slice(b), inicio: a, fin: a + sin.length };
  }
  const marcado = elegido
    .split("\n")
    .map((l) => {
      const t = l.trim();
      if (!t) return l;
      const ini = l.indexOf(t);
      return l.slice(0, ini) + signo + t + signo + l.slice(ini + t.length);
    })
    .join("\n");
  return { valor: valor.slice(0, a) + marcado + valor.slice(b), inicio: a, fin: a + marcado.length };
}

/**
 * Une dos listas de rangos de negrita (en el MISMO espacio de coordenadas) en una
 * sola lista ORDENADA y SIN TRASLAPE — el contrato que espera `pintarNegrita`.
 * Coalesce rangos que se tocan o se solapan. Se usa para sumar la negrita del
 * LOCUTOR del diálogo ("(Actriz 1)") a la negrita de marca (`**…**`) sin que un par
 * se parta ni un rango quede desordenado.
 */
export function unirRangos(a: RangoNegrita[], b: RangoNegrita[]): RangoNegrita[] {
  const todos = [...a, ...b].filter((r) => r.end > r.start).sort((x, y) => x.start - y.start);
  const out: RangoNegrita[] = [];
  for (const r of todos) {
    const ult = out[out.length - 1];
    if (ult && r.start <= ult.end) ult.end = Math.max(ult.end, r.end); // solapa/toca → funde
    else out.push({ ...r });
  }
  return out;
}
