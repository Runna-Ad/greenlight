// «Exportar» del Pool de Talentos: arma un .xlsx de verdad (editable en Excel, Numbers y Google
// Sheets) sin librería de Excel. Un .xlsx es un zip de archivos XML; fflate (ya instalado) hace el zip.
// exceljs se descartó el 2026-12-11: trae 8 avisos de seguridad (2 altos) y 50 MB de dependencias.
// Sin `server-only`: lo prueba test-lib con Node.

import { zipSync, strToU8 } from "fflate";
import {
  GENERO_LABEL,
  TIPO_LABEL,
  disponibilidadEfectiva,
  edad,
  nombresCuentas,
  type ClienteCuentas,
  type Talento,
} from "./talentos.ts";

/** Una celda: texto, número, fecha (YYYY-MM-DD, se guarda como fecha de Excel), liga o vacía. */
export type Celda = string | number | { fecha: string } | { link: string } | null;
export type Columna = { titulo: string; ancho: number };
/** Una foto ya en JPEG para la fila `fila` (0 = primer talento, la fila 2 de la hoja). */
export type FotoExcel = { fila: number; jpeg: Uint8Array; nombre: string };

export const COLUMNAS_TALENTOS: Columna[] = [
  { titulo: "Foto", ancho: 10 },
  { titulo: "Nombres", ancho: 18 },
  { titulo: "Apellido", ancho: 18 },
  { titulo: "Fecha de nacimiento", ancho: 19 },
  { titulo: "Edad", ancho: 7 },
  { titulo: "Género", ancho: 10 },
  { titulo: "Demo/Reel", ancho: 38 },
  { titulo: "Teléfono", ancho: 18 },
  { titulo: "Categoría", ancho: 22 },
  { titulo: "Aliados", ancho: 34 },
  { titulo: "Disponibilidad", ancho: 15 },
  { titulo: "No disponible hasta", ancho: 19 },
];

const DISPONIBILIDAD_LABEL = { si: "Disponible", no: "No disponible", congelado: "Congelado" } as const;

/** Una fila por talento, en el orden de COLUMNAS_TALENTOS. La columna Foto va vacía: la foto se dibuja encima. */
export function filasTalentos(talentos: Talento[], cuentas: ClienteCuentas[], hoy: string): Celda[][] {
  return talentos.map((t) => {
    const disp = disponibilidadEfectiva(t, hoy);
    return [
      null,
      t.nombres,
      t.apellidos || null,
      t.fecha_nacimiento ? { fecha: t.fecha_nacimiento } : null,
      edad(t.fecha_nacimiento, hoy),
      t.genero ? GENERO_LABEL[t.genero] : null,
      t.demo_reel_url ? { link: t.demo_reel_url } : null,
      t.telefono || null,
      t.tipos.map((x) => TIPO_LABEL[x]).join(", ") || null,
      nombresCuentas(t, cuentas).join(", ") || null,
      DISPONIBILIDAD_LABEL[disp],
      // Si la fecha ya pasó, el talento volvió a estar disponible: la fecha vieja ya no dice nada.
      disp === "no" && t.no_disponible_hasta ? { fecha: t.no_disponible_hasta } : null,
    ];
  });
}

/** Nombre del archivo que baja: pool-de-talentos_2026-12-11.xlsx */
export const nombreArchivoTalentos = (hoy: string) => `pool-de-talentos_${hoy}.xlsx`;

// ── El .xlsx ────────────────────────────────────────────────────────────────────────────────────

/** Texto seguro dentro de XML: escapa & < > " ' y quita los caracteres de control que XML no acepta. */
export function xml(s: string): string {
  return s
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F￾￿]/g, "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

/** 0 → A, 25 → Z, 26 → AA. */
export function letraColumna(i: number): string {
  let s = "";
  for (let n = i + 1; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s;
  return s;
}

/** Días desde el 30/12/1899: así guarda Excel una fecha. null si no es una fecha real. */
export function serialExcel(fecha: string): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(fecha);
  if (!m) return null;
  const ms = Date.UTC(+m[1], +m[2] - 1, +m[3]);
  if (new Date(ms).toISOString().slice(0, 10) !== fecha) return null;
  const n = Math.round((ms - Date.UTC(1899, 11, 30)) / 86_400_000);
  // Antes del 1/3/1900 Excel se equivoca un día (cree que 1900 fue bisiesto): mejor como texto.
  return n >= 61 ? n : null;
}

/** Una liga que Excel acepta: http(s), bien formada y de menos de 2000 letras. Devuelve la versión codificada. */
export function ligaValida(s: string): string | null {
  if (!/^https?:\/\//i.test(s) || s.length > 2000) return null;
  try {
    const href = new URL(s).href;
    return href.length <= 2000 ? href : null;
  } catch {
    return null;
  }
}

const NS_MAIN = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
const NS_REL = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const NS_PKG = "http://schemas.openxmlformats.org/package/2006/relationships";
const T_REL = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const CABECERA = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';

// Estilos (índice en cellXfs): 0 normal, 1 encabezado, 2 fecha dd/mm/aaaa, 3 liga, 4 texto que empieza
// con = + - @ (con «quotePrefix»: si alguien lo edita, Excel lo sigue tratando como texto, nunca como fórmula).
const S_ENCABEZADO = 1;
const S_FECHA = 2;
const S_LIGA = 3;
const S_TEXTO_PROTEGIDO = 4;
const PARECE_FORMULA = /^[=+\-@\t\r]/;

const ESTILOS =
  `${CABECERA}<styleSheet xmlns="${NS_MAIN}">` +
  '<numFmts count="1"><numFmt numFmtId="164" formatCode="dd/mm/yyyy"/></numFmts>' +
  '<fonts count="3">' +
  '<font><sz val="11"/><name val="Calibri"/><family val="2"/></font>' +
  '<font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/><family val="2"/></font>' +
  '<font><u/><sz val="11"/><color rgb="FF5B3FC4"/><name val="Calibri"/><family val="2"/></font>' +
  "</fonts>" +
  '<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>' +
  '<fill><patternFill patternType="solid"><fgColor rgb="FF2E2A5A"/><bgColor indexed="64"/></patternFill></fill></fills>' +
  '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>' +
  '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
  '<cellXfs count="5">' +
  '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>' +
  '<xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment vertical="center"/></xf>' +
  '<xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyAlignment="1"><alignment horizontal="left" vertical="center"/></xf>' +
  '<xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment vertical="center"/></xf>' +
  '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" quotePrefix="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>' +
  "</cellXfs>" +
  '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>' +
  "</styleSheet>";

const texto = (ref: string, s: string, estilo = 0) => {
  const st = estilo || (PARECE_FORMULA.test(s) ? S_TEXTO_PROTEGIDO : 0);
  return `<c r="${ref}" t="inlineStr"${st ? ` s="${st}"` : ""}><is><t xml:space="preserve">${xml(s)}</t></is></c>`;
};

// Una foto de 56 px en una fila de 48 pt (64 px), con 4 px arriba y 8 a la izquierda. 1 px = 9525 EMU.
const EMU = 9525;
/** Lo que mide la foto en la hoja. El servidor la manda al doble para pantallas nítidas. */
export const FOTO_PX = 56;
const ALTO_FILA_FOTO = 48;

/**
 * Arma el .xlsx: una hoja con encabezado fijo y filtro, fechas como fechas, ligas que abren y las fotos
 * (JPEG) dentro de su celda. Siempre texto en línea (nunca fórmulas): «=algo» o «+52…» se quedan como texto.
 */
export function hacerXlsx(hoja: string, columnas: Columna[], filas: Celda[][], fotos: FotoExcel[] = []): Uint8Array {
  const nombreHoja = xml(hoja.replace(/[\\/?*[\]:]/g, " ").slice(0, 31));
  const ultima = letraColumna(columnas.length - 1);
  const ultimaFila = filas.length + 1;
  const ligas: { ref: string; url: string }[] = [];

  const filasXml: string[] = [
    `<row r="1">${columnas.map((c, i) => texto(`${letraColumna(i)}1`, c.titulo, S_ENCABEZADO)).join("")}</row>`,
  ];
  filas.forEach((fila, f) => {
    const r = f + 2;
    const celdas = fila
      .map((v, i) => {
        const ref = `${letraColumna(i)}${r}`;
        if (v === null || v === "") return "";
        if (typeof v === "number") return Number.isFinite(v) ? `<c r="${ref}"><v>${v}</v></c>` : "";
        if (typeof v === "string") return texto(ref, v);
        if ("fecha" in v) {
          const n = serialExcel(v.fecha);
          return n === null ? texto(ref, v.fecha) : `<c r="${ref}" s="${S_FECHA}"><v>${n}</v></c>`;
        }
        // Sólo una liga http(s) bien formada se vuelve liga; cualquier otra cosa queda como texto.
        const url = ligaValida(v.link);
        if (url) {
          ligas.push({ ref, url });
          return texto(ref, v.link, S_LIGA);
        }
        return texto(ref, v.link);
      })
      .join("");
    const alto = fotos.length ? ` ht="${ALTO_FILA_FOTO}" customHeight="1"` : "";
    filasXml.push(`<row r="${r}"${alto}>${celdas}</row>`);
  });

  // Relaciones de la hoja: rId1 = dibujo de fotos (si hay), luego una por liga.
  const relsHoja: string[] = [];
  if (fotos.length) relsHoja.push(`<Relationship Id="rId1" Type="${T_REL}/drawing" Target="../drawings/drawing1.xml"/>`);
  const ligasXml = ligas.map((l, i) => {
    const id = `rIdL${i + 1}`;
    relsHoja.push(`<Relationship Id="${id}" Type="${T_REL}/hyperlink" Target="${xml(l.url)}" TargetMode="External"/>`);
    return `<hyperlink ref="${l.ref}" r:id="${id}"/>`;
  });

  const sheet =
    `${CABECERA}<worksheet xmlns="${NS_MAIN}" xmlns:r="${NS_REL}">` +
    `<dimension ref="A1:${ultima}${ultimaFila}"/>` +
    '<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>' +
    '<sheetFormatPr defaultRowHeight="15"/>' +
    `<cols>${columnas.map((c, i) => `<col min="${i + 1}" max="${i + 1}" width="${c.ancho}" customWidth="1"/>`).join("")}</cols>` +
    `<sheetData>${filasXml.join("")}</sheetData>` +
    `<autoFilter ref="A1:${ultima}${ultimaFila}"/>` +
    (ligasXml.length ? `<hyperlinks>${ligasXml.join("")}</hyperlinks>` : "") +
    '<pageMargins left="0.7" right="0.7" top="0.75" bottom="0.75" header="0.3" footer="0.3"/>' +
    (fotos.length ? '<drawing r:id="rId1"/>' : "") +
    "</worksheet>";

  const ext = FOTO_PX * EMU;
  const dibujo =
    `${CABECERA}<xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="${NS_REL}">` +
    fotos
      .map(
        (f, i) =>
          // De esquina a esquina dentro de la celda A (twoCellAnchor): lo leen igual Excel, Numbers y Sheets.
          `<xdr:twoCellAnchor editAs="oneCell"><xdr:from><xdr:col>0</xdr:col><xdr:colOff>${8 * EMU}</xdr:colOff><xdr:row>${f.fila + 1}</xdr:row><xdr:rowOff>${4 * EMU}</xdr:rowOff></xdr:from>` +
          `<xdr:to><xdr:col>0</xdr:col><xdr:colOff>${(8 + FOTO_PX) * EMU}</xdr:colOff><xdr:row>${f.fila + 1}</xdr:row><xdr:rowOff>${(4 + FOTO_PX) * EMU}</xdr:rowOff></xdr:to>` +
          `<xdr:pic><xdr:nvPicPr><xdr:cNvPr id="${i + 2}" name="Foto ${i + 1}" descr="${xml(f.nombre)}"/><xdr:cNvPicPr><a:picLocks noChangeAspect="1"/></xdr:cNvPicPr></xdr:nvPicPr>` +
          `<xdr:blipFill><a:blip r:embed="rId${i + 1}"/><a:stretch><a:fillRect/></a:stretch></xdr:blipFill>` +
          `<xdr:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${ext}" cy="${ext}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></xdr:spPr></xdr:pic>` +
          "<xdr:clientData/></xdr:twoCellAnchor>",
      )
      .join("") +
    "</xdr:wsDr>";

  const archivos: Record<string, Uint8Array> = {
    "[Content_Types].xml": strToU8(
      `${CABECERA}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">` +
        '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
        '<Default Extension="xml" ContentType="application/xml"/>' +
        '<Default Extension="jpeg" ContentType="image/jpeg"/>' +
        '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
        '<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>' +
        '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' +
        (fotos.length ? '<Override PartName="/xl/drawings/drawing1.xml" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/>' : "") +
        "</Types>",
    ),
    "_rels/.rels": strToU8(
      `${CABECERA}<Relationships xmlns="${NS_PKG}"><Relationship Id="rId1" Type="${T_REL}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    ),
    "xl/workbook.xml": strToU8(
      `${CABECERA}<workbook xmlns="${NS_MAIN}" xmlns:r="${NS_REL}"><bookViews><workbookView/></bookViews>` +
        `<sheets><sheet name="${nombreHoja}" sheetId="1" r:id="rId1"/></sheets>` +
        `<definedNames><definedName name="_xlnm._FilterDatabase" localSheetId="0" hidden="1">'${nombreHoja.replace(/&apos;/g, "&apos;&apos;")}'!$A$1:$${ultima}$${ultimaFila}</definedName></definedNames>` +
        "</workbook>",
    ),
    "xl/_rels/workbook.xml.rels": strToU8(
      `${CABECERA}<Relationships xmlns="${NS_PKG}">` +
        `<Relationship Id="rId1" Type="${T_REL}/worksheet" Target="worksheets/sheet1.xml"/>` +
        `<Relationship Id="rId2" Type="${T_REL}/styles" Target="styles.xml"/>` +
        "</Relationships>",
    ),
    "xl/styles.xml": strToU8(ESTILOS),
    "xl/worksheets/sheet1.xml": strToU8(sheet),
  };
  if (relsHoja.length) {
    archivos["xl/worksheets/_rels/sheet1.xml.rels"] = strToU8(`${CABECERA}<Relationships xmlns="${NS_PKG}">${relsHoja.join("")}</Relationships>`);
  }
  if (fotos.length) {
    archivos["xl/drawings/drawing1.xml"] = strToU8(dibujo);
    archivos["xl/drawings/_rels/drawing1.xml.rels"] = strToU8(
      `${CABECERA}<Relationships xmlns="${NS_PKG}">` +
        fotos.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${T_REL}/image" Target="../media/image${i + 1}.jpeg"/>`).join("") +
        "</Relationships>",
    );
    fotos.forEach((f, i) => {
      archivos[`xl/media/image${i + 1}.jpeg`] = f.jpeg;
    });
  }
  // Las fotos ya vienen comprimidas (JPEG): guardarlas sin volver a comprimir ahorra tiempo.
  return zipSync(
    Object.fromEntries(Object.entries(archivos).map(([k, v]) => [k, k.startsWith("xl/media/") ? [v, { level: 0 }] : v])),
    { level: 6 },
  );
}
