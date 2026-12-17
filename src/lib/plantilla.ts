// Qué plantilla de trabajo le toca a una tarea, y las piezas puras que la
// alimentan. Sin React, sin base — para poder probarlo todo sin navegador.

import type { AssetStatus } from "./brand";

export type Plantilla = "guion" | "estatico" | "copies";

/**
 * ⚠️ Mapa PROPIO, deliberadamente separado de tipoGroup() en required.ts.
 *
 * Hoy coinciden, y hay un test que lo verifica. Pero acoplarlos haría que el
 * día que GIF necesite obligatorios distintos, la plantilla cambie EN SILENCIO.
 * Son dos decisiones que pueden separarse legítimamente: una dice qué campos
 * son obligatorios para crear, la otra con qué pantalla se trabaja.
 *
 * (Mismo razonamiento por el que required.ts avisa de no derivarse de
 * namingKindForTipo(), que agrupa Images y Copies juntas.)
 */
const PLANTILLA_POR_TIPO: Record<string, Plantilla> = {
  "RP Video": "guion",
  "Normal Video": "guion",
  "AIGC video": "guion",
  GIF: "guion",
  Images: "estatico",
  Copies: "copies",
};

/** Un tipo desconocido cae en "guion", el cuerpo más estructurado. */
export function plantillaPara(tipo: string | undefined | null): Plantilla {
  return PLANTILLA_POR_TIPO[(tipo ?? "").trim()] ?? "guion";
}

/** Las plantillas construidas (la página sólo trabaja estas). */
export const PLANTILLAS_LISTAS: Plantilla[] = ["guion", "estatico", "copies"];

/** Placeholders del copy (instrucción, no dato). */
export const PLACEHOLDER_COPY = {
  headline: "Titular / gancho",
  descripcion: "El cuerpo del copy (beneficio + CTA)",
} as const;

// ─────────────────────────────────────────────────────────────
// Read-time
// ─────────────────────────────────────────────────────────────

/**
 * Deja SÓLO lo que se lee en voz alta: quita las etiquetas de locutor entre paréntesis
 * ("(Actriz 1)", "(Ambas)") y los marcadores de negrita "**". Antes se contaban como
 * palabras e inflaban el read-time (Pedro, 2026-08-27) → el video salía corto. Espejo
 * EXACTO de la limpieza del trigger set_plano_read_time (migración 0055). "" si no queda
 * nada hablado. Los dos regex se aplican en el MISMO orden que el SQL.
 */
export function soloHablado(dialogo: string | null | undefined): string {
  return (dialogo ?? "")
    .replace(/\([^)]*\)/g, " ")
    .replace(/\*\*/g, " ")
    .trim();
}

/**
 * Ritmo de locución asumido: ~200 palabras/min de VO en es-MX (Pedro, 2026-08-27; antes
 * 150/min = 2.5 pal/seg, que salía LARGO — un guión "de 32s" se leía relajado en ~20s).
 * 200/min = 0.3s por palabra → read_time = ceil(palabras × 3 / 10). Para cambiar el ritmo,
 * ajusta ESTE número Y el trigger set_plano_read_time (van atados por contract test).
 */
export const PALABRAS_POR_MINUTO = 200;

/** El mismo ritmo en milisegundos por palabra (60 000 / 200 = 300). Entero a propósito:
 *  `palabras × ms / 1000` con enteros redondea igual que el trigger. */
export const MS_POR_PALABRA = 60_000 / PALABRAS_POR_MINUTO;

/** Cuántas palabras se leen en voz alta (sin etiquetas de locutor ni `**`). */
export function palabrasHabladas(dialogo: string | null | undefined): number {
  const t = soloHablado(dialogo);
  return t ? t.split(/\s+/).length : 0;
}

/**
 * Espejo EXACTO de produccion.set_plano_read_time (migración 0055): cuenta SÓLO las
 * palabras habladas ({@link soloHablado}) y devuelve ceil(palabras × 3 / 10) — 200 pal/min
 * ({@link PALABRAS_POR_MINUTO}) — y 0 cuando no hay diálogo. Fijado con contract test
 * contra el trigger (test-db).
 *
 * `msPorPalabra` (0125): el ritmo aprendido del cliente ({@link ritmoDeMuestras}). Sin él,
 * el de siempre, idéntico al trigger.
 */
export function readTimeS(dialogo: string | null | undefined, msPorPalabra: number = MS_POR_PALABRA): number {
  const n = palabrasHabladas(dialogo);
  if (!n) return 0;
  return Math.ceil((n * msPorPalabra) / 1000);
}

/** Un ejemplo de lectura (0125 `lectura_ajustes`): lo que el equipo dijo que dura un guion. */
export type MuestraLectura = {
  idea_id: string | null;
  /** Palabras habladas de cada plano, en orden. */
  palabras_plano: number[];
  segundos_equipo: number;
  legal_s: number;
};

/** Con menos ejemplos que esto, el contador sigue con el ritmo de siempre. */
export const MUESTRAS_MIN = 3;
/** Sólo cuentan los últimos N guiones (el ritmo del equipo puede cambiar). */
export const MUESTRAS_MAX = 20;
/** Un guion de 1-4 palabras no dice nada del ritmo (un segundo de más lo triplica). */
export const PALABRAS_MIN_MUESTRA = 5;
/** Tope del ritmo aprendido: 150 ms (400 pal/min) a 750 ms (80 pal/min). Un error de
 *  dedo (300 s en vez de 30) no puede volver loco al contador. */
export const RITMO_MIN_MS = 150;
export const RITMO_MAX_MS = 750;

/**
 * El ritmo de UN ejemplo: el más lento (ms por palabra, entero, dentro del tope) con el que el
 * contador de HÜE —que redondea hacia arriba plano por plano, como {@link readTimeS}— no pasa
 * de los segundos hablados que dijo el equipo. Con el total ÷ palabras el contador quedaba
 * corto en el redondeo: 6 planos de 13 palabras que el equipo lee en 24 s daban 308 ms y el
 * contador volvía a decir 30 s; así da 307 ms y vuelve a decir 24 s.
 */
export function ritmoDeEjemplo(palabrasPlano: readonly number[], segundosHablados: number): number {
  const total = (ms: number) => palabrasPlano.reduce((n, w) => n + (w > 0 ? Math.ceil((w * ms) / 1000) : 0), 0);
  if (total(RITMO_MIN_MS) > segundosHablados) return RITMO_MIN_MS;
  // El total sólo crece con el ritmo: búsqueda binaria del mayor ritmo que cabe.
  let lo = RITMO_MIN_MS;
  let hi = RITMO_MAX_MS;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    if (total(mid) <= segundosHablados) lo = mid;
    else hi = mid - 1;
  }
  return lo;
}

/**
 * El ritmo que HÜE aprendió de un cliente, en ms por palabra (C1, 2026-12-17). Cada vez que
 * el equipo corrige los segundos de un guion queda un ejemplo ({@link ritmoDeEjemplo}).
 * `muestras` va de la MÁS NUEVA a la más vieja. De cada tarea cuenta sólo su última
 * corrección (corregir tres veces la misma tarea no vale por tres), de las últimas
 * {@link MUESTRAS_MAX} tareas se toma la MEDIANA (un ejemplo raro no la mueve) y con menos
 * de {@link MUESTRAS_MIN} ejemplos se queda el ritmo de siempre. Siempre entero.
 */
export function ritmoDeMuestras(muestras: readonly MuestraLectura[]): number {
  const vistas = new Set<string>();
  const ritmos: number[] = [];
  for (const m of muestras) {
    if (ritmos.length >= MUESTRAS_MAX) break;
    if (m.idea_id) {
      if (vistas.has(m.idea_id)) continue;
      vistas.add(m.idea_id);
    }
    const hablado = m.segundos_equipo - m.legal_s;
    const palabras = (m.palabras_plano ?? []).reduce((n, w) => n + Math.max(0, w), 0);
    if (palabras < PALABRAS_MIN_MUESTRA || hablado <= 0) continue;
    ritmos.push(ritmoDeEjemplo(m.palabras_plano, hablado));
  }
  if (ritmos.length < MUESTRAS_MIN) return MS_POR_PALABRA;
  ritmos.sort((a, b) => a - b);
  const mitad = Math.floor(ritmos.length / 2);
  const mediana = ritmos.length % 2 ? ritmos[mitad] : (ritmos[mitad - 1] + ritmos[mitad]) / 2;
  return Math.min(RITMO_MAX_MS, Math.max(RITMO_MIN_MS, Math.round(mediana)));
}

/** Palabras habladas que caben en `segundos` a un ritmo dado (para el writer). */
export const palabrasEnSegundos = (segundos: number, msPorPalabra: number = MS_POR_PALABRA): number =>
  Math.round((segundos * 1000) / msPorPalabra);

/**
 * La cortinilla legal SIEMPRE dura 2 segundos en pantalla — regla dura (Pedro),
 * sin importar cuánto texto tenga el legal. El total de lectura suma exactamente
 * estos 2s cuando la tarea lleva legal (0 si no), y el writer los RESERVA del
 * presupuesto de diálogo. Nunca medir el read-time del texto legal: inflaba el total
 * (un legal largo saltaba a +12s en vez de +2s).
 */
export const LEGAL_SECONDS = 2;

/**
 * ¿Esta plantilla lleva CORTINILLA DE CIERRE (legales) obligatoria? Video (guion) y
 * estático la llevan — su bloque "Legales" se edita en la tarea (BloqueLegal). Copies no
 * tiene cortinilla. Sirve para GATEAR el "Mandar a revisión": no se manda sin legal.
 * (Pedro 2026-09-03)
 */
export const requiereCortinilla = (plantilla: Plantilla): boolean => plantilla !== "copies";

/**
 * Colchón MÍNIMO en segundos entre la duración objetivo del guión y el TOPE del rango
 * (Pedro, 2026-08-27). Para un valor único ("30") el rango es de 0, así que este mínimo
 * es lo único que separa el objetivo del tope: "30" → objetivo 26, y el 30 nunca se
 * rebasa. Para un rango ancho, la mitad del rango ya supera este mínimo y manda ella.
 */
export const COLCHON_MIN_S = 4;

export type Rango = { min: number; max: number };

/**
 * "15-30s" → {min:15,max:30} · "30s" → {min:30,max:30} · "10-40s" → 10..40
 * "-" y lo que no se pueda leer → null (misma convención que required.ts).
 */
export function parseDuracion(texto: string | null | undefined): Rango | null {
  const t = (texto ?? "").trim();
  if (!t || t === "-") return null;
  const nums = t.match(/\d+/g);
  if (!nums?.length) return null;
  const n = nums.map(Number);
  return { min: n[0], max: n.length > 1 ? n[n.length - 1] : n[0] };
}

/**
 * Presupuesto de DIÁLOGO en segundos para el writer: la duración OBJETIVO MENOS la
 * cortinilla legal fija ({@link LEGAL_SECONDS}). El diálogo total del guión debe caber
 * aquí; el legal se agrega aparte y ocupa esos 2s reservados, de modo que
 * (diálogo + legal) ≤ duración. `null` si no hay duración legible (entonces no se
 * enforcea tope). Piso de 1s para no dar un tope ≤0.
 *
 * La duración objetivo NUNCA se sienta pegada al tope (Pedro, 2026-08-27): apuntar al
 * máximo dejaba el video en el borde superior y los guiones fallaban por tiempo. La
 * regla es una sola: OBJETIVO = tope − colchón, donde el colchón es la mitad del rango
 * PERO al menos {@link COLCHON_MIN_S}s. Así:
 *   · rango ancho "30-40" → colchón 5 → objetivo 35 (el centro, "no more than 35").
 *   · valor único "30" (rango de 0) → colchón mínimo 4 → objetivo 26; el 30 es un TOPE
 *     DURO que nunca se debe rebasar, y el colchón garantiza aterrizar ≥4s por debajo.
 *   · rango angosto "30-35" → medio colchón 2.5 < 4 → se fuerza a 4 → objetivo 31.
 * El máx del rango es siempre el límite crítico; el colchón deja aire para el redondeo y
 * la locución real. Fan-out: se toma el objetivo más largo (el guión maestro cabe en
 * todas). Floor para sesgar apenas por debajo, nunca por encima.
 */
export function presupuestoDialogoS(duracion: string[] | null | undefined): number | null {
  const objetivos = (duracion ?? [])
    .map((d) => parseDuracion(d))
    .filter((r): r is Rango => r !== null)
    .map((r) => r.max - Math.max(COLCHON_MIN_S, (r.max - r.min) / 2));
  if (!objetivos.length) return null;
  return Math.max(1, Math.floor(Math.max(...objetivos)) - LEGAL_SECONDS);
}

// Aquí vivía compararDuracion(): juzgaba el diálogo contra la Duración y pintaba
// el read-time de verde/rojo. Se quitó a petición de Pedro — "no lo adaptes
// basado en cuánto escrito está en el diálogo, no hay necesidad". La Duración se
// escribe a mano en la cabecera y es la que manda sobre el nombre del archivo;
// el read-time se queda como dato, sin veredicto.
// parseDuracion SÍ se conserva: las reglas contextuales la usan (DUR30_MIN5_BENEF).

// ─────────────────────────────────────────────────────────────
// Placeholders
// ─────────────────────────────────────────────────────────────
// Lo escrito en el deck son INSTRUCCIONES de qué llenar, no contenido (Pedro).
// Por eso van como placeholder y nunca como valor inicial — hay un test que
// afirma que ninguno de estos strings aparece jamás como dato.

/**
 * Real Person y Normal NO son la misma plantilla.
 *
 * Diferencias que salen del deck del cliente:
 *   Real Person  → "Plano N - int. locación - MS", Hook narrativo + Hook visual
 *                  con viñetas, y habla una "Actriz / Actor". Nota global:
 *                  "1 actriz / 1 actor en todo el video / # outfits."
 *   Normal       → "Plano N - fondo", guía entre corchetes (Informativo /
 *                  Conversaciones / Testimoniales / Formato innovador), y habla
 *                  una voz en off: "Mujer/Hombre (V.O)".
 */
export type VarianteGuion = "real" | "normal";

const VARIANTE_POR_TIPO: Record<string, VarianteGuion> = {
  "RP Video": "real",
  "Normal Video": "normal",
  "AIGC video": "normal",
  GIF: "normal",
};

export function varianteGuion(tipo: string | undefined | null): VarianteGuion {
  return VARIANTE_POR_TIPO[(tipo ?? "").trim()] ?? "normal";
}

const GUION_REAL = {
  titulo: "Plano 1 - int. locación - MS",
  hook_narrativo:
    "Problema urgente y cómo se resolvió · Recompensa inmediata en 1ra persona (ya me aprobaron, ya la tengo) · Tendencia · Curiosidad o morbo",
  hook_visual:
    "Tomas experimentales (ángulos creativos, cenitales, manos haciendo algo random, copy en objetos) · Tema o estilo visual (sketch, canciones, personajes, testimonios)",
  accion: "Cambio de fondo y/o acción",
  copy_in: "Texto que aparece en pantalla",
  cta: "Texto del botón",
  sfx: "Música / sonidos",
  gfx: "Imágenes / emojis",
  edicion: "Reencuadre / B-roll / insert / transición",
  dialogo: "Lo que dice la actriz o el actor",
} as const;

const GUION_NORMAL = {
  titulo: "Plano 1 - fondo",
  hook_narrativo:
    "Informativo: hablar directo al usuario e iniciar con pregunta · Conversaciones entre personajes · Testimoniales con problema al iniciar · Información práctica: qué es y cómo pedirlo",
  hook_visual: "Formato innovador: DIY, collage, stickers…",
  accion: "Cambio de fondo / acción",
  copy_in: "Texto que aparece en pantalla",
  cta: "Texto del botón",
  sfx: "Música / sonidos",
  gfx: "Imágenes / emojis",
  edicion: "Reencuadre / B-roll / insert / transición",
  dialogo: "1 o 2 selling points · máx. 5 seg de diálogo",
} as const;

export function placeholdersGuion(tipo: string | undefined | null) {
  return varianteGuion(tipo) === "real" ? GUION_REAL : GUION_NORMAL;
}

/** Quién habla, según la variante. Sale literal del deck. */
export function voz(tipo: string | undefined | null): string {
  return varianteGuion(tipo) === "real" ? "Actriz / Actor" : "Mujer/Hombre (V.O)";
}

/** Nota que en el deck va sobre el Plano 1 de Real Person, y sólo ahí. */
export function notaGlobal(tipo: string | undefined | null): string | null {
  return varianteGuion(tipo) === "real"
    ? "1 actriz / 1 actor en todo el video · # outfits"
    : null;
}

/** Se conserva para los tests que ya lo usan (es la variante Real). */
export const PLACEHOLDER_GUION = GUION_REAL;

export const PLACEHOLDER_ESTATICO = {
  copy_titulo: "Beneficio principal",
  copy_subtitulo: "Dos o tres beneficios secundarios",
  copy_cta: "Texto del botón",
  legales_extra: "Sólo si hace falta algo además del legal de la biblioteca",
  referencia_url: "https://…",
  referencia_nota: "Tarjeta protagonista, look limpio, foco en 1.91:1",
} as const;

/**
 * Encabezado de un plano en Modo Lectura y en el portal. El guión pegado guarda el
 * número DENTRO del título ("PLANO 3 - EXT. COCHERA - MCU"); al mover, insertar o
 * borrar planos ese número quedaba viejo y el portal mostraba "Plano 3" antes que
 * "Plano 2". El número escrito se cambia por el lugar real del plano (`n`); el resto
 * del título se respeta. Sin número escrito, se le pone delante. (Pedro 2026-11-10)
 */
export function encabezadoPlano(titulo: string | null | undefined, n: number): string {
  const t = (titulo ?? "").trim();
  const resto = t.replace(/^plano\s*#?\s*\d+\s*(?:[-–—:.|]\s*)?/i, "").trim();
  return resto ? `Plano ${n} - ${resto}` : `Plano ${n}`;
}

/** Un plano nuevo llega VACÍO. Las instrucciones son placeholder, no dato. */
export function nuevoPlano(orden: number) {
  return {
    orden,
    titulo: null,
    hook_narrativo: null,
    hook_visual: null,
    accion: null,
    copy_in: null,
    cta: null,
    sfx: null,
    gfx: null,
    edicion: null,
    dialogo: null,
    es_cierre: false,
  };
}

export function nuevoEstatico(orden: number) {
  return {
    orden,
    copy_titulo: null,
    copy_subtitulo: null,
    copy_cta: null,
    legales_extra: null,
    referencia_url: null,
    referencia_nota: null,
    notas: null,
  };
}

/** Estados TERMINALES: el trabajo ya salió de producción. */
export const ESTADOS_CERRADOS: AssetStatus[] = ["completed", "published", "delivered"];

/**
 * Estados en los que el cuerpo se CONGELA para quien no es lead.
 *
 * = los terminales + `under_review` + `pre_approved` (0127: revisada, falta el «Aprobar»;
 * sigue en manos de los leads). Entregar a revisión es soltar la pluma: mientras
 * el lead revisa, el especialista no sigue editando — si no, el lead revisa un blanco
 * móvil y las correcciones que fija apuntan a un texto que ya cambió (Pedro 2026-09-01).
 * El LEAD sí puede editar (canOverrideStatus): es su turno.
 * Vuelve a estar editable al mandarlo a correcciones (in_corrections), que es cuando
 * la tarea regresa a la cancha del especialista.
 */
export const ESTADOS_SOLO_LECTURA: AssetStatus[] = [...ESTADOS_CERRADOS, "under_review", "pre_approved"];

/** Por qué está congelada, en palabras del usuario. Los dos casos de
 *  `ESTADOS_SOLO_LECTURA` no son lo mismo: "en revisión" es temporal y vuelve sola;
 *  "cerrada" es terminal y necesita que un lead la reabra. */
export function motivoSoloLectura(status: AssetStatus): string {
  if (status === "under_review") return "Está en revisión con el lead — no se edita hasta que te la devuelva.";
  if (status === "pre_approved") return "Está pre-aprobada, esperando el «Aprobar» de un lead — no se edita hasta que te la devuelvan.";
  return "Esta tarea ya está cerrada. Pídele a un lead que la reabra.";
}
