// Lógica PURA para capturar un brief nuevo (y compartida con el import del sheet).
//
// Sin `server-only`, sin Supabase, sin alias `@/` en imports de VALOR (el harness
// de tests corre los .ts con node directo y no resuelve `@/`). Así este módulo se
// puede probar solo, importar desde un client component (BriefBuilder) Y desde la
// server action (crearBrief) — una sola fuente para el mapeo draft → tarea.
//
// El import del sheet (sync/import.ts) reusa labelToCode/splitIdeaCode/cleanSize/
// list de aquí, para que capturar-a-mano y capturar-del-sheet nunca discrepen.

import { buildFilenameFormula, namingKindForTipo, numeroVersion, ORDEN_DIDI } from "./filename.ts";
import type { ReglasTamano } from "./formulario-cliente.ts";
import { missingRequired } from "./required.ts";
import { mesToken } from "./mes-token.ts";
import type { SheetColumn, SheetRow } from "./sheet-sync.ts";
import type { Track } from "./vocab.ts";

// ── Helpers puros (movidos desde sync/import.ts — una sola definición) ──

/** "Card, Préstamos" → ["Card","Préstamos"]. Vacío → []. */
export const list = (v?: string): string[] =>
  v ? v.split(",").map((s) => s.trim()).filter(Boolean) : [];

/**
 * El sheet a veces trae píxeles: "1:1 (1080*1080)". Sólo la proporción va al
 * nombre de archivo — el paréntesis es una nota. Sin esto el token salía
 * "1X110801080".
 */
export const cleanSize = (s: string): string => s.replace(/\s*\(.*?\)\s*/g, "").trim();

/** Quita acentos y normaliza para comparar nombres/labels. */
export const fold = (s: string): string =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").trim().toLowerCase();

/**
 * El sheet guarda LABELS ("Ilustración"); los nombres de archivo necesitan CODES
 * ("ILLUS"). Pasar el label directo producía "ILUSTRACIN". Los valores
 * desconocidos pasan tal cual en vez de desaparecer.
 */
export function labelToCode(
  vocab: { set: string; code: string; label_es: string; track: string }[],
  set: string,
  track: string,
  label: string,
): string {
  if (!label) return "";
  const target = fold(label);
  const match =
    vocab.find(
      (v) => v.set === set && fold(v.label_es) === target && (v.track === track || v.track === "both"),
    ) ?? vocab.find((v) => v.set === set && fold(v.code) === target);
  return match?.code ?? label;
}

type FilaVocab = { set: string; code: string; label_es: string; track: string };

/**
 * Las listas del cliente que valen para un brief: las de la división elegida y las de
 * todas. UNA fuente para el servidor (lo que se guarda) y para la vista previa del
 * formulario (lo que se ve), para que el nombre de archivo no diga ILUSTRACIN en
 * pantalla y ILLUS en la base (prueba de Quiksilver, 2026-12-10).
 */
export function vocabDelBrief(
  listas: { set: string; code: string; label: string; divisionId: string | null }[],
  divisionId: string | null,
  track: string,
): FilaVocab[] {
  return listas
    .filter((e) => e.divisionId === null || e.divisionId === divisionId)
    .map((e) => ({ set: e.set, code: e.code, label_es: e.label, track: e.divisionId ? track : "both" }));
}

/** Etiqueta → código como lo guarda el servidor (Género, Formato). */
export type ACodigo = (set: string, label: string) => string;
export const aCodigoCon = (vocab: FilaVocab[], track: string): ACodigo =>
  (set, label) => labelToCode(vocab, set, track, label);

/** "A4" → {letter:"A", variant:4}.  "B" → {letter:"B", variant:1}. */
export function splitIdeaCode(raw: string): { letter: string; variant: number } {
  const m = (raw || "").trim().match(/^([A-Za-z]+)\s*(\d*)$/);
  if (!m) return { letter: "X", variant: 1 };
  return { letter: m[1].toUpperCase(), variant: m[2] ? Number(m[2]) : 1 };
}

// ── Validez tamaño × plataforma (mismo criterio que el preview del intake) ──
// Las reglas son DEL CLIENTE (cliente_tamanos + plataformas_con_regla); el import
// del sheet pasa REGLAS_DIDI de brand.ts. Una plataforma sin regla (DiDi: EC) o un
// tamaño que la tabla no conoce (2736 x 1260, uno tecleado) quedan ABIERTOS.
export function isAllowed(
  media: "video" | "static",
  size: string,
  plat: string,
  marca: string | null | undefined,
  reglas: ReglasTamano,
): boolean {
  if (!reglas.conRegla.includes(plat)) return true;
  const tabla = reglas.porMarca[fold(marca ?? "")] ?? reglas.base;
  const allowed = tabla?.[media]?.[size];
  if (!allowed) return true;
  return allowed.includes(plat);
}

/** Orden de los códigos dentro de un RRSS juntado (DiDi, 2026-12-14): FB, luego TT, luego GG. */
export const ORDEN_RRSS = ["FB", "TT", "GG"] as const;

/**
 * Los códigos de plataforma que lleva UN tamaño: uno por archivo.
 *
 * Las plataformas de la tarea que la tabla del cliente pone en ese tamaño van JUNTAS
 * en un solo archivo (9:16 con Facebook + Google → "FBGG", nunca un archivo de FB y
 * otro de GG), en el orden de ORDEN_RRSS. Lo que queda ABIERTO (una plataforma sin
 * regla, como EC de DiDi, o un tamaño que la tabla no conoce) sigue siendo un archivo
 * por plataforma, como antes. Lo usan el brief a mano y el import del sheet.
 */
export function plataformasDelTamano(
  media: "video" | "static",
  size: string,
  plats: readonly string[],
  marca: string | null | undefined,
  reglas: ReglasTamano,
): string[] {
  const unicas = [...new Set(plats.map((p) => p.trim()).filter(Boolean))];
  const tabla = reglas.porMarca[fold(marca ?? "")] ?? reglas.base;
  const conTabla = !!tabla?.[media]?.[size];
  const validas = unicas.filter((p) => isAllowed(media, size, p, marca, reglas));
  const regida = (p: string) => conTabla && reglas.conRegla.includes(p);
  const juntas = validas.filter(regida);
  const sueltas = validas.filter((p) => !regida(p));
  const pos = (p: string) => {
    const i = (ORDEN_RRSS as readonly string[]).indexOf(p);
    // Fuera de FB/TT/GG manda el orden de la lista del cliente, no el de la tarea:
    // "IG,YT" y "YT,IG" deben dar el mismo nombre.
    return i === -1 ? ORDEN_RRSS.length + reglas.conRegla.indexOf(p) : i;
  };
  const out = juntas.length ? [[...juntas].sort((a, b) => pos(a) - pos(b)).join("")] : [];
  return [...out, ...sueltas];
}

// ── El borrador de una tarea, tal cual lo edita el BriefBuilder ──
// Los campos de ChipSelect son arrays (los single-select traen 0 o 1 elemento,
// igual que el intake-form original). Los de texto libre son strings.
export type TaskDraft = {
  id: string; // id de cliente (crypto.randomUUID)
  entrega: string[]; // # Entrega (single)
  asignacion: string[];
  marca: string[]; // single
  comentariosLeads: string;
  peloteo: string;
  concepto: string;
  sellingPoints: string;
  referencias: string; // → trend
  plataforma: string[];
  tipoAsset: string[]; // single
  formato: string[]; // single
  tamano: string[];
  duracion: string[]; // pastillas de duración (10-15, 20-30…); cada una es un juego de archivos
  numIdea: string; // # Idea, ej. "A1"
  version: string; // "V1"
  genero: string[]; // single
  naming: string;
};

/** Lo que vive en el ENCABEZADO del brief (no por tarjeta). */
export type BriefHeader = {
  /** La división del cliente (null si el cliente no tiene divisiones). El track sale de ella. */
  divisionId: string | null;
  title: string; // requerido — briefs.title es NOT NULL
  briefName: string;
  mes: string; // alimenta mes_code en cada tarea
};

export type CrearBriefInput = {
  header: BriefHeader;
  tasks: TaskDraft[];
};

const first = (a: string[]): string => a[0] ?? "";

/** Un borrador → objeto tipo SheetRow, para reusar missingRequired() tal cual. */
export function draftToSheetRow(t: TaskDraft): SheetRow {
  const row = {
    "# Entrega": first(t.entrega),
    Asignación: t.asignacion.join(", "),
    "Comentarios Leads": t.comentariosLeads,
    Peloteo: t.peloteo,
    Marca: first(t.marca),
    Plataforma: t.plataforma.join(", "),
    "Tipo de Asset": first(t.tipoAsset),
    Formato: first(t.formato),
    Concepto: t.concepto,
    "Selling Points": t.sellingPoints,
    Referencias: t.referencias,
    Tamaño: t.tamano.join(", "),
    Duración: t.duracion.join(", "),
    "# Idea": t.numIdea,
    Versión: t.version,
    Género: first(t.genero),
    Naming: t.naming,
  } as Partial<Record<SheetColumn, string>>;
  return row as SheetRow;
}

/** Los campos obligatorios que le faltan a un borrador (mismo gate que el import). */
export function faltantesDraft(t: TaskDraft): SheetColumn[] {
  return missingRequired(draftToSheetRow(t));
}

/**
 * La siguiente variante libre para una letra, entre los borradores actuales.
 * Se usa al DUPLICAR una tarjeta (A1 → A2), para no chocar por defecto.
 */
export function nextVariantForLetter(drafts: TaskDraft[], letter: string): number {
  let max = 0;
  for (const d of drafts) {
    const s = splitIdeaCode(d.numIdea);
    if (s.letter === letter && s.variant > max) max = s.variant;
  }
  return max + 1;
}

/**
 * Detecta `# Idea` repetidos DENTRO del brief. En la base no pueden existir dos
 * "A1" en la misma familia (unique (family_id, variant_number)); en vez de
 * renombrar en silencio (que sería inventar), se bloquean y la persona los
 * corrige. Devuelve el set de ids de tarjeta en conflicto.
 */
export function idsIdeaRepetida(drafts: TaskDraft[]): Set<string> {
  const porClave = new Map<string, string[]>();
  for (const d of drafts) {
    const s = splitIdeaCode(d.numIdea);
    const clave = `${s.letter}${s.variant}`;
    porClave.set(clave, [...(porClave.get(clave) ?? []), d.id]);
  }
  const dup = new Set<string>();
  for (const ids of porClave.values()) {
    if (ids.length > 1) ids.forEach((id) => dup.add(id));
  }
  return dup;
}

// ── Cálculo de entregables (tamaño × plataforma × duración), reusado en preview y payload ──
export type AssetCombo = { tamano_code: string; plataforma_code: string; duracion_code: string };

/**
 * Los combos válidos de una tarjeta: tamaño × plataforma × DURACIÓN. Cada
 * duración (pastilla) genera su propio juego de archivos. Los estáticos no duran
 * → una sola "duración" vacía. Un video sin duración también usa la vacía (el
 * token se omite del nombre, como antes con "-"). Los Copies (que no generan
 * archivos) devuelven []. WYSIWYG: esto alimenta el conteo del preview Y las
 * filas de assets que crea el RPC — nunca pueden discrepar.
 */
export function combosDeTarjeta(t: TaskDraft, reglas: ReglasTamano): AssetCombo[] {
  const tipo = first(t.tipoAsset);
  if (!tipo) return [];
  // Copies no generan archivos (un copy es texto: ni proporción ni archivo).
  if (tipo === "Copies") return [];
  const kind = namingKindForTipo(tipo);
  const media = kind === "static" ? "static" : "video";
  // Dedupe: dos pastillas iguales generarían dos combos idénticos (mismo nombre
  // de archivo). El intake ya lo evita, pero se blinda aquí también.
  const cleanDurs = [...new Set(t.duracion.map((d) => d.trim()).filter(Boolean))];
  const durs = media === "static" ? [""] : cleanDurs.length ? cleanDurs : [""];
  const out: AssetCombo[] = [];
  for (const size of t.tamano.map(cleanSize).filter(Boolean)) {
    for (const plat of plataformasDelTamano(media, size, t.plataforma, first(t.marca), reglas)) {
      for (const dur of durs) {
        out.push({ tamano_code: size, plataforma_code: plat, duracion_code: dur });
      }
    }
  }
  return out;
}

/**
 * Lo que la fórmula del cliente deja fuera no se pide (fase 4, Pedro 2026-12-09):
 * sin «idea», # Idea se numera solo por orden de tarjeta (A1, A2…), porque el tablero,
 * el portal y la búsqueda distinguen las tareas con él; sin «version», Versión es V1.
 * Lo usan el formulario y el servidor (el servidor no confía en lo que llega).
 */
export function ajustarPorFormula(tasks: TaskDraft[], formula: readonly string[]): TaskDraft[] {
  const conIdea = formula.includes("idea");
  const conVersion = formula.includes("version");
  if (conIdea && conVersion) return tasks;
  return tasks.map((t, i) => ({
    ...t,
    numIdea: conIdea ? t.numIdea : `A${i + 1}`,
    version: conVersion ? t.version : "V1",
  }));
}

/**
 * Tarjetas con un nombre de archivo que sale dos veces en el brief. Sin # Idea en la
 * fórmula dos tarjetas pueden dar el mismo nombre, y la base no lo impide: se bloquea
 * aquí, como el # Idea repetido. Con la fórmula de DiDi no pasa (el # Idea ya es único).
 */
export function idsNombreRepetido(
  tasks: TaskDraft[], mes: string, reglas: ReglasTamano, formula: readonly string[], aCodigo?: ACodigo,
): Set<string> {
  const duenos = new Map<string, string[]>();
  for (const t of tasks) {
    for (const n of nombresDeTarjeta(t, mes, reglas, formula, aCodigo)) duenos.set(n, [...(duenos.get(n) ?? []), t.id]);
  }
  const dup = new Set<string>();
  for (const ids of duenos.values()) if (ids.length > 1) ids.forEach((id) => dup.add(id));
  return dup;
}

/** Los nombres de archivo que se verán/crearán para una tarjeta (para el preview), con la fórmula del cliente. */
export function nombresDeTarjeta(
  t: TaskDraft, mes: string, reglas: ReglasTamano, formula: readonly string[] = ORDEN_DIDI,
  /** Sin él, Género y Formato van como etiqueta (pruebas viejas); el formulario y el servidor lo pasan. */
  aCodigo?: ACodigo,
): string[] {
  const cod = (set: string, label: string) => (aCodigo ? aCodigo(set, label) : label);
  const tipo = first(t.tipoAsset);
  if (!tipo) return [];
  const kind = namingKindForTipo(tipo);
  const mesTok = mesToken(mes);
  const version = numeroVersion(t.version); // la MISMA cuenta que guarda construirTarea
  return combosDeTarjeta(t, reglas).map((c) =>
    buildFilenameFormula(formula, {
      kind,
      base: t.naming,
      tamano: c.tamano_code,
      duracion: c.duracion_code,
      genero: cod("genero", first(t.genero)),
      formato: cod("formato", first(t.formato)),
      idea: t.numIdea,
      plataforma: c.plataforma_code,
      version,
      mes: mesTok,
    }),
  );
}

// ── Construcción del payload para el RPC (lo llama la server action) ──
// La server action resuelve vocab/members/marcas contra la base y pasa esto puro.

export type TaskPayload = {
  family_letter: string;
  variant_number: number;
  marca_id: string | null;
  naming_base: string | null;
  naming_kind: "real" | "normal" | "static";
  genero_code: string | null;
  formato_code: string | null;
  plataformas: string[];
  tamanos: string[];
  duracion: string[];
  tipo_code: string | null;
  tipo_asset: string | null;
  entrega_num: string | null;
  entrega_final: string | null;
  concepto: string | null;
  selling_points: string[];
  comentarios_creativo: string | null;
  peloteo_raw: string | null;
  trend: string | null;
  member_ids: string[];
  /** El lead de la tarea (uno de member_ids) o null. 0116 lo marca con es_lead. */
  lead_id: string | null;
  /** La Versión de la tarjeta (V3 → 3). 0122: el RPC la escribe en cada archivo; antes, 1. */
  version: number;
  assets: AssetCombo[];
};

type Resuelto = {
  vocab: { set: string; code: string; label_es: string; track: string }[];
  memberIdPorNombre: Map<string, string>; // fold(name) → id (ya filtrado por track)
  /** Quién puede ser lead de la tarea: 1 = rol Lead, 2 = admin/master (globales). Sin entrada = especialista. */
  rangoLead?: Map<string, number>;
  marcaIdPorNombre: Map<string, string>; // fold(name) → id
  reglas: ReglasTamano; // tabla tamaño↔plataforma del cliente
};

const nn = (s: string): string | null => (s.trim() ? s.trim() : null);

/**
 * El lead de la tarea entre los elegidos en «Asignación»: el primero con rol Lead; si no
 * hay, el primer admin/master. Los demás quedan como especialistas. Es la regla de un lead
 * por tarea del tablero (rpc_set_assignees); el import del sheet toma el lead de su columna.
 */
export function elegirLead(memberIds: string[], rango: Map<string, number> | undefined): string | null {
  if (!rango) return null;
  let mejor: string | null = null;
  let mejorRango = Infinity;
  for (const id of memberIds) {
    const r = rango.get(id);
    if (r !== undefined && r < mejorRango) { mejor = id; mejorRango = r; }
  }
  return mejor;
}

/** Un borrador → la tarea resuelta que entiende el RPC. */
export function construirTarea(t: TaskDraft, track: Track, r: Resuelto): TaskPayload {
  const tipo = first(t.tipoAsset);
  const kind = tipo ? namingKindForTipo(tipo) : "real";
  const { letter, variant } = splitIdeaCode(t.numIdea);
  const memberIds = t.asignacion
    .map((n) => r.memberIdPorNombre.get(fold(n)))
    .filter((id): id is string => Boolean(id));
  const marcaId = r.marcaIdPorNombre.get(fold(first(t.marca))) ?? null;
  return {
    family_letter: letter,
    variant_number: variant,
    marca_id: marcaId,
    naming_base: nn(t.naming),
    naming_kind: kind,
    genero_code: labelToCode(r.vocab, "genero", track, first(t.genero)) || null,
    formato_code: labelToCode(r.vocab, "formato", track, first(t.formato)) || null,
    plataformas: t.plataforma,
    tamanos: t.tamano.map(cleanSize).filter(Boolean),
    duracion: t.duracion.map((d) => d.trim()).filter(Boolean),
    tipo_code: nn(tipo),
    tipo_asset: nn(tipo),
    entrega_num: nn(first(t.entrega)),
    entrega_final: null,
    concepto: nn(t.concepto),
    selling_points: t.sellingPoints.trim() ? [t.sellingPoints.trim()] : [],
    comentarios_creativo: nn(t.comentariosLeads),
    peloteo_raw: nn(t.peloteo),
    trend: nn(t.referencias),
    member_ids: memberIds,
    lead_id: elegirLead(memberIds, r.rangoLead),
    version: numeroVersion(t.version),
    assets: combosDeTarjeta(t, r.reglas),
  };
}

/**
 * Los campos que se pueden copiar a otras tarjetas (por campo o en lote).
 * `# Idea` NO está: es la identidad y se maneja aparte (duplicar autoincrementa).
 * El orden es el de lectura de la tarjeta.
 */
export const CAMPOS_COPIABLES: { key: keyof TaskDraft; label: string }[] = [
  { key: "naming", label: "Naming" },
  { key: "version", label: "Versión" },
  { key: "marca", label: "Marca" },
  { key: "asignacion", label: "Asignación" },
  { key: "tipoAsset", label: "Tipo de Asset" },
  { key: "formato", label: "Formato" },
  { key: "plataforma", label: "Plataforma" },
  { key: "tamano", label: "Tamaño" },
  { key: "genero", label: "Género" },
  { key: "duracion", label: "Duración" },
  { key: "concepto", label: "Concepto" },
  { key: "comentariosLeads", label: "Comentarios Leads" },
  { key: "peloteo", label: "Peloteo" },
  { key: "sellingPoints", label: "Selling Points" },
  { key: "referencias", label: "Referencias" },
];

/** ¿El campo de una tarjeta tiene valor? (para ofrecer sólo lo lleno al copiar). */
export function campoLleno(v: string | string[]): boolean {
  return Array.isArray(v) ? v.length > 0 : v.trim().length > 0;
}

/** Los campos copiables que YA tienen valor en una tarjeta. */
export function camposLlenos(t: TaskDraft): { key: keyof TaskDraft; label: string }[] {
  return CAMPOS_COPIABLES.filter((c) => campoLleno(t[c.key]));
}

/** Una tarjeta en blanco lista para editar. `id` lo pone quien llama. */
export function tarjetaEnBlanco(id: string): TaskDraft {
  return {
    id,
    entrega: [],
    asignacion: [],
    marca: [],
    comentariosLeads: "",
    peloteo: "",
    concepto: "",
    sellingPoints: "",
    referencias: "",
    plataforma: [],
    tipoAsset: [],
    formato: [],
    tamano: [],
    duracion: [],
    numIdea: "",
    version: "V1",
    genero: [],
    naming: "",
  };
}
