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

/**
 * Lo que recibe el CLIENTE: conserva la negrita y quita el resaltado (es sólo del equipo). Se
 * aplica en el SERVIDOR antes de mandar el texto al portal: el `==` nunca viaja a su navegador.
 */
export function sinResaltado(s: string | null | undefined): string {
  const t = s ?? "";
  if (!t.includes("==")) return t;
  const out = partirNegrita(t).map((r) => (r.fuerte ? `**${r.texto}**` : r.texto)).join("");
  // Red de seguridad: si al volver a leerlo el texto limpio cambia (signos que se cruzaban, algo
  // que los botones no dejan hacer pero sí se puede teclear), al cliente va el texto sin ninguna
  // marca, limpiado hasta que ya no quede ninguna que leer. Nunca un resaltado.
  if (sinNegrita(out) === sinNegrita(t) && !desmarcarNegrita(out).resaltados.length) return out;
  let limpio = sinNegrita(t);
  for (let i = 0; i < 5 && sinNegrita(limpio) !== limpio; i++) limpio = sinNegrita(limpio);
  return limpio;
}

/** Un rango [start, end) —en coordenadas del texto LIMPIO— que iba en negrita. */
export type RangoNegrita = { start: number; end: number };

// Un par de una sola línea (`.` no cruza saltos), el más cercano primero. La negrita es la de
// siempre. El resaltado pide palabras completas y sin espacios en la orilla, para que un `==` del
// texto normal no cuente: «a == b == c», una liga «?t=AbC==&u=XyZ==» o «===» quedan como están.
const PAR_RE = /(\*\*)(.+?)\*\*|(?<![=\p{L}\p{N}])(==)(?=[^\s=])(.+?)(?<=[^\s=])==(?![=\p{L}\p{N}])/gu;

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
  const re = new RegExp(PAR_RE.source, "gu");
  let m: RegExpExecArray | null;
  while ((m = re.exec(s)) !== null) {
    const signo = m[1] ?? m[3];
    const contenido = m[2] ?? m[4];
    if (!permitidos.includes(signo)) { re.lastIndex = m.index + 1; continue; }
    out += s.slice(last, m.index); // texto normal antes del par
    const start = out.length;
    const dentro = desmarcarNegrita(contenido, permitidos.filter((x) => x !== signo));
    for (const r of dentro.negritas) negritas.push({ start: start + r.start, end: start + r.end });
    for (const r of dentro.resaltados) resaltados.push({ start: start + r.start, end: start + r.end });
    out += dentro.texto;
    (signo === "**" ? negritas : resaltados).push({ start, end: out.length });
    last = m.index + m[0].length;
  }
  out += s.slice(last);
  const orden = (rs: RangoNegrita[]) => unirRangos(rs, []);
  return { texto: out, negritas: orden(negritas), resaltados: orden(resaltados) };
}

export type SignoMarca = "**" | "==";

/** Qué contestan los botones: el texto nuevo y lo elegido, o por qué no se pudo. */
export type ResultadoSigno =
  | { valor: string; inicio: number; fin: number }
  | { error: "vacio" | "cruza" };

/**
 * Los botones «Negrita» y «Resaltar» de una caja de texto: pone (o quita) el signo alrededor de
 * lo elegido. Sin espacios en las orillas (`** hola**` no sería negrita); varios renglones van
 * cada uno con su par. Si lo elegido ya estaba marcado con ese signo, lo quita.
 *
 * Candado: el texto que se lee (sin signos) no puede cambiar. Si poner el signo cruzaría otra
 * marca, cortaría una palabra a medias (el resaltado pide palabras completas) o dejaría un signo
 * suelto, contesta `cruza` y no toca nada: así nunca queda un `==` a la vista del cliente.
 */
export function alternarSigno(valor: string, inicio: number, fin: number, signo: SignoMarca): ResultadoSigno {
  let a = Math.max(0, Math.min(inicio, fin, valor.length));
  let b = Math.min(valor.length, Math.max(inicio, fin));
  while (a < b && /\s/.test(valor[a])) a++;
  while (b > a && /\s/.test(valor[b - 1])) b--;
  if (b <= a) return { error: "vacio" };
  const n = signo.length;
  const limpioAntes = sinNegrita(valor);
  const listo = (nuevo: string, i: number, f: number): ResultadoSigno =>
    sinNegrita(nuevo) === limpioAntes ? { valor: nuevo, inicio: i, fin: f } : { error: "cruza" };
  // Ya marcado por fuera (`**|hola|**`): se quita.
  if (a - n >= 0 && valor.slice(a - n, a) === signo && valor.slice(b, b + n) === signo) {
    return listo(valor.slice(0, a - n) + valor.slice(a, b) + valor.slice(b + n), a - n, b - n);
  }
  const elegido = valor.slice(a, b);
  const lineas = elegido.split("\n");
  const marcada = (l: string) => {
    const t = l.trim();
    return t.length > 2 * n && t.startsWith(signo) && t.endsWith(signo) && !t.slice(n, -n).includes(signo);
  };
  // Ya marcado por dentro (`|**hola**|`), en uno o en todos sus renglones: se quita.
  if (lineas.some((l) => l.trim()) && lineas.every((l) => !l.trim() || marcada(l))) {
    const sin = lineas.map((l) => (l.trim() ? l.replace(l.trim(), l.trim().slice(n, -n)) : l)).join("\n");
    return listo(valor.slice(0, a) + sin + valor.slice(b), a, a + sin.length);
  }
  const marcado = lineas
    .map((l) => {
      const t = l.trim();
      if (!t) return l;
      const ini = l.indexOf(t);
      return l.slice(0, ini) + signo + t + signo + l.slice(ini + t.length);
    })
    .join("\n");
  return listo(valor.slice(0, a) + marcado + valor.slice(b), a, a + marcado.length);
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

const LETRA = /[\p{L}\p{N}]/u;

/**
 * Un resaltado sólo vale en palabras completas y sin espacios en la orilla (si no, `==` no se lee
 * como marca, ver PAR_RE). Para el editor del plan, que pinta lo elegido sin signos: estira el
 * rango hasta la palabra entera y le quita los espacios de las orillas. Vacío = nada que resaltar.
 */
export function ajustarResaltado(texto: string, start: number, end: number): RangoNegrita | null {
  let a = Math.max(0, Math.min(start, end));
  let b = Math.min(texto.length, Math.max(start, end));
  while (a < b && /\s/.test(texto[a])) a++;
  while (b > a && /\s/.test(texto[b - 1])) b--;
  if (b <= a) return null;
  while (a > 0 && LETRA.test(texto[a - 1]) && LETRA.test(texto[a])) a--;
  while (b < texto.length && LETRA.test(texto[b]) && LETRA.test(texto[b - 1])) b++;
  return { start: a, end: b };
}

/**
 * Lo contrario de `desmarcarNegrita`: el texto limpio y sus rangos, de vuelta a texto con signos
 * (el editor del plan guarda así). La negrita va por fuera y el resaltado por dentro; una marca de
 * varios renglones se escribe renglón por renglón. Si algún resaltado no se podría volver a leer
 * igual, se guarda sin él (y si ni así, sin marcas): nunca un `==` suelto ni un texto distinto.
 */
export function marcarTexto(texto: string, negritas: RangoNegrita[], resaltados: RangoNegrita[]): string {
  const res = unirRangos([], resaltados.map((r) => ajustarResaltado(texto, r.start, r.end)).filter((r): r is RangoNegrita => !!r));
  const neg = unirRangos([], negritas.map((r) => ({ start: Math.max(0, r.start), end: Math.min(texto.length, r.end) })));
  const intentos: [RangoNegrita[], RangoNegrita[]][] = [[neg, res], [neg, []], [[], []]];
  for (const [n, h] of intentos) {
    const v = escribir(texto, n, h);
    const d = desmarcarNegrita(v);
    if (d.texto === texto && iguales(d.negritas, recortarRenglones(texto, n)) && iguales(d.resaltados, recortarRenglones(texto, h))) return v;
  }
  return texto;
}

function escribir(texto: string, neg: RangoNegrita[], res: RangoNegrita[]): string {
  const en = (rs: RangoNegrita[], i: number) => rs.some((r) => r.start <= i && i < r.end);
  let out = "";
  let i = 0;
  while (i < texto.length) {
    if (texto[i] === "\n") { out += "\n"; i++; continue; }
    // Un tramo en negrita (o sin ella) dentro del mismo renglón; adentro, sus resaltados.
    const fuerte = en(neg, i);
    let j = i;
    while (j < texto.length && texto[j] !== "\n" && en(neg, j) === fuerte) j++;
    let dentro = "";
    let k = i;
    while (k < j) {
      const h = en(res, k);
      let m = k;
      while (m < j && en(res, m) === h) m++;
      dentro += h ? `==${texto.slice(k, m)}==` : texto.slice(k, m);
      k = m;
    }
    out += fuerte ? `**${dentro}**` : dentro;
    i = j;
  }
  return out;
}

/** Los rangos como quedan al escribirlos renglón por renglón (sin los saltos), para comparar. */
function recortarRenglones(texto: string, rs: RangoNegrita[]): RangoNegrita[] {
  const out: RangoNegrita[] = [];
  for (const r of rs) {
    let a = r.start;
    for (let i = r.start; i <= r.end; i++) {
      if (i === r.end || texto[i] === "\n") {
        if (i > a) out.push({ start: a, end: i });
        a = i + 1;
      }
    }
  }
  return unirRangos([], out);
}

const iguales = (x: RangoNegrita[], y: RangoNegrita[]): boolean =>
  x.length === y.length && x.every((r, i) => r.start === y[i].start && r.end === y[i].end);
