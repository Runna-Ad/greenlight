// El PDF del plan de rodaje (0105), hecho de verdad: cuántas hojas salen. Run: node scripts/test-plan-pdf.mjs
// Node no corre JSX: el .tsx se pasa a .mjs con typescript en una carpeta de caché del repo.
// Con una carpeta como argumento deja ahí los PDF para verlos.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import ts from "typescript";
import { extractText, getDocumentProxy } from "unpdf";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const CACHE = join(ROOT, "node_modules", ".cache", "plan-pdf");
mkdirSync(CACHE, { recursive: true });
const js = ts
  .transpileModule(readFileSync(join(ROOT, "src/lib/plan-rodaje-pdf.tsx"), "utf8"), {
    compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
  })
  .outputText.replace(/"\.\/plan-rodaje\.ts"/g, JSON.stringify(pathToFileURL(join(ROOT, "src/lib/plan-rodaje.ts")).href))
  .replace(/"\.\/negrita\.ts"/g, JSON.stringify(pathToFileURL(join(ROOT, "src/lib/negrita.ts")).href));
const archivo = join(CACHE, "plan-rodaje-pdf.mjs");
writeFileSync(archivo, js);
const { hacerPdf, textoPdf, tramosEnColumna, marcadoEnColumna } = await import(pathToFileURL(archivo).href);

let pass = 0, fail = 0;
const ok = (name, cond, extra = "") => {
  if (cond) { pass++; console.log(`  ✓ ${name} ${extra}`); }
  else { fail++; console.error(`  ✗ ${name} ${extra}`); }
};

const bloque = (i, largo) => ({
  titulo: `Plano ${i} - int. Casa/Comedor - MS`,
  accion: "La persona entra a la cocina por el lado derecho del encuadre. Deja una bolsa sobre la barra, mira por la ventana con calma y después habla directo a cámara. ".repeat(largo).trim(),
  dialogo: `(Actriz ${(i % 3) + 1}) ¿Compré todo lo de la lista, pero otra vez se me olvidó el pan?`,
  comentario: i % 2 ? "Cuidar el reflejo de la ventana." : "",
});
const base = {
  naming: "PRUEBAPLAN", marca: "Marca", paquete: "Paquete de prueba", notaGuion: "1 actor en todo el video", referencias: [],
  plataformas: ["Facebook"], duracion: "25-35s", locacion: { nombre: "Estudio 2", maps_url: "https://maps.example.com/abc", direccion: "Av Ejemplo del Río 111, Centro, 04319 Ciudad de México, CDMX" },
  fecha: "17/12/2026", hora: "11:00 am", horaFin: null, enProgreso: false, props: "", vestuario: "", talentos: [1, 2, 3, 4].map((n) => ({ nombre: `Nombre${n}`, apellido: "Apellido", foto: null })),
  horizontal: true, vertical: true, notas: "Llegar 30 minutos antes. Llevar cambio de outfit.",
};
const plan = (n, largo) => ({ ...base, bloques: Array.from({ length: n }, (_, i) => bloque(i + 1, largo)) });

console.log("\n▶ PDF del plan de rodaje");
const salida = process.argv[2];
for (const [nombre, n, largo, esperado] of [["corto", 7, 1, 1], ["largo", 12, 2, 1], ["muy-largo", 18, 3, 2], ["enorme", 40, 5, 0], ["vacio", 0, 1, 1]]) {
  const r = await hacerPdf(plan(n, largo));
  ok(`${nombre}: ${n} planos`, esperado === 0 ? r.paginas > 2 : r.paginas === esperado, `→ ${r.paginas} hoja(s), escala ${r.escala}`);
  if (salida) writeFileSync(join(salida, `plan-${nombre}.pdf`), r.pdf);
}
// Que el TEXTO esté completo: contar hojas no ve un renglón cortado.
const leer = async (pdf) => {
  const doc = await getDocumentProxy(new Uint8Array(pdf));
  const { text } = await extractText(doc, { mergePages: true });
  // Un renglón dibujado FUERA de la hoja también se «lee»: se mira dónde quedó cada uno.
  let fuera = 0;
  for (let n = 1; n <= doc.numPages; n++) {
    for (const it of (await (await doc.getPage(n)).getTextContent()).items) {
      const [, , , , x, y] = it.transform;
      if (it.str.trim() && (y < 10 || y > 792 || x < 0 || x + it.width > 612)) fuera++;
    }
  }
  return { texto: text.replace(/\s+/g, ""), fuera };
};
const marcas = (n, pre) => Array.from({ length: n }, (_, i) => `${pre}${String(i).padStart(3, "0")}z`);
const completo = async (nombre, datos, palabras) => {
  const r = await hacerPdf(datos);
  const { texto, fuera } = await leer(r.pdf);
  const faltan = palabras.filter((w) => !texto.includes(w));
  ok(`texto completo: ${nombre}`, faltan.length === 0 && fuera === 0, `→ ${r.paginas} hoja(s), escala ${r.escala}${fuera ? `, ${fuera} fuera de la hoja` : ""}${faltan.length ? `, faltan ${faltan.length}: ${faltan.slice(0, 5).join(" ")}` : ""}`);
  if (salida) writeFileSync(join(salida, `texto-${nombre.replace(/\W+/g, "-")}.pdf`), r.pdf);
};
const uno = (c) => ({ ...base, bloques: [bloque(1, 1), { titulo: "Plano 2", accion: "", dialogo: "", comentario: "", ...c }, bloque(3, 1)] });
for (const n of [35, 45, 60, 130, 150, 250]) {
  await completo(`acción de ${n} renglones`, uno({ accion: marcas(n, "a").join("\n") }), marcas(n, "a"));
  await completo(`diálogo de ${n} renglones`, uno({ dialogo: marcas(n, "d").join("\n") }), marcas(n, "d"));
}
await completo("comentario largo", uno({ comentario: marcas(500, "c").join(" ") }), marcas(500, "c"));
await completo("todo largo", uno({ accion: marcas(400, "a").join(" "), dialogo: marcas(400, "d").join(" "), comentario: marcas(400, "c").join(" ") }), [...marcas(400, "a"), ...marcas(400, "d"), ...marcas(400, "c")]);
await completo("notas largas", { ...plan(4, 1), notas: marcas(600, "n").join(" ") }, marcas(600, "n"));
await completo("notas de muchos renglones", { ...plan(4, 1), notas: marcas(150, "n").join("\n") }, marcas(150, "n"));
const largo = "https://maps.example.com/" + "abcdefghij".repeat(12);
await completo(
  "palabras enormes",
  { ...uno({ comentario: largo, accion: largo, dialogo: "X".repeat(200) }), naming: "NOMBRE".repeat(15), locacion: { nombre: "L".repeat(120), maps_url: largo, direccion: "D".repeat(300) }, talentos: [{ nombre: "Maximilianoguadalupe", apellido: "Wolfeschlegelstein", foto: null }] },
  [largo, "D".repeat(300), "X".repeat(200), "NOMBRE".repeat(15), "L".repeat(120), "Maximilianoguadalupe", "Wolfeschlegelstein"],
);
// Pedro 2026-12-04: hasta 12 talentos (4 por renglón en el PDF): todos salen y Props y Vestuario sigue ahí.
{
  const doce = Array.from({ length: 12 }, (_, i) => ({ nombre: `Tal${String(i).padStart(2, "0")}z`, apellido: "Apellido", foto: null }));
  const r = await hacerPdf({ ...plan(7, 1), talentos: doce, notas: "NOTASDOCEz" });
  const { texto, fuera } = await leer(r.pdf);
  if (salida) writeFileSync(join(salida, "plan-12-talentos.pdf"), r.pdf);
  ok("12 talentos: una hoja, nada fuera", r.paginas === 1 && fuera === 0, `→ ${r.paginas} hoja(s), ${fuera} fuera`);
  ok("12 talentos: salen todos y la caja de notas también", doce.every((t) => texto.includes(t.nombre)) && texto.includes("NOTASDOCEz"));
}
// Pedro 2026-12-04 (la tercera vez): la lista de Props y Vestuario se queda EN SU COLUMNA, que no se
// encoge; cede la de locación, día y hora. Su caso real: CMHOOKDANI, 4 talentos y 9 renglones.
{
  const notas = "Gorra\nZapatos\nPantalón\nJamón\nreloj\nCelular\ncoche\nllaves\nlupa";
  const caso = {
    ...plan(4, 1), naming: "CMHOOKDANI", enProgreso: true, fecha: "04/12/2026", hora: "12:30 am", horaFin: "1:30 pm",
    locacion: { nombre: "Rünna Estudio 1", maps_url: "https://maps.app.goo.gl/AbCdEfGh123456789", direccion: "Av Paseo del Río 111, Fortín Chimalistac, Coyoacán, 04319 Ciudad de México, CDMX" },
    talentos: [["Agustín", ""], ["Ana", "Cecilia"], ["Carolina", ""], ["Ana", ""]].map(([nombre, apellido]) => ({ nombre, apellido, foto: null })),
    notas,
  };
  const r = await hacerPdf(caso);
  if (salida) writeFileSync(join(salida, "plan-cmhookdani.pdf"), r.pdf);
  const doc = await getDocumentProxy(new Uint8Array(r.pdf));
  const items = (await (await doc.getPage(1)).getTextContent()).items.filter((it) => it.str.trim()).map((it) => ({ s: it.str.trim(), x: it.transform[4], y: it.transform[5], w: it.width }));
  const de = (s) => items.find((it) => it.s === s);
  const props = de("Props y Vestuario"), talentos = de("Talentos"), tarjeta = de("CMHOOKDANI");
  const enColumna = notas.split("\n").every((w) => { const it = de(w); return it && it.x >= props.x - 0.5 && it.y > tarjeta.y; });
  ok("caso Pedro: la lista de props se queda en su columna (sin «Ver abajo»)", enColumna && !items.some((it) => it.s === "Ver abajo"));
  ok("caso Pedro: Props y Vestuario tiene al menos 130 pt", 582 - props.x >= 130, `→ ${Math.round(582 - props.x)} pt`);
  // Sólo la cabecera: entre el título «Talentos» y la tarjeta (el sello de arriba va a todo lo ancho).
  const invade = items.filter((it) => it.x < talentos.x - 1 && it.y <= talentos.y + 1 && it.y > tarjeta.y && it.x + it.w > talentos.x - 8);
  ok("caso Pedro: la locación no se mete en la columna de talentos", invade.length === 0, invade.map((it) => it.s).join(" | "));
  ok("caso Pedro: una hoja", r.paginas === 1, `→ ${r.paginas} hoja(s), escala ${r.escala}`);
}
// El mapa es un link de verdad a la dirección web entera, que no se escribe; debajo va la de la calle.
for (const url of ["https://maps.app.goo.gl/AbCdEfGh123456789", largo]) {
  const direccion = "Calle Uno 5, Centro, 04319 CDMX";
  const { pdf } = await hacerPdf({ ...plan(4, 1), locacion: { nombre: "Estudio 2", maps_url: url, direccion } });
  const { texto } = await leer(pdf);
  const links = (await (await (await getDocumentProxy(new Uint8Array(pdf))).getPage(1)).getAnnotations()).filter((a) => a.subtype === "Link");
  ok(`el mapa abre el link entero (${url.length} letras)`, links.length === 1 && (links[0].unsafeUrl ?? links[0].url) === url);
  ok("el PDF dice la dirección y no el link", texto.includes(direccion.replace(/\s/g, "")) && !texto.includes("maps."));
}
// C4 (2026-12-20): las referencias de la tarea salen en el PDF con su nombre y el clic abre la liga entera.
{
  const referencias = [
    { nombre: "Referencia 1", url: "https://drive.google.com/file/d/1swAw3Wg9tF4tntQv4l7ESw0VS/view?usp=sharing" },
    { nombre: "Imagen 1", url: largo },
    { nombre: "Video para Imagen 🎬", url: "https://example.com/c" },
  ];
  const r = await hacerPdf({ ...plan(7, 1), referencias });
  if (salida) writeFileSync(join(salida, "plan-referencias.pdf"), r.pdf);
  const { texto, fuera } = await leer(r.pdf);
  const links = (await (await (await getDocumentProxy(new Uint8Array(r.pdf))).getPage(1)).getAnnotations()).filter((a) => a.subtype === "Link").map((a) => a.unsafeUrl ?? a.url);
  ok("referencias: cada una abre su liga entera (más el mapa)", links.length === 4 && referencias.every((x) => links.includes(x.url)), `→ ${links.length} links`);
  ok("referencias: se lee el nombre y no la liga", ["Referencias", "Referencia1", "Imagen1", "VideoparaImagen"].every((w) => texto.includes(w)) && !texto.includes("drive.google"));
  ok("referencias: una hoja y nada fuera", r.paginas === 1 && fuera === 0, `→ ${r.paginas} hoja(s), escala ${r.escala}`);
  const sin = await leer((await hacerPdf(plan(4, 1))).pdf);
  ok("sin referencias no sale el renglón", !sin.texto.includes("Referencia"));
  const muchas = await hacerPdf({ ...plan(4, 1), referencias: Array.from({ length: 15 }, (_, i) => ({ nombre: `Referencia con nombre largo ${i + 1}`, url: `https://example.com/${i}` })) });
  const m = await leer(muchas.pdf);
  ok("15 referencias: bajan de renglón, ninguna fuera", m.fuera === 0 && m.texto.includes("largo15"));
}
// Pedro 2026-12-03: negrita en la acción, resaltado en el comentario, sello, props, vestuario y llamado.
{
  const tr = (x, n, m) => tramosEnColumna(x, n, m).map((t) => `${t.on ? "+" : "-"}${t.texto}`).join("|");
  ok("tramos: la negrita sale sin signos", tr("Entra **rápido** y sale", 45, "negrita") === "-Entra |+rápido|- y sale");
  ok("tramos: una palabra larga a medio marcar se parte igual", tr("ab**cdefgh**ij", 4, "negrita") === "-ab|+cd\nefgh\n|-ij");
  ok("tramos: una marca que el PDF no puede escribir no deja sus signos", tr("a **🎬** b **ok**", 45, "negrita") === "-a  b |+ok");
  const marcado = { ...base, enProgreso: true, horaFin: "3:00 pm", notas: "Taza roja PROPSz. Camisa azul VESTz", bloques: [{ titulo: "Plano 1", accion: "Entra **NEGRITAz** despacio", dialogo: "(Actor) Hola", comentario: "Ojo con ==RESALTADOz== aquí" }] };
  const r = await hacerPdf(marcado);
  const { texto, fuera } = await leer(r.pdf);
  if (salida) writeFileSync(join(salida, "plan-marcado.pdf"), r.pdf);
  ok("marcado: una hoja y nada fuera", r.paginas === 1 && fuera === 0);
  ok("marcado: las palabras salen y los signos no", ["NEGRITAz", "RESALTADOz", "PROPSz", "VESTz"].every((w) => texto.includes(w)) && !texto.includes("**") && !texto.includes("=="));
  // Pedro 2026-12-04: una sola caja, «Props y Vestuario» (la de las notas); las otras dos ya no salen.
  ok("la caja de notas se llama Props y Vestuario", texto.includes("PropsyVestuario") && !texto.includes("Notasgenerales"));
  const viejo = await leer((await hacerPdf({ ...marcado, props: "VIEJOPROPz", vestuario: "VIEJOVESTz" })).pdf);
  ok("las cajas viejas de props y vestuario ya no salen en el PDF", !viejo.texto.includes("VIEJOPROPz") && !viejo.texto.includes("VIEJOVESTz"));
  ok("sello de guion en progreso", texto.includes("GUIONENPROGRESO"));
  ok("llamado con inicio y fin", texto.includes("Llamado:11:00ama3:00pm"));
  const limpio = await leer((await hacerPdf({ ...marcado, enProgreso: false, horaFin: null })).pdf);
  ok("aprobada: sin sello y con su llamado", !limpio.texto.includes("GUIONENPROGRESO") && limpio.texto.includes("Llamado:11:00am"));
}
// C5 (2026-12-21): negrita y resaltado en cualquier texto del plan.
{
  const mc = (x, n) => marcadoEnColumna(x, n).map((t) => `${t.negrita ? "N" : ""}${t.resaltado ? "R" : ""}:${t.texto}`).join("|");
  ok("las dos marcas a la vez", mc("Ojo **==ya==** y ==tú==", 45) === ":Ojo |NR:ya|: y |R:tú", mc("Ojo **==ya==** y ==tú==", 45));
  ok("la palabra larga se parte igual con marcas", mc("ab**cdefgh**ij", 4) === ":ab|N:cd\nefgh|:\nij", mc("ab**cdefgh**ij", 4));
  const ambos = { ...base, notaGuion: "Nota ==NOTAz==", notas: "**PROPz** y ==VESTz==", bloques: [{ titulo: "**Plano** ==uno==", accion: "Entra ==RESz== **NEGz**", dialogo: "(Actor) **DIAz** ==LOGz==", comentario: "**COMz** ==ENTz==" }] };
  const r = await hacerPdf(ambos);
  const { texto, fuera } = await leer(r.pdf);
  if (salida) writeFileSync(join(salida, "plan-dos-marcas.pdf"), r.pdf);
  ok("dos marcas: una hoja, nada fuera, palabras sí y signos no", r.paginas === 1 && fuera === 0 &&
    ["NOTAz", "PROPz", "VESTz", "RESz", "NEGz", "DIAz", "LOGz", "COMz", "ENTz", "PLANOUNO"].every((w) => texto.includes(w)) && !texto.includes("**") && !texto.includes("=="), texto.slice(0, 400));
}
ok("el español queda igual", textoPdf("¿Qué? ¡Sí! ñ á ü «cita» “comillas” — $1,234 m.n. PRUEBA*") === "¿Qué? ¡Sí! ñ á ü «cita» “comillas” — $1,234 m.n. PRUEBA*");
ok("lo que la letra no puede escribir no sale raro", textoPdf("a → b 🎬 ok") === "a -> b  ok");

console.log(`\n${fail === 0 ? "✅" : "❌"} ${pass} pass, ${fail} fail\n`);
process.exit(fail === 0 ? 0 : 1);
