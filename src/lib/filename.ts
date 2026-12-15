// Filename builder — MUST mirror produccion.build_filename() in the DB exactly.
// The DB (trigger) is authoritative; this is for live preview in the intake UI.
// Pinned to the DB by the contract test in scripts/test-db.mjs.
import type { NamingKind } from "@/lib/database.types";

// Mirror of produccion.norm_token(): ':'→'x', drop spaces & slashes
// (so Género "N/A" becomes "NA" and is omitted), keep hyphens/dots because
// real filenames carry them (e.g. "20-30s", "1.91x1"). Uppercase.
export function normToken(t: string | null | undefined): string {
  return (t ?? "")
    .replace(/:/g, "x")
    .replace(/[^A-Za-z0-9.\-]/g, "")
    .toUpperCase();
}

export type FilenameTokens = {
  kind: NamingKind;
  base: string | null | undefined;
  tamano: string | null | undefined;
  duracion?: string | null;
  genero?: string | null;
  formato?: string | null;
  idea: string | null | undefined;
  plataforma: string | null | undefined;
  version: number;
  mes: string | null | undefined;
};

/**
 * Las piezas de una fórmula de nombre, en el orden de DiDi (la de siempre). Cada cliente
 * guarda la suya en `cliente_ajustes.formula_nombre` (Admin › Clientes › Ajustes); los
 * nombres y textos para la pantalla viven en `ajustes-cliente.ts` (PIEZAS).
 */
export const ORDEN_DIDI = [
  "naming", "tamano", "duracion", "genero", "formato", "media",
  "idea", "plataforma", "version", "mes", "firma",
] as const;
export type PiezaNombre = (typeof ORDEN_DIDI)[number];

/**
 * Espejo EXACTO de produccion.build_filename_formula() (0114): las mismas piezas que
 * siempre, en el orden de la fórmula. Una pieza desconocida se ignora.
 */
export function buildFilenameFormula(formula: readonly string[], t: FilenameTokens): string {
  const g = normToken(t.genero);
  const pieza = (p: string): string => {
    switch (p) {
      case "naming": return normToken(t.base);
      case "tamano": return normToken(t.tamano);
      case "duracion": return t.kind !== "static" ? normToken(t.duracion) : ""; // un estático no dura
      case "genero": return g !== "NA" ? g : ""; // «N/A» no se escribe
      case "formato": return t.kind === "real" ? "REAL" : normToken(t.formato);
      case "media": return t.kind === "static" ? "STATIC" : "VIDEO";
      case "idea": return "IDEA" + normToken(t.idea);
      case "plataforma": return normToken(t.plataforma);
      case "version": return "V" + (t.version ?? 1).toString();
      case "mes": return normToken(t.mes);
      case "firma": return "RN"; // firma fija de Rünna
      default: return "";
    }
  };
  // Nunca un token vacío: un campo que falta no deja «A__B».
  return formula.map(pieza).filter((p) => p !== "").join("_");
}

/**
 * El número de la Versión tal como la escriben («V3», «v3», «3»). Vacío o sin número → 1.
 * Lo usan la importación del sheet y el Nuevo brief: antes los dos guardaban 1 siempre,
 * y una tarea V3 del sheet salía V1 en el nombre del archivo (Pedro, 2026-12-15).
 */
export function numeroVersion(s: string | null | undefined): number {
  const m = (s ?? "").match(/\d+/);
  const n = m ? parseInt(m[0], 10) : NaN;
  return Number.isInteger(n) && n >= 1 && n <= 999 ? n : 1;
}

/** El nombre de DiDi (la fórmula de siempre). Espejo de produccion.build_filename(). */
export function buildFilename(t: FilenameTokens): string {
  return buildFilenameFormula(ORDEN_DIDI, t);
}

// Validate a manual override against the general token shape (matches the DB CHECK).
export function isValidOverride(name: string): boolean {
  return /^[A-Z0-9.\-]+(_[A-Z0-9.\-]+)+$/.test(name);
}

// Tipo de Asset (sheet vocabulary) → which naming formula applies.
export function namingKindForTipo(tipo: string): "real" | "normal" | "static" {
  if (tipo === "RP Video") return "real";
  if (tipo === "Images" || tipo === "Copies") return "static";
  return "normal"; // Normal Video, AIGC video, GIF
}
