// La gente de una tarea, por área (Pedro 2026-12-09): «si una tarea la tienen varios, de
// Creativo, de Producción y de Diseño, la tarjeta los enseña a todos separados por área, y todos
// ven a todos». Puro (sin servidor) para que lo usen las pantallas y las pruebas.
//
// De dónde sale cada grupo:
//   - Producción = la lista de Producción de la tarea (asignaciones_produccion, 0104). Ahí va
//     también un admin o el Master si lleva el rodaje.
//   - Diseño = la lista de Diseño de la tarea (asignaciones_diseno, 0119), como Producción.
//   - La lista de Creativo (idea_assignments) se parte por la rama de cada persona: quien es de
//     Diseño o de Producción y quedó en la lista de Creativo (de antes de sus tableros) sale en su área.
//   - Admin, Master y Admin Jr no tienen rama (`ramaDe`): en la lista de Creativo cuentan como Creativo.
// Sólo enseña: quién puede asignar o editar no cambia.

import { RAMAS, RAMA_LABEL, ramaDe, type Rama } from "./equipo.ts";

export type PersonaArea = { id: string; name: string; color: string; es_lead: boolean };

/** Una fila de cualquiera de las dos listas, con lo que hace falta de la persona. */
export type FilaAsignacion = {
  member_id: string;
  es_lead: boolean;
  name: string;
  color: string;
  role: string;
  rama: Rama;
  sort_order: number;
};

export type GrupoArea = { area: Rama; label: string; personas: PersonaArea[] };

/** Las tres listas de una tarea tal como vienen de la base. Viajan crudas a los tableros para que
 *  asignar desde la tarjeta redibuje los grupos al instante (sin esperar al servidor). */
export type FilasTarea = { creativo: FilaAsignacion[]; produccion: FilaAsignacion[]; diseno: FilaAsignacion[] };
export const SIN_FILAS: FilasTarea = { creativo: [], produccion: [], diseno: [] };
export const gruposDe = (f: FilasTarea | null | undefined): GrupoArea[] =>
  f ? agruparPorArea(f.creativo, f.produccion, f.diseno) : [];

const areaDeCreativo = (f: FilaAsignacion): Rama => {
  const r = ramaDe({ role: f.role, rama: f.rama });
  return r === "diseno" || r === "produccion" ? r : "creativo";
};

/**
 * Junta las dos listas de UNA tarea en grupos Creativo · Diseño · Producción, en ese orden, sin
 * grupos vacíos. Dentro de un grupo cada persona sale una vez (lead si lo es en alguna fila), el
 * lead primero y luego el orden del equipo. Alguien que está en las dos listas con trabajo distinto
 * (p. ej. lead de Creativo y también en el rodaje) sale en los dos grupos: hace las dos cosas.
 */
export function agruparPorArea(creativo: FilaAsignacion[], produccion: FilaAsignacion[], diseno: FilaAsignacion[] = []): GrupoArea[] {
  const porArea = new Map<Rama, Map<string, FilaAsignacion>>();
  const meter = (area: Rama, f: FilaAsignacion) => {
    const m = porArea.get(area) ?? new Map<string, FilaAsignacion>();
    const ya = m.get(f.member_id);
    m.set(f.member_id, ya ? { ...ya, es_lead: ya.es_lead || f.es_lead } : f);
    porArea.set(area, m);
  };
  for (const f of creativo) meter(areaDeCreativo(f), f);
  for (const f of produccion) meter("produccion", f);
  for (const f of diseno) meter("diseno", f);

  const grupos: GrupoArea[] = [];
  for (const area of RAMAS) {
    const filas = [...(porArea.get(area)?.values() ?? [])];
    if (!filas.length) continue;
    filas.sort((a, b) => Number(b.es_lead) - Number(a.es_lead) || a.sort_order - b.sort_order || a.name.localeCompare(b.name));
    grupos.push({
      area,
      label: RAMA_LABEL[area],
      personas: filas.map((f) => ({ id: f.member_id, name: f.name, color: f.color, es_lead: f.es_lead })),
    });
  }
  return grupos;
}

/** Todas las personas de los grupos, una vez cada una (para filtros y «¿estoy asignado?»). */
export const personasDeGrupos = (grupos: GrupoArea[]): PersonaArea[] => {
  const vistos = new Map<string, PersonaArea>();
  for (const g of grupos) for (const p of g.personas) if (!vistos.has(p.id)) vistos.set(p.id, p);
  return [...vistos.values()];
};
