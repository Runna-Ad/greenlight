// Pure-logic tests for the intake libs (no DB). Run: node scripts/test-lib.mjs
// Node 24 strips TS types on import; the `import type` in filename.ts is erased.
import { buildFilename, buildFilenameFormula, ORDEN_DIDI, isValidOverride, normToken, numeroVersion } from "../src/lib/filename.ts";
import { missingRequired, requiredFor, tipoGroup, generatesFiles } from "../src/lib/required.ts";
import { actionsFor, waitingLabel, transicionRequiereLead } from "../src/lib/task-actions.ts";
import { filtroBundle, greenlitDeBundle, bundleEnCurso, esGreenlitReciente, MS_VENTANA_GREENLIT } from "../src/lib/bundle.ts";
import { bucketPortal, ESTADOS_PORTAL, ESTADOS_EN_PRODUCCION, estadoBriefPanel, DIAS_COMPLETADO_EN_PANEL } from "../src/lib/portal-bucket.ts";
import { encabezadoPlano } from "../src/lib/plantilla.ts";
import { plantillaPara, requiereCortinilla, readTimeS, soloHablado, PALABRAS_POR_MINUTO, MS_POR_PALABRA, palabrasHabladas, ritmoDeMuestras, ritmoDeEjemplo, palabrasEnSegundos, RITMO_MIN_MS, RITMO_MAX_MS, parseDuracion, presupuestoDialogoS, LEGAL_SECONDS, COLCHON_MIN_S, nuevoPlano, nuevoEstatico, PLACEHOLDER_GUION, PLACEHOLDER_ESTATICO, varianteGuion, placeholdersGuion, voz, notaGlobal } from "../src/lib/plantilla.ts";
import { splitIdeaCode, nextVariantForLetter, idsIdeaRepetida, idsNombreRepetido, ajustarPorFormula, combosDeTarjeta, nombresDeTarjeta, faltantesDraft, construirTarea, tarjetaEnBlanco, camposLlenos } from "../src/lib/intake-crear.ts";
import { REGLAS_DIDI, SIZE_PLATFORMS as SP_DIDI, SIZE_PLATFORMS_POR_MARCA as SPM_DIDI, canMove, KANBAN_STATUSES, saltoSinPreaprobar } from "../src/lib/brand.ts";
import { opciones, entradas, entradasUnicas, ejemplo, unirConO, codigoBrief, divisionesConBrief, SIN_DIVISION, EJEMPLOS_NEUTROS, formulaDe } from "../src/lib/formulario-cliente.ts";
import { mesToken, anioDelMes } from "../src/lib/mes-token.ts";
import { evaluarEquipo, atribuirAutor } from "../src/lib/evaluacion.ts";
import { puedeSerLead, puedeSerEspecialista, tieneAccesoPrisma, tieneHueCreativo } from "../src/lib/roles.ts";
import { RAMAS, esRama, ramaDe } from "../src/lib/equipo.ts";
import { destinoRespuesta, equipoEscribioUltimo, clienteEscribioUltimo, bloqueoEnvioPieza, motivoBloqueoEnvio, ultimoVisibleDe } from "../src/lib/correcciones.ts";
import { agruparCarga } from "../src/lib/workload.ts";
import { esLinkFrameio, leerLinkFrameio, claveNombre, columnaDePieza, columnaDeTarea, movimientoPorCambio, camposDeMetadata, reglasValidas, textoValor, MENSAJES_FRAMEIO, etiquetasValidas, pildorasDeTarea } from "../src/lib/frameio.ts";
import { firmaFrameio, firmaValida } from "../src/lib/frameio-firma.ts";
import { novedadDe, esNovedad, contarNovedades } from "../src/lib/archivo-novedad.ts";
import { claveDePaquete, fechaDeDateSort, diaLocal, fechaDelBrief, entregaDePaquete, notaEntrega, conteoPaquete, piezasDeFila, textoPiezas, limpiarLinkDrive, limpiarLinkBrief } from "../src/lib/paquetes.ts";
import { classifyTab, mapHeader } from "../src/lib/sheet-sync.ts";
import { claveDeMarca, raizDeMarca, motivoClaveInvalida, azarSeguro, CLAVE_MIN } from "../src/lib/auth/clave-marca.ts";
import { canCrearLogins } from "../src/lib/roles.ts";
import * as AC from "../src/lib/ajustes-cliente.ts";

let pass = 0,
  fail = 0;
const eq = (name, got, want) => {
  if (got === want) {
    pass++;
    console.log(`  ✓ ${name}`);
  } else {
    fail++;
    console.error(`  ✗ ${name}\n      got:  ${got}\n      want: ${want}`);
  }
};
const ok = (name, cond) => eq(name, !!cond, true);

console.log("\n▶ numeroVersion() — la Versión escrita → el número del archivo");
for (const [entra, sale] of [["V3", 3], ["v3", 3], ["3", 3], [" V12 ", 12], ["V1", 1], ["", 1], [null, 1], [undefined, 1], ["V", 1], ["V0", 1], ["V1000", 1]]) {
  eq(`numeroVersion(${JSON.stringify(entra)}) = ${sale}`, numeroVersion(entra), sale);
}

console.log("\n▶ buildFilename() — must match DB build_filename()");
eq(
  "real full",
  buildFilename({ kind: "real", base: "RECOMMENDRUMORS", tamano: "9:16", duracion: "25s", genero: "WOMAN", idea: "G2", plataforma: "FB", version: 1, mes: "MAR26" }),
  "RECOMMENDRUMORS_9X16_25S_WOMAN_REAL_VIDEO_IDEAG2_FB_V1_MAR26_RN",
);
eq(
  "normal (formato replaces REAL)",
  buildFilename({ kind: "normal", base: "SPAPFISHFILTER", tamano: "9:16", duracion: "30s", genero: "WOMAN", formato: "STOCK", idea: "B", plataforma: "TT", version: 1, mes: "AUG26" }),
  "SPAPFISHFILTER_9X16_30S_WOMAN_STOCK_VIDEO_IDEAB_TT_V1_AUG26_RN",
);
eq(
  "static drops duration",
  buildFilename({ kind: "static", base: "NAMING", tamano: "1:1", genero: "WOMANMAN", formato: "STOCK", idea: "1", plataforma: "GG", version: 1, mes: "AUG26" }),
  "NAMING_1X1_WOMANMAN_STOCK_STATIC_IDEA1_GG_V1_AUG26_RN",
);
eq(
  "genero NA omitted",
  buildFilename({ kind: "static", base: "NAMING", tamano: "1:1", genero: "NA", formato: "STOCK", idea: "1", plataforma: "GG", version: 1, mes: "AUG26" }),
  "NAMING_1X1_STOCK_STATIC_IDEA1_GG_V1_AUG26_RN",
);
eq("normToken colon→x + spaces + upper", normToken("9:16 s"), "9X16S");
// Sheet-fidelity rules (2026-07-30)
eq("Género 'N/A' normalises to NA", normToken("N/A"), "NA");
eq(
  "'N/A' género is omitted from filename",
  buildFilename({ kind: "real", base: "T", tamano: "9:16", duracion: "25s", genero: "N/A", idea: "A1", plataforma: "FB", version: 1, mes: "AUG26" }),
  "T_9X16_25S_REAL_VIDEO_IDEAA1_FB_V1_AUG26_RN",
);
eq("hyphenated duration survives", normToken("20-30s"), "20-30S");
eq("size '2736 x 1260' → 2736X1260", normToken("2736 x 1260"), "2736X1260");
eq("'1.91:1' keeps the dot", normToken("1.91:1"), "1.91X1");
ok("hyphenated override is valid", isValidOverride("CASHBACK_9X16_20-30S_RN"));
// Regression: a missing Formato must not produce "WOMAN__VIDEO"
{
  const f = buildFilename({ kind: "normal", base: "T", tamano: "9:16", duracion: "15s-30s", genero: "WOMAN", formato: "", idea: "B", plataforma: "FB", version: 1, mes: "AUG26" });
  ok("no double underscore when a token is empty", !f.includes("__"));
  eq("empty token is dropped entirely", f, "T_9X16_15S-30S_WOMAN_VIDEO_IDEAB_FB_V1_AUG26_RN");
}
ok("valid override accepted", isValidOverride("CUSTOM_9X16_THING_RN"));
ok("invalid override rejected", !isValidOverride("bad name"));


// ── Obligatorios por Tipo de Asset ──
console.log("\n▶ Obligatorios — dependen del Tipo de Asset");

const fila = (o) => o;
const COMPLETA_VIDEO = fila({
  "Asignación": "Flor, Mony", "Marca": "Card", "# Entrega": "1ra entrega",
  "Tipo de Asset": "RP Video", "Concepto": "Un concepto", "Plataforma": "FB, GG",
  "Naming": "SPAPVOYTOURISM", "# Idea": "A1", "Tamaño": "9:16", "Duración": "10-40s",
});

eq("los 4 tipos de video piden lo mismo", ["RP Video","Normal Video","AIGC video","GIF"].every(t => tipoGroup(t) === "video"), true);
eq("Images es su propio grupo", tipoGroup("Images"), "images");
eq("Copies es su propio grupo", tipoGroup("Copies"), "copies");
eq("un tipo desconocido cae en el grupo más exigente", tipoGroup("Podcast"), "video");

eq("una fila de video completa no tiene faltantes", missingRequired(COMPLETA_VIDEO).length, 0);
eq("video exige Duración", missingRequired({ ...COMPLETA_VIDEO, "Duración": "" }).join(), "Duración");
eq('"-" en Duración cuenta como vacío', missingRequired({ ...COMPLETA_VIDEO, "Duración": "-" }).join(), "Duración");

// Images: mismo caso pero sin Duración — 5 de 5 filas reales del sheet no la traen.
const IMAGEN = { ...COMPLETA_VIDEO, "Tipo de Asset": "Images", "Duración": "" };
eq("Images NO exige Duración", missingRequired(IMAGEN).length, 0);

// Copies: las 2 filas reales del Brief 24/07 no traen Naming, # Idea ni Tamaño.
const COPY_REAL = {
  "Asignación": "Viri", "Marca": "Card", "# Entrega": "1ra entrega",
  "Tipo de Asset": "Copies", "Concepto": "15 Headlines + descripción", "Plataforma": "GG",
};
eq("Copies no exige Naming, # Idea ni Tamaño", missingRequired(COPY_REAL).length, 0);
eq("Copies SÍ exige Asignación", missingRequired({ ...COPY_REAL, "Asignación": "" }).join(), "Asignación");
eq("Copies SÍ exige Marca", missingRequired({ ...COPY_REAL, "Marca": "" }).join(), "Marca");

// La queja original de Pedro: no se crean tareas sin responsable.
eq("sin Asignación siempre falta, en los 3 grupos",
  ["RP Video","Images","Copies"].every(t => missingRequired({ ...COPY_REAL, "Tipo de Asset": t, "Asignación": "", "Naming":"X", "# Idea":"A1", "Tamaño":"9:16", "Duración":"10s" }).includes("Asignación")),
  true);

eq("video pide 9 campos (sin # Entrega desde oct-2026)", requiredFor("RP Video").length, 9);
eq("images pide 8", requiredFor("Images").length, 8);
eq("copies pide 5", requiredFor("Copies").length, 5);

// El fantasma: un copy no es un archivo con proporción.
eq("Copies NO genera entregables", generatesFiles("Copies"), false);
eq("Images sí genera entregables", generatesFiles("Images"), true);
eq("RP Video sí genera entregables", generatesFiles("RP Video"), true);

// ── Botones por estado × rol × asignación ──
console.log("\n▶ Botones — estado × rol × si es tu tarea");

const asignado = { isAssignee: true, role: "creative", hasAssignee: true };
const lead = { isAssignee: false, role: "lead", hasAssignee: true };
const leadAsignado = { isAssignee: true, role: "lead", hasAssignee: true };
const ajeno = { isAssignee: false, role: "creative", hasAssignee: true };
const labels = (s, c) => actionsFor(s, c).map(a => a.label).join(" · ");

eq("el asignado empieza una tarea por hacer", labels("todo", asignado), "Empezar");
eq("sin responsable no hay botón de empezar", labels("todo", { ...asignado, hasAssignee: false }), "");
eq("y se explica por qué", waitingLabel("todo", { ...asignado, hasAssignee: false }), "Falta responsable");
eq("un creativo ajeno no empieza tu tarea", labels("todo", ajeno), "");
// El lead/admin es REVISOR, no doer (Pedro 2026-08-21; el master ve todo, ver abajo): no ve "Empezar"
// ni "Mandar a revisión", ni aunque esté asignado a la tarea. Usa "Mover".
eq("el lead NO empieza (es revisor, no doer)", labels("todo", lead), "");
eq("un lead asignado tampoco empieza", labels("todo", leadAsignado), "");

eq("en progreso → mandar a revisión (especialista)", labels("in_progress", asignado), "Mandar a revisión");
eq("en progreso el lead NO manda a revisión (no hay a quién)", labels("in_progress", lead), "");
eq("en revisión el asignado sólo espera", labels("under_review", asignado), "");
eq("y se le dice", waitingLabel("under_review", asignado), "Esperando revisión");
// C2 (0127): revisada va a Pre-aprobados; el «Aprobar» es un paso aparte.
eq("en revisión el lead pre-aprueba o pide cambios", labels("under_review", lead), "Pre-aprobar · Mandar cambios");
eq("pre-aprobar lleva a pre_approved", actionsFor("under_review", lead)[0]?.to, "pre_approved");
eq("en pre-aprobados el lead aprueba o pide cambios", labels("pre_approved", lead), "Aprobar · Mandar cambios");
eq("aprobar desde pre-aprobados lleva a Listo para enviar", actionsFor("pre_approved", lead)[0]?.to, "completed");
eq("en pre-aprobados mandar cambios también exige texto", actionsFor("pre_approved", lead).find(a => a.tone === "danger")?.needsBody, true);
eq("en pre-aprobados el asignado sólo espera", labels("pre_approved", asignado), "");
eq("y se le dice que falta el Aprobar", waitingLabel("pre_approved", asignado), "Pre-aprobada, esperando aprobación");
eq("un admin aprueba una pre-aprobada (cualquier lead o admin)", labels("pre_approved", { isAssignee: false, role: "admin", hasAssignee: true }), "Aprobar · Mandar cambios");
eq("mandar cambios exige texto", actionsFor("under_review", lead).find(a => a.tone === "danger").needsBody, true);
eq("correcciones → retomar (especialista)", labels("in_corrections", asignado), "Retomar");
eq("correcciones: el lead no retoma", labels("in_corrections", lead), "");

// Master (Master Builder) VE TODO (PEDRO_OVERRIDE 2026-10-08): sus verbos de revisor + los
// de doer, asignado o no, para verificar la plataforma y meter mano. Lead/admin no cambian.
const master = { isAssignee: false, role: "master", hasAssignee: true };
const masterAsignado = { ...master, isAssignee: true };
const admin = { isAssignee: false, role: "admin", hasAssignee: true };
eq("master: empieza una tarea por hacer (aunque no sea suya)", labels("todo", master), "Empezar");
eq("master asignado: también empieza", labels("todo", masterAsignado), "Empezar");
eq("master: sin responsable sigue sin Empezar (primero se asigna)", labels("todo", { ...master, hasAssignee: false }), "");
eq("master: en progreso ve Mandar a revisión", labels("in_progress", master), "Mandar a revisión");
eq("master: Mandar a revisión usa submit_review (corre H.Ü.E en el workspace)", actionsFor("in_progress", master)[0]?.verb, "submit_review");
eq("master: en revisión pre-aprueba o pide cambios (pre-aprobar primero)", labels("under_review", master), "Pre-aprobar · Mandar cambios");
eq("master: en pre-aprobados aprueba o pide cambios", labels("pre_approved", master), "Aprobar · Mandar cambios");
eq("master: correcciones del lead → Retomar", labels("in_corrections", master), "Retomar");
eq("master: completado → Enviar a cliente", labels("completed", master), "Enviar a cliente");
eq("master: cambios del cliente → sin botón inline (banner del lead en la tarea)", labels("in_corrections", { ...master, clientChangesPending: true }), "");
eq("master: ve la marca de cambios del cliente", waitingLabel("in_corrections", { ...master, clientChangesPending: true }), "Cambios del cliente");
eq("master: no se le dice 'Esperando revisión' (él la resuelve)", waitingLabel("under_review", masterAsignado), null);
// La decisión 2026-08-21 sigue para lead y admin: revisores puros.
eq("admin: NO empieza", labels("todo", admin), "");
eq("admin: NO manda a revisión", labels("in_progress", admin), "");
eq("admin: NO retoma", labels("in_corrections", admin), "");
eq("lead asignado: sigue sin Mandar a revisión", labels("in_progress", leadAsignado), "");

// ── transicionRequiereLead (reap C1): el arrastre del tablero no salta el gate del lead ──
console.log("\n▶ transicionRequiereLead — gate por transición");
// Transiciones de DOER (un creativo asignado SÍ puede) → NO requieren lead.
eq("todo→in_progress es doer", transicionRequiereLead("todo", "in_progress"), false);
eq("in_progress→under_review es doer", transicionRequiereLead("in_progress", "under_review"), false);
eq("in_corrections→in_progress es doer", transicionRequiereLead("in_corrections", "in_progress"), false);
eq("in_corrections→under_review es doer", transicionRequiereLead("in_corrections", "under_review"), false);
// Transiciones de REVISOR → requieren lead (un creativo NO puede auto-aprobar/publicar/entregar).
ok("under_review→completed (aprobar) requiere lead", transicionRequiereLead("under_review", "completed"));
ok("under_review→pre_approved (pre-aprobar) requiere lead", transicionRequiereLead("under_review", "pre_approved"));
ok("pre_approved→completed (aprobar) requiere lead", transicionRequiereLead("pre_approved", "completed"));
ok("pre_approved→in_corrections (pedir cambios) requiere lead", transicionRequiereLead("pre_approved", "in_corrections"));
ok("completed→published (enviar a cliente) requiere lead", transicionRequiereLead("completed", "published"));
ok("completed→delivered (entregar) requiere lead", transicionRequiereLead("completed", "delivered"));
ok("under_review→in_corrections (pedir cambios) requiere lead", transicionRequiereLead("under_review", "in_corrections"));
ok("published→delivered requiere lead", transicionRequiereLead("published", "delivered"));

// ── Brief GREENLIT: derivado de sus tareas, visible 7 días (Pedro 2026-09-01) ──
console.log("\n▶ Brief Greenlit + ventana de 7 días");
{
  const AYER = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const HOY = new Date().toISOString();
  const VIEJO = new Date(Date.now() - 10 * 24 * 60 * 60 * 1000).toISOString();
  const d = (status, delivered_at) => ({ status, delivered_at });

  eq("un brief SIN tareas no está greenlit (si no, uno recién creado desaparecería)",
     greenlitDeBundle([]), null);
  eq("con una tarea en curso NO está greenlit",
     greenlitDeBundle([d("delivered", AYER), d("in_progress", null)]), null);
  eq("todas entregadas → greenlit con la fecha de la ÚLTIMA",
     greenlitDeBundle([d("delivered", AYER), d("delivered", HOY)]), HOY);
  eq("delivered SIN fecha no cuenta como entregada",
     greenlitDeBundle([d("delivered", null)]), null);

  ok("un brief en curso se sigue mostrando", bundleEnCurso({ greenlitAt: null }));
  ok("un brief greenlit AYER se sigue mostrando", bundleEnCurso({ greenlitAt: AYER }));
  ok("uno greenlit hace 10 días ya NO (vive en Entregas)", !bundleEnCurso({ greenlitAt: VIEJO }));

  // Reabrir una tarea revierte el greenlit SOLO — por eso se deriva y no se guarda.
  eq("reabrir una tarea quita el greenlit del brief",
     greenlitDeBundle([d("delivered", AYER), d("in_corrections", AYER)]), null);

  ok("la ventana del tablero y la de briefs son LA MISMA", MS_VENTANA_GREENLIT === 7 * 24 * 60 * 60 * 1000);
  ok("esGreenlitReciente(null) = false", !esGreenlitReciente(null));
}

// ── filtroBundle (reap S3): lead acotado a su(s) track(s); multi-track ve AMBOS ──
console.log("\n▶ filtroBundle — scope por rol + track");
const bReal = { member_ids: ["m1"], track: "real" };
const bNormal = { member_ids: ["m2"], track: "normal" };
// Creative: sólo lo suyo (por member_ids), sin importar track.
eq("creative ve sólo lo asignado", [bReal, bNormal].filter(filtroBundle("creative", "m1", null)).length, 1);
eq("creative sin identidad no ve nada", [bReal, bNormal].filter(filtroBundle("creative", null, null)).length, 0);
// Lead Real: sólo Real.
eq("lead Real ve sólo Real", [bReal, bNormal].filter(filtroBundle("lead", null, ["real"])).map((b) => b.track).join(), "real");
// FALSE-POSITIVE guard: un lead MULTI-TRACK debe ver AMBOS (no se le esconde el suyo).
eq("lead multi-track ve AMBOS tracks", [bReal, bNormal].filter(filtroBundle("lead", null, ["real", "normal"])).length, 2);
eq("lead sin tracks no ve nada (falla seguro)", [bReal, bNormal].filter(filtroBundle("lead", null, [])).length, 0);
// Admin/master: todo.
eq("admin ve todo", [bReal, bNormal].filter(filtroBundle("admin", null, null)).length, 2);
// Cambios del CLIENTE sin resolver (cancha del lead): el especialista NO ve esa tarea en
// el bundle — la MISMA exclusión que el tablero y Mi Trabajo (reap 2026-09-02, sweep S2).
{
  const enCorr = { id: "t1", status: "in_corrections", member_ids: ["m1"], track: "real" };
  const enProg = { id: "t2", status: "in_progress", member_ids: ["m1"], track: "real" };
  const conCambios = new Set(["t1"]);
  eq("creative NO ve su tarea in_corrections con cambios del cliente",
     [enCorr, enProg].filter(filtroBundle("creative", "m1", null, conCambios)).map((t) => t.id).join(), "t2");
  eq("sin cambios pendientes, la ve", [enCorr, enProg].filter(filtroBundle("creative", "m1", null)).length, 2);
  eq("el lead SÍ la ve (es su cancha)", [enCorr, enProg].filter(filtroBundle("lead", null, ["real"], conCambios)).length, 2);
}
// Cambios del CLIENTE (clientChangesPending): cancha del lead. El especialista NO
// retoma (la tarea sale de su lista); el lead los resuelve en la propia tarea (banner).
eq("cambios del cliente: el especialista NO retoma", labels("in_corrections", { ...asignado, clientChangesPending: true }), "");
eq("cambios del cliente: en el tablero no hay botón inline", labels("in_corrections", { ...lead, clientChangesPending: true }), "");
eq("cambios del cliente: al lead se le marca", waitingLabel("in_corrections", { ...lead, clientChangesPending: true }), "Cambios del cliente");
eq("sin cambios del cliente: el lead no ve esa marca", waitingLabel("in_corrections", lead), null);
eq("el cliente no mueve nada", ["todo","in_progress","under_review","in_corrections","pre_approved"].every(s => actionsFor(s, { isAssignee: false, role: "client", hasAssignee: true }).length === 0), true);
// Enviar al cliente es un paso APARTE de aprobar (decisión de Pedro): dos
// puertas del lead. El especialista no lo ve.
eq("completado: el lead puede enviar a cliente", labels("completed", lead), "Enviar a cliente");
eq("completado: el especialista no ve el botón", labels("completed", asignado), "");
eq("enviar a cliente usa el verbo send_client",
   actionsFor("completed", lead)[0].verb, "send_client");


// ── Plantilla de trabajo ──
console.log("\n▶ Plantilla de trabajo");

eq("los 4 tipos de video usan el guión",
   ["RP Video","Normal Video","AIGC video","GIF"].every(t => plantillaPara(t) === "guion"), true);
eq("Images usa la plantilla de estático", plantillaPara("Images"), "estatico");
// Cortinilla de cierre (legales) obligatoria: video y estático sí, copies no (gate de revisión).
ok("video requiere cortinilla", requiereCortinilla("guion") === true);
ok("estático requiere cortinilla", requiereCortinilla("estatico") === true);
ok("copies NO requiere cortinilla", requiereCortinilla("copies") === false);
// Portal: qué estados ve el cliente + a qué cubeta van (una tarea sacada de Greenlit a
// producción interna DEBE salir del portal — Pedro 2026-09-03).
ok("portal muestra published/in_corrections/delivered",
   ["published","in_corrections","delivered"].every((s) => ESTADOS_PORTAL.includes(s)));
ok("portal NO muestra estados internos (in_progress/under_review/completed/todo)",
   ["in_progress","under_review","pre_approved","completed","todo"].every((s) => !ESTADOS_PORTAL.includes(s)));
// C2 (0127): Pre-aprobados es interno — cuenta como «En producción», nunca en el portal.
ok("pre-aprobados cuenta como En producción del portal", ESTADOS_EN_PRODUCCION.includes("pre_approved"));
ok("En producción y portal no comparten estados", ESTADOS_EN_PRODUCCION.every((s) => !ESTADOS_PORTAL.includes(s)));
eq("el tablero pone Pre-aprobados entre En correcciones y Listo para enviar",
   KANBAN_STATUSES.slice(KANBAN_STATUSES.indexOf("in_corrections"), KANBAN_STATUSES.indexOf("completed") + 1).join(">"),
   "in_corrections>pre_approved>completed");
ok("En revisión ya no salta a Listo para enviar (pre-aprobar es obligatorio)", !canMove("under_review", "completed"));
ok("En revisión → Pre-aprobados", canMove("under_review", "pre_approved"));
ok("Pre-aprobados → Listo para enviar y → En correcciones",
   canMove("pre_approved", "completed") && canMove("pre_approved", "in_corrections"));
ok("Pre-aprobados no se publica directo al cliente", !canMove("pre_approved", "published"));
// Ni el «Mover» de un lead salta Pre-aprobar (security review 2026-12-17): sólo ese par.
ok("En revisión → Listo para enviar es el salto prohibido", saltoSinPreaprobar("under_review", "completed"));
eq("es el ÚNICO par prohibido para el override",
   KANBAN_STATUSES.flatMap((f) => KANBAN_STATUSES.filter((t) => saltoSinPreaprobar(f, t)).map((t) => `${f}>${t}`)).join(","),
   "under_review>completed");
eq("published → cubeta activas (por revisar)", bucketPortal("published"), "activas");
eq("in_corrections → cubeta revision", bucketPortal("in_corrections"), "revision");
eq("delivered → cubeta aprobado", bucketPortal("delivered"), "aprobado");

// estadoBriefPanel: gobierna el split panel/archivo Y qué briefs carga cargarPortal. El borde de
// 15 días es INCLUSIVO en "reciente" (día 15 sigue en el panel; día 16 pasa al archivo).
{
  const AHORA = Date.parse("2026-09-20T12:00:00Z");
  const haceDias = (d) => new Date(AHORA - d * 86400000).toISOString();
  eq("brief sin greenlit → activo", estadoBriefPanel(null, AHORA), "activo");
  eq("brief completado hoy → reciente (panel)", estadoBriefPanel(haceDias(0), AHORA), "reciente");
  eq("brief completado hace 15d (borde) → reciente (panel)", estadoBriefPanel(haceDias(15), AHORA), "reciente");
  eq("brief completado hace 16d → archivado", estadoBriefPanel(haceDias(16), AHORA), "archivado");
  eq("la ventana del panel son 15 días", DIAS_COMPLETADO_EN_PANEL, 15);
}
eq("Copies tiene la suya", plantillaPara("Copies"), "copies");
eq("un tipo desconocido cae en guión", plantillaPara("Podcast"), "guion");

// El mapa está separado del de obligatorios A PROPÓSITO. Hoy coinciden; si
// alguien los separa, que sea deliberado y no en silencio.
const equivalente = { guion: "video", estatico: "images", copies: "copies" };
eq("plantillaPara y tipoGroup siguen de acuerdo en los 6 tipos + desconocido",
   ["RP Video","Normal Video","AIGC video","GIF","Images","Copies","Podcast"]
     .every(t => equivalente[plantillaPara(t)] === tipoGroup(t)), true);

// Read-time: espejo del trigger — sólo lo HABLADO, a 200 pal/min (ceil(palabras × 3/10)).
console.log("\n▶ encabezadoPlano() — número del título = lugar real del plano");
eq("número viejo se cambia", encabezadoPlano("PLANO 3 - EXT. COCHERA - MCU", 2), "Plano 2 - EXT. COCHERA - MCU");
eq("minúsculas y dos puntos", encabezadoPlano("plano 10: int sala", 4), "Plano 4 - int sala");
eq("sin número escrito, se antepone", encabezadoPlano("EXT. COCHERA - MS", 1), "Plano 1 - EXT. COCHERA - MS");
eq("sólo \"Plano 5\"", encabezadoPlano("Plano 5", 3), "Plano 3");
eq("vacío", encabezadoPlano(null, 6), "Plano 6");
eq("\"Planos\" no es número", encabezadoPlano("Planos generales", 1), "Plano 1 - Planos generales");

eq("sin diálogo, 0s", readTimeS(""), 0);
eq("sólo espacios, 0s", readTimeS("   "), 0);
eq("null, 0s", readTimeS(null), 0);
eq("1 palabra → 1s", readTimeS("Hola"), 1);
eq("11 palabras habladas → 4s (200 pal/min: ceil(11×3/10)=ceil(3.3))",
   readTimeS("Hasta seis por ciento de cashback en todas tus compras diarias"), 4);
eq("espacios múltiples y saltos cuentan como uno",
   readTimeS("Hola   mundo\n\ncruel"), readTimeS("Hola mundo cruel"));
// No hablado: etiquetas de locutor "(...)" y negrita "**" NO cuentan.
eq("etiqueta de locutor no cuenta ('(Actriz 1) Hola mundo' → 2 palabras → 1s)",
   readTimeS("(Actriz 1) Hola mundo"), 1);
eq("dos locutores en una línea sólo cuentan lo hablado",
   readTimeS("(Actriz 1) ¿Y sin historial? (Actriz 2) Así es"),
   readTimeS("¿Y sin historial? Así es"));
eq("los ** de negrita no cuentan ('**tasa del 4%**' = 3 palabras)",
   readTimeS("con **tasa del 4%**"), readTimeS("con tasa del 4%"));
eq("línea que es SÓLO etiqueta → 0s", readTimeS("(Ambas)"), 0);
eq("soloHablado quita etiquetas y negrita (el conteo colapsa espacios, no importa el doble)",
   soloHablado("(Actriz 1) Pídelo en **DiDi**").replace(/\s+/g, " "), "Pídelo en DiDi");
eq("PALABRAS_POR_MINUTO = 200", PALABRAS_POR_MINUTO, 200);

// C1 (0125): ritmo aprendido. Sin ritmo = idéntico al trigger 0055 para 1..400 palabras.
{
  let distintos = 0;
  for (let n = 1; n <= 400; n++) {
    const d = Array.from({ length: n }, () => "palabra").join(" ");
    if (readTimeS(d) !== Math.ceil((n * 3) / 10) || readTimeS(d, MS_POR_PALABRA) !== readTimeS(d)) distintos++;
  }
  eq("sin ritmo aprendido, 1..400 palabras dan lo mismo que ceil(n×3/10)", distintos, 0);
}
eq("MS_POR_PALABRA = 300 (200 pal/min)", MS_POR_PALABRA, 300);
eq("palabrasHabladas no cuenta la etiqueta ni la negrita", palabrasHabladas("(Actriz 1) Pídelo en **DiDi**"), 3);
eq("palabrasHabladas de nada = 0", palabrasHabladas("  "), 0);
eq("a 400 ms/palabra, 11 palabras → ceil(4.4) = 5s",
   readTimeS("Hasta seis por ciento de cashback en todas tus compras diarias", 400), 5);
const m = (idea_id, palabras, segundos_equipo, legal_s = 0) => ({ idea_id, palabras_plano: [palabras], segundos_equipo, legal_s });
{
  // El contador redondea plano por plano: el ritmo se aprende con esa misma cuenta.
  const seis = Array(6).fill(13);
  const dialogo13 = Array(13).fill("hola").join(" ");
  eq("6 planos de 13 palabras que el equipo lee en 24 s → 307 ms", ritmoDeEjemplo(seis, 24), 307);
  eq("…y con 307 ms el contador vuelve a decir 24 s",
     seis.reduce((n) => n + readTimeS(dialogo13, 307), 0), 24);
  eq("(con total ÷ palabras = 308 ms habría dicho 30 s)", seis.reduce((n) => n + readTimeS(dialogo13, 308), 0), 30);
  eq("un plano sin palabras no cuenta", ritmoDeEjemplo([0, 20], 8), 400);
  eq("si ni el ritmo más rápido cabe → el tope bajo", ritmoDeEjemplo([100], 5), RITMO_MIN_MS);
  eq("si hasta el más lento cabe → el tope alto", ritmoDeEjemplo([10], 60), RITMO_MAX_MS);
  eq("la muestra usa palabras por plano", ritmoDeMuestras([1, 2, 3].map((i) => ({ idea_id: `t${i}`, palabras_plano: seis, segundos_equipo: 26, legal_s: 2 }))), 307);
}
eq("sin ejemplos → ritmo de siempre", ritmoDeMuestras([]), 300);
eq("2 ejemplos no bastan", ritmoDeMuestras([m("a", 50, 20), m("b", 50, 20)]), 300);
eq("3 ejemplos: (segundos − legal) ÷ palabras, la mediana", ritmoDeMuestras([m("a", 50, 22, 2), m("b", 40, 18, 2), m("c", 100, 42, 2)]), 400);
eq("par de ejemplos → promedio de los dos del centro", ritmoDeMuestras([m("a", 10, 3), m("b", 10, 4), m("c", 10, 5), m("d", 10, 6)]), 450);
eq("la misma tarea corregida 3 veces cuenta una vez (la más nueva)",
   ritmoDeMuestras([m("a", 50, 20), m("a", 50, 30), m("a", 50, 40)]), 300);
eq("…y su corrección más nueva es la que vale",
   ritmoDeMuestras([m("a", 100, 50), m("a", 100, 20), m("b", 100, 50), m("c", 100, 50)]), 500);
eq("un guion de 4 palabras no cuenta", ritmoDeMuestras([m("a", 4, 30), m("b", 50, 20), m("c", 50, 20)]), 300);
eq("legal ≥ segundos no cuenta", ritmoDeMuestras([m("a", 50, 2, 2), m("b", 50, 20), m("c", 50, 20)]), 300);
eq("un error de dedo (300 s en vez de 30) no mueve la mediana",
   ritmoDeMuestras([m("a", 100, 300), m("b", 100, 30), m("c", 100, 30)]), 300);
eq("tope alto: 750 ms", ritmoDeMuestras([m("a", 10, 60), m("b", 10, 60), m("c", 10, 60)]), RITMO_MAX_MS);
eq("tope bajo: 150 ms", ritmoDeMuestras([m("a", 100, 5), m("b", 100, 5), m("c", 100, 5)]), RITMO_MIN_MS);
eq("sólo cuentan las 20 tareas más nuevas",
   ritmoDeMuestras([...Array.from({ length: 20 }, (_, i) => m(`n${i}`, 100, 50)), ...Array.from({ length: 30 }, (_, i) => m(`v${i}`, 100, 20))]), 500);
eq("ejemplos sin tarea (borrada) cuentan cada uno", ritmoDeMuestras([m(null, 100, 40), m(null, 100, 40), m(null, 100, 40)]), 400);
eq("siempre entero", Number.isInteger(ritmoDeMuestras([m("a", 7, 3), m("b", 7, 3), m("c", 7, 3)])), true);
eq("26 s a 300 ms → 87 palabras", palabrasEnSegundos(26), 87);
eq("26 s a 400 ms → 65 palabras", palabrasEnSegundos(26, 400), 65);

// Duración
eq("'15-30s' se lee como rango", JSON.stringify(parseDuracion("15-30s")), '{"min":15,"max":30}');
eq("'30s' es un punto", JSON.stringify(parseDuracion("30s")), '{"min":30,"max":30}');
eq("'-' no es duración", parseDuracion("-"), null);
eq("vacío tampoco", parseDuracion(""), null);
eq("texto libre tampoco", parseDuracion("lo que salga"), null);

// Presupuesto de diálogo del writer = OBJETIVO − 2s de cortinilla legal, donde el
// objetivo = tope del rango − colchón (mitad del rango, mín COLCHON_MIN_S s). El objetivo
// nunca se sienta pegado al tope: apuntar al máx dejaba el video en el borde y los guiones
// fallaban por tiempo (Pedro, 2026-08-27). Rango ancho "30-40" → centro 35; valor único
// "30" → 4s por debajo (26) con 30 como TOPE DURO; el guard mide contra esto.
eq("la cortinilla legal son 2s fijos", LEGAL_SECONDS, 2);
eq("el colchón mínimo bajo el tope son 4s", COLCHON_MIN_S, 4);
eq("'30-40s' rango ancho → objetivo 35 (centro), presupuesto 33", presupuestoDialogoS(["30-40s"]), 33);
eq("'30s' punto → objetivo 26 (4s bajo el tope duro 30), presupuesto 24", presupuestoDialogoS(["30s"]), 24);
eq("'40s' punto → objetivo 36 (4s bajo 40), presupuesto 34", presupuestoDialogoS(["40s"]), 34);
eq("rango angosto '30-35s' → colchón forzado a 4 → objetivo 31, presupuesto 29", presupuestoDialogoS(["30-35s"]), 29);
eq("toma el objetivo MÁS LARGO del fan-out (30-40 → 35)", presupuestoDialogoS(["15s", "30-40s", "20s"]), 33);
eq("rango impar → floor ('15-30s' colchón 7.5 → objetivo 22.5 → 22, −2 = 20)", presupuestoDialogoS(["15-30s"]), 20);
eq("sin duración legible → null (sin tope)", presupuestoDialogoS([]), null);
eq("'-' y null no dan tope", presupuestoDialogoS(["-"]), null);
eq("piso de 1s (nunca ≤0)", presupuestoDialogoS(["1s"]), 1);
// El TOPE DURO nunca se rebasa: para un punto "40s" el total (diálogo + 2s legal) aterriza
// en 36 = 40 − 4, dejando el colchón entero por debajo del límite crítico.
eq("valor único aterriza 4s bajo el tope duro ('40s' → 34 + 2 = 36 ≤ 40)", presupuestoDialogoS(["40s"]) + LEGAL_SECONDS, 36);

// Las instrucciones del deck son PLACEHOLDER, jamás valor inicial.
const plano = nuevoPlano(1);
const estatico = nuevoEstatico(1);
const textos = [...Object.values(PLACEHOLDER_GUION), ...Object.values(PLACEHOLDER_ESTATICO)];
eq("un plano nuevo llega con todos los campos de texto vacíos",
   Object.entries(plano).filter(([k]) => !["orden","es_cierre"].includes(k)).every(([,v]) => v === null), true);
eq("un estático nuevo también",
   Object.entries(estatico).filter(([k]) => k !== "orden").every(([,v]) => v === null), true);
eq("ninguna instrucción del deck aparece como dato",
   [...Object.values(plano), ...Object.values(estatico)]
     .some(v => typeof v === "string" && textos.includes(v)), false);


// ── Real Person vs Normal: no son la misma plantilla ──
console.log("\n▶ Variantes del guión");
eq("RP Video es la variante Real", varianteGuion("RP Video"), "real");
eq("Normal Video es Normal", varianteGuion("Normal Video"), "normal");
eq("AIGC video también es Normal", varianteGuion("AIGC video"), "normal");
eq("GIF también", varianteGuion("GIF"), "normal");

eq("en Real habla la Actriz / Actor", voz("RP Video"), "Actriz / Actor");
eq("en Normal habla una voz en off", voz("Normal Video"), "Mujer/Hombre (V.O)");

eq("Real numera el plano por locación", placeholdersGuion("RP Video").titulo, "Plano 1 - int. locación - MS");
eq("Normal lo numera por fondo", placeholdersGuion("Normal Video").titulo, "Plano 1 - fondo");
ok("Normal guía el diálogo con el máximo de 5 seg",
   placeholdersGuion("Normal Video").dialogo.includes("5 seg"));

ok("sólo Real lleva la nota de actriz/outfits", notaGlobal("RP Video")?.includes("outfits"));
eq("Normal no lleva nota global", notaGlobal("Normal Video"), null);

eq("las dos variantes difieren en el hook",
   placeholdersGuion("RP Video").hook_narrativo === placeholdersGuion("Normal Video").hook_narrativo,
   false);

// ── Bundle: filtro por rol + orden estable ──
console.log("\n▶ Bundle");
const { compararBundle, posicionEnBundle } = await import("../src/lib/bundle.ts");

const T = (id, code, member_ids = [], track = "real") => ({ id, code, member_ids, track });
const tareas = [T("b", "A2", ["m1"]), T("a", "A1", ["m2"]), T("c", null, ["m1"]), T("d", "B1", [])];

// El lead ahora se acota a su(s) track(s) (reap S3): con su track ve los suyos (aquí
// todos son 'real'); sin track otorgado no ve nada (falla seguro).
eq("el lead ve su track", tareas.filter(filtroBundle("lead", null, ["real"])).length, 4);
eq("el especialista sólo lo suyo", tareas.filter(filtroBundle("creative", "m1", null)).length, 2);
eq("especialista SIN identidad → bundle vacío, no 'todo'",
   tareas.filter(filtroBundle("creative", null, null)).length, 0);

const orden = [...tareas].sort(compararBundle).map((t) => t.id).join(",");
eq("orden por código, sin código al final", orden, "a,b,d,c");
eq("el orden es estable entre cargas",
   [...tareas].reverse().sort(compararBundle).map((t) => t.id).join(","), orden);

const ordenadas = [...tareas].sort(compararBundle);
const pos = posicionEnBundle(ordenadas, "b");
eq("posición 2/4 con vecinos correctos",
   `${pos.indice + 1}/${pos.total}:${pos.anterior?.id}→${pos.siguiente?.id}`, "2/4:a→d");
eq("tarea fuera del bundle filtrado → índice -1 (flechas apagadas)",
   posicionEnBundle(ordenadas.filter(filtroBundle("creative", "m1")), "a").indice, -1);
eq("la primera no tiene anterior", posicionEnBundle(ordenadas, "a").anterior, null);
eq("la última no tiene siguiente", posicionEnBundle(ordenadas, "c").siguiente, null);

// ── Briefs: Real y Normal del mismo día en UN card (Pedro 2026-11-12) ──
{
  const { agruparBundles, juntarPorFecha, ordenDeTarjeta, desgloseDeBundle } = await import("../src/lib/bundle.ts");
  const tk = (id, brief_id, track, code, extra = {}) => ({
    id, brief_id, track, code, brief_title: "Brief 30/10", brief_tab: track, status: "todo",
    delivered_at: null, member_ids: [], paquete_id: null, ...extra,
  });
  const tareasB = [
    tk("r1", "BR", "real", "A1"), tk("r2", "BR", "real", "B1"),
    tk("n1", "BN", "normal", "A1"),
    tk("s1", "BS", "real", "A1", { brief_title: "Manual" }), // sin fecha: queda solo
    tk("v1", "BV", "normal", "A1", { brief_title: "Brief 23/10" }),
  ];
  const fechas = new Map([["BR", "2026-10-30"], ["BN", "2026-10-30"], ["BS", null], ["BV", "2026-10-23"]]);
  const cards = juntarPorFecha(agruparBundles(tareasB), fechas);
  eq("Real y Normal del 30/10 son un card; sin fecha y otra fecha quedan aparte", cards.length, 3);
  const c30 = cards.find((c) => c.brief_ids.length > 1);
  eq("…el card junto lleva las dos pestañas, la Real primero", c30?.brief_ids.join(","), "BR,BN");
  eq("…y las 3 tareas", c30?.tasks.length, 3);
  eq("…se nombra por la pestaña Real", c30?.brief_id, "BR");
  eq("…y dice cuántas de cada una", desgloseDeBundle(c30?.tasks ?? []), "Real 2 · Normal 1");
  eq("sólo Normal → sin 'Real 0'", desgloseDeBundle([{ track: "normal" }]), "Normal 1");
  eq("el card más grande va primero", cards[0].brief_ids.join(","), "BR,BN");
  eq("juntar no cambia el resultado si se repite (estable)",
     juntarPorFecha(agruparBundles([...tareasB].reverse()), fechas).map((c) => c.brief_ids.join(",")).join("|"),
     cards.map((c) => c.brief_ids.join(",")).join("|"));

  const ahora = new Date().toISOString();
  const medio = juntarPorFecha(agruparBundles([
    tk("g1", "BR", "real", "A1", { status: "delivered", delivered_at: ahora }),
    tk("g2", "BN", "normal", "A1"),
  ]), fechas);
  eq("una pestaña entregada y la otra no → el card NO está Greenlit", medio[0].greenlitAt, null);

  // El orden del card (por paquete) es el de las flechas de la tarea.
  const conPaq = [
    tk("x1", "BR", "real", "A1", { paquete_id: "PZ" }), tk("x2", "BN", "normal", "A1", { paquete_id: "PA" }),
    tk("x3", "BR", "real", "B1", { paquete_id: null }), tk("x4", "BR", "real", "C1", { paquete_id: "PA" }),
  ];
  eq("orden del card: paquetes por nombre, 'Sin paquete' al final",
     ordenDeTarjeta(conPaq, [{ id: "PZ", nombre: "Zeta" }, { id: "PA", nombre: "Alfa" }]).map((t) => t.id).join(","),
     "x2,x4,x1,x3");
}

// ── Liga de entrega: sólo http/https (se pinta como href) ──
console.log("\n▶ URL de entrega");
const { urlSegura } = await import("../src/lib/url-segura.ts");
ok("https pasa", urlSegura("https://drive.google.com/abc"));
ok("http pasa", urlSegura("http://dropbox.com/x"));
eq("javascript: NO pasa", urlSegura("javascript:alert(1)"), false);
eq("data: NO pasa", urlSegura("data:text/html,<script>"), false);
eq("texto suelto NO pasa", urlSegura("drive.google.com"), false);

// ── Íconos: content type derivado del Tipo de Asset ──
console.log("\n▶ Content type");
const { contentType, canales } = await import("../src/lib/iconos.ts");
eq("RP Video → persona real", contentType("RP Video").label, "Video persona real");
eq("Normal Video → animado", contentType("Normal Video").label, "Video animado");
eq("Images → estática", contentType("Images").label, "Imagen estática");
eq("desconocido → animado (no revienta)", contentType("Loquesea").label, "Video animado");
eq("FB trae su etiqueta", canales(["FB"])[0].label, "Facebook");
eq("EC cae en neutro", canales(["EC"])[0].color, "var(--muted-foreground)");

// ── Referencias: sniff por magic bytes + plataforma ──
console.log("\n▶ Referencias");
const { sniffImageMime, plataformaDeUrl, parseReferencias } = await import("../src/lib/referencia.ts");
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
const JPG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]);
const WEBP = new Uint8Array([0x52,0x49,0x46,0x46,0,0,0,0,0x57,0x45,0x42,0x50]);
const EXE = new Uint8Array([0x4d, 0x5a, 0x90, 0x00, 0, 0, 0, 0, 0, 0, 0, 0]); // MZ
eq("PNG por magic bytes", sniffImageMime(PNG), "image/png");
eq("JPEG por magic bytes", sniffImageMime(JPG), "image/jpeg");
eq("WebP por magic bytes", sniffImageMime(WEBP), "image/webp");
eq("un .exe (MZ) renombrado a .png se rechaza", sniffImageMime(EXE), null);
eq("TikTok detectado", plataformaDeUrl("https://www.tiktok.com/@x/video/1"), "tiktok");
eq("Drive detectado", plataformaDeUrl("https://drive.google.com/file/d/abc"), "drive");
eq("basura → otro", plataformaDeUrl("no soy url"), "otro");

// parseReferencias: SÓLO una URL real se numera "Referencia N"; el resto es texto
eq("vacío → sin segmentos", parseReferencias("").length, 0);
// El bug que reportó Pedro: "-" (sin valor del sheet) NO debe generar pastilla.
eq("un guion '-' → NADA (era un falso Referencia 1)", parseReferencias("-").length, 0);
eq("centinela n/a → nada", parseReferencias("N/A").length, 0);
eq("una URL → Referencia 1", parseReferencias("https://drive.google.com/x")[0].label, "Referencia 1");
eq("una URL es tipo ref", parseReferencias("https://drive.google.com/x")[0].tipo, "ref");
ok("y es abrible", !!parseReferencias("https://drive.google.com/x")[0].url);
eq("dos URLs → 2 referencias",
   parseReferencias("https://a.com/1\nhttps://b.com/2").length, 2);
eq("la segunda es Referencia 2",
   parseReferencias("https://a.com/1\nhttps://b.com/2")[1].label, "Referencia 2");
eq("un nombre (no URL) es tipo texto, no una pastilla",
   parseReferencias("TOURISM_9X16 IDEA 1_TT.mp4")[0].tipo, "texto");
eq("el texto se conserva tal cual",
   parseReferencias("TOURISM_9X16 IDEA 1_TT.mp4")[0].texto, "TOURISM_9X16 IDEA 1_TT.mp4");
// mezcla: el "-" se descarta, la URL se numera desde 1, el texto queda como texto
{
  const segs = parseReferencias("-\nhttps://a.com/1\nRecrear el tono");
  eq("mezcla → 2 segmentos (el '-' fuera)", segs.length, 2);
  eq("mezcla: la URL es Referencia 1 (numera sólo URLs)", segs[0].label, "Referencia 1");
  eq("mezcla: el texto queda como texto", segs[1].tipo, "texto");
}
// El shape que produce el Apps Script mejorado para un chip/hipervínculo de Drive:
// "ETIQUETA VISIBLE\nURL_REAL". La etiqueta queda como texto y la URL escondida
// se vuelve el botón "Ver referencia" (antes la URL se perdía por completo).
{
  const drive = "https://drive.google.com/file/d/1ABlmVKU588gts6k2ONGghDiKulSQLJ9J/view?usp=share_link";
  const segs = parseReferencias(`VIDEO_IDEA 1.mp4\n${drive}`);
  eq("chip → 2 segmentos (etiqueta + liga)", segs.length, 2);
  eq("chip: la etiqueta visible queda como texto", segs[0].tipo, "texto");
  eq("chip: la liga recuperada es una referencia abrible", segs[1].tipo, "ref");
  eq("chip: conserva la URL completa de Drive", segs[1].url, drive);
}

// 2026-12-14 (Pedro: "varias ligas de referencia salen vacías"): DiDi escribe varias
// referencias como "Nombre: liga", una por renglón. Antes sólo contaba un renglón que
// era SÓLO la liga → estas salían como texto y la tarea no enseñaba ninguna.
{
  const celda = "Referencia 1: https://s3-mxpu.didiglobal.com/a/4311 \n\nImagen 1: https://s3-mxpu.didiglobal.com/a/64f1 \n\nImagen 2: https://s3-mxpu.didiglobal.com/a/983a";
  const refs = parseReferencias(celda).filter((s) => s.tipo === "ref");
  eq("nombre: liga → 3 referencias abribles", refs.length, 3);
  eq("el nombre del sheet es su nombre", refs.map((r) => r.label).join("|"), "Referencia 1|Imagen 1|Imagen 2");
  eq("la liga queda sin el nombre", refs[1].url, "https://s3-mxpu.didiglobal.com/a/64f1");
  eq("nombre con espacios", parseReferencias("Video para Imagen: https://a.com/v")[0].label, "Video para Imagen");
  const sep = parseReferencias("Imagen 1:\nhttps://a.com/x");
  eq("nombre en un renglón y liga en el siguiente → 1 referencia", sep.length, 1);
  eq("…con ese nombre", sep[0].label, "Imagen 1");
  const solo = parseReferencias("Nota suelta:");
  eq("un 'Nombre:' sin liga se queda como texto tal cual", solo[0].texto, "Nota suelta:");
  const frase = parseReferencias("Creativo: podemos retomar la Red Flag y que el mismo actor lo haga: https://www.tiktok.com/@d/video/1");
  eq("una frase larga antes de la liga no es nombre: texto + Referencia 1", frase.map((s) => s.tipo).join(","), "texto,ref");
  eq("…y la liga se llama Referencia 1", frase[1].label, "Referencia 1");
  eq("signo final pegado a la liga se quita", parseReferencias("Mira (https://a.com/x).")[0].url, "https://a.com/x");
  eq("…y el paréntesis no queda en el nombre", parseReferencias("Mira (https://a.com/x).")[0].label, "Mira");
  const dos = parseReferencias("A: https://a.com/1 B: https://b.com/2").filter((s) => s.tipo === "ref");
  eq("dos ligas en un renglón → dos referencias con su nombre", dos.map((r) => r.label).join("|"), "A|B");
  eq("un ')' que es parte de la liga se queda", parseReferencias("Imagen 1: https://en.wikipedia.org/wiki/Foo_(bar)")[0].url, "https://en.wikipedia.org/wiki/Foo_(bar)");
  eq("comillas alrededor de la liga se quitan", parseReferencias("Imagen 1: “https://x.com/a”")[0].url, "https://x.com/a");
  eq("…y del nombre", parseReferencias("Imagen 1: “https://x.com/a”")[0].label, "Imagen 1");
  eq("[Nombre](liga) → nombre sin corchetes", parseReferencias("[Imagen](https://x.com/a)")[0].label, "Imagen");
  eq("sin nombre después de una con nombre → Referencia 2", parseReferencias("Imagen 1: https://a.com/1\nhttps://b.com/2")[1].label, "Referencia 2");
}

const { urlDeLinea } = await import("../src/lib/referencia.ts");
eq("http se abre tal cual", urlDeLinea("https://drive.google.com/x"), "https://drive.google.com/x");
eq("www. se le antepone https", urlDeLinea("www.tiktok.com/@x"), "https://www.tiktok.com/@x");
eq("dominio con path se abre", urlDeLinea("drive.google.com/file/d/abc"), "https://drive.google.com/file/d/abc");

// Ligas cortas en tarjetas de cambio (2026-12-17)
const { partirLigas, ligaCorta } = await import("../src/lib/referencia.ts");
const J = (x) => JSON.stringify(x);
const DBX = "https://www.dropbox.com/scl/fo/9xyln4i6i7b3ktg3acwfz/AIfeKfbnG1NHzT8lhJ86jk0?rlkey=tu6373fyf83otw3nsolzw497x&dl=0";
eq("liga corta: host + /…", ligaCorta(DBX), "dropbox.com/…");
eq("liga corta sin path: sólo host", ligaCorta("https://www.runna.mx/"), "runna.mx");
eq("partir: texto + liga + punto final", J(partirLigas(`Ver ${DBX}.`)), J([
  { tipo: "texto", texto: "Ver " }, { tipo: "liga", url: DBX, corta: "dropbox.com/…" }, { tipo: "texto", texto: "." },
]));
eq("partir: www. se abre con https", J(partirLigas("en www.tiktok.com/@x ok")[1]), J({ tipo: "liga", url: "https://www.tiktok.com/@x", corta: "tiktok.com/…" }));
eq("partir: sin ligas = un solo texto", J(partirLigas("Cambiar el tono")), J([{ tipo: "texto", texto: "Cambiar el tono" }]));
eq("partir: javascript: no es liga", partirLigas("javascript:alert(1)").every((p) => p.tipo === "texto"), true);
eq("partir: dos ligas", partirLigas("a https://x.com/1 y https://y.com/2").filter((p) => p.tipo === "liga").length, 2);
eq("partir: texto vacío", partirLigas("").length, 0);
eq("un archivo .mp4 NO es URL", urlDeLinea("asset_final.mp4"), null);
eq("texto suelto NO es URL", urlDeLinea("recrear este asset"), null);

// ── referencia-lectura-url (0064): H.Ü.E lee referencias — clasificar, export, parsear ──
console.log("\n▶ referencia-lectura-url · clasificar ligas + export + parseo");
{
  const { clasificarReferencia, urlExportGoogle, recortarLectura, extraerCaptionTracks, elegirPista, parseTimedText, decodificarEntidades, etiquetaLectura, palabras, LECTURA_MAX_CHARS, MAX_REFS_LEIDAS } =
    await import("../src/lib/referencia-lectura-url.ts");
  const DOC = "https://docs.google.com/document/d/1AbCdEfGhIjKlMnOpQrStUvWxYz0123456789/edit?usp=sharing";
  let c = clasificarReferencia(DOC);
  eq("Google Doc → tipo doc", c.tipo, "doc");
  eq("Google Doc → id", c.id, "1AbCdEfGhIjKlMnOpQrStUvWxYz0123456789");
  eq("Google Doc → canónica sin ?usp (misma liga = una lectura)", c.canonica, "https://docs.google.com/document/d/1AbCdEfGhIjKlMnOpQrStUvWxYz0123456789");
  eq("Slides → tipo slides", clasificarReferencia("https://docs.google.com/presentation/d/1AbCdEfGhIjKlMnOpQrStUvWxYz0123456789/edit#slide=id.p").tipo, "slides");
  eq("Sheets → tipo sheet", clasificarReferencia("https://docs.google.com/spreadsheets/d/1AbCdEfGhIjKlMnOpQrStUvWxYz0123456789/edit?gid=0").tipo, "sheet");
  c = clasificarReferencia("https://drive.google.com/file/d/1ABlmVKU588gts6k2ONGghDiKulSQLJ9J/view?usp=share_link");
  eq("Drive file → tipo drive", c.tipo, "drive");
  eq("Drive file → id", c.id, "1ABlmVKU588gts6k2ONGghDiKulSQLJ9J");
  eq("Drive open?id= → drive", clasificarReferencia("https://drive.google.com/open?id=1ABlmVKU588gts6k2ONGghDiKulSQLJ9J").tipo, "drive");
  eq("YouTube watch → youtube", clasificarReferencia("https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=10s").id, "dQw4w9WgXcQ");
  eq("youtu.be → mismo id", clasificarReferencia("https://youtu.be/dQw4w9WgXcQ?si=abc").id, "dQw4w9WgXcQ");
  eq("shorts → mismo id", clasificarReferencia("https://youtube.com/shorts/dQw4w9WgXcQ").id, "dQw4w9WgXcQ");
  eq("YouTube canónica = watch?v=", clasificarReferencia("https://youtu.be/dQw4w9WgXcQ").canonica, "https://www.youtube.com/watch?v=dQw4w9WgXcQ");
  eq("YouTube con id chueco → otro", clasificarReferencia("https://www.youtube.com/watch?v=corto").tipo, "otro");
  // TikTok (Tier 2): liga completa → id + canónica @usuario/video; liga corta → tiktok sin id.
  c = clasificarReferencia("https://www.tiktok.com/@scout2015/video/6718335390845095173?is_copy_url=1&lang=es");
  eq("TikTok completo → tiktok", c.tipo, "tiktok");
  eq("TikTok completo → id numérico", c.id, "6718335390845095173");
  eq("TikTok canónica @usuario/video (sin query)", c.canonica, "https://www.tiktok.com/@scout2015/video/6718335390845095173");
  eq("TikTok /photo → tiktok", clasificarReferencia("https://www.tiktok.com/@u/photo/7300000000000000000").tipo, "tiktok");
  c = clasificarReferencia("https://vt.tiktok.com/ZSabc123/");
  eq("TikTok liga corta → tiktok", c.tipo, "tiktok");
  eq("TikTok liga corta → sin id (lo resuelve oEmbed)", c.id, null);
  eq("TikTok liga corta → canónica normalizada", c.canonica, "https://vt.tiktok.com/ZSabc123");
  eq("TikTok perfil (sin video) → otro", clasificarReferencia("https://www.tiktok.com/@usuario").tipo, "otro");
  eq("basura → otro sin explotar", clasificarReferencia("no soy url").tipo, "otro");
  eq("otro: canónica sin #hash", clasificarReferencia("https://x.com/a/b#frag").canonica, "https://x.com/a/b");

  eq("export doc = txt", urlExportGoogle("doc", "ID"), "https://docs.google.com/document/d/ID/export?format=txt");
  eq("export slides = txt", urlExportGoogle("slides", "ID"), "https://docs.google.com/presentation/d/ID/export/txt");
  eq("export sheet = csv", urlExportGoogle("sheet", "ID"), "https://docs.google.com/spreadsheets/d/ID/export?format=csv");
  eq("export drive = uc download", urlExportGoogle("drive", "ID"), "https://drive.google.com/uc?export=download&id=ID");
  eq("export youtube = null", urlExportGoogle("youtube", "ID"), null);

  eq("recortar: corto queda igual", recortarLectura("hola\r\n\n\n\nmundo  "), "hola\n\nmundo");
  const largo = "x".repeat(LECTURA_MAX_CHARS + 500);
  ok("recortar: respeta el tope (+ marca de corte)", recortarLectura(largo).length <= LECTURA_MAX_CHARS + 6);
  ok("recortar: avisa que sigue", recortarLectura(largo).endsWith("[…]"));
  eq("palabras()", palabras("uno dos  tres\ncuatro"), 4);
  ok("tope de referencias por tarea es 3", MAX_REFS_LEIDAS === 3);

  // captionTracks embebido en el HTML de watch (con strings que traen corchetes)
  const html = 'var x = {"captions":{"playerCaptionsTracklistRenderer":{"captionTracks":[{"baseUrl":"https://www.youtube.com/api/timedtext?v=1&lang=en","name":{"simpleText":"English [auto]"},"languageCode":"en","kind":"asr"},{"baseUrl":"https://www.youtube.com/api/timedtext?v=1&lang=es","languageCode":"es"}],"audioTracks":[]}}};';
  const pistas = extraerCaptionTracks(html);
  eq("captionTracks: 2 pistas", pistas.length, 2);
  eq("elegirPista prefiere español humano", elegirPista(pistas)?.languageCode, "es");
  eq("elegirPista: sin español → inglés", elegirPista([pistas[0]])?.languageCode, "en");
  eq("sin captionTracks → []", extraerCaptionTracks("<html>nada</html>").length, 0);
  eq("captionTracks roto → [] sin explotar", extraerCaptionTracks('"captionTracks":[{"baseUrl":').length, 0);

  const xml = '<?xml version="1.0"?><transcript><text start="0" dur="1">Hola &amp;#39;mundo&amp;#39;</text><text start="1" dur="2">segunda &lt;b&gt;línea&lt;/b&gt;</text></transcript>';
  eq("timedtext → texto corrido, entidades decodificadas (doble)", parseTimedText(xml), "Hola 'mundo' segunda línea");
  eq("decodificar &quot;", decodificarEntidades("&quot;a&quot;"), '"a"');

  const base = { url: "u", tipo: "doc", titulo: null, texto: "uno dos tres", chars: 12, error: null, leida_at: "2026-09-03T00:00:00Z" };
  eq("etiqueta leída → ok", etiquetaLectura({ ...base, estado: "leida" }, "doc").tono, "ok");
  ok("etiqueta leída cuenta palabras", etiquetaLectura({ ...base, estado: "leida" }, "doc").texto.includes("3 palabras"));
  eq("etiqueta privada → aviso", etiquetaLectura({ ...base, estado: "privada" }, "doc").tono, "aviso");
  ok("etiqueta privada explica cómo compartir", etiquetaLectura({ ...base, estado: "privada" }, "doc").texto.includes("cualquiera con la liga"));
  eq("etiqueta parcial (YouTube sin transcripción) → aviso", etiquetaLectura({ ...base, estado: "parcial", tipo: "youtube" }, "youtube").tono, "aviso");
  ok("etiqueta parcial TikTok dice 'caption'", etiquetaLectura({ ...base, estado: "parcial", tipo: "tiktok" }, "tiktok").texto.includes("caption"));
  ok("sin lectura y plataforma no soportada → dice que aún no la lee", etiquetaLectura(null, "otro").texto.includes("aún no lee"));
  ok("sin lectura y Google → la lee al generar", etiquetaLectura(null, "doc").texto.includes("al generar"));
}

// ── hue-diff: borrador→publicado (aprender de ediciones) ──
console.log("\n▶ hue-diff · aprender de ediciones");
const { diffGuion, diffCopy, esEdicionUtil, esCambioDeEstilo } = await import("../src/lib/hue-diff.ts");
const P = (accion, copy_in, dialogo) => ({ titulo: null, accion, copy_in, sfx: null, gfx: null, edicion: null, dialogo });
const borrador = [
  P("Mujer camina", "DiDi Card", "(Actriz) Pide tu préstamo hoy"),
  P("Cierre", "Descarga", "(VO) Descarga la app"),
];
// Sólo cambió el diálogo del plano 1 (6 campos comparables, 1 cambiado → editRate 1/6).
const publicado = [
  P("Mujer camina", "DiDi Card", "(Actriz) Solicita tu préstamo hoy"),
  P("Cierre", "Descarga", "(VO) Descarga la app"),
];
const dg = diffGuion(borrador, publicado);
eq("diffGuion: 1 cambio", dg.cambios.length, 1);
eq("diffGuion: el cambio es el Diálogo del Plano 1", dg.cambios[0].campo, "Diálogo");
eq("diffGuion: editRate 1/6 ≈ 17%", Math.round(dg.editRate * 100), 17);
ok("una edición moderada SÍ sirve para aprender", esEdicionUtil(dg));
ok("un guión intacto NO sirve (nada que aprender)", !esEdicionUtil(diffGuion(borrador, borrador)));
const reemplazo = [P("Algo distinto", "Otro copy", "(X) Otra cosa"), P("Y otro", "Más", "(Y) Distinto")];
ok("un reemplazo total NO sirve (no fue una edición)", !esEdicionUtil(diffGuion(borrador, reemplazo)));
// esCambioDeEstilo: separa correcciones de HECHO (cifras/legales) de las de redacción.
eq("cambio SÓLO de cifra no es estilo", esCambioDeEstilo({ plano: 1, campo: "Copy", antes: "Hasta $46,800 M.N.", despues: "Hasta $50,000 M.N." }), false);
eq("cambio de redacción sí es estilo", esCambioDeEstilo({ plano: 1, campo: "Diálogo", antes: "Pide tu préstamo", despues: "Solicita tu préstamo" }), true);
// diffCopy: mismo shape para estáticos (plano 0).
const dc = diffCopy(
  { copy_titulo: "Tu DiDi Card", copy_subtitulo: "Sin anualidad", copy_cta: "Pídela", legales_extra: null },
  { copy_titulo: "Tu DiDi Card", copy_subtitulo: "Sin anualidad", copy_cta: "Solicítala", legales_extra: null },
);
eq("diffCopy: 1 cambio (CTA)", dc.cambios.length, 1);
eq("diffCopy: el campo es CTA", dc.cambios[0].campo, "CTA");

// ── Diálogo: (Quien) marca quién habla en la vista del cliente ──
console.log("\n▶ Diálogo del cliente");
const { parseDialogo } = await import("../src/lib/dialogo.ts");
eq("vacío → sin segmentos", parseDialogo("").length, 0);
eq("sin paréntesis → un segmento sin quien",
   JSON.stringify(parseDialogo("Me encanta como sabe")),
   JSON.stringify([{ quien: null, texto: "Me encanta como sabe" }]));
eq("(Actor) texto → quien + texto",
   JSON.stringify(parseDialogo("(Actor) Me encanta como sabe")),
   JSON.stringify([{ quien: "Actor", texto: "Me encanta como sabe" }]));
eq("dos intervenciones se separan",
   parseDialogo("(Narrador) En un pueblo (Actor) ¡Hola!").length, 2);
eq("segunda intervención es del actor",
   parseDialogo("(Narrador) En un pueblo (Actor) ¡Hola!")[1].quien, "Actor");
eq("texto antes del primer paréntesis queda sin quien",
   parseDialogo("Intro... (Actor) hola")[0].quien, null);
// Formato con dos puntos (deck del equipo / tareas ya importadas): también en negritas.
eq("colon: 'Actor: texto' → quien Actor", parseDialogo("Actor: Uso mi DiDi Card.")[0].quien, "Actor");
eq("colon: el texto sale limpio", parseDialogo("Actor: Uso mi DiDi Card.")[0].texto, "Uso mi DiDi Card.");
eq("colon: 'Actriz V.O:' conserva el rol", parseDialogo("Actriz V.O: Manifestando.")[0].quien, "Actriz V.O");
eq("colon: 'Y le dije: hola' NO es locutor", parseDialogo("Y le dije: hola")[0].quien, null);

// rangosLocutor: los "(Quién)" van en negrita EN SU LUGAR (sin reformatear) para
// que el portal del cliente se vea como Modo Lectura sin romper offsets/cita.
const { rangosLocutor } = await import("../src/lib/dialogo.ts");
eq("locutor: '(Actriz 1) hola' → rango 0..10", JSON.stringify(rangosLocutor("(Actriz 1) hola")), JSON.stringify([{ start: 0, end: 10 }]));
eq("locutor: sin paréntesis → sin rangos", rangosLocutor("hola mundo").length, 0);
eq("locutor: dos intervenciones → dos rangos", rangosLocutor("(A) hola (B) adios").length, 2);
// Cue con DOS PUNTOS (deck del equipo) también en negrita — antes sólo paréntesis (reap C5).
eq("locutor colon: 'Actor: hola' → rótulo 0..5", JSON.stringify(rangosLocutor("Actor: hola")), JSON.stringify([{ start: 0, end: 5 }]));
eq("locutor colon: 'Actriz V.O:' conserva el rol", rangosLocutor("Actriz V.O: Manifestando.")[0].end, 10);
eq("locutor: 'Y le dije: hola' NO es locutor", rangosLocutor("Y le dije: hola").length, 0);
eq("locutor colon en 2da línea respeta offset", JSON.stringify(rangosLocutor("(A) hi\nBeto: chau")), JSON.stringify([{ start: 0, end: 3 }, { start: 7, end: 11 }]));
// unirRangos: funde negrita de marca + locutor en una lista ordenada y sin traslape.
const { unirRangos } = await import("../src/lib/negrita.ts");
eq("unir: ordena por start", JSON.stringify(unirRangos([{ start: 10, end: 14 }], [{ start: 0, end: 3 }])), JSON.stringify([{ start: 0, end: 3 }, { start: 10, end: 14 }]));
eq("unir: coalesce solapados", JSON.stringify(unirRangos([{ start: 0, end: 6 }], [{ start: 4, end: 10 }])), JSON.stringify([{ start: 0, end: 10 }]));
eq("unir: descarta vacíos", unirRangos([{ start: 5, end: 5 }], []).length, 0);

// ── Captura de brief: identidad, duplicación, combos, gate ──
console.log("\n▶ Captura de brief (intake-crear)");

// splitIdeaCode
eq("splitIdeaCode A4", JSON.stringify(splitIdeaCode("A4")), JSON.stringify({ letter: "A", variant: 4 }));
eq("splitIdeaCode B (sin número → 1)", JSON.stringify(splitIdeaCode("B")), JSON.stringify({ letter: "B", variant: 1 }));
eq("splitIdeaCode vacío → X1", JSON.stringify(splitIdeaCode("")), JSON.stringify({ letter: "X", variant: 1 }));

// draft factory
const draft = (over = {}) => ({ ...tarjetaEnBlanco("id-" + Math.random().toString(36).slice(2)), ...over });
const A1 = draft({ id: "a1", numIdea: "A1" });
const A2 = draft({ id: "a2", numIdea: "A2" });
const B1 = draft({ id: "b1", numIdea: "B1" });

// nextVariantForLetter — al duplicar, la siguiente variante libre
eq("nextVariant A con A1,A2 → 3", nextVariantForLetter([A1, A2, B1], "A"), 3);
eq("nextVariant B con B1 → 2", nextVariantForLetter([A1, A2, B1], "B"), 2);
eq("nextVariant C sin ninguna → 1", nextVariantForLetter([A1, A2, B1], "C"), 1);

// idsIdeaRepetida — dos "A1" chocan; distintos no
const dupSet = idsIdeaRepetida([draft({ id: "x", numIdea: "A1" }), draft({ id: "y", numIdea: "A1" }), B1]);
ok("A1 repetido marca ambas tarjetas", dupSet.has("x") && dupSet.has("y"));
ok("B1 no está en el set de repetidas", !dupSet.has("b1"));
eq("sin repetidos → set vacío", idsIdeaRepetida([A1, A2, B1]).size, 0);

// normalizarDuracion — un número/rango suelto se lee como SEGUNDOS y gana su "s"
const { normalizarDuracion } = await import("../src/lib/vocab.ts");
eq("normalizar '6' → '6s'", normalizarDuracion("6"), "6s");
eq("normalizar '35' → '35s'", normalizarDuracion("35"), "35s");
eq("normalizar '40-50' → '40-50s'", normalizarDuracion("40-50"), "40-50s");
eq("normalizar '40 - 50' → '40-50s'", normalizarDuracion("40 - 50"), "40-50s");
eq("normalizar '15s-30s' se deja igual", normalizarDuracion("15s-30s"), "15s-30s");
eq("normalizar '6 seg' (unidad explícita) se deja igual", normalizarDuracion("6 seg"), "6 seg");
eq("normalizar recorta espacios", normalizarDuracion("  20-30s  "), "20-30s");

// combosDeTarjeta — WYSIWYG del preview y de los assets
const video = draft({ tipoAsset: ["RP Video"], tamano: ["9:16", "1:1"], plataforma: ["GG", "FB"] });
eq("video 2 tamaños × 2 plataformas (juntas por tamaño) → 2 combos", combosDeTarjeta(video, REGLAS_DIDI).length, 2);
eq("video sin duración → combo con duracion_code vacío", combosDeTarjeta(video, REGLAS_DIDI)[0].duracion_code, "");
const copies = draft({ tipoAsset: ["Copies"], tamano: ["9:16"], plataforma: ["GG"] });
eq("Copies no genera archivos → 0 combos", combosDeTarjeta(copies, REGLAS_DIDI).length, 0);
const staticBad = draft({ tipoAsset: ["Images"], tamano: ["4:5"], plataforma: ["TT"] });
eq("estático 4:5×TT no es válido → 0 combos", combosDeTarjeta(staticBad, REGLAS_DIDI).length, 0);

// Reglas DiDi por línea (2026-11-12) + RRSS juntado (2026-12-14): UN archivo por tamaño,
// con el código de todas las plataformas de la tarea que ese tamaño sirve (FB, TT, GG).
const platsDe = (d) => combosDeTarjeta(d, REGLAS_DIDI).map((c) => `${c.tamano_code}:${c.plataforma_code}`).sort().join(" ");
const todas = ["FB", "TT", "GG"];
eq(
  "video Préstamos → 1:1 GG · 9:16 FBTTGG · 4:5 FB · 16:9 GG",
  platsDe(draft({ tipoAsset: ["RP Video"], marca: ["Préstamos"], tamano: ["1:1", "9:16", "4:5", "16:9"], plataforma: todas })),
  "16:9:GG 1:1:GG 4:5:FB 9:16:FBTTGG",
);
eq(
  "video Card → 1:1 FB · 9:16 FBTTGG · 16:9 GG · 4:5 FB (nuevo 2026-12-14)",
  platsDe(draft({ tipoAsset: ["RP Video"], marca: ["Card"], tamano: ["1:1", "9:16", "4:5", "16:9"], plataforma: todas })),
  "16:9:GG 1:1:FB 4:5:FB 9:16:FBTTGG",
);
// El caso que reportó DiDi: CMCOMBOIPHONE (Card, Real video, Facebook + Google).
{
  const combo = draft({
    tipoAsset: ["RP Video"], marca: ["Card"], naming: "CMCOMBOIPHONE", numIdea: "A", version: "V1",
    genero: ["WOMAN"], formato: ["REAL"], tamano: ["1:1", "16:9", "9:16", "4:5"], plataforma: ["GG", "FB"],
    duracion: ["15-30s"],
  });
  eq(
    "CMCOMBOIPHONE → exactamente 1:1 FB · 16:9 GG · 9:16 FBGG · 4:5 FB",
    nombresDeTarjeta(combo, "JAN27", REGLAS_DIDI).join("\n"),
    [
      "CMCOMBOIPHONE_1X1_15-30S_WOMAN_REAL_VIDEO_IDEAA_FB_V1_JAN27_RN",
      "CMCOMBOIPHONE_16X9_15-30S_WOMAN_REAL_VIDEO_IDEAA_GG_V1_JAN27_RN",
      "CMCOMBOIPHONE_9X16_15-30S_WOMAN_REAL_VIDEO_IDEAA_FBGG_V1_JAN27_RN",
      "CMCOMBOIPHONE_4X5_15-30S_WOMAN_REAL_VIDEO_IDEAA_FB_V1_JAN27_RN",
    ].join("\n"),
  );
  eq("el orden de las plataformas de la tarea no cambia el código (GG,FB → FBGG)",
    platsDe(draft({ tipoAsset: ["RP Video"], marca: ["Card"], tamano: ["9:16"], plataforma: ["GG", "FB"] })), "9:16:FBGG");
  eq("TT en medio: GG,TT,FB → FBTTGG",
    platsDe(draft({ tipoAsset: ["RP Video"], marca: ["Préstamos"], tamano: ["9:16"], plataforma: ["GG", "TT", "FB"] })), "9:16:FBTTGG");
  eq("EC sigue siendo su propio archivo junto al juntado",
    platsDe(draft({ tipoAsset: ["RP Video"], marca: ["Card"], tamano: ["9:16"], plataforma: ["GG", "EC", "FB"] })), "9:16:EC 9:16:FBGG");
  eq("una sola plataforma válida → su código solo (16:9 con FB+GG → GG)",
    platsDe(draft({ tipoAsset: ["RP Video"], marca: ["Card"], tamano: ["16:9"], plataforma: ["FB", "GG"] })), "16:9:GG");
  eq("tamaño que la tabla no conoce: abierto, un archivo por plataforma (como antes)",
    platsDe(draft({ tipoAsset: ["RP Video"], marca: ["Card"], tamano: ["2736 x 1260"], plataforma: ["FB", "GG"] })), "2736 x 1260:FB 2736 x 1260:GG");
}
for (const marca of ["Préstamos", "Card"]) {
  eq(
    `estático ${marca} → 1:1 GG · 9:16 FB · 4:5 FB · 1.91:1 GG`,
    platsDe(draft({ tipoAsset: ["Images"], marca: [marca], tamano: ["1:1", "9:16", "4:5", "1.91:1"], plataforma: todas })),
    "1.91:1:GG 1:1:GG 4:5:FB 9:16:FB",
  );
}
eq(
  "EC sigue abierto (siempre va por separado)",
  platsDe(draft({ tipoAsset: ["Images"], marca: ["Card"], tamano: ["4:5"], plataforma: ["EC"] })),
  "4:5:EC",
);
eq(
  "sin Marca → suma de las dos líneas (video 1:1 GG y FB, juntas)",
  platsDe(draft({ tipoAsset: ["RP Video"], tamano: ["1:1"], plataforma: todas })),
  "1:1:FBGG",
);

// Fan-out por duración: cada pastilla multiplica los entregables (tamaño × plat × dur).
const videoDur = draft({
  tipoAsset: ["RP Video"], tamano: ["9:16", "1:1"], plataforma: ["GG", "FB"],
  duracion: ["15-30s", "40s"],
});
eq("video 2 tamaños (FBGG cada uno) × 2 duraciones → 4 combos", combosDeTarjeta(videoDur, REGLAS_DIDI).length, 4);
ok(
  "cada combo lleva su duracion_code",
  combosDeTarjeta(videoDur, REGLAS_DIDI).filter((c) => c.duracion_code === "40s").length === 2 &&
    combosDeTarjeta(videoDur, REGLAS_DIDI).filter((c) => c.duracion_code === "15-30s").length === 2,
);
// El estático NO se despliega por duración (una imagen no dura). EC es una
// plataforma abierta (sin regla de tamaño), así el combo existe sí o sí.
const staticDur = draft({
  tipoAsset: ["Images"], tamano: ["9:16"], plataforma: ["EC"], duracion: ["15-30s", "40s"],
});
eq("estático ignora duraciones → 1 combo", combosDeTarjeta(staticDur, REGLAS_DIDI).length, 1);
eq("estático → duracion_code vacío", combosDeTarjeta(staticDur, REGLAS_DIDI)[0].duracion_code, "");
// nombresDeTarjeta despliega un nombre por combo, y la duración entra en el token.
const nombres = nombresDeTarjeta(videoDur, "AUG", REGLAS_DIDI);
eq("fan-out → 4 nombres", nombres.length, 4);
ok("un nombre lleva el token 40S", nombres.some((n) => n.includes("_40S_")));
ok("un nombre lleva el token 15-30S", nombres.some((n) => n.includes("_15-30S_")));

// ── F4: el nombre sigue la fórmula de CADA cliente (Pedro 2026-12-09) ──
{
  const FQS = ["naming", "tamano", "duracion", "formato", "media", "plataforma", "mes", "firma"]; // la de Quiksilver en vivo
  const tok = { kind: "normal", base: "surf day", tamano: "9:16", duracion: "15-30s", genero: "WOMAN", formato: "STOCK", idea: "A1", plataforma: "TT", version: 2, mes: "DEC26" };
  eq("fórmula de DiDi = el nombre de siempre", buildFilenameFormula(ORDEN_DIDI, tok), buildFilename(tok));
  eq("fórmula de Quiksilver: sin género, idea ni versión", buildFilenameFormula(FQS, tok), "SURFDAY_9X16_15-30S_STOCK_VIDEO_TT_DEC26_RN");
  eq("el orden de la fórmula manda", buildFilenameFormula(["plataforma", "naming"], tok), "TT_SURFDAY");
  eq("estático: sin duración aunque la fórmula la pida", buildFilenameFormula(FQS, { ...tok, kind: "static" }), "SURFDAY_9X16_STOCK_STATIC_TT_DEC26_RN");
  eq("pieza desconocida se ignora", buildFilenameFormula(["naming", "otra", "firma"], tok), "SURFDAY_RN");
  eq("las piezas de Ajustes son las del nombre (mismo orden)", AC.FORMULA_DIDI.join(","), ORDEN_DIDI.join(","));
  eq("cliente sin fórmula → la de DiDi", formulaDe({ formula: null }).join(","), ORDEN_DIDI.join(","));
  eq("fórmula vacía → la de DiDi (igual que la base)", formulaDe({ formula: [] }).join(","), ORDEN_DIDI.join(","));

  const a = draft({ id: "a", numIdea: "", version: "", naming: "OLA" });
  const b = draft({ id: "b", numIdea: "", version: "V3", naming: "OLA2" });
  const aj = ajustarPorFormula([a, b], FQS);
  eq("sin «idea»: # Idea se numera por orden", aj.map((t) => t.numIdea).join(","), "A1,A2");
  eq("sin «version»: todas V1", aj.map((t) => t.version).join(","), "V1,V1");
  ok("con la fórmula de DiDi no se toca nada", ajustarPorFormula([a, b], ORDEN_DIDI)[0] === a);
  eq("ya numeradas, no faltan # Idea", aj.every((t) => !faltantesDraft(t).includes("# Idea")), true);

  const base = { tipoAsset: ["Normal Video"], tamano: ["9:16"], plataforma: ["TT"], duracion: ["15-30s"], formato: ["Stock"] };
  const c1 = draft({ ...base, id: "c1", naming: "OLA" });
  const c2 = draft({ ...base, id: "c2", naming: "OLA" });
  const c3 = draft({ ...base, id: "c3", naming: "MAR" });
  const sinRegla = { porMarca: {}, base: null, conRegla: [] };
  const rep = idsNombreRepetido(ajustarPorFormula([c1, c2, c3], FQS), "DEC26", sinRegla, FQS);
  eq("mismo Naming sin # Idea → nombre repetido en las dos", [...rep].sort().join(","), "c1,c2");
  eq("con # Idea en la fórmula ya no chocan", idsNombreRepetido(ajustarPorFormula([c1, c2], ORDEN_DIDI).map((t, i) => ({ ...t, numIdea: `A${i + 1}` })), "DEC26", sinRegla, ORDEN_DIDI).size, 0);
  const n = nombresDeTarjeta(ajustarPorFormula([c3], FQS)[0], "DEC26", sinRegla, FQS);
  eq("vista previa con la fórmula de Quiksilver", n.join(","), "MAR_9X16_15-30S_STOCK_VIDEO_TT_DEC26_RN");
  eq("mes en blanco: sin token de mes (igual que el servidor)", nombresDeTarjeta(ajustarPorFormula([c3], FQS)[0], "  ", sinRegla, FQS).join(","), "MAR_9X16_15-30S_STOCK_VIDEO_TT_RN");
  eq("mes con espacios se recorta", nombresDeTarjeta(ajustarPorFormula([c3], FQS)[0], " dec26 ", sinRegla, FQS).join(","), "MAR_9X16_15-30S_STOCK_VIDEO_TT_DEC26_RN");
}

// mesToken — el año del token de mes ya no es un "26" fijo (2026-12-09).
// Regla de Pedro: el mes más cercano a hoy en CDMX, hasta 6 adelante o 5 atrás.
{
  const dic26 = new Date("2026-12-15T18:00:00Z");
  const ene27 = new Date("2027-01-05T18:00:00Z");
  eq("dic 2026: DEC → DEC26", mesToken("DEC", dic26), "DEC26");
  eq("dic 2026: NOV → NOV26 (igual que hoy)", mesToken("nov", dic26), "NOV26");
  eq("dic 2026: JAN → JAN27 (brief de enero hecho en diciembre)", mesToken("JAN", dic26), "JAN27");
  eq("ene 2027: JAN → JAN27", mesToken("JAN", ene27), "JAN27");
  eq("ene 2027: DEC → DEC26 (brief tardío)", mesToken("DEC", ene27), "DEC26");
  eq("dic 2026: JUN → JUN27 (6 adelante)", mesToken("JUN", dic26), "JUN27");
  eq("dic 2026: JUL → JUL26 (5 atrás)", mesToken("JUL", dic26), "JUL26");
  eq("año 26 de diciembre 2026", anioDelMes("DEC", dic26), 2026);
  eq("año 27 de enero 2027", anioDelMes("JAN", ene27), 2027);
  // 31 dic 23:00 en CDMX ya es 1 ene en UTC: manda la hora de México.
  eq("31 dic noche CDMX sigue siendo dic", mesToken("DEC", new Date("2027-01-01T05:00:00Z")), "DEC26");
  eq("español: ENE en dic → ENE27", mesToken("ene", dic26), "ENE27");
  eq("ya trae año: se respeta", mesToken("AUG26", ene27), "AUG26");
  eq("vacío → vacío", mesToken("  ", dic26), "");
  eq("desconocido lleva el año de hoy", mesToken("Q1", ene27), "Q127");
  ok("nombresDeTarjeta usa el token", nombresDeTarjeta(videoDur, "aug", REGLAS_DIDI).every((n) => /_AUG\d\d_RN$/.test(n)));
}

// faltantesDraft — mismo gate que el import
ok("draft en blanco falta obligatorios", faltantesDraft(draft()).length > 0);
const copyOk = draft({
  entrega: ["1ra entrega"], asignacion: ["Vero"], marca: ["Card"],
  tipoAsset: ["Copies"], concepto: "Texto", plataforma: ["GG"],
});
eq("Copies completo no exige Naming/#Idea/Tamaño/Duración", faltantesDraft(copyOk).length, 0);

// construirTarea — resuelve member_ids, marca_id, codes, combos
const resuelto = {
  vocab: [{ set: "formato", code: "STOCK", label_es: "Stock", track: "normal" }],
  memberIdPorNombre: new Map([["vero", "mem-vero"]]),
  marcaIdPorNombre: new Map([["card", "marca-card"]]),
  reglas: REGLAS_DIDI,
};
const src = draft({
  numIdea: "A3", naming: "SPAPX", tipoAsset: ["Normal Video"], formato: ["Stock"],
  marca: ["Card"], asignacion: ["Vero"], tamano: ["9:16"], plataforma: ["TT"], duracion: ["30s"],
});
const payload = construirTarea(src, "normal", resuelto);
eq("construirTarea → letra A", payload.family_letter, "A");
eq("construirTarea → variante 3", payload.variant_number, 3);
eq("construirTarea → sin Versión manda 1", payload.version, 1);
eq("construirTarea → Versión V3 manda 3 (antes el RPC guardaba 1)", construirTarea({ ...src, version: "V3" }, "normal", resuelto).version, 3);
ok("…y el nombre que enseña el formulario dice V3",
  nombresDeTarjeta({ ...src, version: "V3" }, "Ene", REGLAS_DIDI, ORDEN_DIDI).every((n) => /_V3_/.test(n)));
eq("construirTarea → marca resuelta", payload.marca_id, "marca-card");
eq("construirTarea → member resuelto", JSON.stringify(payload.member_ids), JSON.stringify(["mem-vero"]));
eq("construirTarea → formato label→code", payload.formato_code, "STOCK");
eq("construirTarea → naming_kind normal", payload.naming_kind, "normal");
eq("construirTarea → 1 combo (9:16×TT válido)", payload.assets.length, 1);

// ── 0110: reglas tamaño↔plataforma del CLIENTE (no fijas de DiDi) ──
// Las reglas tal como las arma leerFormularioCliente desde cliente_tamanos de DiDi
// (test-db prueba que esa tabla = brand.ts): mismo resultado que REGLAS_DIDI.
const reglasBaseDiDi = {
  porMarca: { card: SPM_DIDI.Card, prestamos: SPM_DIDI["Préstamos"] },
  base: SP_DIDI,
  conRegla: ["GG", "FB", "TT"],
};
{
  const casos = [];
  for (const tipo of ["RP Video", "Images"]) for (const marca of ["Card", "Préstamos", ""]) {
    casos.push(draft({ tipoAsset: [tipo], marca: marca ? [marca] : [], tamano: ["1:1", "9:16", "4:5", "16:9", "1.91:1", "2736 x 1260"], plataforma: ["GG", "FB", "TT", "EC"] }));
  }
  const firma = (d, r) => combosDeTarjeta(d, r).map((c) => `${c.tamano_code}:${c.plataforma_code}`).sort().join(" ");
  ok("DiDi: reglas de la base = reglas de brand.ts (6 casos)", casos.every((d) => firma(d, reglasBaseDiDi) === firma(d, REGLAS_DIDI)));
  // Otro cliente con OTRA tabla: el formulario obedece a ESA tabla, no a la de DiDi.
  const reglasOtro = { porMarca: {}, base: { video: { "9:16": ["IG"] }, static: {} }, conRegla: ["IG", "GG"] };
  const d = draft({ tipoAsset: ["RP Video"], tamano: ["9:16", "1:1"], plataforma: ["IG", "GG"] });
  eq("otro cliente: 9:16 sólo IG, GG abierto en 1:1 (tamaño sin regla)", firma(d, reglasOtro), "1:1:GG 1:1:IG 9:16:IG");
  const reglasIgYt = { porMarca: {}, base: { video: { "9:16": ["YT", "IG"] }, static: {} }, conRegla: ["IG", "YT"] };
  eq("fuera de FB/TT/GG el orden es el de la lista del cliente (YT,IG → IGYT)",
    firma(draft({ tipoAsset: ["RP Video"], tamano: ["9:16"], plataforma: ["YT", "IG"] }), reglasIgYt), "9:16:IGYT");
  eq("sin plataformas con regla: todo abierto", firma(d, { porMarca: {}, base: null, conRegla: [] }), "1:1:GG 1:1:IG 9:16:GG 9:16:IG");
  eq("marca con acentos/mayúsculas encuentra su tabla",
    firma(draft({ tipoAsset: ["RP Video"], marca: ["PRÉSTAMOS"], tamano: ["1:1"], plataforma: ["GG", "FB"] }), reglasBaseDiDi), "1:1:GG");
}

// ── 0110: helpers del formulario por cliente ──
{
  const form = {
    listas: [
      { set: "tipo", code: "RP", label: "RP Video", divisionId: "R" },
      { set: "tipo", code: "IMG", label: "Images", divisionId: null },
      { set: "tipo", code: "NV", label: "Normal Video", divisionId: "N" },
      { set: "tamano", code: "1X1", label: "1:1", divisionId: null },
    ],
    divisiones: [
      { id: "R", nombre: "Real", slug: "real", descripcion: null, track: "real" },
      { id: "N", nombre: "Normal", slug: "normal", descripcion: null, track: "normal" },
      { id: "X", nombre: "Surf", slug: "surf", descripcion: null, track: null },
    ],
    ejemplos: { naming: "SPAPVOYTOURISM" },
  };
  eq("opciones de Real = las suyas + las de todas", opciones(form, "tipo", "R").join(","), "RP Video,Images");
  eq("opciones de Normal no traen las de Real", opciones(form, "tipo", "N").join(","), "Images,Normal Video");
  eq("cliente sin división: sólo las de todas", opciones(form, "tipo", null).join(","), "Images");
  eq("entradas guardan el código", entradas(form, "tamano", "R")[0].code, "1X1");
  const dup = { listas: [{ set: "plataforma", code: "GG", label: "Google", divisionId: null }, { set: "plataforma", code: "GG", label: "Google", divisionId: "R" }] };
  eq("plataforma repetida (todas + división) sale una vez", entradasUnicas(dup, "plataforma", "R").length, 1);
  eq("ejemplo propio del cliente", ejemplo(form, "naming"), "SPAPVOYTOURISM");
  eq("sin ejemplo propio → neutro (nada de DiDi)", ejemplo(form, "selling_points"), EJEMPLOS_NEUTROS.selling_points);
  ok("los ejemplos neutros no mencionan DiDi ni cashback", !/didi|cashback|spap/i.test(Object.values(EJEMPLOS_NEUTROS).join(" ")));
  eq("sólo las divisiones con Real/Normal capturan briefs (hasta F5)", divisionesConBrief(form).map((d) => d.id).join(","), "R,N");
  // «Quick unlock» (Pedro 2026-12-09): sin divisiones → una sola, sin id, con el equipo Normal.
  const sinDiv = divisionesConBrief({ divisiones: [] });
  eq("cliente sin divisiones: captura con una división puente", sinDiv.length, 1);
  eq("la división puente usa el equipo Normal", sinDiv[0].track, "normal");
  eq("la división puente no es una fila (id vacío → division_id null)", sinDiv[0].id, "");
  eq("divisiones propias sin Real/Normal: todavía no capturan", divisionesConBrief({ divisiones: [{ id: "X", nombre: "Surf", slug: "surf", descripcion: null, track: null }] }).length, 0);
  eq("código con la división puente = sin división (sin guion al final)", codigoBrief("QS", "quiksilver", "DEC", SIN_DIVISION), "QS-DEC");
  eq("cliente sin división: las listas de todas", opciones(form, "tipo", SIN_DIVISION.id).join(","), "Images");
  eq("unirConO 2", unirConO(["Real", "Normal"]), "Real o Normal");
  eq("unirConO 3", unirConO(["A", "B", "C"]), "A, B o C");
  eq("unirConO 1", unirConO(["Solo"]), "Solo");
  eq("código DiDi idéntico al de antes", codigoBrief("DIDI", "didi", "aug", { slug: "real" }), "DIDI-AUG-REAL");
  eq("código sin mes", codigoBrief("DIDI", "didi", " ", { slug: "normal" }), "DIDI-BRIEF-NORMAL");
  eq("código sin división", codigoBrief("QS", "quiksilver", "DEC", null), "QS-DEC");
  eq("código sin prefijo usa el slug", codigoBrief(null, "quik-silver", "DEC", null), "QUIKSILV-DEC");
}

// camposLlenos — el multi-copy sólo ofrece campos con valor
const llenos = camposLlenos(draft({ naming: "SPAPX", tamano: ["9:16"], concepto: "" }));
const claves = llenos.map((c) => c.key);
ok("naming lleno está disponible", claves.includes("naming"));
ok("tamano lleno está disponible", claves.includes("tamano"));
ok("concepto vacío NO está disponible", !claves.includes("concepto"));
ok("# Idea nunca es copiable (identidad)", !claves.includes("numIdea"));

// ── Roles: Master Builder es el tope ──
console.log("\n▶ Roles (Master Builder)");
const { canOverrideStatus, canAssign, canCreateBrief, canAdmin, canSee, VIEW_ROLES, ROLE_LABEL } = await import("../src/lib/roles.ts");
ok("master está en VIEW_ROLES", VIEW_ROLES.includes("master"));
eq("master tiene etiqueta", ROLE_LABEL.master, "Master Builder");
ok("master puede override", canOverrideStatus("master"));
ok("master puede asignar", canAssign("master"));
ok("master puede crear brief", canCreateBrief("master"));
ok("master entra a admin", canAdmin("master"));
ok("admin entra a admin", canAdmin("admin"));
ok("lead NO entra a admin", !canAdmin("lead"));
ok("especialista NO entra a admin", !canAdmin("creative"));
ok("master ve la sección admin", canSee("master", "admin"));
ok("master ve el tablero", canSee("master", "tablero"));

// ── Bot de Slack (0096) ──
console.log("\n▶ Bot de Slack: a quién, por qué espacio, qué mensaje");
{
  const {
    decisionSlack, elegirConexion, errorSlackPermanente, errorTokenSlack, mensajeSlack, escaparSlack,
    esSlackUserId, usuarioSlackValido, SLACK_MAX_EDAD_MS,
  } = await import("../src/lib/slack-routing.ts");
  const ahora = Date.parse("2026-11-12T18:00:00Z");
  const base = {
    type: "task_assigned", esDelEquipo: true, notifySlack: true, slackUserId: "U123",
    email: "vero@runna.com.mx", esMiTarea: true, creadoEn: "2026-11-12T17:59:00Z", ahora,
  };
  const S = (extra) => decisionSlack({ ...base, ...extra });
  eq("tarea suya con Slack conocido → se manda sin buscar", JSON.stringify(S({})), JSON.stringify({ enviar: true, buscarPorCorreo: false }));
  eq("sin Slack pero con correo → se busca por correo", JSON.stringify(S({ slackUserId: null })), JSON.stringify({ enviar: true, buscarPorCorreo: true }));
  eq("sin Slack ni correo → no", S({ slackUserId: null, email: "  " }).razon, "sin Slack ni correo");
  eq("sin destinatario → no", S({ esDelEquipo: false }).razon, "sin destinatario");
  eq("Slack apagado en Admin para su grupo → no, aunque sea suyo",
     S({ canalActivo: false, esMiTarea: true }).razon, "Slack apagado en Admin para su grupo");
  ok("interruptor del grupo encendido → sí", S({ canalActivo: true }).enviar);
  eq("apagó Slack en Mi perfil → no", S({ notifySlack: false }).razon, "persona desactivó Slack");
  eq("aviso de su alcance que apagó por evento → no", S({ esMiTarea: false, eventPref: false }).razon, "evento no avisa (pref/def)");
  ok("aviso de su alcance encendido por evento → sí", S({ esMiTarea: false, eventPref: true }).enviar);
  ok("…sin fila de preferencia usa el catálogo del correo (task_submitted sí)", S({ esMiTarea: false, type: "task_submitted" }).enviar);
  ok("…y un tipo fuera del catálogo no", !S({ esMiTarea: false, type: "task_started" }).enviar);
  ok("lo SUYO llega aunque haya apagado el evento", S({ esMiTarea: true, eventPref: false }).enviar);
  eq("aviso de hace más de 1 día → no (sin avalancha al conectar)",
     S({ creadoEn: new Date(ahora - SLACK_MAX_EDAD_MS - 1000).toISOString() }).razon, "aviso de hace más de 1 día");
  ok("aviso de hace 23 h → sí", S({ creadoEn: new Date(ahora - 23 * 3600_000).toISOString() }).enviar);

  const runna = { teamId: "TRUNNA", token: "xoxb-r", clienteId: null };
  const didi = { teamId: "TDIDI", token: "xoxb-d", clienteId: "cli-didi" };
  eq("el equipo → la conexión de Runna", elegirConexion(null, [didi, runna])?.token, "xoxb-r");
  eq("un cliente de DiDi → la conexión de DiDi", elegirConexion("cli-didi", [runna, didi])?.token, "xoxb-d");
  eq("un cliente cuya empresa no conectó Slack → ninguna (nunca por el Slack de otro)", elegirConexion("cli-otro", [runna, didi]), null);
  eq("sin conexiones → ninguna", elegirConexion(null, []), null);

  const { idGuardadoSirve, emparejarPorCorreo, urlInstalacion, SLACK_SCOPES } = await import("../src/lib/slack-routing.ts");
  ok("id guardado del mismo espacio sirve", idGuardadoSirve("U0123ABCD", "TDIDI", didi));
  ok("id escrito a mano (sin espacio) sirve en el Slack de Runna", idGuardadoSirve("U0123ABCD", null, runna));
  ok("…pero en el Slack de un cliente un id sin espacio NO sirve (se busca por correo)", !idGuardadoSirve("U0123ABCD", null, didi));
  ok("id de OTRO espacio no sirve (se vuelve a buscar)", !idGuardadoSirve("U0123ABCD", "TRUNNA", didi));
  ok("un canal guardado no sirve", !idGuardadoSirve("C0123ABCD", null, runna));
  ok("vacío no sirve", !idGuardadoSirve(null, null, runna));

  const usuarios = [
    { id: "U0000NILS", team_id: "TRUNNA", profile: { email: "Nils@Runna.com.mx" } },
    { id: "U0000BOT1", team_id: "TRUNNA", is_bot: true, profile: { email: "bot@runna.com.mx" } },
    { id: "U0000GONE", team_id: "TRUNNA", deleted: true, profile: { email: "ex@runna.com.mx" } },
    { id: "U0000EXTR", team_id: "TOTRO", profile: { email: "ana@didi.com" } },
  ];
  const pares = emparejarPorCorreo(usuarios, [
    { clave: "nils", correos: ["nils@runna.com.mx"] },
    { clave: "bot", correos: ["bot@runna.com.mx"] },
    { clave: "ex", correos: ["ex@runna.com.mx"] },
    { clave: "ana", correos: ["ana@didi.com"] },
    { clave: "segundo", correos: [null, "nils@runna.com.mx"] },
  ], "TRUNNA");
  eq("empareja por correo sin importar mayúsculas", pares.get("nils"), "U0000NILS");
  ok("un bot no se empareja", !pares.has("bot"));
  ok("una cuenta borrada no se empareja", !pares.has("ex"));
  ok("alguien de otro espacio no se empareja", !pares.has("ana"));
  eq("usa el segundo correo si el primero falta", pares.get("segundo"), "U0000NILS");

  const liga = new URL(urlInstalacion({ clientId: "123.456", state: "abc", redirectUri: "https://greenlight.runna.agency/api/slack/oauth" }));
  eq("la liga va a Slack", liga.origin + liga.pathname, "https://slack.com/oauth/v2/authorize");
  eq("…con los permisos del bot", liga.searchParams.get("scope"), SLACK_SCOPES.join(","));
  eq("…el state de un solo uso", liga.searchParams.get("state"), "abc");
  eq("…y el regreso a Greenlight", liga.searchParams.get("redirect_uri"), "https://greenlight.runna.agency/api/slack/oauth");

  const { cifrarToken, descifrarToken } = await import("../src/lib/slack-cifrado.ts");
  const { randomBytes } = await import("node:crypto");
  const llave = randomBytes(32).toString("base64");
  const otra = randomBytes(32).toString("base64");
  const guardado = cifrarToken("xoxb-123-abc", llave, "TDIDI");
  ok("el token cifrado no trae el token en claro", !guardado.includes("xoxb"));
  eq("se descifra con la misma llave y el mismo espacio", descifrarToken(guardado, llave, "TDIDI"), "xoxb-123-abc");
  eq("con otra llave no se descifra", descifrarToken(guardado, otra, "TDIDI"), null);
  eq("pegado en la fila de OTRO espacio no se descifra", descifrarToken(guardado, llave, "TOTRO"), null);
  const [v, iv, tag, c] = guardado.split(":");
  const alterado = [v, iv, tag, Buffer.from("x" + c).toString("base64")].join(":");
  eq("alterado no se descifra", descifrarToken(alterado, llave, "TDIDI"), null);
  eq("con la etiqueta recortada no se descifra", descifrarToken([v, iv, tag.slice(0, 8), c].join(":"), llave, "TDIDI"), null);
  eq("basura no se descifra", descifrarToken("hola", llave, "TDIDI"), null);
  ok("cifrar dos veces da distinto (iv nuevo)", cifrarToken("xoxb-1", llave, "T1") !== cifrarToken("xoxb-1", llave, "T1"));
  let llaveCorta = false;
  try { cifrarToken("x", Buffer.from("corta").toString("base64"), "T1"); } catch { llaveCorta = true; }
  ok("una llave que no es de 32 bytes se rechaza", llaveCorta);

  ok("token revocado es permanente", errorSlackPermanente("token_revoked"));
  ok("mensaje mal armado es permanente (no se reintenta 3 veces)", errorSlackPermanente("invalid_blocks"));
  ok("límite de envíos NO es permanente (se reintenta)", !errorSlackPermanente("ratelimited"));
  ok("fallo de red NO es permanente", !errorSlackPermanente("red: timeout"));
  ok("token inválido = el token está mal", errorTokenSlack("invalid_auth"));
  ok("Slack caído ≠ token mal (no se tiran los avisos)", !errorTokenSlack("red: timeout") && !errorTokenSlack("ratelimited"));

  ok("U0123ABCD es un member ID", esSlackUserId("U0123ABCD"));
  ok("W… (Enterprise) también", esSlackUserId("W0123ABCD"));
  ok("un canal C… NO (el aviso privado saldría en un canal)", !esSlackUserId("C0123ABCD"));
  ok("texto cualquiera NO", !esSlackUserId("vero"));
  const u = { id: "U0123ABCD", team_id: "TRUNNA", deleted: false, is_bot: false };
  ok("persona viva del espacio → sí", usuarioSlackValido(u, "TRUNNA"));
  ok("cuenta borrada → no", !usuarioSlackValido({ ...u, deleted: true }, "TRUNNA"));
  ok("un bot → no", !usuarioSlackValido({ ...u, is_bot: true }, "TRUNNA"));
  ok("de otro espacio (Slack Connect) → no", !usuarioSlackValido({ ...u, team_id: "TOTRO" }, "TRUNNA"));
  ok("sin usuario → no", !usuarioSlackValido(undefined, "TRUNNA"));

  eq("escapa &, < y >", escaparSlack("A&B <@here> x>y"), "A&amp;B &lt;@here&gt; x&gt;y");
  const m = mensajeSlack({ title: "Te asignaron una tarea", body: "A1 GIRLTHREE", ctaUrl: "https://greenlight.runna.mx/didi/tareas/1" });
  eq("texto de la notificación del teléfono", m.text, "Te asignaron una tarea: A1 GIRLTHREE");
  eq("título como encabezado", m.blocks[0].text.text, "Te asignaron una tarea");
  eq("la línea en texto plano (sin negritas ni ligas de lo que escribe un cliente)", m.blocks[1].text.type, "plain_text");
  eq("botón a la tarea", m.blocks[2].elements[0].url, "https://greenlight.runna.mx/didi/tareas/1");
  eq("un título con <!channel> no avisa a todo el canal",
     mensajeSlack({ title: "Hola <!channel>", body: null, ctaUrl: "https://a.b" }).text, "Hola &lt;!channel&gt;");
  eq("sin liga http(s) → sin botón (Slack rechazaría todo el mensaje)",
     mensajeSlack({ title: "X", body: null, ctaUrl: "/didi/tareas/1" }).blocks.length, 1);
  eq("sin línea → sólo el título", mensajeSlack({ title: "X", body: "  ", ctaUrl: "https://a.b" }).text, "X");
  const largo = mensajeSlack({ title: "T".repeat(300), body: "b".repeat(5000), ctaUrl: "https://a.b" });
  ok("encabezado recortado a 150 (límite de Slack)", largo.blocks[0].text.text.length <= 150);
  ok("línea recortada a menos de 3000 (límite de Slack)", largo.blocks[1].text.text.length <= 2900);
}

// ── Ruteo de emails de notificación ──
console.log("\n▶ Ruteo de emails");
const { tipoEmailea, decisionEmail } = await import("../src/lib/notif-routing.ts");
ok("task_approved emailea", tipoEmailea("task_approved"));
ok("task_submitted emailea", tipoEmailea("task_submitted"));
ok("brief_created emailea (nuevo brief → especialistas)", tipoEmailea("brief_created"));
ok("ready_for_review emailea (→ cliente, 0051)", tipoEmailea("ready_for_review"));
ok("un tipo desconocido NO emailea", !tipoEmailea("task_started"));
ok("null NO emailea", !tipoEmailea(null));
const D = (a) => decisionEmail(a).enviar;
ok("envía cuando todo ok", D({ type: "task_approved", notifyEmail: true, email: "vero@runna.com.mx" }));
ok("skip si el tipo no emailea", !D({ type: "task_started", notifyEmail: true, email: "vero@runna.com.mx" }));
ok("skip si la persona desactivó email", !D({ type: "task_approved", notifyEmail: false, email: "vero@runna.com.mx" }));
ok("skip si no hay email", !D({ type: "task_approved", notifyEmail: true, email: null }));
ok("skip si el email es inválido", !D({ type: "task_approved", notifyEmail: true, email: "no-es-email" }));
// Preferencia por-evento (0050): la fila de la persona MANDA sobre el default del catálogo.
ok("pref=false apaga un tipo que emailea por defecto",
   !D({ type: "task_approved", notifyEmail: true, email: "vero@runna.com.mx", eventPref: false }));
ok("pref=true prende un tipo aunque el default no emaileara",
   D({ type: "evento_raro", notifyEmail: true, email: "vero@runna.com.mx", eventPref: true }));
ok("sin fila (undefined) cae al default del catálogo",
   D({ type: "task_approved", notifyEmail: true, email: "vero@runna.com.mx", eventPref: undefined }));
ok("pref=true NO salva si la persona apagó el email maestro",
   !D({ type: "task_approved", notifyEmail: false, email: "vero@runna.com.mx", eventPref: true }));
// `esMiTarea`: el aviso va dirigido a la persona ASIGNADA (el fan_out sólo llena
// recipient_member_id en esas ramas). Lo TUYO siempre llega por correo; la preferencia
// por-evento gobierna el volumen de tu ALCANCE, no tu propia tarea. Sin esto un
// admin/master quedaba mudo: la siembra de 0050 los dejó en false para todo.
ok("tarea PROPIA se manda aunque la pref del evento esté en false",
   D({ type: "task_submitted", notifyEmail: true, email: "vero@runna.com.mx", eventPref: false, esMiTarea: true }));
ok("el MISMO evento en su alcance (no asignado) respeta la pref en false",
   !D({ type: "task_submitted", notifyEmail: true, email: "vero@runna.com.mx", eventPref: false, esMiTarea: false }));
ok("el interruptor MAESTRO gana incluso en una tarea propia",
   !D({ type: "task_submitted", notifyEmail: false, email: "vero@runna.com.mx", eventPref: false, esMiTarea: true }));
ok("sin email válido no se manda aunque sea tarea propia",
   !D({ type: "task_submitted", notifyEmail: true, email: null, esMiTarea: true }));

// ── Resaltado en vivo de correcciones por selección (best-effort) ──
console.log("\n▶ Resaltado por selección");
const { resaltadosEnTexto } = await import("../src/lib/correcciones.ts");
const corr = (o) => ({ id: o.id ?? "x", targetTabla: "planos", targetFilaId: "p", targetCampo: "copy_in", targetLabel: null, targetQuote: o.q, targetStart: o.s ?? null, targetEnd: o.e ?? null, body: "b", autor: null, ronda: 1, estado: o.estado ?? "open" });
const VTX = "Hasta 6% de CASHBACK* en todas tus compras";
{
  const r = resaltadosEnTexto(VTX, [corr({ q: "6% de CASHBACK*", s: 6, e: 21 })]);
  eq("offset exacto: 1 resaltado", r.length, 1);
  eq("y en la posición guardada", `${r[0].start}-${r[0].end}`, "6-21");
}
{
  const r = resaltadosEnTexto("xx " + VTX, [corr({ q: "6% de CASHBACK*", s: 6, e: 20 })]);
  eq("offset desfasado → re-encuentra por contenido", r.length, 1);
  eq("en la nueva posición", r[0].start, ("xx " + VTX).indexOf("6% de CASHBACK*"));
}
{
  const r = resaltadosEnTexto("Hasta 8% en todas tus compras", [corr({ q: "6% de CASHBACK*", s: 6, e: 20 })]);
  eq("frase borrada → 0 resaltados", r.length, 0);
}
{
  const r = resaltadosEnTexto(VTX, [{ ...corr({ q: null }), targetQuote: null }]);
  eq("corrección de campo entero → 0 resaltados", r.length, 0);
}
{
  const r = resaltadosEnTexto("aaaa", [corr({ id: "1", q: "aaa", s: 0, e: 3 }), corr({ id: "2", q: "aa", s: 1, e: 3 })]);
  eq("solapes: se queda 1 (el primero gana)", r.length, 1);
}

// ── Autoguardado: un guardado a la vez (equipo 2026-12-15, «Ahora dice: Per») ──
console.log("\n▶ colaDeGuardado — sin conflicto falso con tu propio texto");
{
  const { colaDeGuardado } = await import("../src/lib/cola-guardado.ts");
  // Un servidor con compare-and-set igual que guardarCampo, y LENTO (cada guardado tarda).
  const servidor = (inicial, ms = 30) => {
    const s = { valor: inicial, llamadas: 0 };
    s.guardar = async (anterior, nuevo) => {
      s.llamadas++;
      await new Promise((r) => setTimeout(r, ms));
      if (s.valor !== anterior) {
        if (s.valor === nuevo) return { ok: true };
        return { ok: false, conflicto: true, valorActual: s.valor };
      }
      s.valor = nuevo;
      return { ok: true };
    };
    return s;
  };
  const eventos = () => {
    const e = { fallos: [], guardados: 0 };
    e.ev = { guardando: () => {}, guardado: () => e.guardados++, fallo: (r) => e.fallos.push(r) };
    return e;
  };

  // El caso del equipo: «Per» se guarda; mientras va en camino sigue escribiendo.
  {
    const s = servidor(null), e = eventos();
    const c = colaDeGuardado(null, s.guardar, e.ev);
    const p1 = c.persistir("Per");
    const p2 = c.persistir("Personaje de frente");
    const p3 = c.persistir("Personaje de frente emocionado");
    await Promise.all([p1, p2, p3]);
    eq("sin conflicto con mi propio guardado", e.fallos.length, 0);
    eq("en la base queda lo último que escribí", s.valor, "Personaje de frente emocionado");
    eq("sólo dos idas al servidor (el de en medio se brinca)", s.llamadas, 2);
  }
  // Pausa larga: el primero ya terminó y el segundo sale con la base nueva.
  {
    const s = servidor("Hola"), e = eventos();
    const c = colaDeGuardado("Hola", s.guardar, e.ev);
    await c.persistir("Hola Per");
    await c.persistir("Hola Personaje");
    eq("guardados seguidos sin conflicto", `${e.fallos.length} ${s.valor}`, "0 Hola Personaje");
  }
  // Un cambio de OTRA persona sí sale como conflicto.
  {
    const s = servidor("Hola"), e = eventos();
    const c = colaDeGuardado("Hola", s.guardar, e.ev);
    s.valor = "Lo cambió Ana";
    await c.persistir("Hola mundo");
    ok("cambio ajeno → conflicto con su texto", e.fallos.length === 1 && e.fallos[0].valorActual === "Lo cambió Ana");
    eq("…y no se pisó", s.valor, "Lo cambió Ana");
  }
  // Sólo espacios = vacío (como el servidor): no deja una base distinta a la base de datos.
  {
    const s = servidor("Hola"), e = eventos();
    const c = colaDeGuardado("Hola", s.guardar, e.ev);
    await c.persistir("   ");
    await c.persistir("Nuevo");
    eq("borrar con espacios y volver a escribir no da conflicto", `${e.fallos.length} ${s.valor}`, "0 Nuevo");
  }
  // Si el servidor truena, se avisa y no se queda «guardando».
  {
    const e = eventos();
    const c = colaDeGuardado(null, async () => { throw new Error("red"); }, e.ev);
    await c.persistir("x");
    eq("error de red → aviso de error", e.fallos.length, 1);
  }
}

// ── Guard del chequeo de ortografía (H.Ü.E): números y legales intactos ──
console.log("\n▶ fixSeguro (chequeo de ortografía)");
{
  const { fixSeguro } = await import("../src/lib/ortografia.ts");
  ok("acento faltante se acepta", fixSeguro("comprar mas", "comprar más"));
  ok("ortografía se acepta", fixSeguro("aser el pago", "hacer el pago"));
  ok("concordancia se acepta", fixSeguro("las niño", "los niños"));
  ok("corrige letra junto a un número (dígitos intactos)", fixSeguro("6% de casback", "6% de cashback"));
  ok("mover el PUNTO decimal se RECHAZA (1.5%→15%)", !fixSeguro("1.5%", "15%"));
  ok("cambiar coma→punto en miles se RECHAZA ($60,000→$60.000)", !fixSeguro("$60,000", "$60.000"));
  ok("precio ×10 por el punto se RECHAZA ($1.5→$15)", !fixSeguro("$1.5", "$15"));
  ok("no-op (idéntico) se rechaza", !fixSeguro("hola", "hola"));
  ok("vacío se rechaza", !fixSeguro("", "algo"));
  ok("cambiar un número se RECHAZA", !fixSeguro("hasta 6% diario", "hasta 9% diario"));
  ok("cambiar un precio se RECHAZA", !fixSeguro("$60,000", "$60,00"));
  ok("quitar el asterisco de legal se RECHAZA", !fixSeguro("CASHBACK*", "CASHBACK"));
  ok("quitar el % se RECHAZA", !fixSeguro("hasta 6%", "hasta 6"));
  ok("reescritura larga se RECHAZA", !fixSeguro("hola", "hola qué tal cómo estás amigo mío"));
  ok("párrafo entero como 'fix' se rechaza", !fixSeguro("x".repeat(161), "y".repeat(161)));
}

console.log("\n▶ Guión (paste importer)");
{
  const { parseGuion, parseEstatico, contarPlanos, convertirDialogo, mismoContenido, sinInventar, desdeElPrimerPlano, limpiarPegado, normalizarCta, mencionaCta } =
    await import("../src/lib/guion.ts");

  // Pegado RICO: tabla Markdown/Notion (| celda |, **negrita**, <br>, |---|). Debe
  // parsear DIRECTO (sin IA) y preservar el `*` legal suelto de "CASHBACK*".
  const MD = [
    "| **ACCIÓN + COPY IN** | **DIÁLOGO** |",
    "| --- | --- |",
    "| **Plano 1 - int. Sala - MS**<br>Actor con la **DiDi Card**.<br>**Copy in:** Hasta 6% de CASHBACK* diario | **Actor**<br>Uso mi DiDi Card. |",
    "| **Plano 2 - int. Sala - MCU**<br>Contador sube.<br>**Copy in:** Línea de hasta $60,000 m.n. | **Actor**<br>Tengo crédito. |",
  ].join("\n");
  const mdP = parseGuion(MD);
  eq("md: cuenta 2 planos", contarPlanos(MD), 2);
  eq("md: parsea 2 planos", mdP.length, 2);
  eq("md: titulo sin ** ", mdP[0].titulo, "Plano 1 - int. Sala - MS");
  eq("md: copy_in preserva el * legal (CASHBACK*)", mdP[0].copy_in, "Hasta 6% de CASHBACK* diario");
  eq("md: $60,000 intacto", mdP[1].copy_in, "Línea de hasta $60,000 m.n.");
  eq("md: dialogo convertido", mdP[0].dialogo, "(Actor) Uso mi DiDi Card.");
  // Diálogo con DOS PUNTOS (el formato real del equipo): "Actor: texto" → "(Actor) texto".
  eq("dialogo colon inline", convertirDialogo(["Actor: Uso mi DiDi Card."]), "(Actor) Uso mi DiDi Card.");
  eq("dialogo colon en líneas separadas", convertirDialogo(["Actriz V.O:", "Manifestando crédito."]), "(Actriz V.O) Manifestando crédito.");
  eq("dialogo colon dos locutores", convertirDialogo(["Actor: Hola.", "Narrador: Fin."]), "(Actor) Hola.\n(Narrador) Fin.");
  ok("dialogo colon: 'Y le dije: hola' NO es locutor", convertirDialogo(["Y le dije: hola"]) === "Y le dije: hola");
  ok("limpiarPegado quita ** en par pero deja el * suelto", limpiarPegado("**hola CASHBACK* mundo**") === "hola CASHBACK* mundo");

  // SIN etiqueta (Copy in:/SFX:/…): un diálogo con locutor SUELTO igual se detecta —
  // antes caía entero en Acción (bug del plano 4 en "Pegar guión": simulación sin
  // etiqueta → la actriz y su línea se iban a Acción).
  const sinEt = parseGuion([
    "Plano 4 - int. recámara - MS",
    "La actriz sostiene su celular.",
    "Monto del crédito: $46,800 m.n.",
    "Actriz",
    "Yo pediría $46,800 m.n.",
  ].join("\n"));
  eq("sin etiqueta: el cue de locutor arranca el diálogo", sinEt[0].dialogo, "(Actriz) Yo pediría $46,800 m.n.");
  ok("sin etiqueta: lo previo (monto) queda en Acción", (sinEt[0].accion ?? "").includes("Monto del crédito"));

  const { parseDialogo } = await import("../src/lib/dialogo.ts");

  // ── Gold: la muestra REAL de Pedro (reconstruida con saltos de línea, como
  //    sale de un <textarea>). La acción se define una vez y se reusa en el
  //    input y en el expected para no arriesgar un typo de transcripción.
  const acc1 = 'Actriz frente a cámara, concentrada, haciendo movimientos de "manifestación" con las manos. Cierra el puño y aparecen destellos. Al abrirlo, aparece mágicamente la DiDi Card. Mira la tarjeta de crédito y rompe personaje con expresión de "era obvio".';
  const acc2 = "Jump cut a un encuadre más cerrado. La actriz muestra la DiDi Card a cámara. Al moverla de un lado a otro, aparecen íconos de categorías participantes alrededor.";
  const acc3 = "Whip pan. La actriz aparece en otro punto de la habitación. Dos gráficos entran con cada movimiento de sus manos, acompañados de una palomita.";
  const acc6 = 'La actriz hace el mismo movimiento de "manifestación" del inicio, pero esta vez aparece un celular mostrando la solicitud de DiDi Card. Termina mostrando nuevamente la DiDi Card y señala el CTA.';
  const SAMPLE = [
    "ACCIÓN + COPY IN + GFX / SFX (Motion)",   // fila de títulos de columna → se descarta
    "DIÁLOGO",
    "Plano 1 - int. Sala - MCU",
    acc1,
    "Copy in: Manifestando ✨ una línea de crédito de hasta $60,000 m.n. ✨",
    "SFX: Brillo mágico + pop.",
    "Actriz (V.O)",
    "Manifestando una línea de crédito de hasta $60,000 m.n....",
    "Actriz",
    "Ah, claro. La DiDi Card.",
    "Plano 2 - int. Sala - CU",
    acc2,
    "Copy in: Hasta 6% de CASHBACK* diario",
    "Actriz",
    "Además, mis compras me recompensan con hasta 6% de CASHBACK diario*, así disfruto más lo que ya iba a comprar.",
    "Plano 3 - int. Sala - MS",
    acc3,
    "Copy in: ✓ Sin anualidad de por vida",
    "Copy in: ✓ Sin comisiones ocultas",
    "Actriz",
    "Y no tiene anualidad de por vida ni comisiones ocultas. Eso me da tranquilidad al usar mi tarjeta de crédito.",
    "Plano 4 - int. Sala - MCU",
    "Corte rápido. La actriz gira hacia cámara y señala al espectador.",
    "Copy in: Sin historial crediticio",
    "Actriz",
    "¿Y si vas empezando? Puedes solicitarla sin historial crediticio.",
    "Plano 5 - int. Sala - CU",
    "La actriz lanza la DiDi Card hacia un costado y hacemos match cut para recibirla desde otro ángulo.",
    "Copy in: Respaldada por Mastercard",
    "Actriz",
    "Además, está respaldada por Mastercard, así que puedes usarla en miles de establecimientos.",
    "Plano 6 - int. Sala - MCU",
    acc6,
    "Botón CTA: Pídela desde tu celular",
    "Actriz",
    "No necesitas manifestarla. La puedes solicitar en línea. Pídela desde tu celular.",
  ].join("\n");

  const p = parseGuion(SAMPLE);
  eq("detecta 6 planos (descarta la fila de títulos)", p.length, 6);
  eq("contarPlanos = 6 (señal de confianza)", contarPlanos(SAMPLE), 6);

  // Pegado SIN saltos de línea: los marcadores "Plano N" siguen en el texto pero
  // parseGuion —que separa por principio de línea— saca menos bloques. Ese
  // desfase es la señal para el normalizador con IA (paso 4).
  const blob = SAMPLE.replace(/\s*\n\s*/g, "");
  ok("pegado sin saltos: marcadores > bloques (dispara el normalizador)",
     contarPlanos(blob) > parseGuion(blob).length);

  // Plano 1 — todos los campos
  eq("p1 titulo", p[0].titulo, "Plano 1 - int. Sala - MCU");
  eq("p1 accion (verbatim, no se le cuela el diálogo)", p[0].accion, acc1);
  eq("p1 copy_in", p[0].copy_in, "Manifestando ✨ una línea de crédito de hasta $60,000 m.n. ✨");
  eq("p1 sfx", p[0].sfx, "Brillo mágico + pop.");
  eq("p1 gfx = null (no había)", p[0].gfx, null);
  eq("p1 edicion = null (transiciones van en acción)", p[0].edicion, null);
  eq(
    "p1 dialogo → formato (Quien) texto",
    p[0].dialogo,
    "(Actriz V.O) Manifestando una línea de crédito de hasta $60,000 m.n....\n(Actriz) Ah, claro. La DiDi Card.",
  );

  // Plano 3 — dos "Copy in:" se unen
  eq("p3 copy_in une los dos Copy in", p[2].copy_in, "✓ Sin anualidad de por vida\n✓ Sin comisiones ocultas");
  eq("p3 dialogo", p[2].dialogo, "(Actriz) Y no tiene anualidad de por vida ni comisiones ocultas. Eso me da tranquilidad al usar mi tarjeta de crédito.");

  // Plano 6 — "Botón CTA:" va a su propio campo (Pedro 2026-10-22; antes caía en copy_in)
  eq("p6 titulo", p[5].titulo, "Plano 6 - int. Sala - MCU");
  eq("p6 cta viene del Botón CTA", p[5].cta, "Pídela desde tu celular");
  eq("p6 copy_in ya no se lleva el CTA", p[5].copy_in, null);
  eq("p6 accion no se traga el CTA ni el diálogo (y 'señala el CTA.' se queda)", p[5].accion, acc6);
  eq("planos sin CTA → cta null", p[0].cta, null);

  // ── CTA en cualquier parte del plano ──
  const cta1 = (t) => parseGuion(`Plano 6 - cierre\nLa actriz señala el CTA.\n${t}`)[0];
  const base = (p) => JSON.stringify([p.accion, p.copy_in, p.cta, p.dialogo]);
  const esperado = JSON.stringify(["La actriz señala el CTA.", "Sin anualidad", "Pídela desde tu celular", "(Actriz) Pídela ya."]);
  eq("CTA: suelto ya no es un locutor falso",
     base(cta1("Copy in: Sin anualidad\nCTA: Pídela desde tu celular\nActriz\nPídela ya.")), esperado);
  eq("CTA a mitad del renglón de Copy in se separa",
     base(cta1("Copy in: Sin anualidad · CTA: Pídela desde tu celular\nActriz\nPídela ya.")), esperado);
  eq("CTA después del diálogo no manda el diálogo a Acción",
     base(cta1("Copy in: Sin anualidad\nActriz\nPídela ya.\nBotón CTA: Pídela desde tu celular")), esperado);
  eq("etiqueta sola con el texto en el renglón de abajo",
     base(cta1("Copy in: Sin anualidad\nCTA:\nPídela desde tu celular\nActriz\nPídela ya.")), esperado);
  eq("rótulo 'Botón CTA' sin dos puntos no se vuelve locutor",
     base(cta1("Copy in: Sin anualidad\nBotón CTA\nPídela desde tu celular\nActriz\nPídela ya.")), esperado);
  eq("etiqueta sola NO se come al locutor de abajo",
     base(cta1("Copy in: Sin anualidad\nCTA:\nActriz\nPídela ya.")), JSON.stringify(["La actriz señala el CTA.", "Sin anualidad", null, "(Actriz) Pídela ya."]));
  eq("en un renglón hablado el CTA a mitad NO se parte",
     parseGuion("Plano 1 - x\nCopy in: X\nActriz\nDale clic al CTA: es fácil.")[0].dialogo, "(Actriz) Dale clic al CTA: es fácil.");
  eq("'Acta:' no es CTA (no parte dentro de palabra)", parseGuion("Plano 1 - x\nCopy in: Acta: firmada")[0].copy_in, "Acta: firmada");
  eq("'llamado a la acción:' a mitad de una acotación se queda en Acción",
     parseGuion("Plano 1 - x\nCierra con un llamado a la acción: la actriz señala la app.\nActor\nHola.")[0].cta, null);
  eq("'Llamado a la acción:' al inicio del renglón sí es CTA",
     parseGuion("Plano 1 - x\nAcción.\nLlamado a la acción: Descarga DiDi\nActor\nHola.")[0].cta, "Descarga DiDi");
  eq("negrita partida por el CTA queda cerrada en los dos lados",
     JSON.stringify([parseGuion("Plano 1 - x\nCopy in: **Sin anualidad · CTA: Pídela**")[0].copy_in, parseGuion("Plano 1 - x\nCopy in: **Sin anualidad · CTA: Pídela**")[0].cta]),
     JSON.stringify(["**Sin anualidad**", "**Pídela**"]));
  eq("el * legal antes del CTA no se recorta",
     parseGuion("Plano 1 - x\nCopy in: 6% de CASHBACK* CTA: Pídela")[0].copy_in, "6% de CASHBACK*");
  eq("dos CTA en un renglón → dos renglones de CTA", parseGuion("Plano 1 - x\nCopy in: X CTA: A · CTA: B")[0].cta, "A\nB");
  eq("**Botón CTA:** en negrita al inicio", parseGuion("Plano 1 - x\n**Botón CTA:** Pídela")[0].cta, "Pídela");

  // Reap 0081: un renglón SIN CTA sale intacto (antes perdía la coma final y "**" se duplicaba)
  const intacto = parseGuion("Plano 1 - x\nLa actriz abre la app,\nse ve el saldo\nCopy in: 6% de CASHBACK**")[0];
  eq("sin CTA: la coma al final de la acción se queda", intacto.accion, "La actriz abre la app, se ve el saldo");
  eq("sin CTA: una marca legal '**' suelta no se toca", intacto.copy_in, "6% de CASHBACK**");
  eq("sin CTA: los dos puntos al final se quedan", parseGuion("Plano 1 - x\nCopy in: Ahora:")[0].copy_in, "Ahora:");
  // El texto del botón en el renglón de abajo aunque parezca locutor ("Pídela", "Solicítala Ahora")
  const unaPalabra = parseGuion("Plano 6 - cierre\nCopy in: Sin anualidad\nCTA:\nPídela\nActriz\nPídela ya.")[0];
  eq("CTA: + 'Pídela' abajo → CTA, no locutor falso",
     JSON.stringify([unaPalabra.cta, unaPalabra.dialogo]), JSON.stringify(["Pídela", "(Actriz) Pídela ya."]));
  const titulo = parseGuion("Plano 6 - cierre\nAcción.\nBotón CTA\nSolicítala Ahora\nActriz\nPídela ya.")[0];
  eq("Botón CTA + 'Solicítala Ahora' (con mayúsculas) → CTA",
     JSON.stringify([titulo.accion, titulo.cta, titulo.dialogo]), JSON.stringify(["Acción.", "Solicítala Ahora", "(Actriz) Pídela ya."]));
  eq("fuera de un campo, 'el botón CTA:' a media frase no se parte",
     parseGuion("Plano 1 - x\nAparece el botón CTA: Pídela ya\nActriz\nHola.")[0].accion, "Aparece el botón CTA: Pídela ya");
  eq("en la acción, tras un punto, 'CTA:' sí se parte",
     parseGuion("Plano 1 - x\nLa actriz señala la app. CTA: Pídela\nActriz\nHola.")[0].cta, "Pídela");
  eq("'Llamado a la acción' sin dos puntos no se traga el renglón de abajo",
     parseGuion("Plano 6 - cierre\nLlamado a la acción\nLa actriz señala la app.\nActriz\nHola.")[0].cta, null);
  eq("'Copy in: … · CTA:' con el texto abajo",
     parseGuion("Plano 6 - cierre\nCopy in: Sin anualidad · CTA:\nPídela desde tu celular\nActriz\nHola.")[0].cta, "Pídela desde tu celular");
  eq("viñeta antes del CTA en la zona hablada ('• CTA: Pídela')",
     parseGuion("Plano 6 - cierre\nCopy in: X\nActriz\nHola.\n• CTA: Pídela")[0].cta, "Pídela");

  // normalizarCta — lo que devuelve H.Ü.E: "CTA:" dentro de otro campo o "(CTA)" como locutor
  const hue = normalizarCta({
    titulo: "Plano 6", accion: null, copy_in: "Sin anualidad\nCTA: Pídela", cta: "Pídela",
    sfx: null, gfx: null, edicion: null, dialogo: "(Actriz) Hola\n(CTA) Descarga DiDi",
  });
  eq("normalizarCta: saca el CTA de copy_in", hue.copy_in, "Sin anualidad");
  eq("normalizarCta: '(CTA) …' del diálogo es CTA, sin repetir el que ya tenía", hue.cta, "Pídela\nDescarga DiDi");
  eq("normalizarCta: el diálogo real se queda", hue.dialogo, "(Actriz) Hola");
  const limpio = { titulo: "P", accion: "a", copy_in: "b", cta: null, sfx: null, gfx: null, edicion: null, dialogo: "(Actor) c" };
  eq("normalizarCta: sin CTA no cambia nada", JSON.stringify(normalizarCta(limpio)), JSON.stringify(limpio));
  const hue2 = normalizarCta({
    titulo: null, accion: null, copy_in: "CTA: A", cta: "Botón CTA: B\nA",
    sfx: null, gfx: null, edicion: null, dialogo: "(CTA)\nDescarga DiDi",
  });
  eq("normalizarCta: quita el rótulo repetido en cta, sin duplicar por renglón, y '(CTA)' con el texto abajo",
     JSON.stringify([hue2.cta, hue2.copy_in, hue2.dialogo]), JSON.stringify(["B\nA\nDescarga DiDi", null, null]));
  const conBlancos = { ...limpio, copy_in: "uno\n\ndos" };
  eq("normalizarCta: un campo sin CTA conserva hasta sus renglones vacíos", normalizarCta(conBlancos).copy_in, "uno\n\ndos");

  // mencionaCta — para el aviso de la vista previa
  ok("mencionaCta: 'CTA:' a mitad de renglón", mencionaCta("Plano 1\nCopy in: X · CTA: Y"));
  ok("mencionaCta: 'señala el CTA.' no cuenta", !mencionaCta("Plano 1\nseñala el CTA."));
  ok("mencionaCta: CTA antes del Plano 1 sí cuenta (el parser lo descarta → hay que avisar)",
     mencionaCta("CTA: Pídela\nPlano 1 - x\nAcción."));
  ok("mencionaCta: 'CTA:' a mitad de una frase hablada no cuenta (el parser tampoco lo saca)",
     !mencionaCta("Plano 1 - x\nCopy in: X\nActriz\nDale clic al CTA: es fácil."));
  ok("mencionaCta: un 'CTA' suelto antes del Plano 1 es encabezado de columna, no cuenta",
     !mencionaCta("ACCIÓN + COPY IN | CTA | DIÁLOGO\nPlano 1 - x\nAcción."));
  ok("mencionaCta: rótulo solo DENTRO de un plano sí cuenta", mencionaCta("Plano 1 - x\nCTA\nPídela"));
  ok("mencionaCta: 'CTA:' CON dos puntos antes del Plano 1 sí cuenta (es rótulo, no encabezado)",
     mencionaCta("CTA:\nPídela\nPlano 1 - x\nAcción."));
  ok("mencionaCta: 'botón CTA:' describiendo un GFX no cuenta (el parser tampoco lo saca)",
     !mencionaCta("Plano 1 - x\nGFX: Aparece el botón CTA: amarillo"));
  ok("mencionaCta: GFX con ' · CTA:' sí cuenta", mencionaCta("Plano 1 - x\nGFX: flecha · CTA: Pídela"));

  // Reap 0081, segunda pasada
  const pick = (t) => parseGuion(t)[0];
  const neg1 = pick("Plano 1 - x\nCopy in: Sin anualidad · **CTA: Pídela**");
  eq("negrita que abre el rótulo: sin '**' huérfano en el CTA", [neg1.copy_in, neg1.cta].join("|"), "Sin anualidad|Pídela");
  eq("negrita que abre el rótulo tras viñeta: sin '**' huérfano", pick("Plano 1 - x\n- **CTA: Pídela**").cta, "Pídela");
  const neg2 = pick("Plano 1 - x\nCopy in: **Sin anualidad · CTA:** Pídela");
  eq("negrita que cierra en el rótulo: se cierra en el copy", [neg2.copy_in, neg2.cta].join("|"), "**Sin anualidad**|Pídela");
  eq("un '**' legal sin pareja junto a un CTA sigue intacto",
     pick("Plano 1 - x\nCopy in: CASHBACK** · CTA: Pídela").copy_in, "CASHBACK**");
  const loc1 = pick("Plano 6 - cierre\nCopy in: X\nCTA:\nActriz\nDiDi Card");
  eq("'CTA:' solo + locutor + renglón con cara de locutor: el locutor NO se va a CTA", loc1.cta, null);
  eq("…y el diálogo queda como sin CTA", loc1.dialogo, pick("Plano 6 - cierre\nCopy in: X\nActriz\nDiDi Card").dialogo);
  const loc2 = pick("Plano 6 - cierre\nCopy in: X\nCTA:\nPídela\nActriz\nPídela ya.");
  eq("'CTA:' solo + botón + locutor con su texto: el botón sí es CTA", [loc2.cta, loc2.dialogo].join("|"), "Pídela|(Actriz) Pídela ya.");
  const gfx = pick("Plano 1 - x\nGFX: Aparece el botón CTA: amarillo\nActriz\nHola.");
  eq("GFX: 'botón CTA:' a mitad de descripción se queda en GFX", [gfx.gfx, gfx.cta].join("|"), "Aparece el botón CTA: amarillo|");
  const sfx = pick("Plano 1 - x\nSFX: whoosh · CTA: Pídela\nActriz\nHola.");
  eq("SFX: ' · CTA:' sí se separa", [sfx.sfx, sfx.cta].join("|"), "whoosh|Pídela");
  const hueAbajo = normalizarCta({ ...limpio, copy_in: "Sin anualidad\nCTA:\nPídela", gfx: "Aparece el botón CTA: amarillo" });
  eq("normalizarCta: 'CTA:' solo dentro de copy_in se lleva el renglón de abajo",
     [hueAbajo.copy_in, hueAbajo.cta].join("|"), "Sin anualidad|Pídela");
  eq("normalizarCta: GFX describiendo el botón queda igual", hueAbajo.gfx, "Aparece el botón CTA: amarillo");

  // Separadores colgando: lineal, no cuadrático (antes 39 000 guiones tardaban ~0.5 s)
  const largo = "a" + "-".repeat(39000) + " b";
  const t0 = performance.now();
  parseGuion(`Plano 1 - x\nCopy in: ${largo}`);
  ok("una tira de 39 000 guiones no congela el parser (< 200 ms)", performance.now() - t0 < 200);

  // El diálogo generado round-trip-ea con parseDialogo (la vista del cliente)
  const seg = parseDialogo(p[0].dialogo);
  eq("round-trip: 2 intervenciones", seg.length, 2);
  eq("round-trip: quien 1", seg[0].quien, "Actriz V.O");
  eq("round-trip: quien 2", seg[1].quien, "Actriz");

  // ── Bordes ──
  const soloAccion = parseGuion("Plano 1 - x - CU\nDescribe algo sin etiquetas ni diálogo.");
  eq("sin etiquetas → todo es acción", soloAccion[0].accion, "Describe algo sin etiquetas ni diálogo.");
  eq("sin etiquetas → dialogo null (no adivina)", soloAccion[0].dialogo, null);
  eq("sin etiquetas → copy_in null", soloAccion[0].copy_in, null);

  const antesDelPlano = parseGuion("Basura de encabezado\nMás basura\nPlano 1 - a - MS\nAcción.");
  eq("descarta todo lo anterior al primer Plano", antesDelPlano.length, 1);

  // convertirDialogo directo (varias intervenciones, cue con V.O)
  eq(
    "convertirDialogo agrupa por cue",
    convertirDialogo(["Locutor (V.O)", "Hola a todos.", "Actriz", "Qué tal."]),
    "(Locutor V.O) Hola a todos.\n(Actriz) Qué tal.",
  );

  // Guardarraíl del normalizador con IA: whitespace + tipografía cosmética pasan;
  // cambios de contenido fact-shaped NO.
  ok("guard: sólo saltos de línea → mismo contenido", mismoContenido("aaAbb", "aa\nA bb"));
  ok("guard: comillas curvas↔rectas → pasa (glifo cosmético)", mismoContenido('dijo "hola"', "dijo “hola”"));
  ok("guard: '…' ↔ '...' → pasa", mismoContenido("espera...", "espera…"));
  ok("guard: cambiar un número → NO pasa", !mismoContenido("$60,000", "$50,000"));
  ok("guard: quitar un asterisco de legal → NO pasa", !mismoContenido("6% CASHBACK*", "6% CASHBACK"));
  ok("guard: cambiar % del copy → NO pasa", !mismoContenido("6% CASHBACK", "8% CASHBACK"));
  ok("guard: quitar una PALABRA del copy → NO pasa", !mismoContenido("sin comisiones ocultas", "sin comisiones"));
  ok("guard: coma/puntuación cosmética → pasa", mismoContenido("Ah, claro.", "Ah claro"));
  // Ancla desde el primer Plano: la IA puede quitar la fila de títulos de columna.
  ok("guard ancla: quitar el encabezado de columnas → pasa",
     mismoContenido(desdeElPrimerPlano("ACCIÓN + COPY IN\nDIÁLOGO\nPlano 1 - x - CU\nAcción."),
                    desdeElPrimerPlano("Plano 1 - x - CU\nAcción.")));
  ok("guard ancla: pero un cambio DENTRO de un plano → NO pasa",
     !mismoContenido(desdeElPrimerPlano("Plano 1 - x - CU\nCopy in: 6%"),
                     desdeElPrimerPlano("Plano 1 - x - CU\nCopy in: 8%")));
  // Regresión: el primer "Plano 1" PEGADO al header (sin salto ni frontera de
  // palabra) debe seguir anclando ahí — no saltar al "Plano 2".
  eq("desdeElPrimerPlano ancla en Plano 1 aunque venga pegado al header",
     desdeElPrimerPlano("Motion)DIÁLOGOPlano 1 - x - CU\nAcción.Plano 2 - y - CU"),
     "Plano 1 - x - CU\nAcción.Plano 2 - y - CU");
  eq("contarPlanos cuenta el Plano 1 pegado al header",
     contarPlanos("ACCIÓN + GFX / SFX (Motion)DIÁLOGOPlano 1 - a - CU foo.Plano 2 - b - CU bar."), 2);

  // Guardarraíl del EXTRACTOR (sinInventar): extraer SELECCIONA de la entrada
  // (submultiset), nunca inventa. Descartar rótulos pasa; inventar/alterar NO.
  const entrada =
    "Plano 1 - int Sala - MCU\nAcción: entra al cuarto.\nCopy in: 6% CASHBACK*\nSFX: puerta\nActriz\nAh, claro.";
  ok("extractor: descartar rótulos y distribuir en campos → pasa",
     sinInventar(entrada, "Plano 1 - int Sala - MCU entra al cuarto. 6% CASHBACK* puerta (Actriz) Ah, claro."));
  ok("extractor: formato (Locutor) agrega paréntesis → pasa (no son letras/dígitos/signos)",
     sinInventar("Actriz Ah claro", "(Actriz) Ah claro"));
  ok("extractor: comillas curvas / '…' cosméticas → pasa",
     sinInventar('dijo "hola"... espera', "dijo “hola”… espera"));
  ok("extractor: mayúsculas/minúsculas cosméticas → pasa",
     sinInventar("plano uno", "PLANO UNO"));
  ok("extractor: INVENTAR una palabra que no está → NO pasa",
     !sinInventar("sin comisiones", "sin comisiones ocultas"));
  ok("extractor: CAMBIAR un número → NO pasa",
     !sinInventar("Copy in: $60,000 m.n.", "Copy in: $50,000 m.n."));
  ok("extractor: AGREGAR un asterisco de legal → NO pasa",
     !sinInventar("6% CASHBACK", "6% CASHBACK*"));
  ok("extractor: EXPANDIR una abreviatura (V.O → Voz en Off) → NO pasa",
     !sinInventar("Actriz V.O texto", "(Actriz Voz en Off) texto"));
  // Documenta el límite: OMITIR un plano NO lo caza el guard (lo caza la vista
  // previa humana) — su contenido es igual un subconjunto de la entrada.
  ok("extractor: OMITIR un plano entero → el guard NO lo rechaza (lo caza el humano)",
     sinInventar("Plano 1 - a - CU foo. Plano 2 - b - CU bar.", "Plano 1 - a - CU foo."));

  // Emoji: los shortcodes (Notion/Slack) se vuelven emoji real en limpiarPegado,
  // así el parser Y H.Ü.E ven 🧡, no `:orange_heart:` ni "orange heart".
  eq("limpiarPegado: :orange_heart: → 🧡", limpiarPegado("Copy in: paro :orange_heart:"), "Copy in: paro 🧡");
  // Mapa completo (github+iamcal+emojibase): usa emoji totalmente calificado (con
  // VS16 U+FE0F), así que asertamos que reemplazó el shortcode, no los codepoints.
  const dos = limpiarPegado(":sparkles::handshake:");
  ok("limpiarPegado: varios shortcodes seguidos se reemplazan",
     !dos.includes(":sparkles:") && !dos.includes(":handshake:") && dos.includes("🤝"));
  // Nombres de Slack/GitHub que el mapa curado viejo NO tenía — ahora sí resuelven.
  ok("limpiarPegado: :shopping_bags: (Slack) → emoji",
     limpiarPegado(":shopping_bags:").includes("🛍") && !limpiarPegado(":shopping_bags:").includes(":"));
  ok("limpiarPegado: :thumbsup: (Slack) → 👍",
     limpiarPegado(":thumbsup:").includes("👍"));
  eq("limpiarPegado: shortcode desconocido se deja igual", limpiarPegado("hola :no_existe_xyz: chau"), "hola :no_existe_xyz: chau");
  eq("limpiarPegado: NO toca la etiqueta 'Copy in:'", limpiarPegado("Copy in: hola"), "Copy in: hola");
  // El guard ignora emoji (no son letras/dígitos/marcas): entra con emoji, sale con emoji → pasa.
  ok("extractor: emoji conservado (entrada y salida) → pasa",
     sinInventar("Copy in: paro 🧡", "paro 🧡"));
  ok("extractor: emoji quitado por la IA → el guard igual pasa (lo caza el humano)",
     sinInventar("Copy in: paro 🧡", "paro"));

  // ── Negrita (**…**): inicio-de-línea = andamiaje (se quita), mitad = copy (se conserva) ──
  eq("negrita: **…** a MITAD de línea se CONSERVA",
     limpiarPegado("Copy in: Gana **$46,800 m.n.** hoy"), "Copy in: Gana **$46,800 m.n.** hoy");
  eq("negrita: etiqueta **Copy in:** en negrita → se des-negrita y el valor conserva su negrita",
     parseGuion("Plano 1 - x - CU\n**Copy in:** **$46,800 m.n.**")[0].copy_in, "**$46,800 m.n.**");
  eq("negrita: encabezado **Plano 1** → titulo sin marcadores",
     parseGuion("**Plano 1 - int Sala - CU**\nAcción.")[0].titulo, "Plano 1 - int Sala - CU");
  eq("negrita: locutor **Actor** en negrita → cue detectado",
     parseGuion("Plano 1 - x - CU\nCopy in: hola\n**Actor**\nDiálogo aquí.")[0].dialogo, "(Actor) Diálogo aquí.");
  eq("negrita: __x__ se normaliza a **x** (conservado a mitad de línea)",
     limpiarPegado("Copy in: gana __mucho__ dinero"), "Copy in: gana **mucho** dinero");
  eq("negrita: negrita inline en la acción se conserva",
     parseGuion("Plano 1 - x - CU\nActor con la **DiDi Card**.\nCopy in: hola")[0].accion, "Actor con la **DiDi Card**.");
  ok("negrita: el * legal SUELTO no se toca (no forma par)",
     limpiarPegado("Copy in: 6% CASHBACK*") === "Copy in: 6% CASHBACK*");

  // Estático (PROVISIONAL — sin muestra real de Pedro todavía)
  const est = parseEstatico("Título: Beneficio principal\nSubtítulo: Dos beneficios\nBotón CTA: Solicítala");
  eq("estatico copy_titulo", est.copy_titulo, "Beneficio principal");
  eq("estatico copy_cta", est.copy_cta, "Solicítala");
  eq("estatico: 'CTA:' sin 'Botón' ya no se pierde", parseEstatico("Título: Tu DiDi Card\nCTA: Pídela").copy_cta, "Pídela");
  eq("estatico: CTA a mitad del título", parseEstatico("Título: Tu DiDi Card · Botón CTA: Pídela").copy_titulo, "Tu DiDi Card");
  eq("estatico: rótulo solo con el texto abajo",
     JSON.stringify([parseEstatico("Título: T\nCTA\nPídela\nSubtítulo: S").copy_cta, parseEstatico("Título: T\nCTA\nPídela\nSubtítulo: S").copy_subtitulo]),
     JSON.stringify(["Pídela", "S"]));
}

// ── Negrita: helper de render (partirNegrita) + strip para la IA (sinNegrita) ──
console.log("\n▶ Negrita (render helper)");
{
  const { partirNegrita, sinNegrita, desmarcarNegrita } = await import("../src/lib/negrita.ts");
  eq("sinNegrita: quita ** en par, deja el * suelto", sinNegrita("**$46,800** y CASHBACK*"), "$46,800 y CASHBACK*");
  eq("sinNegrita: sin negrita → igual", sinNegrita("hola mundo"), "hola mundo");
  eq("sinNegrita: null → cadena vacía", sinNegrita(null), "");
  const runs = partirNegrita("Gana **$46,800 m.n.** hoy");
  eq("partirNegrita: 3 runs (normal · fuerte · normal)", runs.length, 3);
  eq("partirNegrita: run 0 normal", JSON.stringify(runs[0]), JSON.stringify({ texto: "Gana ", fuerte: false }));
  eq("partirNegrita: run 1 fuerte SIN marcadores", JSON.stringify(runs[1]), JSON.stringify({ texto: "$46,800 m.n.", fuerte: true }));
  ok("partirNegrita: el * suelto NO es negrita", partirNegrita("CASHBACK*").every((r) => !r.fuerte));
  eq("partirNegrita: dos negritas → dos runs fuertes", partirNegrita("**a** **b**").filter((r) => r.fuerte).length, 2);
  eq("partirNegrita: sin negrita → un run normal", partirNegrita("hola").length, 1);
  ok("partirNegrita: reconstruye el texto sin marcadores", partirNegrita("x **y** z").map((r) => r.texto).join("") === "x y z");

  // desmarcarNegrita: texto LIMPIO + rangos de negrita en coordenadas de limpio
  // (base del fix S1 — correcciones ancladas por offset comparten espacio con la negrita).
  const dm = desmarcarNegrita("Copy in: **$46,800 m.n.** hoy");
  eq("desmarcarNegrita: texto limpio sin marcadores", dm.texto, "Copy in: $46,800 m.n. hoy");
  eq("desmarcarNegrita: .texto === sinNegrita", dm.texto, sinNegrita("Copy in: **$46,800 m.n.** hoy"));
  eq("desmarcarNegrita: un rango", dm.negritas.length, 1);
  eq("desmarcarNegrita: el rango apunta al contenido en el texto LIMPIO",
     dm.texto.slice(dm.negritas[0].start, dm.negritas[0].end), "$46,800 m.n.");
  eq("desmarcarNegrita: dos rangos", desmarcarNegrita("a **b** c **d**").negritas.length, 2);
  eq("desmarcarNegrita: rangos ordenados y en coords limpias",
     desmarcarNegrita("a **b** c **d**").negritas.map((r) => r.start).join(","), "2,6");
  ok("desmarcarNegrita: el * suelto no crea rango", desmarcarNegrita("6% CASHBACK*").negritas.length === 0);
  eq("desmarcarNegrita: sin negrita → texto igual, cero rangos",
     JSON.stringify(desmarcarNegrita("hola")), JSON.stringify({ texto: "hola", negritas: [], resaltados: [] }));
}

// ── Atribución de autor (quién escribió la sección corregida) ──
console.log("\n▶ atribuirAutor()");
{
  const edits = [
    { ideaId: "A", tabla: "planos", filaId: "P1", campo: "accion", memberId: "m1", at: "2026-08-05T00:00:00Z" }, // Ana escribió Plano1
    { ideaId: "A", tabla: "planos", filaId: "P2", campo: "accion", memberId: "m2", at: "2026-08-06T00:00:00Z" }, // Beto escribió Plano2
  ];
  const raw = [
    { ideaId: "A", categoria: "storytelling", ronda: 1, tabla: "planos", filaId: "P2", campo: "accion", createdAt: "2026-08-15T00:00:00Z" },
    { ideaId: "A", categoria: "ortografia", ronda: 1, tabla: "planos", filaId: "P1", campo: "accion", createdAt: "2026-08-16T00:00:00Z" },
  ];
  const atr = atribuirAutor(raw, edits);
  const autorDe = (cat) => atr.find((a) => a.categoria === cat).autorId;
  eq("atribuir · storytelling en Plano2 → Beto (m2)", autorDe("storytelling"), "m2");
  eq("atribuir · ortografia en Plano1 → Ana (m1)", autorDe("ortografia"), "m1");
  const sinAutor = atribuirAutor(
    [{ ideaId: "A", categoria: "hook", ronda: 1, tabla: "planos", filaId: "P1", campo: "dialogo", createdAt: "2026-08-04T00:00:00Z" }],
    [{ ideaId: "A", tabla: "planos", filaId: "P1", campo: "dialogo", memberId: "m1", at: "2026-08-10T00:00:00Z" }],
  );
  eq("atribuir · edición POSTERIOR a la corrección → sin autor (null)", sinAutor[0].autorId, null);
}

// ── Evaluación por AUTOR (una tarea co-asignada se reparte por quién escribió qué) ──
console.log("\n▶ evaluarEquipo() — por autor");
{
  const P = { desde: "2026-08-01T00:00:00Z", hasta: "2026-09-01T00:00:00Z" };
  const edits = [
    { ideaId: "A", tabla: "planos", filaId: "P1", campo: "accion", memberId: "m1", at: "2026-08-05T00:00:00Z" }, // Ana → Plano1 de A
    { ideaId: "A", tabla: "planos", filaId: "P2", campo: "accion", memberId: "m2", at: "2026-08-06T00:00:00Z" }, // Beto → Plano2 de A
    { ideaId: "B", tabla: "planos", filaId: "P3", campo: "accion", memberId: "m1", at: "2026-08-01T00:00:00Z" }, // Ana → Plano3 de B (limpia)
  ];
  const raw = [
    { ideaId: "A", categoria: "storytelling", ronda: 1, tabla: "planos", filaId: "P2", campo: "accion", createdAt: "2026-08-15T00:00:00Z" }, // en la sección de Beto
    { ideaId: "A", categoria: "ortografia", ronda: 1, tabla: "planos", filaId: "P1", campo: "accion", createdAt: "2026-08-16T00:00:00Z" }, // en la sección de Ana
  ];
  const atr = atribuirAutor(raw, edits);
  const autoria = [
    { ideaId: "A", memberId: "m1" },
    { ideaId: "A", memberId: "m2" },
    { ideaId: "B", memberId: "m1" },
  ];
  const asignaciones = [
    { ideaId: "A", memberId: "m1", assignedAt: "2026-08-04T00:00:00Z" },
    { ideaId: "B", memberId: "m1", assignedAt: "2026-08-01T00:00:00Z" },
    { ideaId: "A", memberId: "m2", assignedAt: "2026-08-04T00:00:00Z" },
  ];
  const ideas = [
    { id: "A", completedAt: "2026-08-20T00:00:00Z", briefId: "bfV", briefLabel: "Brief 20/08", code: "AAA" },
    { id: "B", completedAt: "2026-08-25T00:00:00Z", briefId: "bfP", briefLabel: "Brief 25/08", code: "BBB", paquete: "LT AfterBF" },
  ];
  const evs = evaluarEquipo(
    [
      { id: "m1", name: "Ana", color: "#fff", track: "real" },
      { id: "m2", name: "Beto", color: "#000", track: "real" },
    ],
    autoria,
    atr,
    asignaciones,
    ideas,
    P,
  );
  const ana = evs.find((e) => e.memberId === "m1");
  const beto = evs.find((e) => e.memberId === "m2");
  const sc = (e, slug) => e.scorePorCriterio.find((s) => s.slug === slug).score;
  // Ana autoró A y B → 2 tareas. La ortografía cae en SU sección (A); el storytelling NO (es de Beto).
  eq("eval · Ana: 2 tareas (autoró A y B)", ana.tareas, 2);
  eq("eval · Ana ortografia = 5 (su sección tuvo el cambio)", sc(ana, "ortografia"), 5);
  eq("eval · Ana storytelling = 10 (ese cambio fue en la sección de Beto)", sc(ana, "storytelling"), 10);
  eq("eval · Ana resolución = 10 (sin rework fallido)", sc(ana, "resolucion"), 10);
  eq("eval · Ana calidad = 9.4 (avg de 9: 7×10 + orto 5 + resol 10)", ana.calidad, 9.4);
  eq("eval · Ana eficiencia = 10 (0.5 rondas, 1 cambio/ronda)", ana.eficiencia, 10);
  eq("eval · Ana overall = 9.6 (0.7·9.44 + 0.3·10)", ana.overall, 9.6);
  eq("eval · Ana rondas/tarea = 0.5", ana.rondasPorTarea, 0.5);
  eq("eval · Ana ciclo mediano = 20 (mediana de 16 y 24)", ana.cicloMedianoDias, 20);
  // Beto autoró sólo Plano2 de A → 1 tarea. El storytelling es SUYO.
  eq("eval · Beto: 1 tarea (autoró Plano2 de A)", beto.tareas, 1);
  eq("eval · Beto storytelling = 0 (su sección tuvo el cambio)", sc(beto, "storytelling"), 0);
  eq("eval · Beto ortografia = 10 (ese cambio fue en la sección de Ana)", sc(beto, "ortografia"), 10);
  eq("eval · Beto calidad = 8.9 (avg de 9: 7×10 + story 0 + resol 10)", beto.calidad, 8.9);
  eq("eval · Beto eficiencia = 10", beto.eficiencia, 10);
  eq("eval · Beto overall = 9.2 (0.7·8.89 + 0.3·10)", beto.overall, 9.2);
  eq("eval · Beto ciclo mediano = 16", beto.cicloMedianoDias, 16);
  // Desglose por brief: A vive en bfV (con la nota de orto de Ana), B en bfP (limpia).
  var bf = function (e, id) { return e.briefs.find(function (b) { return b.briefId === id; }); };
  eq("brief · Ana: 2 briefs", ana.briefs.length, 2);
  eq("brief · Ana bfV (tarea A) calidad = 8.9", bf(ana, "bfV").calidad, 8.9);
  eq("brief · Ana bfV overall = 9.2", bf(ana, "bfV").overall, 9.2);
  eq("brief · Ana bfP (tarea B, limpia) overall = 10", bf(ana, "bfP").overall, 10);
  ok("brief · Ana bfV tarea A tuvo notas", bf(ana, "bfV").tareasDetalle[0].conNotas);
  ok("brief · Ana bfP tarea B limpia", !bf(ana, "bfP").tareasDetalle[0].conNotas);
  eq("brief · Ana bfP etiqueta = Brief 25/08", bf(ana, "bfP").briefLabel, "Brief 25/08");
  eq("brief · Beto: 1 brief (sólo tarea A)", beto.briefs.length, 1);
  eq("brief · Beto bfV overall = 9.2", bf(beto, "bfV").overall, 9.2);
  // Fase 2: el paquete se enseña por brief y por tarea, sin tocar la nota.
  eq("brief · Ana bfP lista su paquete", bf(ana, "bfP").paquetes.join(","), "LT AfterBF");
  eq("brief · Ana bfV sin paquete", bf(ana, "bfV").paquetes.length, 0);
  eq("brief · tarea B dice su paquete", bf(ana, "bfP").tareasDetalle[0].paquete, "LT AfterBF");
}

// ── Evaluación v2: Resolución (rework fallido de H.Ü.E) + Eficiencia (rondas + cambios/ronda) ──
console.log("\n▶ evaluarEquipo() — Resolución + Eficiencia");
{
  const P = { desde: "2026-08-01T00:00:00Z", hasta: "2026-09-01T00:00:00Z" };
  const edits = [
    { ideaId: "C", tabla: "planos", filaId: "P4", campo: "accion", memberId: "m3", at: "2026-08-05T00:00:00Z" },
  ];
  // 8 notas en la sección de Caro (todas storytelling): 5 en ronda 1 + 3 en ronda 2. UNA con
  // rework fallido (el lead aplicó H.Ü.E sobre una nota ya atendida).
  const raw = [];
  for (let i = 0; i < 5; i++)
    raw.push({ ideaId: "C", categoria: "storytelling", ronda: 1, tabla: "planos", filaId: "P4", campo: "accion", createdAt: "2026-08-10T00:00:00Z", reworkFallido: i === 0 });
  for (let i = 0; i < 3; i++)
    raw.push({ ideaId: "C", categoria: "storytelling", ronda: 2, tabla: "planos", filaId: "P4", campo: "accion", createdAt: "2026-08-14T00:00:00Z", reworkFallido: false });
  const atr = atribuirAutor(raw, edits);
  const evs = evaluarEquipo(
    [{ id: "m3", name: "Caro", color: "#0af", track: "real" }],
    [{ ideaId: "C", memberId: "m3" }],
    atr,
    [{ ideaId: "C", memberId: "m3", assignedAt: "2026-08-04T00:00:00Z" }],
    [{ id: "C", completedAt: "2026-08-20T00:00:00Z", briefId: "bfC", briefLabel: "Brief 20/08", code: "CCC" }],
    P,
  );
  const caro = evs.find((e) => e.memberId === "m3");
  const sc = (e, slug) => e.scorePorCriterio.find((s) => s.slug === slug).score;
  eq("evalv2 · Caro: 1 tarea", caro.tareas, 1);
  eq("evalv2 · Caro storytelling = 0", sc(caro, "storytelling"), 0);
  eq("evalv2 · Caro cumplimiento_brief = 10 (sin nota de ese tipo)", sc(caro, "cumplimiento_brief"), 10);
  eq("evalv2 · Caro Resolución = 0 (hubo rework fallido)", sc(caro, "resolucion"), 0);
  eq("evalv2 · Caro calidad = 7.8 (avg de 9: 7×10 + story 0 + resol 0)", caro.calidad, 7.8);
  eq("evalv2 · Caro rondas/tarea = 2", caro.rondasPorTarea, 2);
  eq("evalv2 · Caro cambios/ronda = 4 (8 notas / 2 rondas)", caro.cambiosPorRonda, 4);
  eq("evalv2 · Caro eficiencia = 6.5 (rondas 2→7, cambios 4→6)", caro.eficiencia, 6.5);
  eq("evalv2 · Caro overall = 7.4 (0.7·7.78 + 0.3·6.5)", caro.overall, 7.4);
  eq("evalv2 · Caro: 1 brief (bfC)", caro.briefs.length, 1);
  eq("evalv2 · Caro brief overall = 7.4 (== mensual, 1 brief)", caro.briefs[0].overall, 7.4);
  eq("evalv2 · Caro brief: 1 tarea", caro.briefs[0].tareas, 1);
  ok("evalv2 · Caro brief tarea C tuvo notas", caro.briefs[0].tareasDetalle[0].conNotas);
  eq("evalv2 · Caro brief tarea C code = CCC", caro.briefs[0].tareasDetalle[0].code, "CCC");
}

// ── Quién puede ser Lead / Especialista (fuente única: gate del servidor + 2 pickers) ──
{
  const lead = { role: "lead", track: "real", active: true };
  const leadOtro = { role: "lead", track: "normal", active: true };
  const admin = { role: "admin", track: null, active: true };
  const master = { role: "master", track: null, active: true };
  const crea = { role: "creative", track: "real", active: true };

  ok("lead es Lead de SU track", puedeSerLead(lead, "real"));
  // 0119: Diseño tiene su tablero y su lista; no sale en los selectores de Creativo (como Producción).
  ok("lead de Diseño NO es Lead de Creativo", !puedeSerLead({ ...lead, rama: "diseno" }, "real"));
  ok("especialista de Diseño NO es especialista de Creativo", !puedeSerEspecialista({ ...crea, rama: "diseno" }, "real"));
  ok("especialista de Creativo sigue siéndolo", puedeSerEspecialista({ ...crea, rama: "creativo" }, "real"));
  ok("admin con rama Diseño guardada sigue siendo global", puedeSerLead({ ...admin, rama: "diseno" }, "real"));
  ok("lead NO es Lead de otro track (es departamental)", !puedeSerLead(leadOtro, "real"));
  ok("admin SÍ puede ser Lead (Pedro 2026-09-01)", puedeSerLead(admin, "real"));
  ok("admin puede ser Lead del OTRO track también (es global)", puedeSerLead(admin, "normal"));
  ok("master también puede ser Lead", puedeSerLead(master, "real"));
  ok("creative NUNCA es Lead", !puedeSerLead(crea, "real"));
  ok("un miembro INACTIVO nunca es Lead", !puedeSerLead({ ...admin, active: false }, "real"));

  ok("creative es Especialista de su track", puedeSerEspecialista(crea, "real"));
  ok("creative NO es Especialista de otro track", !puedeSerEspecialista(crea, "normal"));
  ok("un admin NO ejecuta como Especialista (lleva, no produce)", !puedeSerEspecialista(admin, "real"));
  ok("un lead NO es Especialista", !puedeSerEspecialista(lead, "real"));

  // Grant multi-track (0059): vale para lead Y creative — pertenencia, no igualdad.
  const creaAmbos = { role: "creative", track: "real", tracks: ["real", "normal"], active: true };
  const leadAmbos = { role: "lead", track: "real", tracks: ["real", "normal"], active: true };
  ok("un especialista con grant de AMBOS es Especialista en Real", puedeSerEspecialista(creaAmbos, "real"));
  ok("…y también en Normal, aunque su home sea Real", puedeSerEspecialista(creaAmbos, "normal"));
  ok("un lead con grant de ambos es Lead en el track que NO es su home", puedeSerLead(leadAmbos, "normal"));
  ok("sin grant se cae al track HOME (comportamiento de siempre)",
     puedeSerEspecialista({ role: "creative", track: "real", tracks: null, active: true }, "real"));
  ok("…y sigue sin alcanzar el otro track", 
     !puedeSerEspecialista({ role: "creative", track: "real", tracks: [], active: true }, "normal"));
  ok("un grant no salva a un miembro INACTIVO",
     !puedeSerEspecialista({ ...creaAmbos, active: false }, "normal"));
}

// ── Workload: el desglose HEREDA el scope por track de quien mira (Paso B) ──
// Reproduce la puerta lateral: un especialista multi-track (Real + Normal); un lead de
// Normal no debe contar ni listar sus tareas de Real, pero un lead multi-track sí ve
// ambos (falso-positivo, la lección silent-exclusion-needs-false-positive-tests).
console.log("\n▶ agruparCarga() — scope por track del Workload (Paso B)");
{
  const clients = [{ id: "c1", name: "DiDi", slug: "didi", brand_color: "#f60" }];
  const briefs = [
    { id: "b1", client_id: "c1" },
    { id: "b2", client_id: "c1" },
  ];
  const ideas = [
    { id: "i1", status: "in_progress", brief_id: "b1", track: "normal", naming_base: "TAREA1", code: null },
    { id: "i2", status: "in_progress", brief_id: "b2", track: "real", naming_base: "TAREA2", code: null },
    { id: "i3", status: "under_review", brief_id: "b1", track: "normal", naming_base: "TAREA3", code: null },
    // Terminal (published) → jamás cuenta como carga viva, en ningún scope.
    { id: "i4", status: "published", brief_id: "b1", track: "normal", naming_base: "TAREA4", code: null },
  ];
  const esp = { id: "esp", name: "Espe", track: "normal", tracks: ["real", "normal"], role: "creative", color: "#111", es_lead: false };
  const leadN = { id: "leadN", name: "LeadN", track: "normal", tracks: ["normal"], role: "lead", color: "#222", es_lead: true };
  const miembros = [esp, leadN];
  const asigs = [
    { member_id: "esp", idea_id: "i1" },
    { member_id: "esp", idea_id: "i2" },
    { member_id: "esp", idea_id: "i3" },
    { member_id: "esp", idea_id: "i4" }, // terminal
    { member_id: null, idea_id: "i1" }, // asignación huérfana → se ignora
  ];
  const de = (rows, id) => rows.find((r) => r.id === id);
  const cnt = (mem, status) => mem?.porEstado.find((e) => e.status === status)?.tareas.length ?? 0;
  const listaTiene = (mem, ideaId) => !!mem?.porEstado.some((e) => e.tareas.some((t) => t.id === ideaId));

  // admin/master (tracks = null): ve todo lo vivo
  const all = agruparCarga(miembros, asigs, ideas, briefs, clients, null);
  eq("admin: total vivo del esp = 3 (sin la published)", de(all, "esp").total, 3);
  eq("admin: in_progress del esp = 2", cnt(de(all, "esp"), "in_progress"), 2);
  ok("admin: la tarea terminal NUNCA aparece", !listaTiene(de(all, "esp"), "i4"));

  // lead 'normal': la tarea REAL del esp NO cuenta NI se lista (cierre de la fuga)
  const soloNormal = agruparCarga(miembros, asigs, ideas, briefs, clients, ["normal"]);
  eq("lead normal: total del esp acotado = 2", de(soloNormal, "esp").total, 2);
  eq("lead normal: in_progress del esp = 1 (la real i2 excluida)", cnt(de(soloNormal, "esp"), "in_progress"), 1);
  ok("lead normal: la tarea REAL (i2) NO está en ninguna lista", !listaTiene(de(soloNormal, "esp"), "i2"));

  // FALSO POSITIVO: un lead multi-track SÍ ve AMBOS tracks
  const ambos = agruparCarga(miembros, asigs, ideas, briefs, clients, ["real", "normal"]);
  eq("lead multi-track: ve el total completo del esp = 3", de(ambos, "esp").total, 3);
  ok("lead multi-track: la tarea REAL (i2) SÍ aparece", listaTiene(de(ambos, "esp"), "i2"));

  // el miembro SIN grant en el track visible desaparece de la lista
  const soloReal = agruparCarga(miembros, asigs, ideas, briefs, clients, ["real"]);
  ok("lead real: el leadN (sólo normal) no aparece", !de(soloReal, "leadN"));
  eq("lead real: al esp le queda sólo su tarea real = 1", de(soloReal, "esp").total, 1);

  // etiqueta + enlace de cada tarea (naming/cliente)
  const t = de(all, "esp").porEstado.find((e) => e.status === "under_review").tareas[0];
  eq("la tarea usa su naming como label", t.label, "TAREA3");
  eq("la tarea trae el slug del cliente para el enlace", t.clientSlug, "didi");
}

// ── destinoRespuesta (0083): a quién le llega lo que escribe el equipo ──
console.log("\n▶ destinoRespuesta — la regla automática de Pedro");
{
  const d = (o) => destinoRespuesta({ cambioDelCliente: true, esLead: true, enCanchaDelLead: false, ultimaDeCliente: false, piezaEnPortal: true, ...o });
  eq("cambio del cliente en la cancha del lead → el lead le contesta al cliente", d({ enCanchaDelLead: true }), "cliente");
  eq("ya se lo pasó a un especialista → equipo", d({}), "equipo");
  eq("…pero si lo último lo escribió el cliente → al cliente", d({ ultimaDeCliente: true }), "cliente");
  eq("el especialista NUNCA le escribe al cliente (aunque esté en la cancha del lead)",
     d({ esLead: false, enCanchaDelLead: true, ultimaDeCliente: true }), "equipo");
  eq("cambio interno: siempre equipo, aunque haya bandera", d({ cambioDelCliente: false, enCanchaDelLead: true, ultimaDeCliente: true }), "equipo");
  eq("pieza fuera del portal (regresó a producción / papelera): nada al cliente",
     d({ enCanchaDelLead: true, ultimaDeCliente: true, piezaEnPortal: false }), "equipo");
}

console.log("\n▶ Correos agrupados (0084) — la plantilla del correo junto");
{
  const tpl = await import("../src/lib/email-template.ts");
  const a = (type, title, body = null) => ({ type, title, body, ctaUrl: `https://g.test/didi/portal?marca=m&brief=b&tarea=${title}` });
  const tres = [a("ready_for_review", "A"), a("ready_for_review", "B"), a("ready_for_review", "C")];
  eq("asunto: mismo tipo → plural con el número", tpl.asuntoAgrupado(tres, true), "3 piezas listas para tu revisión");
  eq("asunto: tipos mezclados al cliente", tpl.asuntoAgrupado([a("ready_for_review", "A"), a("change_reply_client", "B")], true), "Tienes 2 novedades en Greenlight");
  eq("asunto: tipos mezclados al equipo", tpl.asuntoAgrupado([a("task_submitted", "A"), a("change_reply", "B")], false), "2 avisos nuevos en Greenlight");
  eq("botón del cliente: su portal, sin la tarea, en el dominio de Greenlight", tpl.ctaAgrupado(tres, true), "https://runna-greenlight.vercel.app/didi/portal");
  ok("una liga guardada con otro dominio no saca al cliente de Greenlight",
     tpl.ctaAgrupado([{ ...tres[0], ctaUrl: "https://malo.test/didi/portal?x=1" }], true).startsWith("https://runna-greenlight.vercel.app/"));
  ok("botón del equipo: Mi trabajo", tpl.ctaAgrupado(tres, false).endsWith("/mi-trabajo"));
  const html = tpl.htmlAgrupado({ avisos: [...tres, a("ready_for_review", "<script>x</script>", "cuerpo & más")], esCliente: true });
  ok("lista cada aviso", ["A", "B", "C"].every((t) => html.includes(`>${t}</div>`)));
  ok("escapa el HTML de los títulos", !html.includes("<script>x</script>") && html.includes("&lt;script&gt;"));
  ok("escapa el cuerpo", html.includes("cuerpo &amp; más"));
  ok("cada aviso trae su propia liga", html.includes("tarea=A") && html.includes("tarea=C"));
  ok("pie de cliente (no le habla de /admin)", !html.includes("/admin"));
  ok("al equipo sí le dice dónde apagarlos", tpl.htmlAgrupado({ avisos: tres, esCliente: false }).includes("/admin"));
  const muchos = Array.from({ length: 30 }, (_, i) => a("task_assigned", `T${i}`));
  const hm = tpl.htmlAgrupado({ avisos: muchos, esCliente: false });
  ok("lista hasta 25 y dice cuántos más", hm.includes(">T24</div>") && !hm.includes(">T25</div>") && hm.includes("Y 5 m&aacute;s"));
  ok("tarea asignada trae su propia etiqueta", hm.includes("Tarea asignada"));
  const txt = tpl.textAgrupado(tres, true);
  ok("texto plano: asunto, cada aviso y el portal", txt.startsWith("3 piezas") && txt.includes("• B") && txt.endsWith("https://runna-greenlight.vercel.app/didi/portal"));
}

console.log("\n▶ Fase 3 — los avisos dicen paquete y pestaña (Pedro 2026-11-13)");
{
  const tpl = await import("../src/lib/email-template.ts");
  const { mensajeSlack } = await import("../src/lib/slack-routing.ts");
  const CTX = "LT AfterBF · Brief 30/10 · Real";
  const uno = tpl.htmlFor({ type: "task_assigned", title: "Te asignaron CMNOBLINKING", body: null, ctaUrl: "https://a.b/x", contexto: CTX });
  ok("correo: la línea del paquete va bajo el título", uno.indexOf("CMNOBLINKING</h1>") < uno.indexOf(CTX));
  ok("correo sin contexto: igual que antes", !tpl.htmlFor({ type: "task_assigned", title: "T", body: null, ctaUrl: "https://a.b" }).includes("Brief 30/10"));
  ok("correo: el contexto se escapa", tpl.htmlFor({ type: null, title: "T", body: null, ctaUrl: "https://a.b", contexto: "<b>x</b>" }).includes("&lt;b&gt;x&lt;/b&gt;"));
  eq("texto plano: título, contexto, cuerpo", tpl.textFor("T", "cuerpo", "https://a.b", CTX), `T\n${CTX}\n\ncuerpo\n\nAbrir en Greenlight: https://a.b`);
  eq("texto plano sin contexto: igual que antes", tpl.textFor("T", null, "https://a.b"), "T\n\nAbrir en Greenlight: https://a.b");
  const ag = (title, contexto) => ({ type: "ready_for_review", title, body: null, ctaUrl: "https://a.b", contexto });
  const agr = tpl.htmlAgrupado({ avisos: [ag("A", CTX), ag("B", null)], esCliente: false });
  ok("agrupado: cada aviso con su paquete", agr.includes(">A</div>") && agr.includes(CTX));
  ok("agrupado: texto plano con la línea", tpl.textAgrupado([ag("A", CTX)], false).includes(`• A\n  ${CTX}`));
  const m = mensajeSlack({ title: "Te asignaron CMNOBLINKING", body: "A1", ctaUrl: "https://a.b", contexto: CTX });
  eq("Slack: bloque de contexto bajo el encabezado", m.blocks[1].type, "context");
  eq("Slack: el aviso del teléfono dice el paquete", m.text, `Te asignaron CMNOBLINKING (${CTX}): A1`);
  eq("Slack sin contexto: igual que antes", mensajeSlack({ title: "X", body: null, ctaUrl: "https://a.b" }).blocks[1].type, "actions");

  // Tarea borrada que ya tenía el cliente (Pedro 2026-12-04): el botón abre la Papelera, no la tarea.
  const idT = "00000000-0000-4000-8000-000000000001";
  const ruta = (url) => {
    const u = new URL(tpl.ctaUrl({ url, entity_type: "idea", entity_id: idT }));
    return u.pathname + u.search;
  };
  eq("liga: un aviso de tarea de cliente lleva a la tarea", ruta("/didi/tablero"), `/didi/tareas/${idT}`);
  eq("liga: la Papelera se queda en la Papelera", ruta("/admin?tab=papelera"), "/admin?tab=papelera");
  eq("liga: Mi trabajo se queda igual", ruta("/mi-trabajo"), "/mi-trabajo");
}

console.log("\n▶ \"Te respondieron\" — le toca al cliente cuando el equipo escribió al último");
{
  const { estadoCliente } = await import("../src/lib/portal-bucket.ts");
  const r = (commentId, min, quien) => ({
    commentId, createdAt: `2026-10-27T18:${String(min).padStart(2, "0")}:00Z`,
    deCliente: quien === "cliente", paraCliente: quien === "equipo",
  });
  ok("sin respuestas → no", !equipoEscribioUltimo([]));
  ok("el equipo le contestó → sí", equipoEscribioUltimo([r("a", 1, "equipo")]));
  ok("…y el cliente ya contestó después → no", !equipoEscribioUltimo([r("a", 1, "equipo"), r("a", 2, "cliente")]));
  ok("el equipo volvió a contestar → sí otra vez", equipoEscribioUltimo([r("a", 1, "equipo"), r("a", 2, "cliente"), r("a", 3, "equipo")]));
  ok("basta con UN cambio donde el equipo escribió al último",
     equipoEscribioUltimo([r("a", 1, "equipo"), r("a", 2, "cliente"), r("b", 1, "equipo")]));
  ok("el orden de llegada no importa (manda la hora)", !equipoEscribioUltimo([r("a", 2, "cliente"), r("a", 1, "equipo")]));
  ok("horas con distinto número de decimales se comparan como horas",
     !equipoEscribioUltimo([{ commentId: "a", createdAt: "2026-10-27 18:00:01.5+00", paraCliente: true },
                            { commentId: "a", createdAt: "2026-10-27 18:00:01.25+00", deCliente: true },
                            { commentId: "a", createdAt: "2026-10-27 18:00:02+00", deCliente: true }]));
  ok("empate exacto: gana el cliente (no se prende la etiqueta)",
     !equipoEscribioUltimo([r("a", 1, "equipo"), r("a", 1, "cliente")]) && !equipoEscribioUltimo([r("a", 1, "cliente"), r("a", 1, "equipo")]));
  ok("lo interno no cuenta", !equipoEscribioUltimo([r("a", 1, "cliente"), { ...r("a", 2, "x"), deCliente: false, paraCliente: false }]));
  // El espejo para el lead (Mi trabajo: "El cliente respondió").
  ok("lead: sin respuestas → no", !clienteEscribioUltimo([]));
  ok("lead: el cliente contestó después del equipo → sí", clienteEscribioUltimo([r("a", 1, "equipo"), r("a", 2, "cliente")]));
  ok("lead: el equipo ya le volvió a contestar → no", !clienteEscribioUltimo([r("a", 1, "equipo"), r("a", 2, "cliente"), r("a", 3, "equipo")]));
  ok("lead: basta con UN cambio esperando", clienteEscribioUltimo([r("a", 1, "equipo"), r("b", 1, "equipo"), r("b", 2, "cliente")]));
  ok("lead: lo interno del equipo no lo apaga", clienteEscribioUltimo([r("a", 1, "cliente"), { ...r("a", 2, "x"), deCliente: false, paraCliente: false }]));
  ok("lead: empate exacto cuenta como del cliente", clienteEscribioUltimo([r("a", 1, "equipo"), r("a", 1, "cliente")]));
  // Enviar la pieza de vuelta: una conversación abierta la bloquea (Pedro 2026-10-27).
  {
    const cam = (id, estado, ...rs) => ({ id, estado, respuestas: rs.map(([min, q]) => ({ ...r(id, min, q), id: id + min, body: "", autor: null })) });
    const sinHilo = cam("a", "open");
    const esperaCli = cam("b", "open", [1, "equipo"]);
    const contesto = cam("c", "open", [1, "equipo"], [2, "cliente"]);
    const cerrado = cam("d", "closed", [1, "equipo"]);
    eq("pieza: sin conversación → libre", JSON.stringify(bloqueoEnvioPieza([sinHilo])), JSON.stringify({ esperaCliente: 0, porDecidir: 0 }));
    eq("pieza: el equipo contestó al último → espera al cliente", bloqueoEnvioPieza([sinHilo, esperaCli]).esperaCliente, 1);
    eq("pieza: el cliente contestó → el lead decide", bloqueoEnvioPieza([contesto]).porDecidir, 1);
    eq("pieza: un cambio ya cerrado no bloquea", JSON.stringify(bloqueoEnvioPieza([cerrado])), JSON.stringify({ esperaCliente: 0, porDecidir: 0 }));
    ok("pieza: libre → sin motivo", motivoBloqueoEnvio({ esperaCliente: 0, porDecidir: 0 }) === null);
    ok("pieza: el motivo nombra lo que espera", (motivoBloqueoEnvio({ esperaCliente: 1, porDecidir: 0 }) ?? "").includes("1 cambio espera respuesta del cliente"));
    // Mismo texto que la base (0086 motivo_bloqueo_envio; test-db revisa el de la base).
    eq("pieza: el texto de aprobar es el de la base",
       motivoBloqueoEnvio({ esperaCliente: 0, porDecidir: 1 }, "aprobar la pieza"),
       'No se puede aprobar la pieza todavía: el cliente contestó en 1 cambio: márcalo aplicado o "Sin cambio (acordado)".');
    // 0127: el botón «Pre-aprobar» dice su propio verbo, igual que rpc_task_pre_approve (test-db).
    eq("pieza: el texto de pre-aprobar es el de la base",
       motivoBloqueoEnvio({ esperaCliente: 1, porDecidir: 0 }, "pre-aprobar la pieza"),
       "No se puede pre-aprobar la pieza todavía: 1 cambio espera respuesta del cliente.");
    // Una nota interna después de la del cliente no cambia a quién le toca contestar.
    const conNota = { id: "n", respuestas: [
      { ...r("n", 1, "cliente"), id: "n1", body: "", autor: null },
      { ...r("n", 2, "x"), id: "n2", body: "", autor: null, deCliente: false, paraCliente: false },
    ] };
    eq("pieza: nota interna al final → sigue siendo el cliente", ultimoVisibleDe(conNota), "cliente");
  }
  eq("etiqueta en cambios con respuesta", estadoCliente("in_corrections", false, true).label, "Te respondieron");
  eq("en cambios sin respuesta sigue igual", estadoCliente("in_corrections", false).label, "En cambios");
  eq("aprobada no cambia aunque haya respuesta vieja", estadoCliente("delivered", false, true).label, "Aprobado");
  eq("por revisar no cambia", estadoCliente("published", false, true).label, "Por revisar");
}

// ── Rama de cada persona (0089) ──
{
  eq("rama: hay cuatro", RAMAS.join(","), "creativo,diseno,produccion,cuentas");
  ok("rama: todas valen", RAMAS.every(esRama));
  ok("rama: una inventada no vale", !esRama("ventas") && !esRama(null) && !esRama(undefined));
  ok("rama: lead y especialista tienen la suya", ramaDe({ role: "lead", rama: "diseno" }) === "diseno" && ramaDe({ role: "creative", rama: "produccion" }) === "produccion");
  ok("rama: admin y master son globales", ramaDe({ role: "admin", rama: "diseno" }) === null && ramaDe({ role: "master", rama: "creativo" }) === null);
}

// ── Gente de una tarea por área (Pedro 2026-12-09) ──
{
  const { agruparPorArea, personasDeGrupos } = await import("../src/lib/equipo-por-area.ts");
  const p = (member_id, rama, role = "creative", es_lead = false, sort_order = 0) =>
    ({ member_id, es_lead, name: member_id, color: "#123456", role, rama, sort_order });
  const resumen = (gs) => gs.map((g) => `${g.label}:${g.personas.map((x) => (x.es_lead ? "*" : "") + x.id).join(",")}`).join(" | ");

  eq("área: nadie → sin grupos", agruparPorArea([], []).length, 0);
  eq(
    "área: Creativo, Diseño y Producción en ese orden; lead primero",
    resumen(agruparPorArea(
      [p("luis", "creativo", "creative", false, 2), p("ana", "creativo", "lead", true, 5), p("sofi", "diseno")],
      [p("beto", "produccion", "lead", true)],
    )),
    "Creativo:*ana,luis | Diseño:sofi | Producción:*beto",
  );
  eq("área: grupo vacío no sale", resumen(agruparPorArea([p("ana", "creativo", "lead", true)], [])), "Creativo:*ana");
  eq(
    "área: admin/master en la lista de Creativo cuentan como Creativo aunque su fila diga otra rama",
    resumen(agruparPorArea([p("pedro", "diseno", "master", true), p("eli", "produccion", "admin")], [])),
    "Creativo:*pedro,eli",
  );
  eq(
    "área: un admin que lleva el rodaje sale en Producción",
    resumen(agruparPorArea([], [p("eli", "creativo", "admin", true)])),
    "Producción:*eli",
  );
  eq(
    "área: alguien de Producción que quedó en la lista de Creativo sale en Producción, una vez",
    resumen(agruparPorArea([p("beto", "produccion", "lead")], [p("beto", "produccion", "lead", true)])),
    "Producción:*beto",
  );
  eq(
    "área: lead de Creativo que también filma sale en los dos grupos",
    resumen(agruparPorArea([p("ana", "creativo", "lead", true)], [p("ana", "creativo", "lead")])),
    "Creativo:*ana | Producción:ana",
  );
  eq(
    "área: personasDeGrupos no repite",
    personasDeGrupos(agruparPorArea([p("ana", "creativo", "lead", true)], [p("ana", "creativo", "lead")])).length,
    1,
  );
}

// ── Acceso a HÜE Prisma por persona (0090) ──
{
  ok("prisma: con acceso entra", tieneAccesoPrisma("creative", true) && tieneAccesoPrisma("lead", true) && tieneAccesoPrisma("admin", true));
  ok("prisma: sin acceso no entra, tampoco un admin", !tieneAccesoPrisma("creative", false) && !tieneAccesoPrisma("lead", false) && !tieneAccesoPrisma("admin", false));
  ok("prisma: sin dato no entra", !tieneAccesoPrisma("creative", undefined) && !tieneAccesoPrisma("admin", null));
  ok("prisma: el Master siempre entra", tieneAccesoPrisma("master", false) && tieneAccesoPrisma("master", undefined));
  ok("prisma: el cliente nunca, aunque traiga el dato", !tieneAccesoPrisma("client", true));
}

// ── Acceso a HÜE Creativo por persona (0092) ──
{
  ok("creativo: con acceso entra", tieneHueCreativo("creative", true) && tieneHueCreativo("lead", true) && tieneHueCreativo("admin", true));
  ok("creativo: sin acceso no entra, tampoco un admin", !tieneHueCreativo("creative", false) && !tieneHueCreativo("lead", false) && !tieneHueCreativo("admin", false));
  ok("creativo: sin dato no entra", !tieneHueCreativo("creative", undefined) && !tieneHueCreativo("admin", null));
  ok("creativo: el Master siempre entra", tieneHueCreativo("master", false) && tieneHueCreativo("master", undefined));
  ok("creativo: el cliente nunca, aunque traiga el dato", !tieneHueCreativo("client", true));
}

// ── Pedidos del equipo 2026-11-05 ──────────────────────────────────────────
{
  const { sinRotulo, conAsteriscoCashback, limpiarPlano, limpiarEstatico, parseGuion, parseEstatico } = await import("../src/lib/guion.ts");
  const { agregaTildeASolo } = await import("../src/lib/ortografia-reglas.ts");
  const { urlsDe } = await import("../src/lib/urls.ts");
  console.log("\n▶ limpieza de campos al importar (rótulo repetido, CASHBACK*)");
  eq("SFX repetido se quita", sinRotulo("SFX: inicio de grabación.", /^\s*sfx\s*:\s*/i), "inicio de grabación.");
  eq("GFX con negrita se quita", limpiarPlano({ titulo: null, accion: null, copy_in: null, cta: null, sfx: null, gfx: "**GFX:** onda de audio", edicion: null, dialogo: null }).gfx, "onda de audio");
  eq("SFX que menciona sfx a media frase se queda", limpiarPlano({ titulo: null, accion: null, copy_in: null, cta: null, sfx: "Música suave, sin SFX: nada", gfx: null, edicion: null, dialogo: null }).sfx, "Música suave, sin SFX: nada");
  eq("CASHBACK sin * lo gana", conAsteriscoCashback("Hasta 6% de CASHBACK en tus compras"), "Hasta 6% de CASHBACK* en tus compras");
  eq("CASHBACK* se queda igual", conAsteriscoCashback("Hasta 6% de CASHBACK* en tus compras"), "Hasta 6% de CASHBACK* en tus compras");
  eq("**CASHBACK** en negrita → **CASHBACK***", conAsteriscoCashback("Hasta 6% de **CASHBACK** hoy"), "Hasta 6% de **CASHBACK*** hoy");
  eq("**CASHBACK*** se queda igual", conAsteriscoCashback("**CASHBACK*** hoy"), "**CASHBACK*** hoy");
  eq("dos CASHBACK, los dos con *", conAsteriscoCashback("CASHBACK y más CASHBACK"), "CASHBACK* y más CASHBACK*");
  eq("estático: título con CASHBACK", limpiarEstatico({ copy_titulo: "Hasta 6% de CASHBACK en tus compras", copy_subtitulo: null, copy_cta: null, legales_extra: null }).copy_titulo, "Hasta 6% de CASHBACK* en tus compras");
  eq("pegar estático: CASHBACK* sobrevive", parseEstatico("Título: Hasta 6% de CASHBACK en tus compras").copy_titulo, "Hasta 6% de CASHBACK* en tus compras");
  const pg = parseGuion("Plano 1 - int. cocina - MCU\nMamá guarda cosas.\nSFX: SFX: inicio de grabación.\nGFX: onda de audio animada.\n(Actriz) Hola");
  eq("pegar guión: SFX doble → una vez", pg[0]?.sfx, "inicio de grabación.");
  eq("diálogo con CASHBACK no se toca", limpiarPlano({ titulo: null, accion: null, copy_in: null, cta: null, sfx: null, gfx: null, edicion: null, dialogo: "(Actriz) con CASHBACK" }).dialogo, "(Actriz) con CASHBACK");

  console.log("\n▶ ortografía: 'solo' va sin tilde");
  ok("solo → sólo se descarta", agregaTildeASolo("solo hoy", "sólo hoy"));
  ok("Solo → Sólo se descarta", agregaTildeASolo("Solo hoy", "Sólo hoy"));
  ok("sólo → solo se permite", !agregaTildeASolo("sólo hoy", "solo hoy"));
  ok("otro arreglo en la frase se permite", !agregaTildeASolo("solo tenes", "solo tienes"));

  console.log("\n▶ ortografía: términos de marca de DiDi no se tocan («Meses Sin Intereses»)");
  {
    const { cambiaTerminoDeMarca } = await import("../src/lib/ortografia-reglas.ts");
    const { textosOrtografia } = await import("../src/lib/hue-cliente.ts");
    const T = textosOrtografia({ esDidi: true, cliente: null, marca: null }).terminos;
    ok("lista de DiDi trae «Meses Sin Intereses»", T.includes("Meses Sin Intereses"));
    ok("el caso del equipo: Sin → sin se descarta", cambiaTerminoDeMarca("Hasta 12 Meses Sin Intereses", "Hasta 12 Meses sin Intereses", T));
    ok("…y a todo minúscula también", cambiaTerminoDeMarca("Meses Sin Intereses", "Meses sin intereses", T));
    ok("otro arreglo en la misma frase, con el término intacto, se permite", !cambiaTerminoDeMarca("Paga a Meses Sin Intereses aora", "Paga a Meses Sin Intereses ahora", T));
    ok("escribirlo bien desde minúsculas se permite", !cambiaTerminoDeMarca("meses sin intereses", "Meses Sin Intereses", T));
    ok("DiDi → Didi se descarta", cambiaTerminoDeMarca("Con tu DiDi Card", "Con tu Didi Card", T));
    eq("otro cliente sin marca: sin términos", textosOrtografia({ esDidi: false, cliente: null, marca: null }).terminos.length, 0);
  }

  console.log("\n▶ links en Comentarios");
  const u = urlsDe("Diseño: https://www.tiktok.com/@ampch/photo/7696?is_from_webapp=1&sender_device=pc\nver www.didi.com.mx.");
  eq("2 links", u.length, 2);
  eq("sin punto final", u[1], "www.didi.com.mx");
  eq("sin links", urlsDe("Creativo: OK").length, 0);
}

// ── Reglas de marca (Pedro 2026-11-06) ────────────────────────────────────────
{
  const { conMN, montosSinMN, revisarMarca, seccionReglas, marcaConReglas } = await import("../src/lib/reglas-marca.ts");
  console.log("\n▶ reglas de marca: m.n.");
  eq("agrega m.n.", conMN("Usa $4,000 hoy"), "Usa $4,000 m.n. hoy");
  eq("no duplica m.n.", conMN("$4,000 m.n. y $46,800 M.N."), "$4,000 m.n. y $46,800 M.N.");
  eq("no parte el número", conMN("pide $46,800, y paga"), "pide $46,800 m.n., y paga");
  eq("'$22 pesos' → '$22 m.n.'", conMN("$22 pesos al día"), "$22 m.n. al día");
  eq("decimales", conMN("$3,886.50 cada quincena"), "$3,886.50 m.n. cada quincena");
  eq("sin montos no cambia", conMN("Hasta 6% de CASHBACK*"), "Hasta 6% de CASHBACK*");
  eq("detecta sin m.n.", montosSinMN("$500 y $1,000 m.n.").join("|"), "$500");
  console.log("\n▶ reglas de marca: exactas");
  const c = (texto, campo = "dialogo", label = "Plano 1 · Diálogos") => ({ label, campo, texto });
  const prob = (campos, m) => revisarMarca(campos, m).map((a) => a.problema).join(" || ");
  ok("Préstamos: 'préstamo' se marca", /crédito/.test(prob([c("Pedí un préstamo")], "prestamos")));
  ok("Préstamos: 'DiDi Préstamos' no se marca", prob([c("Lo pedí en **DiDi Préstamos**.")], "prestamos") === "");
  ok("Préstamos: 'línea de crédito' se marca", /límite de crédito/.test(prob([c("tu línea de crédito")], "prestamos")));
  ok("Préstamos: 'crédito' 2 veces en el diálogo", /2 veces/.test(prob([c("Mi crédito"), c("otro crédito", "dialogo", "Plano 2 · Diálogos")], "prestamos")));
  ok("Préstamos: 'crédito' en Copy in no cuenta", prob([c("Mi crédito"), c("Tu crédito", "copy_in", "Plano 1 · Copy in")], "prestamos") === "");
  ok("INE sin vigente", /INE vigente/.test(prob([c("con tu INE")], "card")));
  ok("INE vigente pasa", prob([c("con tu INE vigente")], "card") === "");
  ok("didi mal escrito", /DiDi/.test(prob([c("con didi")], "card")));
  ok("Card: Cashback sin asterisco", /CASHBACK\*/.test(prob([c("6% de Cashback")], "card")));
  ok("Card: **CASHBACK*** en negrita pasa", prob([c("hasta 6% de **CASHBACK***")], "card") === "");
  ok("Card no revisa reglas de Préstamos", prob([c("préstamo en efectivo")], "card") === "");
  ok("superlativo", /fácil/.test(prob([c("es facilísimo")], "prestamos")));
  ok("sin marca: sólo reglas comunes", prob([c("préstamo con $500")], null).includes("m.n.") && !prob([c("préstamo")], null));
  eq("marcaConReglas", [marcaConReglas("card"), marcaConReglas("prestamos"), marcaConReglas("food")].join(","), "card,prestamos,");
  console.log("\n▶ reglas de marca: sección del documento");
  const doc = "# Conocimiento\nhola\n# Lineamientos\n## Simulaciones\n- regla A\n## Prohibidos\n- regla B\n# Buenas prácticas\n- no va";
  eq("toma de Lineamientos al siguiente #", seccionReglas(doc), "# Lineamientos\n## Simulaciones\n- regla A\n## Prohibidos\n- regla B");
  eq("sin la sección → null", seccionReglas("# Otra cosa\n- x"), null);
  eq("al final del documento", seccionReglas("# Lineamientos\n- última"), "# Lineamientos\n- última");
}

// ── Notion: páginas de marca y cifras vigentes (Pedro 2026-11-06) ─────────────
{
  const { renderNotion, llaveNotion, esLlaveNotion, PAGINAS_MARCA } = await import("../src/lib/notion-render.ts");
  const { cifrasDe, cifrasNoVigentes } = await import("../src/lib/reglas-marca.ts");
  console.log("\n▶ Notion: render de páginas");
  const rt = (t) => ({ rich_text: [{ plain_text: t }] });
  const b = (type, t, children = []) => ({ id: type + t, type, has_children: children.length > 0, children, [type]: rt(t) });
  const arbol = [
    b("heading_1", "Conocimiento de DiDi Card"),
    b("toggle", "Selling points", [
      { id: "cl", type: "column_list", has_children: true, column_list: {}, children: [
        { id: "c1", type: "column", has_children: true, column: {}, children: [
          b("paragraph", "Value for money"),
          b("bulleted_list_item", "Obtén una línea de crédito de hasta $60,000 m.n.", [b("bulleted_list_item", "2% de CASHBACK* en gasolineras")]),
        ] },
      ] },
    ]),
    { id: "img", type: "image", has_children: false, children: [], image: {} },
    b("numbered_list_item", "uno"), b("numbered_list_item", "dos"),
  ];
  const txt = renderNotion(arbol);
  ok("encabezado con #", txt.includes("# Conocimiento de DiDi Card"));
  ok("toggle como subtítulo", txt.includes("**Selling points**"));
  ok("columnas no agregan sangría extra", txt.includes("  - Obtén una línea de crédito de hasta $60,000 m.n."));
  ok("lista anidada con más sangría", txt.includes("    - 2% de CASHBACK* en gasolineras"));
  ok("numerada cuenta", txt.includes("1. uno") && txt.includes("2. dos"));
  eq("4 páginas de marca", PAGINAS_MARCA.length, 4);
  ok("llave notion", esLlaveNotion(llaveNotion({ tipo: "onboarding", id: "abc" })) && !esLlaveNotion("1234.pdf"));

  console.log("\n▶ cifras vigentes");
  const vig = cifrasDe("línea de crédito de hasta $60,000 m.n. · hasta 6% de CASHBACK* · 2% · en 5 minutos · $500 m.n. · del 3.5% al 18%");
  ok("normaliza montos", vig.has("$60000") && vig.has("$500"));
  ok("normaliza % y tiempos", vig.has("6%") && vig.has("3.5%") && vig.has("5 min"));
  const c = (texto) => ({ label: "Plano 1 · Diálogos", campo: "dialogo", texto });
  const prob = (t) => cifrasNoVigentes([c(t)], vig).map((a) => a.problema).join(" | ");
  ok("límite viejo se marca", /\$30,000/.test(prob("Tengo un límite de crédito de $30,000 m.n.")));
  ok("límite vigente pasa", prob("Tengo una línea de crédito de hasta $60,000 m.n.") === "");
  ok("'$60k' cuenta como $60,000", prob("hasta $60k") === "");
  ok("simulación no se marca", prob("Usé $4,000 m.n. con un plazo de pago de 4 quincenas") === "");
  ok("tabla de simulación con «Monto del crédito» no se marca", prob("Monto del crédito: $15,000 m.n. Plazo de pago: 12 quincenas Pago quincenal: $1,550 m.n.") === "");
  ok("promesa vieja sigue marcándose", prob("Obtén una línea de crédito de hasta $30,000 m.n.").includes("$30,000"));
  ok("porcentaje viejo se marca", /5%/.test(prob("hasta 5% de CASHBACK*")));
  ok("tiempo viejo se marca", /15 minutos/.test(prob("aprobada en 15 minutos")));
  ok("negrita no estorba", prob("**hasta 6% de CASHBACK***") === "");
  eq("sin nada vigente no revisa", cifrasNoVigentes([c("límite de $1")], new Set()).length, 0);
  const card = cifrasDe("línea de crédito de hasta $58,800 m.n. y hasta 6% de CASHBACK*");
  const pres = cifrasDe("Puedes obtener hasta $46,800 m.n. · 0.6% diario · 3.5% al 18%");
  const otra = { tarea: "prestamos", otra: "card", cifras: card };
  const probO = (t) => cifrasNoVigentes([c(t)], pres, otra).map((a) => a.problema).join(" | ");
  ok("cifra de Card en tarea de Préstamos nombra la marca", /es de DiDi Card, pero esta tarea es de DiDi Préstamos/.test(probO("¿me da hasta 6% de CASHBACK*?")));
  ok("…y no dice «no vigente»", !/no vigente/.test(probO("¿me da hasta 6% de CASHBACK*?")));
  ok("cifra vieja de nadie sigue siendo «no vigente»", /Cifra no vigente: "\$30,000"/.test(probO("límite de crédito de $30,000 m.n.")));
  ok("cifra propia pasa", probO("Puedes obtener hasta $46,800 m.n.") === "");
}

// ── Brief › Paquete › Tarea (0097) ──
console.log("\n▶ Paquetes — clave, fecha del brief, nota de entrega");
{
  // Mismos casos que el test de produccion.paquete_clave() en test-db.mjs (contrato).
  eq("clave: ignora espacios y mayúsculas", claveDePaquete("LT AfterBF - November"), "ltafterbfnovember");
  eq("clave: 'LT After BF' es el mismo paquete", claveDePaquete("LT After BF - November"), "ltafterbfnovember");
  eq("clave: quita acentos", claveDePaquete("Préstamos ÑANDÚ Ça"), "prestamosnanduca");
  eq("clave: vacío", claveDePaquete("   "), "");
  eq("clave: un acento fuera de la lista se quita igual que en SQL", claveDePaquete("Ā-Ōb Ÿ2"), "b2");

  eq("dateSort → fecha del brief", fechaDeDateSort(20261030), "2026-10-30");
  eq("sin dateSort → null", fechaDeDateSort(null), null);
  eq("la pestaña Real del 30/10 da 2026-10-30 (sync en noviembre)",
     fechaDeDateSort(classifyTab("Real (Card/Préstamos | Brief 30/10)", new Date("2026-11-12T12:00:00Z")).dateSort), "2026-10-30");
  eq("un brief de diciembre sincronizado en enero es del año anterior",
     fechaDeDateSort(classifyTab("Real (Card | Brief 20/12)", new Date("2027-01-05T12:00:00Z")).dateSort), "2026-12-20");

  eq("fecha del brief = la más lejana de sus paquetes", fechaDelBrief(["2026-11-20", null, "2026-11-25", "2026-11-22"]), "2026-11-25");
  eq("sin fechas → null", fechaDelBrief([null, null]), null);

  // Día local: una entrega a las 11 pm de México del 18 ya es el 19 en UTC; cuenta el 18.
  eq("el día de entrega es el de México", diaLocal("2026-11-19T05:00:00Z"), "2026-11-18");

  const G = (at) => ({ status: "delivered", delivered_at: at });
  const noEntregado = entregaDePaquete([G("2026-11-18T18:00:00Z"), { status: "published", delivered_at: null }], "2026-11-20");
  eq("con una tarea sin Greenlit, el paquete no está entregado", noEntregado.entregadoEl, null);
  eq("…y se ve su fecha", notaEntrega(noEntregado, "2026-11-20", "cliente")?.texto, "Fecha 20/11");
  eq("sin fecha y sin entregar no hay nota", notaEntrega(noEntregado, null, "equipo"), null);
  // 0100 — link de Drive del paquete
  // «Link a Brief» (0102, Pedro 2026-11-20).
  eq("Brief: un Google Sheet pasa sin aviso", limpiarLinkBrief("https://docs.google.com/spreadsheets/d/1KZkAbCdEf/edit#gid=0").aviso, null);
  eq("Brief: un Doc se guarda con aviso", limpiarLinkBrief("https://docs.google.com/document/d/1abc/edit").aviso, "Guardado, pero no es un link de Google Sheets.");
  eq("Brief: http se rechaza", limpiarLinkBrief("http://docs.google.com/spreadsheets/d/1").ok, false);
  eq("Brief: texto suelto se rechaza", limpiarLinkBrief("brief de DiDi").ok, false);
  eq("Brief: vacío lo quita", limpiarLinkBrief("").url, null);
  eq("Drive: vacío quita el link", JSON.stringify(limpiarLinkDrive("   ")), JSON.stringify({ ok: true, url: null, aviso: null }));
  eq("Drive: un link de carpeta pasa sin aviso", limpiarLinkDrive(" https://drive.google.com/drive/folders/1AbC?usp=sharing ").aviso, null);
  eq("…y se guarda sin espacios", limpiarLinkDrive(" https://drive.google.com/drive/folders/1AbC ").url, "https://drive.google.com/drive/folders/1AbC");
  eq("Drive: http se rechaza", limpiarLinkDrive("http://drive.google.com/x").ok, false);
  eq("Drive: javascript: se rechaza", limpiarLinkDrive("javascript:alert(1)").ok, false);
  eq("Drive: texto suelto se rechaza", limpiarLinkDrive("carpeta de didi").ok, false);
  eq("Drive: un link con usuario:clave se rechaza", limpiarLinkDrive("https://a:b@drive.google.com/x").ok, false);
  eq("Drive: otro sitio https pasa con aviso", limpiarLinkDrive("https://www.dropbox.com/s/x").aviso, "Guardado, pero no es un link de Google Drive.");
  eq("Drive: un dominio que imita a Google lleva aviso", !!limpiarLinkDrive("https://drive.google.com.evil.io/x").aviso, true);

  // 0101 — «nuevo» en el Archivo del cliente: la última aprobación o la carpeta de Drive.
  eq("novedad = la fecha más reciente", novedadDe(["2026-11-17T18:00:00Z", "2026-11-18T09:00:00Z"], "2026-11-18T08:00:00Z"), "2026-11-18T09:00:00Z");
  eq("novedad: la carpeta de Drive cuenta si llega después", novedadDe(["2026-11-17T18:00:00Z"], "2026-11-19T10:00:00Z"), "2026-11-19T10:00:00Z");
  eq("novedad: sin fechas no hay novedad", novedadDe([null], null), null);
  eq("novedad: una fecha rota se ignora", novedadDe(["no-es-fecha", "2026-11-17T18:00:00Z"], null), "2026-11-17T18:00:00Z");
  eq("nunca abrió el Archivo → es nuevo", esNovedad("2026-11-17T18:00:00Z", null), true);
  eq("aprobado DESPUÉS de su visita (el mismo día) → nuevo", esNovedad("2026-11-19T15:00:00Z", "2026-11-19T10:00:00Z"), true);
  eq("aprobado ANTES de su visita → ya no es nuevo", esNovedad("2026-11-19T09:00:00Z", "2026-11-19T10:00:00Z"), false);
  eq("sin fecha nunca cuenta", esNovedad(null, null), false);
  eq("cuenta sólo los nuevos", contarNovedades([{ novedadAt: "2026-11-19T15:00:00Z" }, { novedadAt: "2026-11-18T15:00:00Z" }, { novedadAt: null }], "2026-11-19T10:00:00Z"), 1);

  // Frame.io en la cabecera de la tarea (Pedro 2026-11-19): sólo avisa, no bloquea.
  eq("Frame.io: link de proyecto", esLinkFrameio("https://app.frame.io/reviews/abc"), true);
  eq("Frame.io: link corto f.io", esLinkFrameio(" https://f.io/AbC12 "), true);
  eq("Frame.io: otro sitio no es Frame.io", esLinkFrameio("https://drive.google.com/x"), false);
  eq("Frame.io: un dominio que lo imita no cuenta", esLinkFrameio("https://frame.io.evil.com/x"), false);
  eq("Frame.io: texto suelto no es link", esLinkFrameio("frame.io/abc"), false);

  // Paso 6 (2026-12-14): leer el link, enlazar por nombre y la columna que pide Frame.io.
  {
    const P = "1783f0ec-6b3b-43fc-846f-dbe5a352e142", C = "9f1044ad-e36c-4463-a99d-88388bd41859", A = "8fc88bc3-4a7e-4dc8-bba5-b4251a566965";
    const J = (x) => JSON.stringify(x);
    eq("link: carpeta", J(leerLinkFrameio(`https://next.frame.io/project/${P}/${C}`)), J({ tipo: "carpeta", proyectoId: P, id: C }));
    eq("link: archivo (/view/)", J(leerLinkFrameio(`https://next.frame.io/project/${P}/view/${A}?x=1`)), J({ tipo: "archivo", proyectoId: P, id: A }));
    eq("link: proyecto", J(leerLinkFrameio(`https://next.frame.io/project/${P}`)), J({ tipo: "proyecto", proyectoId: P }));
    eq("link: share", leerLinkFrameio(`https://next.frame.io/share/${C}/view/${A}`)?.tipo, "share");
    eq("link: f.io corto", J(leerLinkFrameio("https://f.io/AbC12")), J({ tipo: "corto", codigo: "AbC12" }));
    eq("link: ids en minúsculas", leerLinkFrameio(`https://next.frame.io/project/${P.toUpperCase()}/${C}`)?.proyectoId, P);
    eq("link: otro sitio = null", leerLinkFrameio(`https://drive.google.com/project/${P}`), null);
    eq("link: ruta rara = null", leerLinkFrameio(`https://next.frame.io/project/${P}/no-es-id`), null);
    eq("link: imitador = null", leerLinkFrameio(`https://frame.io.evil.com/project/${P}`), null);
    eq("nombre: .png y minúsculas", claveNombre(" CMIPHONEMSI_4x5_STOCK_STATIC_IDEAA2_FB_V1_DEC26_RN.png "), "CMIPHONEMSI_4X5_STOCK_STATIC_IDEAA2_FB_V1_DEC26_RN");
    eq("nombre: Greenlight = Frame.io", claveNombre("CMX_4X5_RN") === claveNombre("cmx_4x5_rn.mp4"), true);
    eq("nombre: sin extensión se queda", claveNombre("CMX_15-30S_RN"), "CMX_15-30S_RN");
    eq("nombre: un punto que no es extensión se queda", claveNombre("CMX_V1.2_RN"), "CMX_V1.2_RN");
    eq("nombre: acentos compuestos = iguales", claveNombre("Cami\u0301n.png") === claveNombre("Cam\u00edn"), true);
    eq("nombre: .PSD en mayúsculas también", claveNombre("CMX_RN.PSD"), "CMX_RN");

    const R = [
      { campo: "Fase del Proyecto", valor: "1.1- Master DiDi", columna: "masters" },
      { campo: "Fase del Proyecto", valor: "2- Adaptaciones", columna: "adaptaciones" },
      { campo: "Listo entrega FINAL", valor: true, columna: "hub" },
    ];
    eq("pieza: ninguna regla", columnaDePieza({ "Fase del Proyecto": "0- Interno" }, R), null);
    eq("pieza: valor sin mayúsculas", columnaDePieza({ "Fase del Proyecto": "2- adaptaciones " }, R), "adaptaciones");
    eq("pieza: la más avanzada gana", columnaDePieza({ "Fase del Proyecto": "1.1- Master DiDi", "Listo entrega FINAL": true }, R), "hub");
    eq("pieza: switch apagado no cuenta", columnaDePieza({ "Listo entrega FINAL": false }, R), null);
    eq("pieza: «true» en texto no es el switch", columnaDePieza({ "Listo entrega FINAL": "true" }, R), null);
    eq("tarea: cualquier pieza (P2)", columnaDeTarea([{ "Fase del Proyecto": "1.1- Master DiDi" }, { "Listo entrega FINAL": true }], R), "hub");
    eq("tarea: sin piezas = null", columnaDeTarea([], R), null);
    eq("mover: cambió y pide otra", movimientoPorCambio("masters", "masters", "hub"), "hub");
    eq("mover: regresa (P3, dos sentidos)", movimientoPorCambio("hub", "hub", "adaptaciones"), "adaptaciones");
    eq("mover: no cambió lo que pide = no se mueve (no deshace «Mover a»)", movimientoPorCambio("hub", "masters", "masters"), null);
    eq("mover: ya está ahí", movimientoPorCambio("hub", "adaptaciones", "hub"), null);
    eq("mover: nada pide = no se mueve", movimientoPorCambio("hub", "hub", null), null);
    eq("mover: en WiP nunca", movimientoPorCambio("wip", null, "hub"), null);
    eq("mover: desde Greenlit sí", movimientoPorCambio("greenlit", null, "masters"), "masters");

    const MD = [
      { field_definition_name: "Fase del Proyecto", field_type: "select", value: [{ id: "x", display_name: "1.1- Master DiDi" }] },
      { field_definition_name: "Listo entrega FINAL", field_type: "toggle", value: true },
      { field_definition_name: "VoBo de DiDi", field_type: "select", value: null },
      { field_definition_name: "# Slide", field_type: "number", value: 31 },
      { field_definition_name: "Etiquetas", field_type: "select_multi", value: [{ display_name: "A" }, { display_name: "B" }] },
      { field_definition_name: "", field_type: "select", value: [{ display_name: "sin nombre" }] },
    ];
    eq("metadata → campos", J(camposDeMetadata(MD)), J({ "Fase del Proyecto": "1.1- Master DiDi", "Listo entrega FINAL": true, "VoBo de DiDi": null, Etiquetas: ["A", "B"] }));
    eq("multi: una regla casa con cualquier opción", columnaDePieza({ "Fase del Proyecto": ["0- Interno", "2- Adaptaciones"] }, R), "adaptaciones");
    eq("multi: ninguna opción casa", columnaDePieza({ "Fase del Proyecto": ["0- Interno"] }, R), null);
    eq("multi: el switch no casa con una lista", columnaDePieza({ "Listo entrega FINAL": ["true"] }, R), null);
    eq("texto del valor: lista", textoValor(["A", "B"]), "A · B");
    eq("texto del valor: switch", typeof textoValor(true), "string");
    eq("mensajes: cada código tiene texto", Object.values(MENSAJES_FRAMEIO).every((m) => typeof m.texto === "string" && m.texto.length > 10), true);
    eq("mensajes: «ok» es bueno y «error» no", MENSAJES_FRAMEIO.ok.ok && !MENSAJES_FRAMEIO.error.ok, true);

    // Etiquetas de la tarjeta (captura de Pedro 2026-12-15): Master → Interno + Status; Master DiDi → Cliente + VoBo.
    const E = [
      { campo: "Fase del Proyecto", valor: "1- Master", etiqueta: "Interno", estado: "Status" },
      { campo: "Fase del Proyecto", valor: "1.1- Master DiDi", etiqueta: "Cliente", estado: "VoBo de DiDi" },
    ];
    const mezcla = [...R, ...E];
    eq("etiquetas: se leen de la misma lista que las reglas", etiquetasValidas(mezcla).length, 2);
    eq("…y las reglas no se confunden con etiquetas", reglasValidas(mezcla).length, 3);
    eq("etiquetas: sin texto fuera", etiquetasValidas([{ campo: "F", valor: "x", etiqueta: " ", estado: null }]).length, 0);
    eq("etiquetas: texto muy largo fuera", etiquetasValidas([{ campo: "F", valor: "x", etiqueta: "x".repeat(31), estado: null }]).length, 0);
    eq("etiquetas: sin campo de estado se vale", etiquetasValidas([{ campo: "F", valor: "x", etiqueta: "Listo", estado: "" }])[0]?.estado, null);
    eq("píldoras: Master → Interno + su Status", J(pildorasDeTarea([{ "Fase del Proyecto": "1- Master", Status: "Cambios" }], E)), J({ etiqueta: "Interno", estados: ["Cambios"] }));
    eq("píldoras: Master DiDi → Cliente + VoBo", J(pildorasDeTarea([{ "Fase del Proyecto": "1.1- Master DiDi", Status: "Aprobado", "VoBo de DiDi": "Necesita cambios" }], E)), J({ etiqueta: "Cliente", estados: ["Necesita cambios"] }));
    eq("píldoras: gana la pieza más avanzada", pildorasDeTarea([{ "Fase del Proyecto": "1- Master", Status: "Cambios" }, { "Fase del Proyecto": "1.1- Master DiDi", "VoBo de DiDi": "Aprobado" }], E)?.etiqueta, "Cliente");
    eq("píldoras: estados distintos de la misma etapa", J(pildorasDeTarea([{ "Fase del Proyecto": "1- Master", Status: "Cambios" }, { "Fase del Proyecto": "1- Master", Status: "Aprobado" }, { "Fase del Proyecto": "1- Master", Status: "Cambios" }], E)?.estados), J(["Cambios", "Aprobado"]));
    eq("píldoras: estado vacío no se enseña", J(pildorasDeTarea([{ "Fase del Proyecto": "1- Master", Status: null }], E)), J({ etiqueta: "Interno", estados: [] }));
    eq("píldoras: Adaptaciones no tiene etiqueta", pildorasDeTarea([{ "Fase del Proyecto": "2- Adaptaciones" }], E), null);
    eq("píldoras: sin piezas = null", pildorasDeTarea([], E), null);
    eq("metadata: basura = {}", J(camposDeMetadata("x")), "{}");
    eq("reglas: válidas pasan", reglasValidas(R).length, 3);
    eq("reglas: columna rara fuera", reglasValidas([{ campo: "F", valor: "x", columna: "wip" }]).length, 0);
    eq("reglas: sin campo fuera", reglasValidas([{ campo: " ", valor: "x", columna: "hub" }]).length, 0);
    eq("reglas: número como valor fuera", reglasValidas([{ campo: "F", valor: 3, columna: "hub" }]).length, 0);
    eq("reglas: no es lista = []", reglasValidas({ a: 1 }).length, 0);
    eq("reglas: recorta espacios", reglasValidas([{ campo: " F ", valor: " x ", columna: "hub" }])[0].valor, "x");
    eq("metadata → regla", columnaDePieza(camposDeMetadata(MD), R), "hub");

    const ts = "1797282000", cuerpo = '{"type":"file.versioned"}';
    const fir = firmaFrameio("s3cr3t", ts, cuerpo);
    eq("firma: buena", firmaValida("s3cr3t", ts, cuerpo, fir, 1797282010), true);
    eq("firma: otro secreto", firmaValida("otro", ts, cuerpo, fir, 1797282010), false);
    eq("firma: cuerpo cambiado", firmaValida("s3cr3t", ts, cuerpo + " ", fir, 1797282010), false);
    eq("firma: vieja (>5 min)", firmaValida("s3cr3t", ts, cuerpo, fir, 1797282000 + 301), false);
    eq("firma: sin encabezados", firmaValida("s3cr3t", null, cuerpo, null, 1797282010), false);
    eq("firma: formato v0=hex", /^v0=[0-9a-f]{64}$/.test(fir), true);
  }

  const antes = entregaDePaquete([G("2026-11-17T18:00:00Z"), G("2026-11-18T18:00:00Z")], "2026-11-20");
  eq("entregado = la ÚLTIMA tarea", antes.entregadoEl, "2026-11-18");
  eq("2 días antes", antes.diasAntes, 2);
  eq("nota antes (cliente)", notaEntrega(antes, "2026-11-20", "cliente")?.texto, "Entregado 18/11 · fecha 20/11 (2 días antes)");
  eq("nota antes (equipo) igual", notaEntrega(antes, "2026-11-20", "equipo")?.texto, "Entregado 18/11 · fecha 20/11 (2 días antes)");
  eq("1 día en singular", notaEntrega(entregaDePaquete([G("2026-11-19T18:00:00Z")], "2026-11-20"), "2026-11-20", "cliente")?.texto,
     "Entregado 19/11 · fecha 20/11 (1 día antes)");

  const aTiempo = entregaDePaquete([G("2026-11-20T18:00:00Z")], "2026-11-20");
  eq("el mismo día es a tiempo", notaEntrega(aTiempo, "2026-11-20", "cliente")?.texto, "Entregado 20/11 · fecha 20/11 (a tiempo)");

  const tarde = entregaDePaquete([G("2026-11-23T18:00:00Z")], "2026-11-20");
  eq("tarde: el equipo lo ve", notaEntrega(tarde, "2026-11-20", "equipo")?.texto, "Entregado 23/11 · fecha 20/11 (3 días tarde)");
  eq("tarde: tono tarde (rojo)", notaEntrega(tarde, "2026-11-20", "equipo")?.tono, "tarde");
  eq("tarde: el cliente sólo ve el día de entrega (Pedro, opción A)", notaEntrega(tarde, "2026-11-20", "cliente")?.texto, "Entregado 23/11");
  eq("…sin tono rojo", notaEntrega(tarde, "2026-11-20", "cliente")?.tono, "a_tiempo");

  eq("entregado sin fecha puesta", notaEntrega(entregaDePaquete([G("2026-11-18T18:00:00Z")], null), null, "equipo")?.texto, "Entregado 18/11");
  eq("reabrir una tarea quita la entrega",
     entregaDePaquete([G("2026-11-18T18:00:00Z"), { status: "in_corrections", delivered_at: null }], "2026-11-20").entregadoEl, null);

  // Pedro 2026-11-20: IDEAS (cada tarea) y PIEZAS (cada nombre de archivo), las dos por tipo.
  const pz = (track, tipoAsset, piezas = 0) => ({ track, tipoAsset, piezas });
  const ej = conteoPaquete([pz("real", "RP Video", 2), pz("normal", "Normal Video", 2), pz("normal", "Normal Video", 2)]);
  eq("ejemplo de Pedro: ideas", ej.lineaIdeas, "3 ideas: 1 video real · 2 videos normal");
  eq("ejemplo de Pedro: piezas", ej.lineaPiezas, "6 piezas: 2 videos real · 4 videos normal");
  eq("números sueltos", [ej.ideas, ej.piezas].join(), "3,6");
  const cat = conteoPaquete([pz("normal", "Images", 2), pz("normal", "Images", 2)]);
  eq("LT Categories: 2 ideas, 4 piezas", `${cat.lineaIdeas} | ${cat.lineaPiezas}`, "2 ideas: 2 imágenes | 4 piezas: 4 imágenes");
  const uno = conteoPaquete([pz("real", "RP Video", 1)]);
  eq("singular", `${uno.lineaIdeas} | ${uno.lineaPiezas}`, "1 idea: 1 video real | 1 pieza: 1 video real");
  const conCopy = conteoPaquete([pz("normal", "Copies", 0), pz("normal", "Normal Video", 3)]);
  eq("un copy cuenta como idea", conCopy.lineaIdeas, "2 ideas: 1 video normal · 1 copy");
  eq("…pero no genera piezas", conCopy.lineaPiezas, "3 piezas: 3 videos normal");
  eq("sin tipo cuenta como video de su equipo", conteoPaquete([pz("normal", null, 2)]).lineaPiezas, "2 piezas: 2 videos normal");
  eq("sin nombres de archivo todavía", conteoPaquete([pz("real", "RP Video")]).lineaPiezas, "0 piezas");
  eq("video sin equipo: suma, sin desglose", conteoPaquete([pz(null, "RP Video", 2)]).lineaIdeas, "1 idea");
  eq("piezasDeFila lee assets(count)", piezasDeFila({ assets: [{ count: 4 }] }), 4);
  eq("piezasDeFila sin dato = 0", piezasDeFila({}), 0);
  eq("textoPiezas", `${textoPiezas(1)} / ${textoPiezas(3)}`, "1 pieza / 3 piezas");
}

console.log("\n▶ Fase 2 — etiqueta de brief y tarea con Real/Normal y paquete (Pedro 2026-11-13)");
{
  const { etiquetaBrief, etiquetaTarea, nombreTrack } = await import("../src/lib/paquetes.ts");
  eq("Real y Normal del mismo día ya no dicen lo mismo",
     [etiquetaBrief({ brief_date: "2026-10-30", track: "real" }), etiquetaBrief({ brief_date: "2026-10-30", track: "normal" })].join(" | "),
     "Brief 30/10 · Real | Brief 30/10 · Normal");
  eq("sin track: sólo la fecha", etiquetaBrief({ brief_date: "2026-10-30", track: null }), "Brief 30/10");
  eq("sin fecha: el nombre propio, sin 'Brief' delante", etiquetaBrief({ brief_date: null, brief_name: " Voyager Local ", track: "real" }), "Voyager Local · Real");
  eq("sin fecha ni nombre: el código", etiquetaBrief({ brief_date: null, brief_name: "", code: "DIDI-01" }), "DIDI-01");
  eq("sin nada: 'Brief'", etiquetaBrief({ brief_date: null }), "Brief");
  eq("la fecha no se corre por zona horaria", etiquetaBrief({ brief_date: "2026-11-01" }), "Brief 01/11");
  eq("tarea con paquete", etiquetaTarea({ brief_date: "2026-10-30", track: "normal" }, "LT AfterBF"), "LT AfterBF · Brief 30/10 · Normal");
  eq("tarea sin paquete", etiquetaTarea({ brief_date: "2026-10-30", track: "real" }, null), "Brief 30/10 · Real");
  eq("paquete vacío cuenta como sin paquete", etiquetaTarea({ brief_date: "2026-10-30", track: "real" }, "  "), "Brief 30/10 · Real");
  eq("track desconocido no se inventa", nombreTrack("otro"), null);
}

console.log("\n▶ Fase 2 — filtro Brief / paquete del tablero (Pedro 2026-11-13, opción A)");
{
  const { gruposFiltroBrief, pasaFiltroBrief } = await import("../src/lib/filtro-tablero.ts");
  const pest = [
    { id: "R30", brief_date: "2026-10-30", title: "Brief 30/10", tab: "Brief 30/10" },
    { id: "N30", brief_date: "2026-10-30", title: "Brief 30/10", tab: "Brief 30/10" },
    { id: "R23", brief_date: "2026-10-23", title: "Brief 23/10", tab: "Brief 23/10" },
    { id: "MAN", brief_date: null, title: "Voyager", tab: null, track: "real" },
  ];
  const LT = { id: "pLT", nombre: "LT AfterBF" }, CAT = { id: "pCAT", nombre: "LT Categories" }, AA = { id: "pAA", nombre: "Alpha" };
  const ts = [
    { brief_id: "R30", paquete: LT }, { brief_id: "N30", paquete: LT }, { brief_id: "N30", paquete: AA },
    { brief_id: "R23", paquete: CAT }, { brief_id: "MAN", paquete: null }, { brief_id: "R30", paquete: null },
  ];
  const g = gruposFiltroBrief(pest, ts);
  eq("Real y Normal del mismo día salen UNA vez", g.map((x) => x.etiqueta).join(" | "), "Brief 30/10 | Brief 23/10 | Voyager · Real");
  eq("el grupo junta las dos pestañas", g[0].briefIds.join(","), "R30,N30");
  eq("un paquete con tareas Real y Normal aparece una vez, por nombre", g[0].paquetes.map((p) => p.nombre).join(","), "Alpha,LT AfterBF");
  eq("brief sin paquetes: sin sub-opciones", g[2].paquetes.length, 0);
  const pasa = (v) => ts.filter((t) => pasaFiltroBrief(v, "ALL", g, t)).length;
  eq("todos", pasa("ALL"), 6);
  eq("todo el brief 30/10 = Real + Normal", pasa(g[0].valor), 4);
  eq("sólo el paquete LT AfterBF", pasa("p:pLT"), 2);
  eq("un valor viejo no deja pasar nada", pasa("g:d:2025-01-01"), 0);
}

console.log("\n▶ F2 — filtro «Tipo de asset» en los tres tableros (equipo 2026-12-17)");
{
  const { tipoAssetFiltro, opcionesTipoAsset } = await import("../src/lib/filtro-tablero.ts");
  const t = (tipo_asset, formato_code = null) => ({ tipo_asset, formato_code });
  eq("RP Video + UGC", tipoAssetFiltro(t("RP Video", "UGC")), "Video Real UGC");
  eq("RP Video + IN-HOUSE (así lo guarda DiDi)", tipoAssetFiltro(t("RP Video", "IN-HOUSE")), "Video Real In-house");
  eq("RP Video + INHOUSE / in house también", tipoAssetFiltro(t("RP Video", " in house ")), "Video Real In-house");
  eq("RP Video sin quién lo produce: su propio nombre", tipoAssetFiltro(t("RP Video", null)), "Video Real");
  eq("Normal Video (Stock, Ilustración…)", tipoAssetFiltro(t("Normal Video", "STOCK")), "Video Normal");
  eq("Images", tipoAssetFiltro(t("Images", "STOCK")), "Imagen");
  eq("un tipo fuera de los cuatro sale con su nombre", tipoAssetFiltro(t("GIF")), "GIF");
  eq("sin tipo: null", tipoAssetFiltro(t("  ")), null);
  // Los 21 de DiDi en vivo (2026-12-17): 7 UGC, 6 In-house, 6 Normal Video, 2 Images.
  const didi = [
    ...Array(7).fill(t("RP Video", "UGC")),
    ...Array(6).fill(t("RP Video", "IN-HOUSE")),
    ...Array(6).fill(t("Normal Video", "STOCK")),
    ...Array(2).fill(t("Images", "STOCK")),
  ];
  eq("DiDi: las cuatro, en el orden de Pedro", opcionesTipoAsset(didi).join(" | "), "Video Real UGC | Video Real In-house | Video Normal | Imagen");
  eq("Quiksilver (sólo Normal): sin opciones de Real", opcionesTipoAsset([t("Images"), t("Normal Video", "ILLUS")]).join(" | "), "Video Normal | Imagen");
  eq("las de fuera van después, por nombre", opcionesTipoAsset([t("GIF"), t("Copies"), t("Images")]).join(" | "), "Imagen | Copies | GIF");
  eq("tablero vacío: sin opciones (el selector no sale)", opcionesTipoAsset([]).length, 0);
}

console.log("\n▶ Fase 2 — Entregas: un card por brief (Real + Normal) y tareas por paquete (Pedro 2026-11-13)");
{
  const { agruparArchivo } = await import("../src/lib/entregas-archivo.ts");
  const pest = new Map([
    ["R30", { id: "R30", client_id: "didi", brief_date: "2026-10-30", brief_name: "LT", code: "X" }],
    ["N30", { id: "N30", client_id: "didi", brief_date: "2026-10-30", brief_name: "LT", code: "Y" }],
    ["O30", { id: "O30", client_id: "otro", brief_date: "2026-10-30", brief_name: null, code: "Z" }],
    ["MAN", { id: "MAN", client_id: "didi", brief_date: null, brief_name: " Voyager ", code: "M" }],
  ]);
  const LT = { id: "pLT", nombre: "LT AfterBF" }, AA = { id: "pAA", nombre: "Alpha" };
  const f = (id, briefId, track, paquete) => ({ id, briefId, track, paquete });
  const cards = agruparArchivo([
    f("t1", "N30", "normal", LT), f("t2", "R30", "real", null), f("t3", "R30", "real", LT),
    f("t4", "MAN", "real", null), f("t5", "O30", "normal", AA), f("t6", "R30", "real", AA), f("t7", "BORRADO", "real", null),
  ], pest);
  eq("Real y Normal del mismo día: UN card; otro cliente con la misma fecha va aparte",
     cards.map((c) => `${c.etiqueta}:${c.total}`).join(" | "), "Brief 30/10:4 | Voyager:1 | Brief 30/10:1");
  eq("desglose del card", cards[0].desglose, "Real 3 · Normal 1");
  eq("paquetes por nombre, Sin paquete al final", cards[0].grupos.map((g) => g.nombre ?? "—").join(","), "Alpha,LT AfterBF,—");
  eq("un paquete junta su Real y su Normal, en el orden de entrega", cards[0].grupos[1].tareas.map((t) => t.id).join(","), "t1,t3");
  eq("una tarea de un brief que ya no está se salta", cards.reduce((n, c) => n + c.total, 0), 6);
}

console.log("\n▶ Fase 2 — Mi trabajo: por paquete dentro de cada estado (Pedro 2026-11-13)");
{
  const { gruposMiTrabajo } = await import("../src/lib/mi-trabajo-grupos.ts");
  const LT = { id: "pLT", nombre: "LT AfterBF" }, AA = { id: "pAA", nombre: "Alpha" }, ZZ = { id: "pZZ", nombre: "Zeta" };
  const t = (id, paquete, clienteRespondio = false) => ({ id, paquete, briefDeGrupo: paquete ? "Brief 30/10" : null, clienteRespondio });
  const g = gruposMiTrabajo([t("1", LT), t("2", null), t("3", AA), t("4", LT), t("5", ZZ, true)]);
  eq("cliente respondió primero; luego por nombre; Sin paquete al final",
     g.map((x) => x.nombre ?? "—").join(","), "Zeta,Alpha,LT AfterBF,—");
  eq("cada grupo conserva el orden de llegada", g[2].tareas.map((x) => x.id).join(","), "1,4");
  eq("sin paquete no tiene brief en el título", g[3].brief, null);
  eq("una sola tarea sin paquete: un grupo", gruposMiTrabajo([t("9", null)]).length, 1);
}

console.log("\n▶ Portal — cada paquete es su propia revisión (Pedro 2026-11-12)");
{
  const { idDeUnidad, leerUnidad, unidadesDePaquete, unidadPedida } = await import("../src/lib/portal-paquetes.ts");
  const t = (id, paqueteId) => ({ id, paqueteId });
  const P = (id, nombre) => ({ id, nombre, fechaVisible: null });
  const b30 = {
    id: "B30", label: "Brief 30/10", date: "2026-10-30",
    tasks: [t("a", "LT"), t("b", "LT"), t("c", "LING"), t("d", null), t("e", "AJENO")],
    paquetes: [P("LING", "Ling Hook"), P("LT", "LT AfterBF"), P("VACIO", "Sólo producción")],
  };
  const bManual = { id: "BM", label: "Manual", date: null, tasks: [t("m", null)], paquetes: [] };
  const us = unidadesDePaquete([b30, bManual]);
  eq("una unidad por paquete con piezas enviadas, 'Otras ideas' y el brief sin paquetes",
     us.map((u) => u.label).join("|"), "Ling Hook|LT AfterBF|Otras ideas|Manual");
  eq("un paquete sólo trae SUS piezas", us.find((u) => u.label === "LT AfterBF").tasks.map((x) => x.id).join(), "a,b");
  eq("'Otras ideas' junta las sin paquete y las de un paquete ajeno al brief",
     us.find((u) => u.label === "Otras ideas").tasks.map((x) => x.id).join(), "d,e");
  eq("el paquete lleva su brief como etiqueta", us.find((u) => u.label === "LT AfterBF").etiqueta, "Brief 30/10");
  eq("el brief sin paquetes no lleva etiqueta", us.find((u) => u.label === "Manual").etiqueta, null);
  eq("id de unidad = brief.paquete", us.find((u) => u.label === "LT AfterBF").id, "B30.LT");
  eq("…y se lee de vuelta", JSON.stringify(leerUnidad("B30.otras")), JSON.stringify({ briefId: "B30", paqueteId: null }));
  eq("un id sin punto es un brief entero (link viejo)", leerUnidad("B30").paqueteId, undefined);

  eq("pedir la unidad exacta la abre", unidadPedida(us, "B30.LT", undefined)?.label, "LT AfterBF");
  eq("link viejo (brief) + tarea → el paquete de esa tarea", unidadPedida(us, "B30", "c")?.label, "Ling Hook");
  eq("link viejo sin tarea → el primer paquete del brief", unidadPedida(us, "B30", undefined)?.label, "Ling Hook");
  eq("sin brief, sólo tarea (aviso por correo) → su paquete", unidadPedida(us, undefined, "b")?.label, "LT AfterBF");
  eq("un paquete que ya no existe → el primero de su brief", unidadPedida(us, idDeUnidad("B30", "BORRADO"), undefined)?.label, "Ling Hook");
  eq("sin unidades → null", unidadPedida([], "B30", "a"), null);
}

console.log("\n▶ Portal — Real y Normal del mismo día son UN brief");
{
  const { agruparBriefsPortal } = await import("../src/lib/portal-grupos.ts");
  const fila = (id, fecha, creado) => ({ id, brief_name: null, code: null, brief_date: fecha, created_at: creado });
  const est = (id, g, n) => ({ brief_id: id, greenlit_at: g, n_tareas: n });
  const gs = agruparBriefsPortal(
    [fila("normal30", "2026-10-30", "2026-11-04T10:00Z"), fila("real30", "2026-10-30", "2026-11-04T09:00Z"),
     fila("real16", "2026-10-16", "2026-10-22T09:00Z"), fila("manual", null, "2026-11-01T09:00Z")],
    [est("real30", null, 9), est("normal30", "2026-11-10T00:00Z", 3), est("real16", "2026-11-01T00:00Z", 2)],
  );
  eq("4 pestañas → 3 briefs", gs.length, 3);
  const g30 = gs.find((g) => g.brief_date === "2026-10-30");
  eq("el 30/10 junta Real y Normal", g30.memberIds.slice().sort().join(), "normal30,real30");
  eq("su id es el de la pestaña más vieja (estable)", g30.id, "real30");
  eq("suma las piezas de las dos", g30.nTareas, 12);
  eq("no está completo si una pestaña sigue abierta", g30.greenlitAt, null);
  eq("un brief sin fecha queda solo", gs.find((g) => g.id === "manual").memberIds.join(), "manual");
  const cerrado = agruparBriefsPortal(
    [fila("a", "2026-10-30", "1"), fila("b", "2026-10-30", "2"), fila("vacia", "2026-10-30", "3")],
    [est("a", "2026-11-05T00:00Z", 2), est("b", "2026-11-07T00:00Z", 1), est("vacia", null, 0)],
  )[0];
  eq("completo cuando todas las pestañas con piezas lo están: la última fecha", cerrado.greenlitAt, "2026-11-07T00:00Z");
}

console.log("\n▶ Sheet: la columna se llama «Package Name» (antes «Brief Name»)");
{
  const base = ["Asignación", "Marca", "Naming", "# Idea"];
  const nuevo = mapHeader([...base, "Package Name"]);
  ok("el encabezado nuevo «Package Name» se lee", nuevo && nuevo["Brief Name"] === 4);
  const viejo = mapHeader([...base, "Brief Name"]);
  ok("el encabezado viejo «Brief Name» se sigue leyendo", viejo && viejo["Brief Name"] === 4);
  const sinCol = mapHeader(base);
  ok("sin la columna, el sheet igual se acepta (no es obligatoria)", sinCol && sinCol["Brief Name"] === undefined);
}

console.log("\n▶ Crear login: contraseña de marca (DiDi@657) y quién la crea");
{
  const fijo = (n) => () => n; // azar fijo
  eq("DiDi + 3 números", claveDeMarca("DiDi", fijo(0.657)), "DiDi@666");
  ok("formato marca@números", /^DiDi@\d{3}$/.test(claveDeMarca("DiDi", azarSeguro)));
  eq("espacios y acentos fuera", raizDeMarca("La Comér MX"), "LaComerMX");
  eq("nombre sin letras → Cliente", raizDeMarca("¡¡ !!"), "Cliente");
  eq("marca corta lleva más números hasta el mínimo", claveDeMarca("HP", fijo(0.1)).length, CLAVE_MIN);
  eq("marca corta: forma", claveDeMarca("HP", fijo(0.1)), "HP@11111");
  ok("azar 0.9999 nunca da un 10", /^DiDi@9{3}$/.test(claveDeMarca("DiDi", fijo(0.99999))));
  ok("cada generada pasa la validación", [..."x".repeat(50)].every(() => motivoClaveInvalida(claveDeMarca("DiDi", azarSeguro)) === null));
  ok("7 caracteres no pasa", motivoClaveInvalida("DiDi@65") !== null);
  ok("8 caracteres pasa", motivoClaveInvalida("DiDi@657") === null);
  ok("con espacio no pasa", motivoClaveInvalida("DiDi @6578") !== null);
  ok("73 caracteres no pasa", motivoClaveInvalida("a".repeat(73)) !== null);
  ok("sólo el Master crea logins", canCrearLogins("master") && !canCrearLogins("admin") && !canCrearLogins("lead") && !canCrearLogins("client"));
}

console.log("\n▶ Revisor del cliente (0099): quién lo pone, cuándo y a quién");
{
  const { motivoNoPuedeAsignar, revisorValido, faltaRevisor, filtrarMias, MSG_REVISOR } = await import("../src/lib/revisor-cliente.ts");
  const DIDI = "didi", OTRA = "otra";
  const t = (o = {}) => ({ status: "in_progress", borrada: false, clientId: DIDI, enPortal: true, ...o });
  const cli = { role: "client", clientId: DIDI };
  eq("cliente con la pieza en su portal (aún en producción) → puede", motivoNoPuedeAsignar(cli, t()), null);
  eq("cliente con la pieza fuera de su portal → no", motivoNoPuedeAsignar(cli, t({ enPortal: false })), MSG_REVISOR.noEnPortal);
  eq("cliente de OTRA empresa → no", motivoNoPuedeAsignar({ role: "client", clientId: OTRA }, t()), MSG_REVISOR.sinPermiso);
  eq("cliente sin empresa → no", motivoNoPuedeAsignar({ role: "client", clientId: null }, t()), MSG_REVISOR.sinPermiso);
  eq("admin en «Con Cliente» → puede", motivoNoPuedeAsignar({ role: "admin", clientId: null }, t({ status: "published" })), null);
  eq("admin en «En cambios» → puede (destrabar)", motivoNoPuedeAsignar({ role: "admin", clientId: null }, t({ status: "in_corrections" })), null);
  eq("master en «Con Cliente» → puede", motivoNoPuedeAsignar({ role: "master", clientId: null }, t({ status: "published" })), null);
  // Master = cuenta de respaldo: todo, en todas partes (Pedro 2026-11-17).
  eq("master en producción → puede", motivoNoPuedeAsignar({ role: "master", clientId: null }, t()), null);
  eq("master en Greenlit → puede", motivoNoPuedeAsignar({ role: "master", clientId: null }, t({ status: "delivered" })), null);
  eq("master con pieza aún fuera del portal → puede", motivoNoPuedeAsignar({ role: "master", clientId: null }, t({ status: "todo", enPortal: false })), null);
  eq("master: tarea en la papelera → no", motivoNoPuedeAsignar({ role: "master", clientId: null }, t({ borrada: true })), MSG_REVISOR.noExiste);
  {
    const { equipoPuedeCambiar } = await import("../src/lib/revisor-cliente.ts");
    eq("equipoPuedeCambiar master sin estado (pieza En producción del portal) → sí", equipoPuedeCambiar("master", undefined), true);
    eq("equipoPuedeCambiar admin sin estado → no", equipoPuedeCambiar("admin", undefined), false);
    eq("equipoPuedeCambiar admin en «En cambios» → sí", equipoPuedeCambiar("admin", "in_corrections"), true);
    eq("equipoPuedeCambiar lead en «Con Cliente» → no", equipoPuedeCambiar("lead", "published"), false);
  }
  {
    // 0117: el revisor del PAQUETE (Briefs) — admin y master siempre, nadie más (Pedro 2026-12-11).
    const { puedeAsignarRevisorPaquete: pp, textoRevisorPaquete: tx } = await import("../src/lib/revisor-cliente.ts");
    eq("paquete: master → sí", pp("master"), true);
    eq("paquete: admin → sí, en cualquier estado", pp("admin"), true);
    eq("paquete: lead → no", pp("lead"), false);
    eq("paquete: especialista → no", pp("creative"), false);
    eq("paquete: cliente → no (lo cambia por tarea en su portal)", pp("client"), false);
    eq("paquete: sin rol → no", pp(null), false);
    eq("aviso al poner", tx("Ana", 3), "Ana revisa el paquete (3 tareas).");
    eq("aviso con 1 tarea", tx("Ana", 1), "Ana revisa el paquete (1 tarea).");
    eq("aviso al quitar", tx(null, 2), "Paquete sin revisor (2 tareas).");
    const { contarOtroRevisor: co, notaOtroRevisor: no } = await import("../src/lib/revisor-cliente.ts");
    eq("paquete con revisor: cuenta las tareas con otro o sin revisor", co("a", ["a", "b", null, "a"]), 2);
    eq("paquete sin revisor: cuenta las que ya tienen uno", co(null, ["a", null, "b"]), 2);
    eq("todas iguales: 0", co("a", ["a", "a"]), 0);
    eq("nota con revisor", no(true, 2), "2 tareas con otro revisor");
    eq("nota sin revisor, 1", no(false, 1), "1 tarea ya tiene revisor");
    eq("nota sin revisor, 3", no(false, 3), "3 tareas ya tienen revisor");
    eq("sin diferencias: sin nota", no(true, 0), null);
  }
  eq("admin en producción → no", motivoNoPuedeAsignar({ role: "admin", clientId: null }, t()), MSG_REVISOR.fueraDeEstado);
  eq("admin en Greenlit → no", motivoNoPuedeAsignar({ role: "admin", clientId: null }, t({ status: "delivered" })), MSG_REVISOR.fueraDeEstado);
  eq("lead → nunca", motivoNoPuedeAsignar({ role: "lead", clientId: null }, t({ status: "published" })), MSG_REVISOR.sinPermiso);
  eq("especialista → nunca", motivoNoPuedeAsignar({ role: "creative", clientId: null }, t({ status: "published" })), MSG_REVISOR.sinPermiso);
  eq("tarea en la papelera → nadie", motivoNoPuedeAsignar(cli, t({ borrada: true })), MSG_REVISOR.noExiste);
  eq("tarea sin cliente → nadie", motivoNoPuedeAsignar({ role: "admin", clientId: null }, t({ status: "published", clientId: null })), MSG_REVISOR.sinCliente);

  const p = (o = {}) => ({ role: "client", active: true, client_id: DIDI, ...o });
  ok("usuario activo de la empresa → revisor válido", revisorValido(p(), DIDI));
  ok("dado de baja → no", !revisorValido(p({ active: false }), DIDI));
  ok("de otra empresa → no", !revisorValido(p({ client_id: OTRA }), DIDI));
  ok("alguien del equipo → no", !revisorValido(p({ role: "admin" }), DIDI));
  ok("sin perfil → no", !revisorValido(null, DIDI));
  ok("tarea sin cliente → no", !revisorValido(p(), null));

  ok("«Con Cliente» sin revisor → pide atención", faltaRevisor("published", false));
  ok("«Con Cliente» con revisor → no", !faltaRevisor("published", true));
  ok("en producción sin revisor → no (todavía no importa)", !faltaRevisor("in_progress", false));
  ok("«En cambios» sin revisor → no brilla", !faltaRevisor("in_corrections", false));

  const items = [{ id: "a" }, { id: "b" }, { id: "c" }];
  const rev = { a: { id: "yo" }, b: { id: "otro" }, c: null };
  eq("«Mis tareas» apagado → todas", filtrarMias(items, rev, "yo", false).length, 3);
  eq("«Mis tareas» encendido → sólo las mías", filtrarMias(items, rev, "yo", true).map((i) => i.id).join(), "a");
  eq("encendido sin usuario → todas (no esconde nada por error)", filtrarMias(items, rev, null, true).length, 3);
}

// ── 0103: Pool de Talentos ──
console.log("\n▶ Círculo de cada persona (lib/persona-avatar, 0115)");
{
  const A = await import("../src/lib/persona-avatar.ts");
  eq("iniciales: dos primeras palabras", A.inicialesDe("Enrique Díaz Montes Naves"), "ED");
  eq("iniciales: Claudia Quezadas", A.inicialesDe("Claudia Quezadas"), "CQ");
  eq("iniciales: una palabra = una letra", A.inicialesDe("Nils"), "N");
  eq("iniciales: acento en mayúscula", A.inicialesDe("ángel éxito"), "ÁÉ");
  eq("iniciales: espacios de más", A.inicialesDe("  pedro   de velasco "), "PD");
  eq("iniciales: salta lo que no es letra", A.inicialesDe("(Nils) 2 Rojas"), "NR");
  eq("iniciales: vacío", A.inicialesDe(""), "·");
  eq("iniciales: null", A.inicialesDe(null), "·");
  const id = "11111111-2222-4333-8444-555555555555";
  const otro = "99999999-2222-4333-8444-555555555555";
  const v = "0b8f2a3e-1c4d-4e5f-8a9b-0c1d2e3f4a5b";
  eq("ruta: carpeta de la persona", A.rutaFotoEquipo(id, v), `equipo/${id}/${v}.jpg`);
  eq("url: de su propia ruta", A.urlFotoEquipo(id, `equipo/${id}/${v}.jpg`), `/api/equipo/foto/${id}?v=${v}`);
  eq("url: sin foto", A.urlFotoEquipo(id, null), null);
  eq("url: ruta de otra persona = nada", A.urlFotoEquipo(id, `equipo/${otro}/${v}.jpg`), null);
  eq("url: ruta rara = nada", A.urlFotoEquipo(id, `equipo/${id}/../x.jpg`), null);
  eq("url: id que no es uuid = nada", A.urlFotoEquipo("x", `equipo/x/${v}.jpg`), null);
}

console.log("\n▶ Pool de Talentos (lib/talentos)");
{
  const T = await import("../src/lib/talentos.ts");
  const R = await import("../src/lib/roles.ts");
  // Quién entra: leads y arriba con el interruptor; el Master siempre; especialista y cliente nunca.
  ok("Master entra sin interruptor", R.tieneAccesoTalentos("master", false));
  ok("admin con interruptor entra", R.tieneAccesoTalentos("admin", true));
  ok("lead con interruptor entra", R.tieneAccesoTalentos("lead", true));
  ok("lead sin interruptor no", !R.tieneAccesoTalentos("lead", false));
  ok("especialista con interruptor no (sólo leads y arriba)", !R.tieneAccesoTalentos("creative", true));
  ok("cliente nunca", !R.tieneAccesoTalentos("client", true));

  eq("edad: cumple mañana todavía no", T.edad("2000-12-02", "2026-12-01"), 25);
  eq("edad: cumple hoy", T.edad("2000-12-01", "2026-12-01"), 26);
  eq("edad: sin fecha", T.edad(null, "2026-12-01"), null);
  eq("edad: 29 de febrero en año no bisiesto", T.edad("2004-02-29", "2026-02-28"), 21);

  const d = (disponibilidad, no_disponible_hasta = null) => ({ disponibilidad, no_disponible_hasta });
  eq("«No» hasta hoy sigue en no", T.disponibilidadEfectiva(d("no", "2026-12-01"), "2026-12-01"), "no");
  eq("«No» vuelve sola a «Sí» el día después", T.disponibilidadEfectiva(d("no", "2026-11-30"), "2026-12-01"), "si");
  eq("congelado se queda congelado", T.disponibilidadEfectiva(d("congelado"), "2026-12-01"), "congelado");
  ok("congelado no sale en el selector del plan", !T.elegibleParaPlan(d("congelado"), "2026-12-01"));
  ok("«No» vencido sí sale en el selector", T.elegibleParaPlan(d("no", "2026-11-01"), "2026-12-01"));

  ok("fecha que no existe", !T.fechaValida("2026-02-31"));
  ok("fecha buena", T.fechaValida("2026-02-28"));

  const DIDI = "11111111-1111-4111-8111-111111111111", CARD = "22222222-2222-4222-8222-222222222222";
  const PREST = "33333333-3333-4333-8333-333333333333", FORD = "44444444-4444-4444-8444-444444444444";
  const cuentas = [
    { id: DIDI, name: "DiDi", marcas: [{ id: CARD, name: "Card" }, { id: PREST, name: "Préstamos" }] },
    { id: FORD, name: "Ford", marcas: [] },
  ];
  const base = { nombres: " Jane ", apellidos: "Doe", fecha_nacimiento: "1999-05-04", genero: "mujer", demo_reel_url: "youtube.com/watch?v=1",
    telefono: "55 2300 1682", tipos: ["ugc", "actor"], cuenta_clientes: [FORD, DIDI, "no-uuid"], cuenta_marcas: [CARD, CARD, FORD],
    disponibilidad: "si", no_disponible_hasta: "2027-01-01" };
  const r = T.limpiarTalento(base, cuentas, "2026-12-01");
  ok("una tarjeta buena pasa", r.ok);
  eq("recorta el nombre", r.fila.nombres, "Jane");
  eq("al demo reel le pone https://", r.fila.demo_reel_url, "https://youtube.com/watch?v=1");
  eq("sólo tipos conocidos", r.fila.tipos.join(), "ugc");
  eq("DiDi (con marcas) no se aprueba entero; Ford sí", r.fila.cuenta_clientes.join(), FORD);
  eq("marcas sin repetir y sólo marcas reales", r.fila.cuenta_marcas.join(), CARD);
  eq("con «Sí» la fecha se ignora", r.fila.no_disponible_hasta, null);
  ok("sin nombre no pasa", !T.limpiarTalento({ ...base, nombres: "  " }, cuentas, "2026-12-01").ok);
  ok("nacido en el futuro no pasa", !T.limpiarTalento({ ...base, fecha_nacimiento: "2027-01-01" }, cuentas, "2026-12-01").ok);
  ok("«No» sin fecha no pasa", !T.limpiarTalento({ ...base, disponibilidad: "no", no_disponible_hasta: "" }, cuentas, "2026-12-01").ok);
  ok("«No» con fecha pasada no pasa", !T.limpiarTalento({ ...base, disponibilidad: "no", no_disponible_hasta: "2026-11-30" }, cuentas, "2026-12-01").ok);
  ok("un demo reel con espacios no pasa", !T.limpiarTalento({ ...base, demo_reel_url: "no es link" }, cuentas, "2026-12-01").ok);
  ok("un género inventado no pasa", !T.limpiarTalento({ ...base, genero: "x" }, cuentas, "2026-12-01").ok);

  const t = (o) => ({ id: o.id ?? "x", nombres: "A", apellidos: null, fecha_nacimiento: null, genero: null, demo_reel_url: null, telefono: null,
    tipos: [], cuenta_clientes: [], cuenta_marcas: [], disponibilidad: "si", no_disponible_hasta: null, foto_path: null, foto_url: null, ...o });
  const F = T.FILTRO_VACIO;
  ok("filtro DiDi incluye a quien tiene una marca de DiDi", T.pasaFiltro(t({ cuenta_marcas: [PREST] }), { ...F, clienteId: DIDI }, cuentas, "2026-12-01"));
  ok("filtro DiDi › Card excluye a quien sólo tiene Préstamos", !T.pasaFiltro(t({ cuenta_marcas: [PREST] }), { ...F, clienteId: DIDI, marcaId: CARD }, cuentas, "2026-12-01"));
  ok("filtro Ford incluye a quien tiene Ford", T.pasaFiltro(t({ cuenta_clientes: [FORD] }), { ...F, clienteId: FORD }, cuentas, "2026-12-01"));
  ok("filtro Ford excluye a quien sólo tiene DiDi", !T.pasaFiltro(t({ cuenta_marcas: [CARD] }), { ...F, clienteId: FORD }, cuentas, "2026-12-01"));
  ok("filtro «disponible» incluye un «No» vencido", T.pasaFiltro(t({ disponibilidad: "no", no_disponible_hasta: "2026-01-01" }), { ...F, disponibilidad: "si" }, cuentas, "2026-12-01"));
  eq("Aliados con dos clientes lleva el cliente delante", T.nombresCuentas(t({ cuenta_clientes: [FORD], cuenta_marcas: [CARD] }), cuentas).join(), "DiDi Card,Ford");
  eq("Aliados con un solo cliente: sólo la marca", T.nombresCuentas(t({ cuenta_marcas: [CARD] }), [cuentas[0]]).join(), "Card");

  // Editar no borra aprobaciones que la tarjeta no enseña (marca apagada, cliente que estrenó marcas).
  const APAGADA = "55555555-5555-4555-8555-555555555555";
  const guardado = { cuenta_clientes: [FORD, DIDI], cuenta_marcas: [CARD, APAGADA] };
  const r2 = T.conservarCuentasOcultas(guardado, { cuenta_clientes: [], cuenta_marcas: [PREST] }, cuentas);
  eq("quitar Ford (visible) sí lo quita; DiDi entero (oculto) se queda", r2.cuenta_clientes.join(), DIDI);
  eq("quitar Card (visible) sí la quita; la marca apagada se queda", r2.cuenta_marcas.join(), `${PREST},${APAGADA}`);

  ok("un demo reel de más de 500 con https:// agregado no pasa", !T.limpiarTalento({ ...base, demo_reel_url: "a.co/" + "x".repeat(495) }, cuentas, "2026-12-01").ok);

  const lista = [t({ id: "1", nombres: "Zoe", fecha_nacimiento: "2000-01-01" }), t({ id: "2", nombres: "ana", fecha_nacimiento: null }), t({ id: "3", nombres: "Álvaro", fecha_nacimiento: "1990-01-01" })];
  eq("orden por nombre ignora acentos y mayúsculas", T.ordenarTalentos(lista, { campo: "nombres", dir: "asc" }, "2026-12-01").map((x) => x.id).join(), "3,2,1");
  eq("orden por edad: sin edad al final", T.ordenarTalentos(lista, { campo: "edad", dir: "asc" }, "2026-12-01").map((x) => x.id).join(), "1,3,2");
  eq("orden por edad descendente: sin edad sigue al final", T.ordenarTalentos(lista, { campo: "edad", dir: "desc" }, "2026-12-01").map((x) => x.id).join(), "3,1,2");
}

console.log("\n▶ Tablero de Producción (lib/produccion, 0104)");
{
  const P = await import("../src/lib/produccion.ts");
  const hoy = "2026-12-10";
  const col = (status, etapa, fecha) => P.columnaProduccion({ status, produccion_etapa: etapa, filmacion_fecha: fecha }, hoy);
  eq("sin Greenlit = WiP Creativo", col("in_progress", null, null), "wip");
  eq("Greenlit sin botón = Ideas Greenlit", col("delivered", null, null), "greenlit");
  eq("plan sin fecha = Planes de Rodaje", col("delivered", "plan", null), "plan");
  eq("plan con fecha futura = Planes de Rodaje", col("delivered", "plan", "2026-12-11"), "plan");
  eq("el día de la filmación = En Filmación", col("delivered", "plan", hoy), "filmacion");
  eq("después de filmar = Listo para editar", col("delivered", "plan", "2026-12-09"), "editar");
  eq("enviada a diseño = Handover Arte", col("delivered", "handover", "2026-12-01"), "handover");
  eq("si Creativo la saca de Greenlit, vuelve a WiP aunque tenga etapa", col("in_corrections", "plan", "2026-12-09"), "wip");

  ok("Real con video entra", P.esRealParaProduccion("real", "real"));
  ok("Real estático NO entra", !P.esRealParaProduccion("real", "static"));
  ok("Normal NO entra (Pedro P1)", !P.esRealParaProduccion("normal", "real"));

  const DIA = 24 * 3600 * 1000;
  ok("Handover de hace 6 días se ve", P.handoverReciente(new Date(Date.now() - 6 * DIA).toISOString()));
  ok("Handover de hace 8 días se esconde", !P.handoverReciente(new Date(Date.now() - 8 * DIA).toISOString()));
  ok("Handover viejo pero re-Greenlit hace 1 día se ve otra vez",
     P.handoverReciente(new Date(Date.now() - 10 * DIA).toISOString(), new Date(Date.now() - 1 * DIA).toISOString()));
  ok("una fecha que no es texto se rechaza sin tronar", !P.limpiarFilmacion(42, null).ok);

  const leadProd = { role: "lead", rama: "produccion" };
  const espProd = { role: "creative", rama: "produccion" };
  const leadCrea = { role: "lead", rama: "creativo" };
  ok("admin ve el tablero de Producción", P.veTableroProduccion({ role: "admin", rama: "creativo" }));
  ok("especialista de Producción lo ve", P.veTableroProduccion(espProd));
  ok("lead de Creativo NO lo ve", !P.veTableroProduccion(leadCrea));
  ok("sólo admin/master tienen interruptor", P.veInterruptorTableros("master") && !P.veInterruptorTableros("lead"));
  ok("master con rama produccion sigue siendo global (no de Producción)", !P.esDeProduccion({ role: "master", rama: "produccion" }));
  ok("lead de Producción manda", P.mandaEnProduccion(leadProd));
  ok("especialista de Producción NO manda", !P.mandaEnProduccion(espProd));

  ok("lead de Producción puede ser lead de la tarjeta", P.puedeSerLeadProduccion({ ...leadProd, active: true }));
  ok("lead de Creativo NO", !P.puedeSerLeadProduccion({ ...leadCrea, active: true }));
  ok("inactivo NO", !P.puedeSerLeadProduccion({ ...leadProd, active: false }));
  ok("especialista de Producción sí es especialista", P.puedeSerEspecialistaProduccion(espProd));
  ok("especialista de Creativo NO", !P.puedeSerEspecialistaProduccion({ role: "creative", rama: "creativo" }));

  eq("Empezar: Greenlit → plan", P.siguienteEtapa("empezar", "greenlit"), "plan");
  eq("Enviar: Listo para editar → handover", P.siguienteEtapa("enviar", "editar"), "handover");
  eq("Enviar desde Planes de Rodaje no existe", P.siguienteEtapa("enviar", "plan"), undefined);
  eq("Regresar desde Handover → plan", P.siguienteEtapa("regresar", "handover"), "plan");
  eq("Regresar desde En Filmación → Greenlit", P.siguienteEtapa("regresar", "filmacion"), null);
  eq("Regresar desde Greenlit no existe", P.siguienteEtapa("regresar", "greenlit"), undefined);

  eq("asignado en Greenlit: sólo Empezar", P.accionesPermitidas("greenlit", false, true).join(","), "empezar");
  eq("no asignado: nada", P.accionesPermitidas("greenlit", false, false).join(","), "");
  ok("especialista NO regresa (Pedro: sólo lead/admin)", !P.accionesPermitidas("plan", false, true).includes("regresar"));
  ok("lead SÍ regresa", P.accionesPermitidas("plan", true, false).includes("regresar"));
  ok("WiP Creativo no tiene botones", P.accionesPermitidas("wip", true, true).length === 0);
  ok("fecha en Planes de Rodaje sí", P.puedeFecharFilmacion("plan", false, true));
  ok("fecha en Greenlit no", !P.puedeFecharFilmacion("greenlit", true, true));

  const f = (a, b) => JSON.stringify(P.limpiarFilmacion(a, b));
  eq("fecha y hora buenas", f("2026-12-05", "09:30"), JSON.stringify({ ok: true, fecha: "2026-12-05", hora: "09:30" }));
  eq("vacío quita la fecha", f("", ""), JSON.stringify({ ok: true, fecha: null, hora: null }));
  ok("31 de febrero se rechaza", !P.limpiarFilmacion("2026-02-31", "").ok);
  ok("hora sin fecha se rechaza", !P.limpiarFilmacion("", "10:00").ok);
  ok("hora 25:00 se rechaza", !P.limpiarFilmacion("2026-12-05", "25:00").ok);
}

console.log("\n▶ Rama Producción fuera del picker de Creativo");
{
  const leadProd = { role: "lead", track: "real", tracks: ["real"], active: true, rama: "produccion" };
  const espProd = { role: "creative", track: "real", tracks: ["real"], active: true, rama: "produccion" };
  ok("un lead de Producción NO es Lead de una tarea de Creativo", !puedeSerLead(leadProd, "real"));
  ok("un especialista de Producción NO es Especialista de Creativo", !puedeSerEspecialista(espProd, "real"));
  ok("un lead de Creativo sigue pudiendo", puedeSerLead({ ...leadProd, rama: "creativo" }, "real"));
  ok("admin con rama produccion sigue siendo global", puedeSerLead({ role: "admin", track: null, tracks: [], active: true, rama: "produccion" }, "real"));
  const R = await import("../src/lib/roles.ts");
  ok("lead de Producción ve el Tablero", R.canSeeEn("lead", "produccion", "tablero"));
  ok("lead de Producción ve el Pool", R.canSeeEn("lead", "produccion", "talentos"));
  ok("lead de Producción NO ve Sync", !R.canSeeEn("lead", "produccion", "sync"));
  ok("lead de Producción NO ve Performance", !R.canSeeEn("lead", "produccion", "performance"));
  ok("lead de Producción NO ve Entregas", !R.canSeeEn("lead", "produccion", "entregas"));
  ok("lead de Creativo sigue viendo Performance y Entregas", R.canSeeEn("lead", "creativo", "performance") && R.canSeeEn("lead", "creativo", "entregas"));
  ok("lead de Producción NO ve Prisma", !R.canSeeEn("lead", "produccion", "prisma"));
  ok("lead de Creativo sigue viendo Sync", R.canSeeEn("lead", "creativo", "sync"));
  ok("admin con rama produccion ve todo", R.canSeeEn("admin", "produccion", "sync"));
  ok("lead de Producción NO crea briefs", !R.canCreateBrief("lead", "produccion"));
  ok("lead de Creativo sí crea briefs", R.canCreateBrief("lead", "creativo") && R.canCreateBrief("lead"));
}

console.log("\n▶ Plan de Rodaje (lib/plan-rodaje, 0105)");
{
  const P = await import("../src/lib/plan-rodaje.ts");
  const id = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
  let sig = 100;
  const nuevoId = () => id(sig++);
  const planos = [
    { id: id(1), orden: 1, titulo: "Plano 9 - int. Cocina - MS", accion: "Entra **rápido**.", dialogo: "(Actor) Hola, *PRUEBA*" },
    { id: id(2), orden: 2, titulo: null, accion: "", dialogo: "  " },
    { id: id(3), orden: 3, titulo: "CU", accion: "Sonríe.", dialogo: "(Actor) Adiós" },
  ];
  const bs = P.copiarGuion(planos, nuevoId);
  eq("un plano vacío no pasa; los números quedan corridos", bs.map((b) => b.titulo).join(" / "), "Plano 1 - int. Cocina - MS / Plano 2 - CU");
  eq("la acción conserva la negrita del guion", bs[0].accion, "Entra **rápido**.");
  eq("el asterisco legal se queda", bs[0].dialogo, "(Actor) Hola, *PRUEBA*");
  eq("recién copiado no hay diferencias", P.diferencias(bs, planos).length, 0);

  const espacios = bs.map((b, i) => (i ? b : { ...b, dialogo: "(Actor)  Hola,\n*PRUEBA* " }));
  eq("los espacios no cuentan", P.diferencias(espacios, planos).length, 0);
  const cambiado = bs.map((b, i) => (i ? b : { ...b, dialogo: "(Actor) Hola" }));
  const d1 = P.diferencias(cambiado, planos);
  eq("un diálogo distinto sale como cambio", d1.map((d) => d.tipo).join(","), "cambio");
  eq("las acciones no cuentan", P.diferencias(bs.map((b) => ({ ...b, accion: "otra" })), planos).length, 0);
  eq("un plano quitado sale como falta", P.diferencias(bs.slice(0, 1), planos).map((d) => d.tipo).join(","), "falta");
  const extra = [...bs, { id: id(50), origen: null, titulo: "", accion: "", dialogo: "Nuevo", comentario: "" }];
  eq("un diálogo agregado sale como sobra", P.diferencias(extra, planos).map((d) => d.tipo).join(","), "sobra");
  eq("un plano agregado SIN diálogo no cuenta", P.diferencias([...bs, { ...extra[2], dialogo: " " }], planos).length, 0);
  eq("si Creativo borra un plano, el del plan sobra", P.diferencias(bs, planos.slice(0, 2)).map((d) => d.tipo).join(","), "sobra");

  const repegado = planos.map((p, i) => ({ ...p, id: id(200 + i) }));
  eq("volver a pegar el MISMO guion no es una diferencia", P.diferencias(bs, repegado).length, 0);
  const repegadoCon = repegado.map((p, i) => (i ? p : { ...p, dialogo: "(Actor) Cambió al pegar" }));
  eq("volver a pegarlo con un cambio da sólo ese cambio", P.diferencias(bs, repegadoCon).map((d) => d.tipo).join(","), "cambio");
  const dr = P.diferencias(bs, repegadoCon)[0];
  const religado = P.aplicarDecisiones(bs, repegadoCon, [], [{ clave: dr.clave, accion: "usar", mio: dr.mio, aprobado: dr.aprobado }], nuevoId);
  eq("y al usarlo queda ligado a los planos nuevos, sin duplicar", religado.bloques.map((b) => b.origen).join(","), `${id(200)},${id(202)}`);
  ok("un plan enorme se rechaza", P.excesoDePlan(Array.from({ length: 10 }, (_, i) => ({ ...bs[0], id: id(300 + i), accion: "x".repeat(7000) }))) !== null);
  ok("un guion normal cabe", P.excesoDePlan(bs) === null);
  ok("un plan con miles de renglones se rechaza", P.excesoDePlan([{ ...bs[0], accion: "a\n".repeat(2000) }]) !== null);

  const dec = (d, accion) => ({ clave: d.clave, accion, mio: d.mio, aprobado: d.aprobado });
  const usar = P.aplicarDecisiones(cambiado, planos, [], [dec(d1[0], "usar")], nuevoId);
  eq("Usar el aprobado copia el diálogo", usar.ok && usar.bloques[0].dialogo, "(Actor) Hola, *PRUEBA*");
  eq("y ya no hay diferencias", P.diferencias(usar.bloques, planos).length, 0);
  eq("Usar no avisa a nadie", usar.recienDejados.length, 0);
  const dejar = P.aplicarDecisiones(cambiado, planos, [], [dec(d1[0], "dejar")], nuevoId);
  eq("Dejar el mío no toca el plan", dejar.ok && dejar.bloques[0].dialogo, "(Actor) Hola");
  eq("Dejar avisa una vez", dejar.recienDejados.length, 1);
  eq("lo dejado ya no se pregunta", P.pendientes(P.diferencias(cambiado, planos), dejar.dejados).length, 0);
  const otroPlan = cambiado.map((b, i) => (i ? b : { ...b, dialogo: "(Actor) Hola otra vez" }));
  eq("si cambia el plan, se vuelve a preguntar", P.pendientes(P.diferencias(otroPlan, planos), dejar.dejados).length, 1);
  const otroGuion = planos.map((p, i) => (i ? p : { ...p, dialogo: "(Actor) Nuevo aprobado" }));
  eq("si cambia lo aprobado, se vuelve a preguntar", P.pendientes(P.diferencias(cambiado, otroGuion), dejar.dejados).length, 1);
  ok("decidir sobre un texto viejo se rechaza", !P.aplicarDecisiones(cambiado, otroGuion, [], [dec(d1[0], "usar")], nuevoId).ok);
  ok("una decisión repetida se rechaza", !P.aplicarDecisiones(cambiado, planos, [], [dec(d1[0], "usar"), dec(d1[0], "dejar")], nuevoId).ok);
  ok("una clave inventada se rechaza", !P.aplicarDecisiones(cambiado, planos, [], [{ ...dec(d1[0], "usar"), clave: "b:x" }], nuevoId).ok);

  const sinPrimero = bs.slice(1);
  const f = P.diferencias(sinPrimero, planos)[0];
  const agregado = P.aplicarDecisiones(sinPrimero, planos, [], [dec(f, "usar")], nuevoId);
  eq("agregar el que falta lo pone en su lugar", agregado.bloques.map((b) => b.origen).join(","), `${id(1)},${id(3)}`);
  const sinUltimo = bs.slice(0, 1);
  const f2 = P.diferencias(sinUltimo, planos)[0];
  eq("y el último, al final", P.aplicarDecisiones(sinUltimo, planos, [], [dec(f2, "usar")], nuevoId).bloques.map((b) => b.origen).join(","), `${id(1)},${id(3)}`);
  const dx = P.diferencias(extra, planos)[0];
  eq("quitar el que sobra vacía el diálogo", P.aplicarDecisiones(extra, planos, [], [dec(dx, "usar")], nuevoId).bloques[2].dialogo, "");

  eq("agregar el que falta recorre los números", agregado.bloques.map((b) => b.titulo).join(" / "), "Plano 1 - int. Cocina - MS / Plano 2 - CU");

  // Números de plano (Pedro 2026-12-03): se corrigen al agregar, quitar o mover; lo demás no se toca.
  const tits = (...ts) => ts.map((titulo, i) => ({ id: id(200 + i), origen: null, titulo, accion: "", dialogo: "", comentario: "" }));
  const nums = (bsx) => P.renumerar(bsx).map((b) => b.titulo).join(" / ");
  eq("renumerar: sólo cambia el número", nums(tits("PLANO 4 - INT. COCINA", "plano #9: CU", "Plano 12")), "PLANO 1 - INT. COCINA / plano #2: CU / Plano 3");
  eq("renumerar: sin «Plano N» o vacío no se toca", nums(tits("Insert de producto", "", "Plano 7 - MS")), "Insert de producto /  / Plano 3 - MS");
  eq("renumerar: un número a media frase no se toca", nums(tits("Plano 5 - toma 2 de 3")), "Plano 1 - toma 2 de 3");
  eq("renumerar: un número con letra o decimal no se toca", nums(tits("Plano 3A", "Plano 2.1 - CU", "Plano 9. Cocina")), "Plano 3A / Plano 2.1 - CU / Plano 3. Cocina");
  const yaBien = tits("Plano 1 - A", "Plano 2 - B");
  ok("renumerar: lo que ya está bien queda igual (mismo objeto)", P.renumerar(yaBien).every((b, i) => b === yaBien[i]));

  // Agregar, quitar, mover y deshacer por id (Pedro 2026-12-04: «que el orden no se descomponga»).
  const cinco = tits("Plano 1 - A", "Plano 2 - B", "Plano 3 - C", "Plano 4 - D", "Plano 5 - E");
  const [A, B, C, D, E] = cinco.map((b) => b.id);
  const vista = (bsx) => bsx.map((b) => b.titulo).join(" / ");
  eq("mover: bajar el 2", vista(P.moverBloque(cinco, B, 1)), "Plano 1 - A / Plano 2 - C / Plano 3 - B / Plano 4 - D / Plano 5 - E");
  eq("mover: subir el 4", vista(P.moverBloque(cinco, D, -1)), "Plano 1 - A / Plano 2 - B / Plano 3 - D / Plano 4 - C / Plano 5 - E");
  ok("mover: el primero no sube", P.moverBloque(cinco, A, -1) === cinco);
  ok("mover: el último no baja", P.moverBloque(cinco, E, 1) === cinco);
  // Doble clic en «Bajar» del mismo plano: baja dos lugares, no mueve a otro.
  eq("mover: doble clic sigue al mismo plano", vista(P.moverBloque(P.moverBloque(cinco, B, 1), B, 1)), "Plano 1 - A / Plano 2 - C / Plano 3 - D / Plano 4 - B / Plano 5 - E");
  const nuevo = { id: id(300), origen: null, titulo: "", accion: "", dialogo: "", comentario: "" };
  const conNuevo = P.agregarBloque(cinco, C, nuevo);
  eq("agregar: queda debajo del 3 y los de abajo se recorren", vista(conNuevo), "Plano 1 - A / Plano 2 - B / Plano 3 - C /  / Plano 5 - D / Plano 6 - E");
  eq("agregar: al principio", P.agregarBloque(cinco, null, nuevo)[0].id, nuevo.id);
  ok("agregar: el mismo id dos veces no se repite", P.agregarBloque(conNuevo, A, nuevo) === conNuevo);
  const q = P.quitarBloque(cinco, C);
  eq("quitar: los de abajo suben de número", vista(q.bloques), "Plano 1 - A / Plano 2 - B / Plano 3 - D / Plano 4 - E");
  eq("quitar: recuerda cuál iba arriba", q.antes, B);
  eq("deshacer: vuelve a su lugar", vista(P.devolverBloque(q.bloques, cinco[2], q.antes)), "Plano 1 - A / Plano 2 - B / Plano 3 - C / Plano 4 - D / Plano 5 - E");
  // Quitar C (iba debajo de B), luego bajar A (queda B, A, D, E), luego deshacer: C vuelve debajo de B.
  const movido = P.moverBloque(q.bloques, A, 1);
  eq("deshacer después de mover: sigue al de arriba", P.devolverBloque(movido, cinco[2], q.antes).map((b) => b.id).join(","), [B, C, A, D, E].join(","));
  const q1 = P.quitarBloque(cinco, A);
  eq("quitar el primero y deshacer: vuelve arriba", P.devolverBloque(q1.bloques, cinco[0], q1.antes)[0].id, A);
  ok("deshacer dos veces no lo duplica", P.devolverBloque(P.devolverBloque(q.bloques, cinco[2], q.antes), cinco[2], q.antes).length === 5);
  ok("quitar uno que ya no está no cambia nada", P.quitarBloque(q.bloques, C).bloques === q.bloques);

  // Negrita y resaltado (lib/marcas): el texto se guarda con signos y se pinta sin ellos.
  const M = await import("../src/lib/marcas.ts");
  const leida = M.leerMarcas("Entra **rápido** y **sale**.", "negrita");
  eq("marcas: texto sin signos", leida.texto, "Entra rápido y sale.");
  eq("marcas: rangos", JSON.stringify(leida.rangos), JSON.stringify([{ start: 6, end: 12 }, { start: 15, end: 19 }]));
  eq("marcas: ida y vuelta", M.ponerMarcas(leida.texto, leida.rangos, "negrita"), "Entra **rápido** y **sale**.");
  eq("marcas: el resaltado usa ==", M.ponerMarcas("ojo con la luz", [{ start: 0, end: 3 }], "resaltado"), "==ojo== con la luz");
  eq("marcas: cada una ignora los signos de la otra", M.leerMarcas("**a** ==b==", "resaltado").texto, "**a** b");
  eq("marcas: varios renglones, renglón por renglón", M.ponerMarcas("uno\ndos", [{ start: 0, end: 7 }], "negrita"), "**uno**\n**dos**");
  eq("marcas: un asterisco suelto se queda", M.leerMarcas("CASHBACK* y **ya**", "negrita").texto, "CASHBACK* y ya");
  const alt = (rs, a, b) => JSON.stringify(M.alternarRango(rs, a, b, 20));
  eq("alternar: marca lo elegido", alt([], 2, 6), JSON.stringify([{ start: 2, end: 6 }]));
  eq("alternar: se junta con lo que toca", alt([{ start: 0, end: 3 }], 3, 6), JSON.stringify([{ start: 0, end: 6 }]));
  eq("alternar: todo marcado → lo quita", alt([{ start: 0, end: 10 }], 2, 6), JSON.stringify([{ start: 0, end: 2 }, { start: 6, end: 10 }]));
  eq("alternar: a medias → lo marca entero", alt([{ start: 0, end: 4 }], 2, 8), JSON.stringify([{ start: 0, end: 8 }]));
  eq("alternar: sin selección no cambia nada", alt([{ start: 1, end: 2 }], 5, 5), JSON.stringify([{ start: 1, end: 2 }]));
  eq("alternar: al revés (de derecha a izquierda) es lo mismo", alt([], 6, 2), JSON.stringify([{ start: 2, end: 6 }]));
  const rec = (rs, a, b, n) => JSON.stringify(M.recorrerRangos(rs, a, b, n));
  eq("pegar antes recorre la marca", rec([{ start: 5, end: 8 }], 0, 0, 3), JSON.stringify([{ start: 8, end: 11 }]));
  eq("pegar dentro la alarga", rec([{ start: 5, end: 8 }], 6, 6, 3), JSON.stringify([{ start: 5, end: 11 }]));
  eq("pegar encima de toda la marca la quita", rec([{ start: 5, end: 8 }], 4, 9, 2), "[]");
  eq("pegar sobre su principio la recorta", rec([{ start: 5, end: 8 }], 3, 6, 1), JSON.stringify([{ start: 4, end: 6 }]));
  eq("tramos: en orden", M.tramosDe("abcdef", [{ start: 2, end: 4 }]).map((x) => `${x.on ? "+" : "-"}${x.texto}`).join(""), "-ab+cd-ef");

  const base = { locacion_id: null, horizontal: true, vertical: false, notas: "", props: "", vestuario: "", llamado_fin: null, talento_ids: [], bloques: bs };
  ok("un plan bueno pasa", P.limpiarPlan(base).ok);
  ok("props, vestuario y fin del llamado se guardan", JSON.stringify(Object.entries(P.limpiarPlan({ ...base, props: "Taza", vestuario: "Camisa azul", llamado_fin: "15:30" }).plan).filter(([k]) => ["props", "vestuario", "llamado_fin"].includes(k))) === JSON.stringify([["props", "Taza"], ["vestuario", "Camisa azul"], ["llamado_fin", "15:30"]]));
  ok("fin del llamado 25:00 se rechaza", !P.limpiarPlan({ ...base, llamado_fin: "25:00" }).ok);
  ok("fin del llamado vacío (no null) se rechaza", !P.limpiarPlan({ ...base, llamado_fin: "" }).ok);
  ok("props que no es texto se rechaza", !P.limpiarPlan({ ...base, props: 5 }).ok);
  ok("vestuario de más de 4000 letras se rechaza", !P.limpiarPlan({ ...base, vestuario: "x".repeat(4001) }).ok);
  ok("un plan viejo sin props se rechaza sin tronar", !P.limpiarPlan({ locacion_id: null, horizontal: true, vertical: false, notas: "", talento_ids: [], bloques: bs }).ok);
  // Tope 12 (Pedro 2026-12-04: la burbuja «+N» deja tener más de 4).
  ok("12 talentos pasan", P.limpiarPlan({ ...base, talento_ids: Array.from({ length: 12 }, (_, i) => id(i + 1)) }).ok);
  ok("13 talentos se rechazan", !P.limpiarPlan({ ...base, talento_ids: Array.from({ length: 13 }, (_, i) => id(i + 1)) }).ok);
  ok("dos bloques con el mismo id se rechazan", !P.limpiarPlan({ ...base, bloques: [bs[0], bs[0]] }).ok);
  ok("un bloque con texto que no es texto se rechaza", !P.limpiarPlan({ ...base, bloques: [{ ...bs[0], accion: 5 }] }).ok);
  ok("null no truena", !P.limpiarPlan(null).ok && !P.limpiarPlan({ ...base, bloques: [null] }).ok);
  ok("un campo de más no se guarda", !("hack" in P.limpiarPlan({ ...base, bloques: [{ ...bs[0], hack: 1 }] }).plan.bloques[0]));

  eq("locación sin https se completa", P.limpiarLocacion(" Estudio  2 ", "shorturl.at/XHcty", "").maps_url, "https://shorturl.at/XHcty");
  ok("locación sin nombre se rechaza", !P.limpiarLocacion("  ", "").ok);
  ok("link que se disfraza de Google se rechaza", !P.limpiarLocacion("X", "https://google.com@malo.com/x").ok);
  ok("link con javascript se rechaza", !P.limpiarLocacion("X", "javascript:alert(1)").ok);
  const L = (maps_url, direccion) => ({ maps_url, direccion });
  eq("completar llena sólo lo que falta", JSON.stringify(P.completarLocacion(L("u1", null), L("u1", "Calle 1"))), JSON.stringify(L("u1", "Calle 1")));
  eq("no junta un link con la dirección de otro lugar", JSON.stringify(P.completarLocacion(L("u1", null), L("u2", "Calle 2"))), JSON.stringify(L("u1", null)));
  eq("ni una dirección con el link de otro", JSON.stringify(P.completarLocacion(L(null, "Calle 1"), L("u2", "Calle 2"))), JSON.stringify(L(null, "Calle 1")));
  eq("la dirección se limpia", P.limpiarLocacion("X", "", "  Calle 1,\n Col. Centro ").direccion, "Calle 1, Col. Centro");
  ok("una dirección enorme se rechaza", !P.limpiarLocacion("X", "", "a".repeat(301)).ok);
  const largo = "https://www.google.com/maps/place/";
  eq("la dirección sale del link largo", P.direccionEnLink(`${largo}Av+Ejemplo+del+R%C3%ADo+111,+Centro,+04319+Ciudad+de+M%C3%A9xico,+CDMX/@19.3,-99.1,17z/data=!3m1`), "Av Ejemplo del Río 111, Centro, 04319 Ciudad de México, CDMX");
  eq("un negocio no es una dirección", P.direccionEnLink(`${largo}Centro+de+Servicio/@19.3,-99.1`), null);
  eq("unas coordenadas no son una dirección", P.direccionEnLink("https://maps.google.com/?q=19.34,-99.18"), null);
  eq("también lee ?q=", P.direccionEnLink("https://maps.google.com/?q=Calle+Uno+5,+Centro"), "Calle Uno 5, Centro");
  eq("otro sitio no", P.direccionEnLink("https://google.com.malo.com/maps/place/Calle+1,+X/"), null);
  eq("un link mal escrito no truena", P.direccionEnLink(`${largo}%E0%A4%A,+1/`), null);
  ok("sólo se abre el link corto de Google", P.esLinkCorto("https://maps.app.goo.gl/abc") && !P.esLinkCorto("http://maps.app.goo.gl/abc") && !P.esLinkCorto("https://maps.app.goo.gl.malo.com/a") && !P.esLinkCorto("https://maps.app.goo.gl:8443/a") && !P.esLinkCorto("https://127.0.0.1/a"));

  const cuentas = [{ id: "c1", name: "DiDi", marcas: [{ id: "m1", name: "Card" }, { id: "m2", name: "Préstamos" }] }, { id: "c2", name: "Ford", marcas: [] }];
  const t = { cuenta_clientes: ["c2"], cuenta_marcas: ["m1"] };
  ok("aprobado por su marca", P.aprobadoPara(t, "c1", "m1", cuentas));
  ok("otra marca del mismo cliente no", !P.aprobadoPara(t, "c1", "m2", cuentas));
  ok("tarea sin marca: cualquiera del cliente", P.aprobadoPara(t, "c1", null, cuentas));
  ok("cliente sin marcas: por cliente", P.aprobadoPara(t, "c2", null, cuentas));
}


console.log("\n▶ F3 ajustes del cliente — reglas puras");
{
  eq("código: 16:9 → 16X9", AC.codigoDesdeEtiqueta("16:9"), "16X9");
  eq("código: 2736 x 1260 → 2736X1260 (igual que DiDi)", AC.codigoDesdeEtiqueta("2736 x 1260"), "2736X1260");
  eq("código: 15-30s → 15-30S (igual que DiDi)", AC.codigoDesdeEtiqueta("15-30s"), "15-30S");
  eq("código: 1.91:1 → 1.91X1 (igual que DiDi)", AC.codigoDesdeEtiqueta("1.91:1"), "1.91X1");
  eq("código: acentos fuera", AC.codigoDesdeEtiqueta("Niño Pequeño"), "NINOPEQUENO");
  eq("código: si choca lleva 2", AC.codigoDesdeEtiqueta("Mujer", ["MUJER"]), "MUJER2");
  eq("código: si choca dos veces lleva 3", AC.codigoDesdeEtiqueta("Mujer", ["MUJER", "MUJER2"]), "MUJER3");
  eq("código: sólo símbolos → OTRO", AC.codigoDesdeEtiqueta("★★"), "OTRO");
  ok("código: siempre cabe en la regla de la base", /^[A-Z0-9.-]+$/.test(AC.codigoDesdeEtiqueta(" -.é:/ ")));
  eq("slug: nombre normal", AC.slugDivision("Surf Ropa"), "surf-ropa");
  eq("slug: repetido lleva -2", AC.slugDivision("Real", ["real"]), "real-2");
  eq("slug: vacío → division", AC.slugDivision("!!!"), "division");
  ok("slug: cumple la regla de la base", /^[a-z0-9]+(-[a-z0-9]+)*$/.test(AC.slugDivision("  Ñandú   Ópera  Muy larga de verdad para el límite  ")));
  eq("líneas: recorta, quita vacías y repetidas", AC.lineas(" Mujer \n\nmujer\nHombre\r\n  N/A ").join("|"), "Mujer|Hombre|N/A");
  ok("prefijo: DIDI vale", AC.prefijoValido("DIDI"));
  ok("prefijo: minúsculas no", !AC.prefijoValido("didi"));
  ok("prefijo: 1 letra no", !AC.prefijoValido("Q"));
  ok("prefijo: 9 letras no", !AC.prefijoValido("QUIKSILVE"));
  ok("zona: Ciudad de México vale", AC.zonaValida("America/Mexico_City"));
  ok("zona: inventada no", !AC.zonaValida("Mars/Olympus"));
  ok("zona: todas las ofrecidas valen", AC.ZONAS.every((z) => AC.zonaValida(z.id)));
  eq("fórmula de DiDi = la de 0109", AC.FORMULA_DIDI.join(","), "naming,tamano,duracion,genero,formato,media,idea,plataforma,version,mes,firma");
  eq("ejemplo de DiDi", AC.ejemploNombre(AC.FORMULA_DIDI), "NOMBRE_9X16_15-30S_WOMAN_REAL_VIDEO_IDEAA1_FB_V1_AUG26_RN");
  eq("fórmula: quita desconocidas y repetidas", AC.limpiarFormula(["naming", "x", "mes", "naming", 3]).join(","), "naming,mes");
  eq("fórmula: no-lista → vacía", AC.limpiarFormula("naming").length, 0);
  const tabla = AC.normalizarTabla(
    { video: { "9:16": ["FB", "TT", "XX"], "7:7": ["FB"], "1:1": [] }, static: { "1:1": ["GG", "GG"] }, otra: {} },
    ["9:16", "1:1"], ["FB", "TT", "GG"],
  );
  eq("tabla: quita plataforma inexistente", tabla.video["9:16"].join(","), "FB,TT");
  ok("tabla: quita tamaño inexistente", !("7:7" in tabla.video));
  eq("tabla: tamaño sin plataformas se queda vacío", tabla.video["1:1"].length, 0);
  eq("tabla: sin repetidos", tabla.static["1:1"].join(","), "GG");
  eq("tabla: basura → vacía", JSON.stringify(AC.normalizarTabla(null, [], [])), '{"video":{},"static":{}}');
  const listo = { marcasActivas: 1, prefijo: "QS", tipos: [{ activo: true, media: "video" }], tamanos: 1, plataformas: 1, formula: ["naming"], leads: 1, divisionesActivas: 0, divisionesConEquipo: 0 };
  eq("pendientes: todo listo → nada", AC.pendientes(listo).length, 0);
  eq("pendientes: cliente vacío → 7 cosas", AC.pendientes({ marcasActivas: 0, prefijo: null, tipos: [], tamanos: 0, plataformas: 0, formula: null, leads: 0, divisionesActivas: 0, divisionesConEquipo: 0 }).length, 7);
  ok("pendientes: divisiones propias sin Real/Normal se piden desactivar (misma puerta que el brief)", AC.pendientes({ ...listo, divisionesActivas: 2, divisionesConEquipo: 0 }).some((t) => t.includes("Desactivar sus divisiones")));
  eq("pendientes: DiDi (divisiones con Real/Normal) no pide nada más", AC.pendientes({ ...listo, divisionesActivas: 2, divisionesConEquipo: 2 }).length, 0);
  ok("pendientes: tipo sin video/imagen se pide", AC.pendientes({ ...listo, tipos: [{ activo: true, media: null }] })[0].includes("video o imagen"));
  eq("pendientes: un tipo desactivado sin media no cuenta", AC.pendientes({ ...listo, tipos: [listo.tipos[0], { activo: false, media: null }] }).length, 0);
  const otros = [
    { id: "1", set: "tipo", code: "RPVIDEO", label: "RP Video", media: "video" },
    { id: "2", set: "tipo", code: "RPVIDEO", label: "RP Video", media: "video" },
    { id: "3", set: "tipo", code: "IMAGES", label: "Images", media: "static" },
    { id: "4", set: "tipo", code: "VIDEO", label: "Vídeo", media: "video" },
    { id: "5", set: "plataforma", code: "FB", label: "FB · Facebook", media: null },
  ];
  const propios = [{ set: "tipo", code: "VIDEO2", label: "video" }, { set: "plataforma", code: "FB", label: "Facebook" }];
  eq("sugerencias: sin repetidos entre clientes", AC.sugerenciasPara([], otros, "tipo").map((x) => x.code).join(","), "RPVIDEO,IMAGES,VIDEO");
  eq("sugerencias: fuera lo que ya tiene por texto (sin acentos)", AC.sugerenciasPara(propios, otros, "tipo").map((x) => x.code).join(","), "RPVIDEO,IMAGES");
  eq("sugerencias: fuera lo que ya tiene por código", AC.sugerenciasPara(propios, otros, "plataforma").length, 0);
  eq("sugerencias: sólo de esa lista", AC.sugerenciasPara([], otros, "tamano").length, 0);
  eq("sugerencias: conservan video/imagen", AC.sugerenciasPara([], otros, "tipo")[1].media, "static");
  ok("código de plataforma: FB vale", AC.codigoPlataformaValido("FB"));
  ok("código de plataforma: FACEBOOKX no (más de 6)", !AC.codigoPlataformaValido("FACEBOOKX"));
  ok("código de plataforma: vacío no", !AC.codigoPlataformaValido(""));
  ok("pendientes: fórmula vacía se pide", AC.pendientes({ ...listo, formula: [] }).some((t) => t.includes("fórmula")));
}

// ── Admin Jr (0113): ve todo, no cambia nada ──
console.log("\n▶ Admin Jr: el candado de sólo lectura");
{
  const { esEscritura, crearFetchConCandado, crearEsSoloLectura, RPC_LECTURA, MSG_SOLO_LECTURA } = await import("../src/lib/solo-lectura-reglas.ts");
  const { esRolGlobal, ROLES_ASIGNABLES } = await import("../src/lib/equipo.ts");
  const { esDeProduccion, veTableroProduccion, puedeSerLeadProduccion } = await import("../src/lib/produccion.ts");
  const B = "https://x.supabase.co";
  ok("leer una tabla pasa", !esEscritura(`${B}/rest/v1/ideas?select=id`, "GET"));
  ok("HEAD pasa", !esEscritura(`${B}/rest/v1/ideas`, "HEAD"));
  ok("insertar se cierra", esEscritura(`${B}/rest/v1/ideas`, "POST"));
  ok("editar se cierra", esEscritura(`${B}/rest/v1/ideas?id=eq.1`, "PATCH"));
  ok("borrar se cierra", esEscritura(`${B}/rest/v1/ideas?id=eq.1`, "DELETE"));
  ok("upsert (PUT) se cierra", esEscritura(`${B}/rest/v1/ideas`, "put"));
  ok("RPC que escribe se cierra", esEscritura(`${B}/rest/v1/rpc/rpc_move_task`, "POST"));
  ok("RPC que sólo lee pasa", !esEscritura(`${B}/rest/v1/rpc/reglas_para_tarea`, "POST"));
  ok("RPC con nombre parecido no se cuela", esEscritura(`${B}/rest/v1/rpc/reglas_para_tarea_x`, "POST"));
  ok("firmar liga para ver pasa", !esEscritura(`${B}/storage/v1/object/sign/greenlight-referencias/a.png`, "POST"));
  ok("firmar varias ligas pasa", !esEscritura(`${B}/storage/v1/object/sign/greenlight-referencias`, "POST"));
  ok("listar archivos pasa", !esEscritura(`${B}/storage/v1/object/list/greenlight-kb`, "POST"));
  ok("firmar con PUT/DELETE no se cuela", esEscritura(`${B}/storage/v1/object/sign/greenlight-kb/a`, "DELETE"));
  ok("bucket que se llamara «sign» no se cuela", esEscritura(`${B}/storage/v1/object/sign/a.png`, "POST"));
  ok("firmar liga para SUBIR se cierra", esEscritura(`${B}/storage/v1/object/upload/sign/greenlight-referencias/a.png`, "POST"));
  ok("subir archivo se cierra", esEscritura(`${B}/storage/v1/object/greenlight-referencias/a.png`, "POST"));
  ok("crear cuenta (auth admin) se cierra", esEscritura(`${B}/auth/v1/admin/users`, "POST"));
  ok("URL ilegible cuenta como escritura", esEscritura("no-es-url", "POST"));

  // El candado entero (no sólo la regla): con un fetch falso que anota si llegó a la red.
  {
    let llamadas = 0;
    const red = async () => { llamadas++; return new Response("[]", { status: 200 }); };
    const siempre = async () => true, nunca = async () => false, truena = async () => { throw new Error("sin request"); };
    const jr = crearFetchConCandado(siempre, red);
    const r = await jr(`${B}/rest/v1/ideas`, { method: "POST", body: "{}" });
    eq("Admin Jr: escritura → 403", r.status, 403);
    eq("Admin Jr: el mensaje llega a la acción", (await r.json()).message, MSG_SOLO_LECTURA);
    eq("Admin Jr: la escritura nunca llega a la base", llamadas, 0);
    eq("Admin Jr: leer sí llega", (await jr(`${B}/rest/v1/ideas?select=id`)).status, 200);
    eq("Admin Jr: leer con un Request (sin init) sí llega", (await jr(new Request(`${B}/rest/v1/ideas`))).status, 200);
    eq("Admin Jr: escribir con un Request también se cierra", (await jr(new Request(`${B}/rest/v1/ideas`, { method: "PATCH" }))).status, 403);
    let preguntas = 0;
    const normal = crearFetchConCandado(async () => { preguntas++; return false; }, red);
    eq("otra persona: escritura pasa", (await normal(`${B}/rest/v1/ideas`, { method: "POST" })).status, 200);
    await normal(`${B}/rest/v1/ideas`);
    eq("leer no pregunta quién eres (sin costo extra)", preguntas, 1);
    ok("sólo la marca del proxy basta", await crearEsSoloLectura(siempre, nunca)());
    ok("sólo la identidad basta (p. ej. ruta pública sin marca)", await crearEsSoloLectura(nunca, siempre)());
    ok("si la marca truena, manda la identidad", await crearEsSoloLectura(truena, siempre)());
    ok("ninguna → no es Admin Jr", !(await crearEsSoloLectura(nunca, nunca)()));
    ok("las dos truenan (script sin request) → no es Admin Jr", !(await crearEsSoloLectura(truena, truena)()));
  }

  // Cada RPC que la app llama: si en su última definición es `stable` debe estar en la lista de
  // lectura (si no, Admin Jr no la puede leer); si escribe, NO debe estar (sería un hueco).
  {
    const { readdirSync: rd, readFileSync: rf } = await import("node:fs");
    const migs = rd("supabase/migrations").filter((f) => f.endsWith(".sql")).sort().map((f) => rf(`supabase/migrations/${f}`, "utf8"));
    const definicion = (n) => {
      let ultima = null;
      const re = new RegExp(`create\\s+(?:or\\s+replace\\s+)?function\\s+produccion\\.${n}\\s*\\(([\\s\\S]*?)\\$\\$`, "gi");
      for (const sql of migs) for (const m of sql.matchAll(re)) ultima = m[1];
      return ultima;
    };
    const llamadas = new Set();
    const { execSync } = await import("node:child_process");
    for (const linea of execSync(`grep -rhoE '\\.rpc\\("[a-z0-9_]+"' src`, { encoding: "utf8" }).split("\n").filter(Boolean)) {
      llamadas.add(linea.replace(/^\.rpc\("/, "").replace(/"$/, ""));
    }
    for (const n of RPC_LECTURA) llamadas.add(n);
    const mal = [];
    for (const n of llamadas) {
      const d = definicion(n);
      if (d == null) continue; // sin definición en produccion (p. ej. una RPC ajena): no se juzga
      const lee = /\b(stable|immutable)\b/i.test(d);
      if (lee !== RPC_LECTURA.has(n)) mal.push(`${n}${lee ? " (stable, falta en la lista)" : " (escribe, sobra en la lista)"}`);
    }
    eq("RPC: la lista de lectura coincide con las funciones stable", mal.join(", "), "");
    ok("RPC: se revisaron varias", llamadas.size > 30);
  }

  ok("admin_jr se puede asignar en Equipo", ROLES_ASIGNABLES.includes("admin_jr"));
  ok("admin_jr es global (sin track)", esRolGlobal("admin_jr"));
  ok("lead no es global", !esRolGlobal("lead"));
  ok("admin_jr no cuenta como rama Producción", !esDeProduccion({ role: "admin_jr", rama: "produccion" }));
  ok("admin_jr ve el tablero de Producción", veTableroProduccion({ role: "admin_jr", rama: null }));
  ok("admin_jr nunca lleva una tarea de Producción", !puedeSerLeadProduccion({ role: "admin_jr", rama: null }));
  ok("admin_jr nunca es lead de Creativo", !puedeSerLead({ role: "admin_jr", track: null, tracks: null, rama: null }, "real"));
  eq("ramaDe: admin_jr sin rama", ramaDe({ role: "admin_jr", rama: "diseno" }), null);

  // Un solo lugar crea clientes de Anthropic (con candado) y uno solo usa la base sin candado.
  const { readdirSync, readFileSync, statSync } = await import("node:fs");
  const { join } = await import("node:path");
  const archivos = [];
  const recorrer = (d) => {
    for (const n of readdirSync(d)) {
      const p = join(d, n);
      if (statSync(p).isDirectory()) recorrer(p);
      else if (/\.(ts|tsx)$/.test(n)) archivos.push(p);
    }
  };
  recorrer("src");
  const con = (re) => archivos.filter((p) => re.test(readFileSync(p, "utf8"))).map((p) => p.replace(/\\/g, "/"));
  eq("sólo lib/ia.ts hace new Anthropic(", con(/new Anthropic\(/).join(","), "src/lib/ia.ts");
  eq(
    "sólo el alta del login usa la base sin candado",
    con(/supabaseAdminSinCandado\(/).sort().join(","),
    "src/lib/auth/provision.ts,src/lib/supabase-admin.ts",
  );
  eq("sólo proveedor.ts llama a Gemini (con candado)", con(/generativelanguage\.googleapis\.com/).join(","), "src/lib/prisma/formatos/proveedor.ts");
  eq("sólo email.ts crea el envío de correo (con candado)", con(/createTransport\(/).join(","), "src/lib/email.ts");
  eq("sólo slack-api.ts llama a Slack (con candado)", con(/slack\.com\/api\//).join(","), "src/lib/slack-api.ts");
}

// ── Arreglos de la prueba del brief falso de Quiksilver (Pedro 2026-12-10) ──
{
  const B = await import("../src/lib/bundle.ts");
  const IC = await import("../src/lib/intake-crear.ts");
  // Orden por número: A1, A2 … A10 (antes A1, A10, A11 … A2).
  const T = (id, code) => ({ id, code });
  const codigos = ["A10", "A2", "A1", "A17", null, "B1", "A9"].map((c, i) => T(`t${i}`, c));
  eq("A1, A2, A9, A10, A17, B1, sin código al final",
    [...codigos].sort(B.compararBundle).map((t) => t.code ?? "∅").join(","), "A1,A2,A9,A10,A17,B1,∅");
  // Paquetes: primero por fecha de entrega, sin fecha al final, luego por nombre.
  const P = (id, nombre, fechaEntrega = null) => ({ id, nombre, fechaEntrega });
  const paqs = [P("p1", "Zeta", "2027-01-20"), P("p2", "Alfa"), P("p3", "Beta", "2027-01-05"), P("p4", "Gama", "2027-01-20")];
  eq("paquetes por fecha de entrega y luego nombre",
    [...paqs].sort(B.compararPaquetes).map((p) => p.nombre).join(","), "Beta,Gama,Zeta,Alfa");
  const tareas = [
    { id: "x1", code: "A2", paquete_id: "p2" }, { id: "x2", code: "A10", paquete_id: "p3" },
    { id: "x3", code: "A1", paquete_id: "p3" }, { id: "x4", code: "A3", paquete_id: null },
  ].sort(B.compararBundle);
  eq("el card: paquete con fecha primero, dentro A1 antes que A10, sin paquete al final",
    B.ordenDeTarjeta(tareas, paqs).map((t) => t.code).join(","), "A1,A10,A2,A3");

  // El lead del brief: el primero con rol Lead; si no hay, el primer admin/master; si no, nadie.
  const rango = new Map([["L1", 1], ["L2", 1], ["M", 2]]);
  eq("gana el primer Lead aunque el master vaya antes", IC.elegirLead(["E", "M", "L2", "L1"], rango), "L2");
  eq("sin Lead, el admin/master", IC.elegirLead(["E", "M"], rango), "M");
  eq("sólo especialistas: sin lead", IC.elegirLead(["E"], rango), null);
  eq("sin mapa: sin lead (payload viejo)", IC.elegirLead(["L1"], undefined), null);

  // La vista previa usa el CÓDIGO de la lista (ILLUS), igual que lo que guarda el servidor.
  const listas = [{ set: "formato", code: "ILLUS", label: "Ilustración", divisionId: null }];
  const ac = IC.aCodigoCon(IC.vocabDelBrief(listas, "", "normal"), "normal");
  const FQS = ["naming", "tamano", "duracion", "formato", "media", "plataforma", "mes", "firma"];
  const t = draft({ naming: "WETSUIT", tipoAsset: ["Normal Video"], formato: ["Ilustración"], tamano: ["9:16"], plataforma: ["TT"], duracion: ["15-30s"] });
  const sinReglas = { porMarca: {}, base: null, conRegla: [] };
  eq("vista previa con el código ILLUS", IC.nombresDeTarjeta(t, "JAN27", sinReglas, FQS, ac).join(","), "WETSUIT_9X16_15-30S_ILLUS_VIDEO_TT_JAN27_RN");
  eq("sin el traductor sigue la etiqueta (lo de antes)", IC.nombresDeTarjeta(t, "JAN27", sinReglas, FQS).join(","), "WETSUIT_9X16_15-30S_ILUSTRACIN_VIDEO_TT_JAN27_RN");
  eq("una etiqueta que no está en la lista se queda como vino (igual que el servidor)", ac("formato", "Otro raro"), "Otro raro");
}

// H.Ü.E por cliente (2026-12-10): DiDi conserva su texto letra por letra; otro cliente no
// hereda CASHBACK/MSI/CAT/crédito/m.n./Notion y escribe para SU marca.
{
  const H = await import("../src/lib/hue-cliente.ts");
  const didi = { esDidi: true, cliente: "DiDi", marca: "DiDi Card" };
  const qs = { esDidi: false, cliente: "Quiksilver", marca: "Quiksilver" };
  const g = H.textosWriter(didi, "guion");
  // El texto de DiDi, tal como estaba en hue-writer.ts antes del cambio.
  const VIEJO =
    "Eres H.Ü.E, el escritor creativo de la agencia Rünna para anuncios de DiDi. Tu trabajo: |" +
    "montos, porcentajes, plazos ni términos legales/de marca (p. ej. \"6% de CASHBACK\", \"sin anualidad\", \"MSI\"): esos van EXACTOS.\n|" +
    "- NEGRITA obligatoria: encierra en `**…**` cada NOMBRE DE MARCA (DiDi, DiDi Card, DiDi Préstamos, DiDi Finanzas) y cada SELLING POINT / beneficio clave (línea de crédito, CASHBACK*, sin anualidad, MSI, aprobación en minutos, etc.) DENTRO del copy y del diálogo. Ej.: `con tu **DiDi Card** obtienes **hasta 6% de CASHBACK***`. Es negrita de énfasis (markdown `**`), no toques su texto.\n|" +
    "- NO escribas el texto legal ni el CAT: el legal se adjunta aparte desde la biblioteca. Sólo, si una regla lo pide (p. ej. CASHBACK/MSI → `*Aplican`), deja el asterisco `*` donde corresponda en el copy.\n|" +
    "- RESPETA las reglas de marca que te paso (CTA por plataforma, timeframes por marca, conteo de beneficios por duración, asterisco de CASHBACK/MSI).\n|" +
    "- Toda cifra en pesos va con $ y m.n. (ej. \"$4,000 m.n.\"), nunca sólo \"$4,000\" ni \"pesos\".\n- CIFRAS VIGENTES: los documentos cuyo título empieza con \"Notion ·\" son la fuente de verdad de HOY (selling points, límites de crédito, porcentajes, tasas, tiempos). Si otro documento o un guión ganador trae una cifra distinta, es VIEJA: usa la de Notion (o la del brief de esta tarea).\n|" +
    "servicio (\"DiDi Card\" o \"DiDi Préstamos\").\n";
  eq("DiDi: el texto del writer no cambia ni una letra",
    [g.rol, "montos, porcentajes, plazos ni términos legales/de marca" + g.ejemplosFijos + ": esos van EXACTOS.\n", g.negrita, g.legal, g.respeta, g.pesosYNotion, g.primerPlano].join("|"), VIEJO);
  eq("DiDi copy: sin la línea del primer plano (es sólo de guión)", H.textosWriter(didi, "copy").primerPlano, "");
  const PROHIBIDO = /DiDi|CASHBACK|\bMSI\b|cr[eé]dito|m\.n\.|Notion|anualidad|\bCAT\b/;
  for (const modo of ["guion", "copy"]) {
    const q = Object.values(H.textosWriter(qs, modo)).join("");
    ok(`Quiksilver ${modo}: nada de las reglas de DiDi`, !PROHIBIDO.test(q));
    ok(`Quiksilver ${modo}: escribe para Quiksilver`, q.includes("anuncios de Quiksilver"));
  }
  ok("Quiksilver: la negrita pone su marca de ejemplo", H.textosWriter(qs, "guion").negrita.includes("**Quiksilver**"));
  ok("Quiksilver: el primer plano nombra su marca", H.textosWriter(qs, "guion").primerPlano.includes("\"Quiksilver\""));
  ok("cliente sin nombre: no deja huecos ni «null»",
    !/null|undefined|\(\s*\)/.test(Object.values(H.textosWriter({ esDidi: false, cliente: null, marca: null }, "guion")).join("")));
  const o = H.textosOrtografia(qs);
  ok("ortografía Quiksilver: sin reglas de DiDi", !PROHIBIDO.test(o.marcas + o.legal + o.ejemploCuenta));
  ok("ortografía Quiksilver: respeta el nombre de su marca", o.marcas.includes("(Quiksilver)"));
  ok("ortografía DiDi: conserva sus 3 reglas legales", (H.textosOrtografia(didi).legal.match(/\n  · /g) ?? []).length === 3);
}

// Clientes en pantallas mezcladas (Pedro 2026-12-10): logo + nombre, pestañas sólo con 2+.
{
  const I = await import("../src/lib/identidad-cliente.ts");
  eq("logo: el del cliente gana", I.logoDeCliente("c.png", ["m.png"]), "c.png");
  eq("logo: sin el del cliente, el de su única marca (como el portal)", I.logoDeCliente(null, [null, "m.png"]), "m.png");
  eq("logo: con 2 marcas con logo (DiDi) y sin el del cliente, ninguno", I.logoDeCliente("", ["a.png", "b.png"]), null);
  eq("logo: espacios cuentan como vacío", I.logoDeCliente("  ", ["  "]), null);
  eq("inicial", I.inicialDe(" quiksilver"), "Q");
  const ids = new Map([
    ["didi", { slug: "didi", name: "DiDi", color: "#ff6b1a", logoUrl: null }],
    ["quiksilver", { slug: "quiksilver", name: "Quiksilver", color: "#444444", logoUrl: "q.png" }],
  ]);
  const tareas = [{ s: "quiksilver" }, { s: "didi" }, { s: "quiksilver" }, { s: null }];
  const cs = I.clientesDe(tareas, (t) => t.s, ids);
  eq("clientes distintos, en orden alfabético, sin el vacío", cs.map((c) => c.slug).join(","), "didi,quiksilver");
  eq("un slug sin identidad no truena: queda con su slug y el color por defecto",
    I.clientesDe([{ s: "nuevo" }], (t) => t.s, ids)[0].color, I.COLOR_CLIENTE_DEFAULT);
  eq("pestaña elegida válida", I.clienteElegido("didi", cs), "didi");
  eq("pestaña de un cliente que no está = Todos", I.clienteElegido("otro", cs), null);
  eq("con un solo cliente no hay pestañas: el filtro no aplica", I.clienteElegido("didi", cs.slice(0, 1)), null);
}

console.log("\n▶ Exportar Pool de Talentos a Excel (lib/talentos-excel)");
{
  const X = await import("../src/lib/talentos-excel.ts");
  const { unzipSync, strFromU8 } = await import("fflate");

  eq("columna 0 = A", X.letraColumna(0), "A");
  eq("columna 25 = Z", X.letraColumna(25), "Z");
  eq("columna 26 = AA", X.letraColumna(26), "AA");
  eq("columna 701 = ZZ", X.letraColumna(701), "ZZ");
  eq("columna 702 = AAA", X.letraColumna(702), "AAA");
  eq("fecha de Excel: 1/1/2024 = 45292", X.serialExcel("2024-01-01"), 45292);
  eq("fecha de Excel: 1/3/1900 = 61", X.serialExcel("1900-03-01"), 61);
  eq("fecha que no existe = null", X.serialExcel("2026-02-31"), null);
  eq("fecha mal escrita = null", X.serialExcel("11/12/2026"), null);
  eq("fecha antes del 1/3/1900 = null (Excel la corre un día)", X.serialExcel("1900-01-15"), null);
  eq("liga normal", X.ligaValida("https://youtu.be/x"), "https://youtu.be/x");
  eq("liga con espacios se codifica", X.ligaValida("https://a.com/mi video"), "https://a.com/mi%20video");
  eq("liga con acentos en el dominio se codifica", X.ligaValida("https://café.com/"), "https://xn--caf-dma.com/");
  eq("sin http no es liga", X.ligaValida("youtu.be/x"), null);
  eq("javascript: no es liga", X.ligaValida("javascript:alert(1)"), null);
  eq("liga rota no es liga", X.ligaValida("https://"), null);
  eq("liga de más de 2000 letras no es liga", X.ligaValida(`https://a.com/${"x".repeat(2000)}`), null);
  eq("xml escapa & < > \" '", X.xml(`a&b<c>d"e'f`), "a&amp;b&lt;c&gt;d&quot;e&apos;f");
  eq("xml quita caracteres de control", X.xml("a\u0001b\u0008c\td"), "abc\td");
  eq("nombre del archivo lleva la fecha", X.nombreArchivoTalentos("2026-12-11"), "pool-de-talentos_2026-12-11.xlsx");

  const cuentas = [{ id: "c1", name: "DiDi", marcas: [{ id: "m1", name: "Card" }, { id: "m2", name: "Préstamos" }] }];
  const base = {
    id: "t", nombres: "Ana", apellidos: null, fecha_nacimiento: null, genero: null, demo_reel_url: null, telefono: null,
    tipos: [], cuenta_clientes: [], cuenta_marcas: [], disponibilidad: "si", no_disponible_hasta: null, foto_path: null, foto_url: null,
  };
  const hoy = "2026-12-11";
  const [completa] = X.filasTalentos([{
    ...base, apellidos: "Quintanilla", fecha_nacimiento: "1990-12-12", genero: "mujer", demo_reel_url: "https://youtu.be/x",
    telefono: "+52 722 322 3985", tipos: ["ugc", "inhouse"], cuenta_marcas: ["m2", "m1"], disponibilidad: "no", no_disponible_hasta: "2027-01-15",
  }], cuentas, hoy);
  eq("tantas celdas como columnas", completa.length, X.COLUMNAS_TALENTOS.length);
  eq("la columna Foto va vacía (la foto se dibuja encima)", completa[0], null);
  eq("fecha de nacimiento como fecha", completa[3]?.fecha, "1990-12-12");
  eq("edad cumplida (cumple mañana)", completa[4], 35);
  eq("género con su nombre", completa[5], "Mujer");
  eq("demo como liga", completa[6]?.link, "https://youtu.be/x");
  eq("teléfono como texto", completa[7], "+52 722 322 3985");
  eq("categoría como en la pantalla", completa[8], "UGC, INHOUSE");
  eq("aliados con nombre, en el orden de las cuentas", completa[9], "Card, Préstamos");
  eq("no disponible con fecha futura", completa[10], "No disponible");
  eq("…y su fecha", completa[11]?.fecha, "2027-01-15");
  const [vencida] = X.filasTalentos([{ ...base, disponibilidad: "no", no_disponible_hasta: "2026-12-01" }], cuentas, hoy);
  eq("«No» con fecha pasada vuelve a Disponible", vencida[10], "Disponible");
  eq("…y la fecha vieja no sale", vencida[11], null);
  const [vacia] = X.filasTalentos([{ ...base, disponibilidad: "congelado" }], cuentas, hoy);
  eq("congelado", vacia[10], "Congelado");
  eq("sin datos: celdas vacías, nunca «null»", vacia.filter((c) => c === null).length, 10);

  const filas = [
    ["", "=1+1", "+52 1", { fecha: "2024-01-01" }, 34, { link: "https://a.com/?x=1&y=2" }, { link: "javascript:alert(1)" }, null],
    [null, "Ana & <Bea>", null, { fecha: "no-es-fecha" }, Number.NaN, null, null, null],
  ];
  const cols = filas[0].map((_, i) => ({ titulo: `C${i}`, ancho: 10 }));
  const sinFotos = unzipSync(X.hacerXlsx("Pool de Talentos", cols, filas));
  const hoja = strFromU8(sinFotos["xl/worksheets/sheet1.xml"]);
  ok("las partes de un .xlsx", ["[Content_Types].xml", "_rels/.rels", "xl/workbook.xml", "xl/_rels/workbook.xml.rels", "xl/styles.xml"].every((k) => sinFotos[k]));
  ok("nunca una fórmula: «=1+1» queda como texto", hoja.includes("<t xml:space=\"preserve\">=1+1</t>") && !hoja.includes("<f>"));
  ok("«+52 1» queda como texto", hoja.includes(">+52 1</t>"));
  ok("texto que empieza con = lleva el estilo protegido (sigue texto aunque lo editen)", hoja.includes('<c r="B2" t="inlineStr" s="4">'));
  ok("texto que empieza con + también", hoja.includes('<c r="C2" t="inlineStr" s="4">'));
  ok("texto normal sin estilo", hoja.includes('<c r="B3" t="inlineStr"><is>'));
  ok("el estilo protegido existe en styles.xml", strFromU8(sinFotos["xl/styles.xml"]).includes('cellXfs count="5"') && strFromU8(sinFotos["xl/styles.xml"]).includes('quotePrefix="1"'));
  ok("fecha guardada como fecha con formato dd/mm/aaaa", hoja.includes('<c r="D2" s="2"><v>45292</v></c>'));
  ok("número como número", hoja.includes('<c r="E2"><v>34</v></c>'));
  ok("texto escapado", hoja.includes("Ana &amp; &lt;Bea&gt;"));
  ok("una fecha inválida queda como texto", hoja.includes(">no-es-fecha</t>"));
  ok("NaN no se escribe", !hoja.includes("NaN"));
  ok("celda vacía no se escribe", !hoja.includes('r="H2"'));
  ok("encabezado fijo y con filtro", hoja.includes('state="frozen"') && hoja.includes('<autoFilter ref="A1:H3"/>'));
  const relsHoja = strFromU8(sinFotos["xl/worksheets/_rels/sheet1.xml.rels"]);
  ok("la liga https abre, con & escapado", relsHoja.includes('Target="https://a.com/?x=1&amp;y=2" TargetMode="External"'));
  ok("javascript: no se vuelve liga", !relsHoja.includes("javascript") && (hoja.match(/<hyperlink /g) ?? []).length === 1);
  ok("sin fotos no hay dibujo", !sinFotos["xl/drawings/drawing1.xml"] && !strFromU8(sinFotos["[Content_Types].xml"]).includes("drawing") && !hoja.includes("<drawing"));
  ok("sin fotos las filas no se hacen altas", !hoja.includes("customHeight"));

  const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xd9]);
  const conFotos = unzipSync(X.hacerXlsx("Pool: de/Talentos's", cols, filas, [{ fila: 1, jpeg, nombre: "Ana & Bea" }]));
  const dibujo = strFromU8(conFotos["xl/drawings/drawing1.xml"]);
  ok("la foto viaja tal cual", conFotos["xl/media/image1.jpeg"]?.length === 4);
  ok("la foto va en la fila del talento (fila 3 de la hoja = índice 2)", dibujo.includes("<xdr:row>2</xdr:row>"));
  ok("la foto con su nombre escapado", dibujo.includes('descr="Ana &amp; Bea"'));
  ok("con fotos las filas son altas", strFromU8(conFotos["xl/worksheets/sheet1.xml"]).includes('ht="48" customHeight="1"'));
  ok("dibujo declarado", strFromU8(conFotos["[Content_Types].xml"]).includes("/xl/drawings/drawing1.xml"));
  const libro = strFromU8(conFotos["xl/workbook.xml"]);
  ok("nombre de hoja sin : ni /", libro.includes('name="Pool  de Talentos&apos;s"'));
  ok("el filtro nombra la hoja con su apóstrofo doble", libro.includes("'Pool  de Talentos&apos;&apos;s'!$A$1:$H$3"));
}

// ── Fechas clave (0118, Pedro 2026-12-11) ──
{
  const F = await import("../src/lib/fechas-clave.ts");
  const R = "11111111-1111-4111-8111-111111111111", N = "22222222-2222-4222-8222-222222222222";
  const divs = [{ id: R, nombre: "Real", activa: true, legacy_track: "real" }, { id: N, nombre: "Normal", activa: true, legacy_track: "normal" }, { id: "x", nombre: "Vieja", activa: false, legacy_track: null }];
  const flujos = F.flujosDe(divs);
  ok("flujos = divisiones activas en orden", flujos.length === 2 && flujos[0].nombre === "Real" && flujos[1].id === N);
  ok("sin divisiones hay un solo flujo (null)", F.flujosDe([]).length === 1 && F.flujosDe([])[0].id === null);
  ok("título de flujo", F.tituloFlujo(flujos[0]) === "Flujo Real" && F.tituloFlujo({ id: null, nombre: "" }) === "Fechas");
  ok("fecha válida", F.fechaClaveValida("2026-12-18"));
  ok("31 de febrero no", !F.fechaClaveValida("2026-02-31"));
  ok("año a medio teclear no", !F.fechaClaveValida("0002-12-18"));
  ok("2101 no", !F.fechaClaveValida("2101-01-01"));
  const fila = (div, o = {}) => ({ ...F.VACIAS, divisionId: div, aMano: false, ...o });
  // Dos paquetes: coinciden en guiones Real; difieren en masters Real; uno sin fila Normal.
  const porPaquete = [
    [fila(R, { guiones: "2026-12-15", masters: "2026-12-20" }), fila(N, { hub: "2026-12-30" })],
    [fila(R, { guiones: "2026-12-15", masters: "2026-12-22" })],
  ];
  const ini = F.valoresIniciales(flujos, porPaquete);
  ok("fecha común se enseña", ini[R].guiones.v === "2026-12-15" && !ini[R].guiones.varia);
  ok("fechas distintas = varía", ini[R].masters.varia && ini[R].masters.v === "");
  ok("un paquete sin fila cuenta como vacío (varía)", ini[N].hub.varia);
  ok("vacía en todos = vacía, no varía", ini[R].hub.v === "" && !ini[R].hub.varia);
  // Sin tocar nada: se manda todo lo que no varía; lo que varía se queda como está.
  const g0 = F.filasParaGuardar(flujos, ini, new Set());
  ok("guardar sin tocar no manda lo que varía", g0.ok && !("masters" in g0.filas[0].campos) && g0.filas[0].campos.guiones === "2026-12-15");
  ok("vacío se manda como null (quitar)", g0.ok && g0.filas[0].campos.hub === null);
  ok("flujo con todo variando y sin tocar: se manda lo demás", g0.ok && g0.filas[1].division_id === N && !("hub" in g0.filas[1].campos));
  // Tocar la que varía: ahora sí se manda.
  const ini2 = structuredClone(ini);
  ini2[R].masters.v = "2026-12-21";
  const g1 = F.filasParaGuardar(flujos, ini2, new Set([F.claveTocado(R, "masters")]));
  ok("lo que varía y se tocó se manda", g1.ok && g1.filas[0].campos.masters === "2026-12-21");
  const ini3 = structuredClone(ini);
  ini3[N].guiones.v = "0002-01-01";
  const g2 = F.filasParaGuardar(flujos, ini3, new Set());
  ok("fecha mala = error con su nombre y flujo", !g2.ok && g2.error.includes("Entrega de guiones") && g2.error.includes("Flujo Normal"));
  // limpiarFilas: lo que llega del navegador
  ok("limpiarFilas acepta lo bueno", F.limpiarFilas([{ division_id: R, campos: { guiones: "2026-12-15", hub: null } }])?.[0].campos.hub === null);
  ok("limpiarFilas: sin división (cliente sin divisiones)", F.limpiarFilas([{ division_id: null, campos: {} }])?.length === 1);
  ok("limpiarFilas rechaza fecha mala", F.limpiarFilas([{ division_id: R, campos: { guiones: "mañana" } }]) === null);
  ok("limpiarFilas rechaza división que no es uuid", F.limpiarFilas([{ division_id: "real", campos: {} }]) === null);
  ok("limpiarFilas rechaza no-lista y más de 20", F.limpiarFilas({}) === null && F.limpiarFilas(Array(21).fill({ division_id: null, campos: {} })) === null);
  ok("limpiarFilas ignora llaves de más", !("drop" in (F.limpiarFilas([{ division_id: R, campos: { drop: "x", hub: "2026-12-30" } }])?.[0].campos ?? {})));
  ok("paquetes a mano", F.paquetesAMano([[fila(R, { aMano: true })], [fila(R)], []]) === 1);
  ok("tiene fechas clave", F.tieneFechasClave([fila(R, { guiones: "2026-12-15" })]) && !F.tieneFechasClave([fila(R)]) && !F.tieneFechasClave([]));
  const dos = [fila(R, { hub: "2027-01-10" }), fila(N, { hub: "2027-01-03" })];
  ok("Hub de paquete mixto = el más tardío", F.hubDelPaquete(dos, [R, N, N]) === "2027-01-10");
  ok("Hub de paquete sólo Normal = el de Normal", F.hubDelPaquete(dos, [N]) === "2027-01-03");
  ok("Hub sólo en Real y paquete sólo Normal → sin Hub (la Fecha sigue a mano)", F.hubDelPaquete([fila(R, { hub: "2027-01-10" })], [N]) === null);
  ok("sin tareas vivas → sin Hub", F.hubDelPaquete(dos, []) === null);
  ok("cliente sin divisiones (null)", F.hubDelPaquete([fila(null, { hub: "2027-03-01" })], [null]) === "2027-03-01");
  // Dónde se ven (opción 1): etapa abierta, cuenta regresiva, qué enseña cada tablero.
  const T = (status, track = "normal", o = {}) => ({ status, track, namingKind: "normal", produccionEtapa: null, ...o });
  ok("guiones abiertos en Por hacer y En progreso", F.etapaAbierta("guiones", T("todo")) && F.etapaAbierta("guiones", T("in_progress")));
  ok("guiones cerrados desde En revisión", !F.etapaAbierta("guiones", T("under_review")) && !F.etapaAbierta("guiones", T("in_corrections")) && !F.etapaAbierta("guiones", T("delivered")));
  ok("handover Normal abierto hasta Greenlit", F.etapaAbierta("handover", T("completed")) && !F.etapaAbierta("handover", T("delivered")));
  ok("handover de video Real abierto tras Greenlit, hasta Enviar a diseño", F.etapaAbierta("handover", T("delivered", "real")) && !F.etapaAbierta("handover", T("delivered", "real", { produccionEtapa: "handover" })));
  ok("handover de imagen Real se cierra con Greenlit (no pasa por Producción)", !F.etapaAbierta("handover", T("delivered", "real", { namingKind: "static" })));
  // Paso 5 (0119): Masters/Adaptaciones/Hub se cierran con las columnas del Tablero de Diseño.
  ok("Masters/Adaptaciones/Hub abiertas antes de Diseño", F.etapaAbierta("masters", T("completed")) && F.etapaAbierta("hub", T("in_corrections")));
  ok("…siguen abiertas en Greenlit y Con Cliente (antes se cerraban ahí)", F.etapaAbierta("masters", T("delivered")) && F.etapaAbierta("adaptaciones", T("published")));
  ok("Masters abierta en Masters in progress", F.etapaAbierta("masters", T("delivered", "normal", { disenoEtapa: "masters" })));
  ok("Masters cerrada en Greenlit for adaptations; Adaptaciones abierta", !F.etapaAbierta("masters", T("delivered", "normal", { disenoEtapa: "adaptaciones" })) && F.etapaAbierta("adaptaciones", T("delivered", "normal", { disenoEtapa: "adaptaciones" })));
  ok("todo cerrado en Ready for Hub", ["masters", "adaptaciones", "hub"].every((c) => !F.etapaAbierta(c, T("delivered", "normal", { disenoEtapa: "hub" }))));
  const filaT = { ...F.VACIAS, guiones: "2026-12-15", handover: "2026-12-20", hub: "2027-01-10" };
  const ft = F.fechasDeTarea(filaT, T("under_review"));
  ok("fechasDeTarea: sólo las puestas, en orden", ft.map((f) => f.campo).join() === "guiones,handover,hub");
  ok("…con la etapa de guiones cerrada", ft[0].pendiente === false && ft[1].pendiente === true);
  ok("sin fila no hay fechas", F.fechasDeTarea(null, T("todo")).length === 0);
  ok("próxima = la primera abierta", F.proximaFecha(ft)?.campo === "handover");
  ok("próxima acotada a campos del tablero", F.proximaFecha(ft, ["guiones"]) === null && F.proximaFecha(ft, ["hub"])?.campo === "hub");
  ok("Creativo Normal: guiones y handover", F.camposDelTablero("creativo", "normal").join() === "guiones,handover");
  ok("Creativo Real: sólo guiones", F.camposDelTablero("creativo", "real").join() === "guiones");
  ok("Producción: los dos handovers (cada tarea tiene uno)", F.camposDelTablero("produccion", "real").join() === "handover,handover_inhouse");
  ok("Diseño: masters, adaptaciones, hub", F.camposDelTablero("diseno", "normal").join() === "masters,adaptaciones,hub");
  const hoy = "2026-12-11";
  ok("en 5 días = gris", JSON.stringify(F.cuentaRegresiva("2026-12-16", hoy)) === JSON.stringify({ dias: 5, texto: "en 5 días", tono: "ok" }));
  ok("en 3 días = gris", F.cuentaRegresiva("2026-12-14", hoy).tono === "ok");
  ok("en 2 días = ámbar", F.cuentaRegresiva("2026-12-13", hoy).tono === "pronto");
  ok("mañana", F.cuentaRegresiva("2026-12-12", hoy).texto === "mañana");
  ok("hoy = ámbar", F.cuentaRegresiva(hoy, hoy).texto === "hoy" && F.cuentaRegresiva(hoy, hoy).tono === "pronto");
  ok("1 día tarde = rojo", F.cuentaRegresiva("2026-12-10", hoy).texto === "1 día tarde" && F.cuentaRegresiva("2026-12-10", hoy).tono === "tarde");
  ok("cruza fin de año y cambio de horario sin perder un día", F.diasHasta("2027-03-15", "2027-03-10") === 5 && F.diasHasta("2027-01-01", "2026-12-31") === 1);
  ok("fecha corta en español", F.fechaCorta("2026-12-18") === "18 dic");
  // Card del brief: manda la tarea más atrasada del flujo.
  const conGuion = [T("todo"), T("delivered")];
  ok("flujo con una tarea en guion → próxima = guiones", F.proximaDelFlujo(filaT, conGuion)?.campo === "guiones");
  // 0119: entregado ya no cierra el Hub; lo cierra Diseño al llegar a «Ready for Hub».
  ok("flujo con todo en Greenlit → próxima = hub (Diseño sigue)", F.proximaDelFlujo(filaT, [T("delivered")])?.campo === "hub");
  ok("flujo con todo en Ready for Hub → nada pendiente", F.proximaDelFlujo(filaT, [T("delivered", "normal", { disenoEtapa: "hub" })]) === null);
  ok("flujo en revisión → próxima = handover", F.proximaDelFlujo(filaT, [T("under_review")])?.campo === "handover");
  ok("video Real Greenlit sin enviar a diseño: handover sigue abierto", F.proximaDelFlujo(filaT, [T("delivered", "real")])?.campo === "handover");
  ok("flujo sin fila o sin tareas → nada", F.proximaDelFlujo(null, conGuion) === null && F.proximaDelFlujo(filaT, []) === null);

  // ── F4 (0131): handover de UGC e in-house, y revisión de cliente ──
  const reng = F.renglonesDe(flujos);
  eq("renglones del pop up, en el orden del equipo", reng.map((r) => r.label).join(" | "),
     "Entrega de guiones | Handover a diseño | Handover de UGC a diseño | Handover de in-house a diseño | Revisión de cliente | Entrega de Masters | Entrega Adaptaciones | Entrega en Hub");
  const quien = (label) => { const r = reng.find((x) => x.label === label); return flujos.filter(r.aplica).map((f) => f.nombre).join(); };
  eq("«Handover a diseño» sólo en Normal", quien("Handover a diseño"), "Normal");
  eq("UGC e in-house sólo en Real", [quien("Handover de UGC a diseño"), quien("Handover de in-house a diseño")].join(), "Real,Real");
  eq("Revisión de cliente en los dos", quien("Revisión de cliente"), "Real,Normal");
  eq("cliente sin divisiones: un solo handover", F.renglonesDe(F.flujosDe([])).filter((r) => r.label.startsWith("Handover")).map((r) => r.label).join(), "Handover a diseño");

  const filaF4 = { ...F.VACIAS, handover: "2026-12-20", handover_inhouse: "2026-12-22", revision: "2026-12-18", revision_hora: "17:00" };
  const Re = (formatoCode, status = "delivered", o = {}) => T(status, "real", { formatoCode, ...o });
  const hand = (t) => F.fechasDeTarea(filaF4, t).filter((f) => f.campo.startsWith("handover")).map((f) => `${f.nombre}=${f.fecha}`).join();
  eq("Real UGC usa el de UGC", hand(Re("UGC")), "Handover de UGC a diseño=2026-12-20");
  eq("Real in-house usa el suyo", hand(Re("IN-HOUSE")), "Handover de in-house a diseño=2026-12-22");
  eq("«In House» se lee igual", hand(Re("In House")), "Handover de in-house a diseño=2026-12-22");
  eq("Real sin formato cae en el de UGC", hand(Re(null)), "Handover de UGC a diseño=2026-12-20");
  eq("Normal conserva «Handover a diseño»", hand(T("todo")), "Handover a diseño=2026-12-20");
  eq("imagen Real: usa el de UGC, con el nombre del pop up", hand(Re("IN-HOUSE", "todo", { namingKind: "static" })), "Handover de UGC a diseño=2026-12-20");
  ok("in-house abierto hasta Enviar a diseño", F.etapaAbierta("handover_inhouse", Re("IN-HOUSE")) && !F.etapaAbierta("handover_inhouse", Re("IN-HOUSE", "delivered", { produccionEtapa: "handover" })));
  ok("revisión abierta con el cliente, cerrada en Greenlit", F.etapaAbierta("revision", T("published")) && !F.etapaAbierta("revision", T("delivered")));
  eq("la próxima es la más cercana en el calendario, no la primera de la lista", F.proximaFecha(F.fechasDeTarea(filaF4, Re("UGC", "published")))?.campo, "revision");
  eq("empate: la que va antes en el flujo", F.proximaFecha(F.fechasDeTarea({ ...filaF4, revision: "2026-12-20" }, Re("UGC", "published")))?.campo, "handover");
  ok("la revisión lleva su hora; las demás no", F.fechasDeTarea(filaF4, Re("UGC")).every((f) => f.hora === (f.campo === "revision" ? "17:00" : null)));
  eq("paquete sólo con in-house: no sale el de UGC", F.proximaDelFlujo(filaF4, [Re("IN-HOUSE")])?.campo, "handover_inhouse");
  eq("paquete con los dos: el más próximo", F.proximaDelFlujo(filaF4, [Re("IN-HOUSE"), Re("UGC")])?.nombre, "Handover de UGC a diseño");
  eq("aFechas quita los segundos", F.aFechas({ ...F.VACIAS, revision: "2026-12-18", revision_hora: "17:00:00" }).revision_hora, "17:00");

  // Pop up: guardar la hora.
  const iniF4 = F.valoresIniciales(flujos, [[fila(R, { revision: "2026-12-18", revision_hora: "17:00" })]]);
  const gF4 = F.filasParaGuardar(flujos, iniF4, new Set());
  ok("día y hora se mandan juntos", gF4.ok && gF4.filas[0].campos.revision === "2026-12-18" && gF4.filas[0].campos.revision_hora === "17:00");
  ok("Normal nunca manda in-house", gF4.ok && !("handover_inhouse" in gF4.filas[1].campos) && "handover_inhouse" in gF4.filas[0].campos);
  const soloHora = structuredClone(iniF4); soloHora[N].revision_hora.v = "09:00";
  const gSolo = F.filasParaGuardar(flujos, soloHora, new Set());
  ok("hora sin día: se guarda sin hora", gSolo.ok && gSolo.filas[1].campos.revision === null && gSolo.filas[1].campos.revision_hora === null);
  // El navegador manda el día vacío mientras se teclea otro: la hora no se pierde.
  const retecleo = structuredClone(iniF4); retecleo[R].revision.v = ""; retecleo[R].revision.v = "2026-12-21";
  const gRe = F.filasParaGuardar(flujos, retecleo, new Set([F.claveTocado(R, "revision")]));
  ok("cambiar el día conserva la hora", gRe.ok && gRe.filas[0].campos.revision === "2026-12-21" && gRe.filas[0].campos.revision_hora === "17:00");
  const iniVaria = F.valoresIniciales(flujos, [[fila(R, { revision: "2026-12-18" })], [fila(R, { revision: "2026-12-19" })]]);
  iniVaria[R].revision_hora.v = "12:00";
  const gVaria = F.filasParaGuardar(flujos, iniVaria, new Set([F.claveTocado(R, "revision_hora")]));
  ok("el día varía y no se toca: la hora sí se puede poner", gVaria.ok && gVaria.filas[0].campos.revision_hora === "12:00" && !("revision" in gVaria.filas[0].campos));
  ok("limpiarFilas: hora buena sí, mala no", F.limpiarFilas([{ division_id: R, campos: { revision_hora: "17:00" } }])?.[0].campos.revision_hora === "17:00" && F.limpiarFilas([{ division_id: R, campos: { revision_hora: "25:00" } }]) === null && F.limpiarFilas([{ division_id: R, campos: { revision_hora: "2026-12-18" } }]) === null);

  // Lo que lee el cliente.
  const L = { fecha: "2026-12-18", hora: "17:00" };
  const tx = (l, a) => { const r = F.textoLimite(l, a); return `${r.tono}: ${r.texto}`; };
  eq("con hora, con tiempo", tx(L, "2026-12-14T10:00"), "ok: Revisar antes del vie 18 dic, 5:00 pm · en 4 días");
  eq("mañana = ámbar", tx(L, "2026-12-17T10:00"), "pronto: Revisar antes del vie 18 dic, 5:00 pm · mañana");
  eq("el mismo día, antes de la hora", tx(L, "2026-12-18T16:59"), "pronto: Revisar antes del vie 18 dic, 5:00 pm · hoy");
  eq("a la hora en punto ya venció", tx(L, "2026-12-18T17:00"), "tarde: La fecha límite era el vie 18 dic, 5:00 pm");
  eq("sin hora cuenta todo el día", tx({ fecha: "2026-12-18", hora: null }, "2026-12-18T23:59"), "pronto: Revisar a más tardar el vie 18 dic · hoy");
  eq("sin hora vence al día siguiente", tx({ fecha: "2026-12-18", hora: null }, "2026-12-19T00:00"), "tarde: La fecha límite era el vie 18 dic");
  eq("hora de México, no la del servidor", F.ahoraMexico(new Date("2026-12-19T03:30:00Z")), "2026-12-18T21:30");
  eq("medianoche en México", F.ahoraMexico(new Date("2026-12-19T06:05:00Z")), "2026-12-19T00:05");
  eq("hora12", [F.hora12("00:05"), F.hora12("12:00"), F.hora12("17:30")].join(), "12:05 am,12:00 pm,5:30 pm");
  eq("límite más próximo: mismo día, gana el que tiene hora", JSON.stringify(F.limiteMasCercano([null, { fecha: "2026-12-18", hora: null }, L])), JSON.stringify(L));
  eq("ninguno → null", F.limiteMasCercano([null]), null);
  eq("vencido la primera vez: se dice", F.limiteVisible(L, false, "2026-12-19T10:00"), L);
  eq("vencido pero regresó con sus cambios: no se dice", F.limiteVisible(L, true, "2026-12-19T10:00"), null);
  eq("regresó con cambios y sigue a tiempo: se dice", F.limiteVisible(L, true, "2026-12-17T10:00"), L);
}

console.log("\n▶ Negrita y resaltado (lib/negrita, C5)");
{
  const N = await import("../src/lib/negrita.ts");
  const d = N.desmarcarNegrita("Hola **==DiDi==** y ==tasa **0%**== fin");
  eq("las dos marcas salen del texto", d.texto, "Hola DiDi y tasa 0% fin");
  eq("…con sus rangos de negrita", JSON.stringify(d.negritas), JSON.stringify([{ start: 5, end: 9 }, { start: 17, end: 19 }]));
  eq("…y de resaltado", JSON.stringify(d.resaltados), JSON.stringify([{ start: 5, end: 9 }, { start: 12, end: 19 }]));
  eq("un `=` o `*` suelto se queda", N.sinNegrita("a == b, 3*2 = 6, CASHBACK*"), "a == b, 3*2 = 6, CASHBACK*");
  eq("una marca no cruza renglones", N.sinNegrita("==uno\ndos=="), "==uno\ndos==");
  eq("sinNegrita quita las dos (la IA ve el copy limpio)", N.sinNegrita("**Pide** tu ==tarjeta=="), "Pide tu tarjeta");
  eq("el cliente: negrita sí, resaltado no", N.sinResaltado("**==Pide==** tu ==tarjeta== **hoy**"), "**Pide** tu tarjeta **hoy**");
  eq("sin resaltado el texto no cambia", N.sinResaltado("**a** b"), "**a** b");
  eq("runs con las dos marcas", JSON.stringify(N.partirNegrita("a **b ==c== d** e").map((r) => [r.texto, r.fuerte, !!r.resaltado])),
    JSON.stringify([["a ", false, false], ["b ", true, false], ["c", true, true], [" d", true, false], [" e", false, false]]));
  const alt = (v, a, b, s) => JSON.stringify(N.alternarSigno(v, a, b, s));
  eq("botón: marca lo elegido", alt("hola mundo", 5, 10, "=="), JSON.stringify({ valor: "hola ==mundo==", inicio: 5, fin: 14 }));
  eq("botón: sin los espacios de la orilla", alt("hola mundo ", 4, 11, "**"), JSON.stringify({ valor: "hola **mundo** ", inicio: 5, fin: 14 }));
  eq("botón: elegido por dentro se quita", alt("hola ==mundo==", 7, 12, "=="), JSON.stringify({ valor: "hola mundo", inicio: 5, fin: 10 }));
  eq("botón: elegido con sus signos se quita", alt("hola **mundo**", 5, 14, "**"), JSON.stringify({ valor: "hola mundo", inicio: 5, fin: 10 }));
  eq("botón: varios renglones, un par por renglón", N.alternarSigno("uno\n\ndos", 0, 8, "==")?.valor, "==uno==\n\n==dos==");
  eq("botón: nada elegido no hace nada", alt("hola", 2, 2, "**"), JSON.stringify({ error: "vacio" }));
  eq("botón: una selección que cruza otra marca no se hace", alt("**hola mundo** fin", 7, 18, "=="), JSON.stringify({ error: "cruza" }));
  eq("botón: media palabra no se resalta", alt("Pídelo ya", 0, 3, "=="), JSON.stringify({ error: "cruza" }));
  eq("botón: negrita sobre dos negritas no se hace", alt("**a** y **b**", 0, 13, "**"), JSON.stringify({ error: "cruza" }));
  eq("botón: resaltar dos negritas las envuelve", N.alternarSigno("**a** y **b**", 0, 13, "==").valor, "==**a** y **b**==");
  eq("botón: varios renglones marcados se quitan juntos", N.alternarSigno("==uno==\n\n==dos==", 0, 16, "==").valor, "uno\n\ndos");
  eq("`a == b == c` no es resaltado", N.sinNegrita("a == b == c"), "a == b == c");
  eq("un link con `==` no se toca", N.sinNegrita("https://x.com/?t=AbC==&u=XyZ=="), "https://x.com/?t=AbC==&u=XyZ==");
  eq("`===` no es resaltado", N.sinNegrita("a === b"), "a === b");
  for (const roto of ["**a ==b** c==", "==a **b== c**", "x ==y== **z"]) {
    const c = N.sinResaltado(roto);
    eq(`el cliente no recibe resaltado: ${roto}`, N.desmarcarNegrita(c).resaltados.length, 0);
    eq(`…y se lee igual en su pantalla: ${roto}`, N.sinResaltado(c), c);
  }
  eq("botón: negrita dentro de un resaltado", N.sinResaltado(N.alternarSigno("==hola mundo==", 2, 6, "**").valor), "**hola** mundo");
  // El editor del plan (Acción y Comentario con las dos marcas): de rangos a signos y de vuelta.
  const ida = (t, n, h) => { const v = N.marcarTexto(t, n, h); const d = N.desmarcarNegrita(v); return { v, d }; };
  const r1 = ida("Red flags de las tarjetas", [{ start: 0, end: 9 }], [{ start: 4, end: 9 }]);
  eq("plan: negrita por fuera, resaltado por dentro", r1.v, "**Red ==flags==** de las tarjetas");
  eq("plan: se lee igual de vuelta", JSON.stringify([r1.d.texto, r1.d.negritas, r1.d.resaltados]),
    JSON.stringify(["Red flags de las tarjetas", [{ start: 0, end: 9 }], [{ start: 4, end: 9 }]]));
  eq("plan: un resaltado que cruza una negrita se parte bien", ida("abc def", [{ start: 1, end: 2 }], [{ start: 0, end: 3 }]).v, "==a==**==b==**==c== def");
  eq("plan: media palabra se resalta entera", ida("hola mundo", [], [{ start: 1, end: 3 }]).v, "==hola== mundo");
  eq("plan: sin espacios en la orilla", ida("hola mundo", [], [{ start: 4, end: 10 }]).v, "hola ==mundo==");
  eq("plan: varios renglones, renglón por renglón", ida("uno\ndos", [{ start: 0, end: 7 }], [{ start: 0, end: 7 }]).v, "**==uno==**\n**==dos==**");
  eq("plan: sólo espacios no se resalta", N.ajustarResaltado("a   b", 1, 4), null);
  for (const [t, n, h] of [["Pídelo ya en DiDi", [{ start: 0, end: 6 }], [{ start: 10, end: 17 }]], ["x == y", [], [{ start: 0, end: 6 }]], ["a\n\nb", [{ start: 0, end: 4 }], [{ start: 0, end: 4 }]]]) {
    const { d } = ida(t, n, h);
    eq(`plan: el texto no cambia nunca (${JSON.stringify(t)})`, d.texto, t);
  }
  const { diffGuion } = await import("../src/lib/hue-diff.ts");
  const p0 = { orden: 1, titulo: "P", accion: "Corre", copy_in: "Pide hoy", cta: null, sfx: null, gfx: null, edicion: null, dialogo: null };
  eq("resaltar no cuenta como edición para H.Ü.E", diffGuion([p0], [{ ...p0, copy_in: "==Pide== hoy" }]).cambios.length, 0);
  const { soloHablado, palabrasHabladas } = await import("../src/lib/plantilla.ts");
  eq("el resaltado no cambia el conteo de palabras", palabrasHabladas("Pídelo ==ya== en **DiDi**"), palabrasHabladas("Pídelo ya en DiDi"));
  void soloHablado;
}

console.log("\n▶ Mis avisos del cliente (lib/avisos-modo, F5)");
{
  const M = await import("../src/lib/avisos-modo.ts");
  const R = await import("../src/lib/notif-routing.ts");
  eq("sin filas guardadas: cada pieza (como siempre)", M.modoDe(true, undefined, undefined), "pieza");
  eq("interruptor apagado: apagado aunque haya filas", M.modoDe(false, true, true), "apagado");
  eq("paquete encendido gana", M.modoDe(true, false, true), "paquete");
  eq("encendido pero ninguno de los dos: apagado", M.modoDe(true, false, false), "apagado");
  const f = M.filasDeModos({ email: "paquete", slack: "apagado" });
  eq("correo por paquete, Slack apagado: interruptores", JSON.stringify(f.perfil), JSON.stringify({ notify_email: true, notify_slack: false }));
  eq("…filas de preferencia (Slack apagado no toca las suyas: sin filas, las de siempre)", JSON.stringify(f.prefs), JSON.stringify([
    { event_type: "ready_for_review", email: false, slack: true },
    { event_type: "paquete_para_revisar", email: true, slack: false },
  ]));
  const antes = { pieza: { email: false, slack: false }, paquete: { email: true, slack: true } };
  const off = M.filasDeModos({ email: "apagado", slack: "pieza" }, antes);
  eq("apagar el correo deja sus filas como estaban", JSON.stringify(off.prefs.map((p) => p.email)), JSON.stringify([false, true]));
  eq("…y si Admin lo vuelve a encender regresa a paquete", M.modoDe(true, off.prefs[0].email, off.prefs[1].email), "paquete");
  eq("…mientras tanto se lee apagado", M.modoDe(off.perfil.notify_email, off.prefs[0].email, off.prefs[1].email), "apagado");
  const g = M.filasDeModos({ email: "pieza", slack: "paquete" });
  eq("cada canal por su lado", JSON.stringify(g.prefs.map((p) => [p.email, p.slack])), JSON.stringify([[true, false], [false, true]]));
  for (const m of ["pieza", "paquete", "apagado"]) {
    const h = M.filasDeModos({ email: m, slack: m });
    const pz = h.prefs[0], pq = h.prefs[1];
    eq(`ida y vuelta: ${m}`, M.modoDe(h.perfil.notify_email, pz.email, pq.email) + "/" + M.modoDe(h.perfil.notify_slack, pz.slack, pq.slack), `${m}/${m}`);
  }
  ok("sólo acepta las tres opciones", M.esModoAviso("pieza") && !M.esModoAviso("todo") && !M.esModoAviso(undefined));
  ok("el aviso del paquete se manda por correo y es de cara al cliente", R.tipoEmailea("paquete_para_revisar") && R.CLIENT_TYPES.has("paquete_para_revisar"));
  ok("en modo paquete la pieza suelta no sale por correo", !R.decisionEmail({ type: "ready_for_review", notifyEmail: true, email: "a@b.mx", eventPref: false }).enviar);
}

console.log("\n▶ Tablero de Diseño (lib/diseno, 0119)");
{
  const D = await import("../src/lib/diseno.ts");
  const i = (status, o = {}) => ({ status, track: "normal", naming_kind: "real", produccion_etapa: null, diseno_etapa: null, ...o });
  eq("Normal sin Greenlit = WiP", D.columnaDiseno(i("published")), "wip");
  eq("Normal Greenlit = Ideas/Content Greenlit", D.columnaDiseno(i("delivered")), "greenlit");
  eq("video Real Greenlit sin «Enviar a diseño» = WiP (lo tiene Producción)", D.columnaDiseno(i("delivered", { track: "real" })), "wip");
  ok("…y dice que está en Producción", D.enProduccion(i("delivered", { track: "real" })));
  eq("video Real enviado a diseño = Greenlit de Diseño", D.columnaDiseno(i("delivered", { track: "real", produccion_etapa: "handover" })), "greenlit");
  eq("imagen Real entra directo al aprobarse", D.columnaDiseno(i("delivered", { track: "real", naming_kind: "static" })), "greenlit");
  eq("etapa guardada = su columna", D.columnaDiseno(i("delivered", { diseno_etapa: "adaptaciones" })), "adaptaciones");
  eq("si Creativo la reabre, vuelve a WiP aunque tenga etapa", D.columnaDiseno(i("in_corrections", { diseno_etapa: "masters" })), "wip");
  eq("cliente sin divisiones (track null) entra al Greenlit", D.columnaDiseno(i("delivered", { track: null })), "greenlit");

  ok("asignado mueve hacia adelante", D.puedeMoverDiseno("greenlit", "masters", false, true));
  ok("asignado salta columnas hacia adelante", D.puedeMoverDiseno("greenlit", "hub", false, true));
  ok("asignado NO regresa", !D.puedeMoverDiseno("adaptaciones", "masters", false, true));
  ok("lead regresa", D.puedeMoverDiseno("hub", "greenlit", true, false));
  ok("nadie saca de WiP ni mete a WiP", !D.puedeMoverDiseno("wip", "greenlit", true, true) && !D.puedeMoverDiseno("masters", "wip", true, true));
  ok("no asignado y sin mandar no mueve", !D.puedeMoverDiseno("greenlit", "masters", false, false));
  eq("destinos del asignado desde Masters", D.destinosDiseno("masters", false, true).join(), "adaptaciones,hub");
  eq("destinos del lead desde Masters", D.destinosDiseno("masters", true, false).join(), "greenlit,adaptaciones,hub");
  eq("WiP no tiene destinos", D.destinosDiseno("wip", true, true).length, 0);

  eq("llegar a adaptaciones avisa a Diseño", D.avisoAlLlegar("masters", "adaptaciones"), "diseno");
  eq("llegar a Ready for Hub avisa a admins", D.avisoAlLlegar("greenlit", "hub"), "admins");
  eq("regresar no avisa", D.avisoAlLlegar("hub", "adaptaciones"), null);
  eq("llegar a Masters no avisa", D.avisoAlLlegar("greenlit", "masters"), null);
  eq("Greenlit no guarda etapa", D.etapaDeColumna("greenlit"), null);

  const ahora = Date.parse("2026-12-11T12:00:00Z");
  ok("Ready for Hub de hace 6 días sigue", D.hubReciente("2026-12-05T12:00:00Z", null, ahora));
  ok("…de hace 8 días sale", !D.hubReciente("2026-12-03T12:00:00Z", null, ahora));
  ok("…pero si Creativo la reabrió y volvió a aprobar hace 2 días, vuelve a verse", D.hubReciente("2026-12-01T12:00:00Z", "2026-12-09T12:00:00Z", ahora));
  ok("lead de Diseño no crea briefs (como Producción)", !(await import("../src/lib/roles.ts")).canCreateBrief("lead", "diseno"));
  ok("lead de Creativo sí", (await import("../src/lib/roles.ts")).canCreateBrief("lead", "creativo"));

  ok("lead de la rama manda", D.mandaEnDiseno({ role: "lead", rama: "diseno" }));
  ok("especialista de la rama no manda", !D.mandaEnDiseno({ role: "creative", rama: "diseno" }));
  ok("lead de Creativo no ve el tablero de Diseño", !D.veTableroDiseno({ role: "lead", rama: "creativo" }));
  ok("admin con rama Diseño guardada es global (no «de Diseño»)", !D.esDeDiseno({ role: "admin", rama: "diseno" }) && D.mandaEnDiseno({ role: "admin", rama: "diseno" }));
  ok("Admin Jr nunca es lead de una tarjeta", !D.puedeSerLeadDiseno({ role: "admin_jr", rama: null }));
  ok("especialista de Diseño inactivo no se asigna", !D.puedeSerEspecialistaDiseno({ role: "creative", rama: "diseno", active: false }));
  ok("Producción y Diseño leen Creativo sin cambiarlo", D.leeCreativoSinCambiar({ role: "lead", rama: "produccion" }) && D.leeCreativoSinCambiar({ role: "creative", rama: "diseno" }) && !D.leeCreativoSinCambiar({ role: "admin", rama: "diseno" }));

  const { agruparPorArea } = await import("../src/lib/equipo-por-area.ts");
  const f = (id, rama, lead = false) => ({ member_id: id, es_lead: lead, name: id, color: "#000", role: "creative", rama, sort_order: 0 });
  eq("la lista de Diseño sale en su grupo", agruparPorArea([f("ana", "creativo")], [], [f("sofi", "diseno", true)]).map((g) => `${g.label}:${g.personas.map((p) => p.id)}`).join(" | "), "Creativo:ana | Diseño:sofi");
}

// ── Editar detalles de una tarea (0123, Pedro 2026-12-15) ──
console.log("\n▶ editar-detalles — opciones, validación y archivos");
{
  const { opcionesDetalles, errorDetalles, archivosDeDetalles, cambiaPlantilla, cambiaRealPerson, canalesPorTamano } =
    await import("../src/lib/editar-detalles.ts");
  const REAL = "div-real", NORMAL = "div-normal";
  const form = {
    marcas: ["Card", "Préstamos"],
    listas: [
      { set: "tipo", code: "RPVIDEO", label: "RP Video", divisionId: REAL },
      { set: "tipo", code: "NORMALVIDEO", label: "Normal Video", divisionId: REAL },
      { set: "tipo", code: "IMAGES", label: "Images", divisionId: REAL },
      { set: "tipo", code: "COPIES", label: "Copies", divisionId: REAL },
      { set: "tipo", code: "NORMALVIDEO", label: "Normal Video", divisionId: NORMAL },
      { set: "formato", code: "IN-HOUSE", label: "IN-HOUSE", divisionId: REAL },
      { set: "formato", code: "UGC", label: "UGC", divisionId: REAL },
      { set: "formato", code: "STOCK", label: "Stock", divisionId: NORMAL },
      { set: "plataforma", code: "GG", label: "Google", divisionId: null },
      { set: "plataforma", code: "FB", label: "Facebook", divisionId: null },
      { set: "plataforma", code: "TT", label: "TikTok", divisionId: null },
      { set: "tamano", code: "1:1", label: "1:1", divisionId: null },
      { set: "tamano", code: "9:16", label: "9:16", divisionId: null },
      { set: "genero", code: "WOMAN", label: "WOMAN", divisionId: null },
      { set: "genero", code: "NA", label: "N/A", divisionId: null },
    ],
  };
  const op = opcionesDetalles(form, REAL);
  eq("tipos de la división Real", op.tipos.join(","), "RP Video,Normal Video,Images,Copies");
  eq("formatos de la división Real (no los de Normal)", op.formatos.map((f) => f.code).join(","), "IN-HOUSE,UGC");
  eq("canales con código y nombre", op.plataformas.map((p) => `${p.code}=${p.label}`).join(","), "GG=Google,FB=Facebook,TT=TikTok");
  eq("tamaños y marcas", `${op.tamanos.join(",")} | ${op.marcas.join(",")}`, "1:1,9:16 | Card,Préstamos");

  const antes = { tipo: "RP Video", plataformas: ["FB"], tamanos: ["9:16"], marca: "Card", genero: "WOMAN", formato: "UGC" };
  eq("sin cambios es válido", errorDetalles(antes, antes, op), null);
  eq("agregar TT es válido", errorDetalles({ ...antes, plataformas: ["FB", "TT"] }, antes, op), null);
  ok("un canal que no es del cliente se rechaza", /no es de este cliente/.test(errorDetalles({ ...antes, plataformas: ["FB", "YT"] }, antes, op) ?? ""));
  ok("un tipo de otra lista se rechaza", /no está en los tipos/.test(errorDetalles({ ...antes, tipo: "GIF" }, antes, op) ?? ""));
  ok("un formato de la otra división se rechaza", /formato/.test(errorDetalles({ ...antes, formato: "STOCK" }, antes, op) ?? ""));
  eq("un valor viejo que ya no está en la lista se deja (no bloquea editar otra cosa)",
    errorDetalles({ ...antes, plataformas: ["FB", "EC"], tamanos: ["9:16"] }, { ...antes, plataformas: ["FB", "EC"] }, op), null);
  ok("un canal repetido se rechaza", /repetido/.test(errorDetalles({ ...antes, plataformas: ["FB", "FB"] }, antes, op) ?? ""));
  ok("sin tipo se rechaza", /tipo de contenido/.test(errorDetalles({ ...antes, tipo: null }, antes, op) ?? ""));

  // Los archivos salen con la regla del Nuevo brief (RRSS juntado por tamaño, reglas por marca).
  const arch = (d, durs = ["15-30s"]) => archivosDeDetalles(d, durs, REGLAS_DIDI).map((c) => `${c.tamano_code}:${c.plataforma_code}:${c.duracion_code}`).sort().join(" ");
  eq("Card 9:16 FB+TT → un archivo FBTT", arch({ ...antes, plataformas: ["FB", "TT"] }), "9:16:FBTT:15-30s");
  eq("agregar 1:1 en Card con FB → 1:1 FB", arch({ ...antes, tamanos: ["9:16", "1:1"] }), "1:1:FB:15-30s 9:16:FB:15-30s");
  eq("cambiar a Images: sin duración", arch({ ...antes, tipo: "Images" }), "9:16:FB:");
  eq("imagen 1:1 sólo va a Google: con FB no sale archivo (el servidor lo rechaza)", arch({ ...antes, tipo: "Images", tamanos: ["1:1"] }), "");
  eq("Copies no tiene archivos", arch({ ...antes, tipo: "Copies" }), "");
  eq("el aviso dice qué canal lleva cada tamaño (imagen: 1:1 Google, 9:16 Facebook)",
    canalesPorTamano({ ...antes, tipo: "Images", tamanos: ["1:1", "9:16"], plataformas: ["TT"] }, REGLAS_DIDI, op.plataformas),
    "1:1: Google · 9:16: Facebook");

  eq("RP Video → Normal Video no cambia de pantalla", cambiaPlantilla("RP Video", "Normal Video"), null);
  eq("Video → Images sí", JSON.stringify(cambiaPlantilla("RP Video", "Images")), JSON.stringify({ de: "guion", a: "estatico" }));
  eq("Images → Copies sí", JSON.stringify(cambiaPlantilla("Images", "Copies")), JSON.stringify({ de: "estatico", a: "copies" }));
  ok("RP Video → Normal Video sale de Real Person (aviso del lead)", cambiaRealPerson("RP Video", "Normal Video"));
  ok("Normal Video → GIF no toca Real Person", !cambiaRealPerson("Normal Video", "GIF"));
}

// ── Cuentas / Project Manager (0129/0130, F1 del equipo 2026-12-17) ──
{
  const R = await import("../src/lib/roles.ts");
  const { acomodarRolRama, esSinTrack, esRolGlobal, ROLES_ASIGNABLES } = await import("../src/lib/equipo.ts");
  const { eventosParaRol, EVENTOS_VALIDOS, NOTIF_EVENTOS } = await import("../src/lib/notif-eventos.ts");
  const { tipoEmailea } = await import("../src/lib/notif-routing.ts");
  const P = await import("../src/lib/produccion.ts");
  const D = await import("../src/lib/diseno.ts");
  const { readFileSync } = await import("node:fs");

  const NAV = ["clientes", "mi-trabajo", "prisma", "talentos", "performance", "tablero", "briefs", "sync", "entregas", "portal", "portal-archivo", "admin", "mi-perfil"];
  eq("pm: su menú", NAV.filter((k) => R.canSee("pm", k)).join(","), "clientes,tablero,briefs,entregas,portal,portal-archivo,mi-perfil");
  eq("pm: la rama Cuentas no le recorta el menú", NAV.filter((k) => R.canSeeEn("pm", "cuentas", k)).join(","), NAV.filter((k) => R.canSee("pm", k)).join(","));

  // Nace sin nada: cada permiso de lead/admin, y editar, en no. Si alguien agrega un permiso nuevo
  // a roles.ts, entra solo a esta lista y tiene que decir que no para el PM.
  const permisos = Object.entries(R).filter(([n, f]) => typeof f === "function" && n.startsWith("can") && !n.startsWith("canSee"));
  ok("pm: se revisaron los permisos de roles.ts", permisos.length >= 11, `(${permisos.length})`);
  eq("pm: ningún permiso de roles.ts le da algo", permisos.filter(([, f]) => f("pm", "cuentas") || f("pm", false)).map(([n]) => n).join(","), "");
  for (const f of ["tieneAccesoPrisma", "tieneHueCreativo", "tieneAccesoTalentos"]) ok(`pm: ${f} no, aunque tenga el interruptor`, !R[f]("pm", true));
  eq("pm: sin equipos (se acota por cliente; si una pantalla lo olvida, sale vacía)", JSON.stringify(R.tracksVisibles("pm", ["real", "normal"])), "[]");
  const yo = { role: "pm", track: null, tracks: null, rama: "cuentas" };
  ok("pm: nunca es lead ni especialista de una tarea", !R.puedeSerAsignado(yo, "real") && !R.puedeSerAsignado({ ...yo, track: "real", tracks: ["real", "normal"] }, "normal"));
  ok("pm: ni en Producción ni en Diseño", !P.puedeSerLeadProduccion(yo) && !P.puedeSerEspecialistaProduccion(yo) && !P.mandaEnProduccion(yo) && !P.veTableroProduccion(yo)
    && !P.veInterruptorTableros("pm") && !D.puedeSerLeadDiseno(yo) && !D.puedeSerEspecialistaDiseno(yo) && !D.mandaEnDiseno(yo) && !D.veTableroDiseno(yo));

  const ESTADOS = ["todo", "in_progress", "under_review", "in_corrections", "pre_approved", "completed", "published", "delivered"];
  eq("pm: ningún botón en ningún estado, ni estando asignado de antes", ESTADOS.flatMap((s) => [true, false].flatMap((isAssignee) =>
    actionsFor(s, { role: "pm", isAssignee, hasAssignee: true, hasSpecialist: true }))).length, 0);
  ok("pm: en Briefs ve todas las tareas del cliente", filtroBundle("pm", "x", null)({ id: "1", status: "todo", member_ids: [], track: "real" }));

  // Cuentas ⇔ Project Manager
  const par = (a, p) => JSON.stringify(acomodarRolRama(a, p));
  const lead = { role: "lead", rama: "diseno" }, pm = { role: "pm", rama: "cuentas" };
  eq("rama → Cuentas lo hace PM", par(lead, { rama: "cuentas" }), '{"role":"pm","rama":"cuentas"}');
  eq("rol → PM lo pasa a Cuentas", par(lead, { role: "pm" }), '{"role":"pm","rama":"cuentas"}');
  eq("sacarlo de Cuentas lo deja de Especialista", par(pm, { rama: "diseno" }), '{"role":"creative","rama":"diseno"}');
  eq("quitarle el rol lo regresa a Creativo", par(pm, { role: "lead" }), '{"role":"lead","rama":"creativo"}');
  eq("con los dos, se respetan", par(pm, { role: "lead", rama: "produccion" }), '{"role":"lead","rama":"produccion"}');
  eq("si se contradicen gana el rol", par(lead, { role: "lead", rama: "cuentas" }), '{"role":"lead","rama":"creativo"}');
  eq("subir un PM a admin no lo deja en Cuentas", par(pm, { role: "admin" }), '{"role":"admin","rama":"creativo"}');
  eq("cambiar otra cosa no toca rol ni rama", par(pm, {}), "{}");
  eq("cambiar de rama fuera de Cuentas no toca el rol", par(lead, { rama: "produccion" }), '{"rama":"produccion"}');
  eq("cambiar de rol fuera de Cuentas no toca la rama", par(lead, { role: "creative" }), '{"role":"creative"}');
  // La base sólo guarda pares válidos (track_members_pm_cuentas): ninguna combinación la hace tronar.
  const malos = [];
  for (const role of ROLES_ASIGNABLES) for (const rama of RAMAS) {
    if ((role === "pm") !== (rama === "cuentas")) continue;
    for (const r2 of [undefined, ...ROLES_ASIGNABLES]) for (const m2 of [undefined, ...RAMAS]) {
      const fin = { role, rama, ...acomodarRolRama({ role, rama }, { role: r2, rama: m2 }) };
      if ((fin.role === "pm") !== (fin.rama === "cuentas")) malos.push(`${role}/${rama}+${r2}/${m2}`);
    }
  }
  eq("ningún cambio deja un par que la base rechaza", malos.join(" "), "");
  ok("pm: sin track, pero no es global", esSinTrack("pm") && !esRolGlobal("pm") && esSinTrack("admin") && !esSinTrack("lead"));

  // Avisos
  eq("pm: los avisos que puede apagar", eventosParaRol("pm").join(","), "paquete_listo,change_reply");
  ok("«Paquete listo» se puede guardar y por omisión llega por correo y Slack", EVENTOS_VALIDOS.has("paquete_listo") && tipoEmailea("paquete_listo"));
  ok("…y no sale en los ajustes de los demás", !NOTIF_EVENTOS.some((e) => e.key === "paquete_listo"));

  // El portal: pide cambios a nombre del cliente, aprobar no.
  const portal = readFileSync("src/app/(app)/[cliente]/portal/portal-actions.ts", "utf8");
  const aprobar = portal.slice(portal.indexOf("export async function clienteAprobar"));
  ok("portal: clienteAprobar rechaza a un PM antes de tocar la base", aprobar.indexOf("if (actor.pm) return { ok: false") > 0 && aprobar.indexOf("if (actor.pm)") < aprobar.indexOf("db.rpc("));
  const propio = /\.filter\("author_member_id", (?:actor|visor)\.pm \? "eq" : "is", (?:actor|visor)\.pm\)/;
  ok("portal: cada quien ve y quita sólo SUS notas sin enviar", propio.test(portal) && propio.test(readFileSync("src/app/(app)/[cliente]/portal/portal-data.ts", "utf8")));
  eq("portal: las cinco acciones preguntan quién actúa", (portal.match(/const actor = await quienActua\(/g) ?? []).length, 5);
}

console.log(`\n${fail === 0 ? "✅" : "❌"} ${pass} pass, ${fail} fail\n`);
process.exit(fail === 0 ? 0 : 1);

