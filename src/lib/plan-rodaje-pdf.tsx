import { Document, Font, Image, Link, Page, StyleSheet, Text, View, renderToBuffer } from "@react-pdf/renderer";
import { getDocumentProxy } from "unpdf";
import { NOMENCLATURA, leerMarcas, tramosDe, type Bloque, type Tramo } from "./plan-rodaje.ts";
import { partirNegrita } from "./negrita.ts";

// El plan de rodaje en PDF tamaño carta (0105). Se imprime: primero intenta una hoja (P13),
// achicando la letra hasta donde todavía se lee; si no hay forma, dos.

export type DatosPdf = {
  naming: string;
  marca: string | null;
  paquete: string | null;
  notaGuion: string | null;
  /** Las ligas de «Referencias» de la tarea, con el nombre que se ve en pantalla (C4). */
  referencias: { nombre: string; url: string }[];
  plataformas: string[];
  duracion: string;
  locacion: { nombre: string; maps_url: string | null; direccion: string | null } | null;
  /** "17/12/2026" y "11:00 am", ya escritas. */
  fecha: string | null;
  hora: string | null;
  /** Fin del llamado, ya escrito ("3:00 pm"). Sólo cuenta si hay `hora` (el inicio). */
  horaFin: string | null;
  /** La idea todavía no está Greenlit: el PDF lleva el sello «GUION EN PROGRESO». */
  enProgreso: boolean;
  talentos: { nombre: string; apellido: string; foto: Buffer | null }[];
  horizontal: boolean;
  vertical: boolean;
  notas: string;
  props: string;
  vestuario: string;
  /** Cualquier texto del plan puede traer negritas (`**así**`) y resaltados (`==así==`). */
  bloques: Pick<Bloque, "titulo" | "accion" | "dialogo" | "comentario">[];
};

// Helvetica del PDF sólo escribe el alfabeto Windows-1252 (cubre el español completo). Lo demás
// (emojis, flechas) se cambia por su equivalente o se quita: si no, saldrían signos raros.
const EQUIVALE: Record<string, string> = { "→": "->", "←": "<-", "−": "-", "‐": "-", "‑": "-", "′": "'", "″": '"', "✓": "x", "\t": " " };
const EXTRAS = "€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ";
const imprimible = (c: string): boolean => c === "\n" || (c >= " " && c <= "~") || (c >= " " && c <= "ÿ") || EXTRAS.includes(c);

export function textoPdf(s: string | null | undefined): string {
  return Array.from((s ?? "").normalize("NFC").replace(/\r\n?/g, "\n"))
    .map((c) => {
      const e = EQUIVALE[c] ?? c;
      if (Array.from(e).every(imprimible)) return e;
      return Array.from(e.normalize("NFKD").replace(/\p{M}/gu, "")).filter(imprimible).join("");
    })
    .join("");
}

// Sin guiones de sílaba (las reglas son de inglés): react-pdf los pintaría dentro de un link o un nombre.
Font.registerHyphenationCallback((w) => [w]);

/** Texto listo para una columna donde caben `n` letras: una palabra más larga (un link) baja de renglón. */
const enColumna = (s: string | null | undefined, n: number): string =>
  textoPdf(s).replace(new RegExp(`\\S{${n + 1},}`, "g"), (w) => (w.match(new RegExp(`.{1,${n}}`, "g")) ?? [w]).join("\n"));

/**
 * Igual que `enColumna`, para un texto con palabras marcadas: devuelve los tramos ya sin signos.
 * La palabra larga se parte contando sobre el texto limpio, aunque sólo una parte vaya marcada.
 */
export function tramosEnColumna(s: string | null | undefined, n: number, marca: "negrita" | "resaltado"): Tramo[] {
  // Primero las marcas y después las letras que el PDF no escribe: al revés, una marca que se
  // queda vacía («**🎬**») dejaría sus signos impresos.
  const leido = leerMarcas(s, marca);
  let texto = "";
  const rangos: { start: number; end: number }[] = [];
  for (const t of tramosDe(leido.texto, leido.rangos)) {
    const limpio = textoPdf(t.texto);
    if (t.on && limpio) rangos.push({ start: texto.length, end: texto.length + limpio.length });
    texto += limpio;
  }
  let partido = "";
  const mapa: number[] = []; // dónde quedó cada letra del texto limpio
  let corrida = 0;
  for (const c of texto) {
    if (/\s/.test(c)) corrida = 0;
    else if (corrida === n) {
      partido += "\n";
      corrida = 0;
    }
    if (!/\s/.test(c)) corrida++;
    for (let i = 0; i < c.length; i++) mapa.push(partido.length + i);
    partido += c;
  }
  mapa.push(partido.length);
  return tramosDe(
    partido,
    rangos.map((r) => ({ start: mapa[r.start], end: mapa[r.end] })),
  );
}

/** Un tramo con sus dos marcas (C5): negrita (`**`) y resaltado (`==`). */
export type TramoMarcado = { texto: string; negrita: boolean; resaltado: boolean };

/**
 * Como `tramosEnColumna`, con las DOS marcas a la vez (C5: cualquier texto del plan puede llevar
 * negrita y resaltado). Devuelve los tramos sin signos, con la palabra larga partida a `n` letras.
 */
export function marcadoEnColumna(s: string | null | undefined, n: number): TramoMarcado[] {
  const runs = partirNegrita(s ?? "").map((r) => ({ ...r, texto: textoPdf(r.texto) })).filter((r) => r.texto);
  let corrida = 0;
  const out: TramoMarcado[] = [];
  for (const r of runs) {
    let t = "";
    for (const c of r.texto) {
      if (/\s/.test(c)) corrida = 0;
      else if (corrida === n) { t += "\n"; corrida = 0; }
      if (!/\s/.test(c)) corrida++;
      t += c;
    }
    out.push({ texto: t, negrita: r.fuerte, resaltado: !!r.resaltado });
  }
  return out;
}

/** Cuántos renglones ocupa, de más y no de menos, en una columna de `n` letras. */
const renglones = (s: string, n: number): number => (s.trim() ? s.trim().split("\n").reduce((t, l) => t + Math.max(1, Math.ceil(l.length / n)), 0) : 0);

/** Un plano no se parte entre dos hojas, salvo uno tan alto que por sí solo llenaría casi una. */
const esAlto = (b: DatosPdf["bloques"][number]): boolean =>
  Math.max(1 + renglones(b.titulo, 75) + renglones(b.accion, 75) + renglones(b.dialogo, 70), renglones(b.comentario, 24)) > 40;

/**
 * Props y Vestuario se queda en su columna (Pedro 2026-12-04: «squeeze the location side, not the
 * notes»); la columna crece hacia abajo. Sólo una lista enorme (más de 30 renglones) baja a todo lo ancho.
 */
const notasLargas = (s: string): boolean => renglones(s, 26) > 30;

/** «12:30 am» con un espacio que no se parte (U+00A0, que Helvetica sí escribe). */
const junta = (hora: string): string => hora.replace(/ /g, " ");

/** Un texto del plan con negrita y resaltado ya pintados (C5). */
function Marcado({ texto, n, mayusculas = false }: { texto: string | null | undefined; n: number; mayusculas?: boolean }) {
  return (
    <>
      {marcadoEnColumna(mayusculas ? (texto ?? "").toUpperCase() : texto, n).map((t, j) =>
        t.negrita || t.resaltado ? (
          <Text key={j} style={{ ...(t.negrita ? { fontFamily: "Helvetica-Bold" } : {}), ...(t.resaltado ? { backgroundColor: FOSFO } : {}) }}>
            {t.texto}
          </Text>
        ) : (
          t.texto
        ),
      )}
    </>
  );
}

const ROJO = "#c5221f";
/** Verde fosfo del resaltado (Pedro, 2026-12-03). */
const FOSFO = "#39ff14";
const GRIS = "#6b7280";
const LINEA = "#c9ccd1";

function estilos(k: number) {
  const pt = (n: number) => Math.round(n * k * 100) / 100;
  return StyleSheet.create({
    page: { paddingVertical: 26, paddingHorizontal: 30, fontFamily: "Helvetica", fontSize: pt(9.5), color: "#111827", lineHeight: 1.3 },
    fila: { flexDirection: "row" },
    cab: { flexDirection: "row", marginBottom: pt(8) },
    cabCol: { paddingRight: pt(10), marginRight: pt(10), borderRightWidth: 0.7, borderRightColor: LINEA },
    rotulo: { fontFamily: "Helvetica-Bold", fontSize: pt(8.5), marginBottom: pt(3) },
    chico: { fontSize: pt(8), color: GRIS },
    link: { fontSize: pt(8.5), color: "#1a56db", textDecoration: "underline" },
    // Las columnas: Props y Vestuario tiene su ancho garantizado y crece con lo que sobre; quien cede es
    // la locación (de 25 % hasta su mínimo; sus renglones se parten y el llamado baja).
    colLocacion: { width: "25%", flexShrink: 1, minWidth: pt(96) },
    colFija: { flexShrink: 0 },
    colProps: { flexGrow: 1, flexShrink: 0, flexBasis: pt(130) },
    talento: { width: pt(46), alignItems: "center", marginRight: pt(3), marginBottom: pt(3) },
    // 4 talentos por renglón (4 × 49); los demás bajan y Props y Vestuario no se recorre.
    filaTalentos: { flexDirection: "row", flexWrap: "wrap", maxWidth: pt(196) },
    talentoTexto: { fontSize: pt(7), textAlign: "center" },
    foto: { width: pt(32), height: pt(32), borderRadius: pt(16), objectFit: "cover" },
    sinFoto: { width: pt(32), height: pt(32), borderRadius: pt(16), borderWidth: 0.7, borderColor: LINEA, alignItems: "center", justifyContent: "center" },
    casilla: { width: pt(8), height: pt(8), borderWidth: 0.8, borderColor: "#111827", marginRight: pt(4), alignItems: "center", justifyContent: "center" },
    marca: { width: pt(5), height: pt(5), backgroundColor: "#111827" },
    tarjeta: { borderWidth: 0.8, borderColor: "#e2b48f", borderRadius: 6, padding: pt(7), marginBottom: pt(5) },
    nombre: { fontFamily: "Helvetica-Bold", fontSize: pt(17), lineHeight: 1.15 },
    referencias: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", marginBottom: pt(5) },
    nomen: { flexDirection: "row", justifyContent: "space-between", marginBottom: pt(5) },
    izq: { width: "73%", borderLeftWidth: 0.7, borderRightWidth: 0.7, borderColor: LINEA, paddingHorizontal: pt(7), paddingVertical: pt(4) },
    der: { width: "25%", marginLeft: "2%", borderLeftWidth: 0.7, borderRightWidth: 0.7, borderColor: LINEA, borderStyle: "dashed", paddingHorizontal: pt(6), paddingVertical: pt(4) },
    titulo: { fontSize: pt(8.5), color: "#374151" },
    dialogo: { fontFamily: "Helvetica-Bold", color: ROJO, textAlign: "center", marginTop: pt(3) },
    comentario: { fontSize: pt(8.5) },
    sello: { borderWidth: 1, borderColor: ROJO, borderRadius: 3, paddingVertical: pt(3), paddingHorizontal: pt(6), marginBottom: pt(7), flexDirection: "row", alignItems: "center" },
    selloTitulo: { fontFamily: "Helvetica-Bold", fontSize: pt(10), color: ROJO, marginRight: pt(8) },
    tapa: { height: 0, borderTopWidth: 0.7, borderColor: LINEA },
  });
}

function Plan({ d, k }: { d: DatosPdf; k: number }) {
  const s = estilos(k);
  const largas = notasLargas(d.notas);
  const casilla = (label: string, on: boolean) => (
    <View style={[s.fila, { alignItems: "center", marginBottom: 3 * k }]}>
      <View style={s.casilla}>{on ? <View style={s.marca} /> : null}</View>
      <Text style={{ fontSize: s.chico.fontSize }}>{label}</Text>
    </View>
  );
  return (
    <Document title={textoPdf(`Plan de rodaje ${d.naming}`)} language="es">
      <Page size="LETTER" style={s.page}>
        {d.enProgreso ? (
          <View style={s.sello}>
            <Text style={s.selloTitulo}>GUION EN PROGRESO</Text>
            <Text style={s.chico}>La idea todavía no está aprobada: los diálogos y las acciones pueden cambiar.</Text>
          </View>
        ) : null}
        <View style={s.cab}>
          <View style={[s.cabCol, s.colLocacion]}>
            <Text style={s.rotulo}>{enColumna(d.locacion?.nombre, 18) || "Locación por definir"}</Text>
            {/* Link de verdad: si sólo fuera texto, el visor adivina y de un link partido agarra un renglón. */}
            {d.locacion?.maps_url ? (
              <Link src={d.locacion.maps_url} style={s.link}>
                Abrir en Google Maps
              </Link>
            ) : null}
            {d.locacion?.direccion ? <Text style={s.chico}>{enColumna(d.locacion.direccion, 18)}</Text> : null}
            <Text style={{ marginTop: 3 * k }}>{d.fecha ?? "Fecha por definir"}</Text>
            {/* Cada hora va junta (espacio que no se parte): en la columna angosta no queda un «pm» solo. */}
            {d.hora ? <Text>{`Llamado: ${junta(d.hora)}${d.horaFin ? ` a ${junta(d.horaFin)}` : ""}`}</Text> : null}
          </View>
          <View style={[s.cabCol, s.colFija]}>
            <Text style={s.rotulo}>Talentos</Text>
            <View style={s.filaTalentos}>
              {d.talentos.length === 0 ? <Text style={s.chico}>Por definir</Text> : null}
              {d.talentos.map((t, i) => (
                <View key={i} style={s.talento}>
                  {t.foto ? (
                    // eslint-disable-next-line jsx-a11y/alt-text -- Image de react-pdf (no es un <img>: no acepta alt)
                    <Image style={s.foto} src={{ data: t.foto, format: "jpg" }} />
                  ) : (
                    <View style={s.sinFoto}>
                      <Text>{textoPdf(t.nombre).charAt(0).toUpperCase()}</Text>
                    </View>
                  )}
                  <Text style={[s.talentoTexto, { fontFamily: "Helvetica-Bold", marginTop: 2 * k }]}>{enColumna(t.nombre, 11)}</Text>
                  <Text style={s.talentoTexto}>{enColumna(t.apellido, 11)}</Text>
                </View>
              ))}
            </View>
          </View>
          <View style={[s.cabCol, s.colFija]}>
            <Text style={s.rotulo}>Ratio</Text>
            {casilla("Horizontal", d.horizontal)}
            {casilla("Vertical", d.vertical)}
          </View>
          <View style={s.colProps}>
            <Text style={s.rotulo}>Props y Vestuario</Text>
            <Text style={s.comentario}>{largas ? "Ver abajo" : <Marcado texto={d.notas} n={24} />}</Text>
          </View>
        </View>
        {largas ? <Text style={[s.comentario, { marginBottom: 6 * k }]}><Marcado texto={d.notas} n={90} /></Text> : null}
        <View style={s.tarjeta}>
          <Text style={s.chico}>{enColumna([d.marca, d.paquete].filter(Boolean).join("  ·  "), 90)}</Text>
          <Text style={s.nombre}>{enColumna(d.naming, 40)}</Text>
          {d.notaGuion?.trim() ? <Text style={{ marginTop: 2 * k }}><Marcado texto={d.notaGuion} n={80} /></Text> : null}
        </View>

        {/* Links de verdad, como el mapa: se ve el nombre y el clic abre la liga entera (C4). */}
        {d.referencias.length ? (
          <View style={s.referencias}>
            <Text style={[s.rotulo, { marginBottom: 0, marginRight: 8 * k }]}>{d.referencias.length === 1 ? "Referencia" : "Referencias"}</Text>
            {d.referencias.map((ref, i) => (
              <Link key={i} src={ref.url} style={[s.link, { marginRight: 10 * k }]}>
                {enColumna(ref.nombre, 60) || `Referencia ${i + 1}`}
              </Link>
            ))}
          </View>
        ) : null}

        <View style={s.nomen}>
          <Text style={{ fontSize: s.chico.fontSize * 0.8, color: GRIS, width: "80%" }}>{`Nomenclatura de Tomas: ${NOMENCLATURA}`}</Text>
          <Text style={{ fontSize: s.chico.fontSize, fontFamily: "Helvetica-Bold" }}>
            {textoPdf([d.plataformas.join(", "), d.duracion].filter(Boolean).join("  ·  "))}
          </Text>
        </View>

        <View style={s.fila}>
          <View style={[s.tapa, { width: "73%" }]} />
          <View style={[s.tapa, { width: "25%", marginLeft: "2%", borderStyle: "dashed" }]} />
        </View>
        {d.bloques.map((b, i) => (
          <View key={i} style={s.fila} wrap={esAlto(b)}>
            <View style={s.izq}>
              <Text style={s.titulo}><Marcado texto={b.titulo.trim() || `Plano ${i + 1}`} n={45} mayusculas /></Text>
              {b.accion.trim() ? (
                <Text style={{ marginTop: 2 * k }}>
                  <Marcado texto={b.accion.trim()} n={45} />
                </Text>
              ) : null}
              {b.dialogo.trim() ? <Text style={s.dialogo}><Marcado texto={b.dialogo.trim()} n={45} /></Text> : null}
            </View>
            <View style={s.der}>
              <Text style={s.comentario}>
                <Marcado texto={b.comentario.trim()} n={20} />
              </Text>
            </View>
          </View>
        ))}
        <View style={s.fila}>
          <View style={[s.tapa, { width: "73%" }]} />
          <View style={[s.tapa, { width: "25%", marginLeft: "2%", borderStyle: "dashed" }]} />
        </View>
      </Page>
    </Document>
  );
}

/** De la letra normal a la más chica que todavía se lee impresa (9.5 → 6.5 pt en la acción). */
export const ESCALAS = [1, 0.94, 0.88, 0.82, 0.76, 0.7, 0.68] as const;

async function hojas(pdf: Buffer): Promise<number> {
  const doc = await getDocumentProxy(new Uint8Array(pdf));
  return doc.numPages;
}

/** El PDF y en cuántas hojas quedó. */
export async function hacerPdf(d: DatosPdf): Promise<{ pdf: Buffer; paginas: number; escala: number }> {
  // La mejor de dos hojas (la letra más grande que cabe) se guarda por si ninguna cabe en una.
  let dos: { pdf: Buffer; paginas: number; escala: number } | null = null;
  let ultima: { pdf: Buffer; paginas: number; escala: number } | null = null;
  for (const escala of ESCALAS) {
    const pdf = await renderToBuffer(<Plan d={d} k={escala} />);
    const paginas = await hojas(pdf);
    ultima = { pdf, paginas, escala };
    if (paginas === 1) return ultima;
    if (paginas === 2 && !dos) dos = ultima;
    // Tan largo que ninguna escala lo mete en una: directo a la más chica, sin hacer siete PDF.
    if (escala === 1 && paginas > 3) {
      const chica = await renderToBuffer(<Plan d={d} k={ESCALAS[ESCALAS.length - 1]} />);
      return { pdf: chica, paginas: await hojas(chica), escala: ESCALAS[ESCALAS.length - 1] };
    }
  }
  return dos ?? ultima!;
}
