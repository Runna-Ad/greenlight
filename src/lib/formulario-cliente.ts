// Lo que el formulario «Nuevo brief» necesita saber de UN cliente: sus divisiones,
// sus listas, sus marcas, su tabla tamaño↔plataforma, su prefijo y sus textos de
// ejemplo. Lógica PURA (sin Supabase, sin `@/` en imports de valor) para que la usen
// el formulario (cliente), `crearBrief` (servidor) y los tests con node directo.
// Lo llena `leerFormularioCliente` (formulario-cliente-db.ts) desde la base.

import type { Track } from "./vocab.ts";
import { ORDEN_DIDI } from "./filename.ts";

/** Tabla de un cliente: para cada media, qué plataformas lleva cada tamaño. */
export type TablaTamanos = Record<"video" | "static", Record<string, string[]>>;

/**
 * Reglas tamaño↔plataforma. `porMarca` va por nombre de marca sin acentos ni
 * mayúsculas; `base` aplica a una tarea sin marca o con una marca sin tabla propia;
 * sólo las plataformas de `conRegla` se filtran (las demás quedan abiertas).
 */
export type ReglasTamano = {
  porMarca: Record<string, TablaTamanos>;
  base: TablaTamanos | null;
  conRegla: string[];
};

export type DivisionForm = {
  id: string;
  nombre: string;
  slug: string;
  descripcion: string | null;
  /** Puente con Real/Normal hasta la fase 5; null = cliente sin Real/Normal. */
  track: Track | null;
};

/** Una entrada de lista. `divisionId` null = vale para todas las divisiones. */
export type EntradaLista = { set: string; code: string; label: string; divisionId: string | null };

export type FormularioCliente = {
  clientId: string;
  prefijo: string | null;
  divisiones: DivisionForm[];
  marcas: string[];
  /** Sólo las activas, ya en su orden. */
  listas: EntradaLista[];
  reglas: ReglasTamano;
  ejemplos: Partial<Record<CampoEjemplo, string>>;
  /** Su fórmula de nombre de archivo (Ajustes); null = la de DiDi. */
  formula: string[] | null;
};

/** La fórmula con la que se arman sus nombres: la suya, o la de DiDi si no tiene (igual que la base, 0114). */
export function formulaDe(f: Pick<FormularioCliente, "formula">): readonly string[] {
  return f.formula?.length ? f.formula : ORDEN_DIDI;
}

export type CampoEjemplo =
  | "brief_name" | "mes" | "naming" | "version"
  | "concepto" | "peloteo" | "selling_points" | "referencias";

/** Ejemplos para un cliente que no tiene los suyos (nada de DiDi). */
export const EJEMPLOS_NEUTROS: Record<CampoEjemplo, string> = {
  brief_name: "Campaña - Mes",
  mes: "AUG",
  naming: "NOMBREDELAPIEZA",
  version: "V1",
  concepto: "Qué se va a hacer y para qué",
  peloteo: "Notas libres, contexto, ideas sueltas…",
  selling_points: "Beneficios clave, uno por renglón",
  referencias: "https://…",
};

export function ejemplo(f: Pick<FormularioCliente, "ejemplos">, campo: CampoEjemplo): string {
  return f.ejemplos[campo] || EJEMPLOS_NEUTROS[campo];
}

/** Las entradas de una lista para una división (las suyas y las de todas). */
export function entradas(
  f: Pick<FormularioCliente, "listas">,
  set: string,
  divisionId: string | null,
): EntradaLista[] {
  return f.listas.filter((e) => e.set === set && (e.divisionId === null || e.divisionId === divisionId));
}

/** Las entradas sin códigos repetidos (la misma plataforma en «todas» y en una división). */
export function entradasUnicas(
  f: Pick<FormularioCliente, "listas">,
  set: string,
  divisionId: string | null,
): EntradaLista[] {
  const vistos = new Set<string>();
  return entradas(f, set, divisionId).filter((e) => !vistos.has(e.code) && vistos.add(e.code));
}

/** Los textos de una lista para una división, sin repetidos y en orden. */
export function opciones(
  f: Pick<FormularioCliente, "listas">,
  set: string,
  divisionId: string | null,
): string[] {
  return [...new Set(entradas(f, set, divisionId).map((e) => e.label))];
}

/**
 * Puente hasta la fase 5 (Pedro 2026-12-09, «Quick unlock»): un cliente SIN divisiones
 * (Quiksilver) captura sus briefs con el equipo Normal por debajo. No es una fila de la
 * base: `id` vacío = el brief se guarda con division_id null y track 'normal'.
 */
export const SIN_DIVISION: DivisionForm = { id: "", nombre: "", slug: "", descripcion: null, track: "normal" };

/**
 * Las divisiones con las que hoy se puede capturar un brief: las que tienen Real/Normal,
 * o `SIN_DIVISION` si el cliente no tiene ninguna. Un cliente con divisiones propias
 * (sin Real/Normal) todavía no captura: eso espera a la fase 5.
 */
export function divisionesConBrief(f: Pick<FormularioCliente, "divisiones">): DivisionForm[] {
  if (f.divisiones.length === 0) return [SIN_DIVISION];
  return f.divisiones.filter((d) => d.track !== null);
}

/** «Real o Normal» · «A, B o C». */
export function unirConO(nombres: string[]): string {
  if (nombres.length <= 1) return nombres[0] ?? "";
  return `${nombres.slice(0, -1).join(", ")} o ${nombres[nombres.length - 1]}`;
}

/** Código del brief: PREFIJO-MES[-DIVISIÓN]. DiDi: «DIDI-AUG-REAL». */
export function codigoBrief(
  prefijo: string | null,
  clienteSlug: string,
  mes: string,
  division: Pick<DivisionForm, "slug"> | null,
): string {
  const pre = prefijo || clienteSlug.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8) || "BRIEF";
  const partes = [pre, (mes.trim() || "BRIEF").toUpperCase()];
  if (division?.slug) partes.push(division.slug.toUpperCase());
  return partes.join("-");
}
