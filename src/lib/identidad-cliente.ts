/**
 * Cómo se distingue un cliente en las pantallas que juntan varios (Mi trabajo, Performance ›
 * Workload, Entregas, el buscador). Pedro 2026-12-10: logo + nombre en cada cosa, con el color
 * del cliente como franja; pestañas por cliente sólo cuando la pantalla junta 2 o más.
 *
 * Sin imports a propósito: lo prueba test-lib tal cual.
 */

export type IdentidadCliente = {
  slug: string;
  name: string;
  color: string;
  /** Logo del cliente; si no tiene, el de su única marca con logo; si no, null (se pinta la inicial). */
  logoUrl: string | null;
};

export const COLOR_CLIENTE_DEFAULT = "#775cbf";

/** La misma regla que el portal: el logo del cliente, o el de su ÚNICA marca con logo. */
export function logoDeCliente(logoCliente: string | null | undefined, logosMarcas: (string | null | undefined)[]): string | null {
  const propio = logoCliente?.trim();
  if (propio) return propio;
  const conLogo = logosMarcas.map((l) => l?.trim()).filter((l): l is string => !!l);
  return conLogo.length === 1 ? conLogo[0] : null;
}

export function inicialDe(nombre: string): string {
  return (nombre.trim()[0] ?? "?").toUpperCase();
}

/** Los clientes distintos de una lista, en orden alfabético. Las pestañas salen sólo si hay 2 o más. */
export function clientesDe<T>(items: T[], slugDe: (t: T) => string | null | undefined, ids: Map<string, IdentidadCliente>): IdentidadCliente[] {
  const vistos = new Map<string, IdentidadCliente>();
  for (const it of items) {
    const s = slugDe(it);
    if (!s || vistos.has(s)) continue;
    vistos.set(s, ids.get(s) ?? { slug: s, name: s, color: COLOR_CLIENTE_DEFAULT, logoUrl: null });
  }
  return [...vistos.values()].sort((a, b) => a.name.localeCompare(b.name, "es"));
}

/** El cliente elegido en las pestañas, sólo si es uno de los que hay (un ?cliente= viejo o ajeno = Todos). */
export function clienteElegido(param: string | null | undefined, clientes: IdentidadCliente[]): string | null {
  return param && clientes.length >= 2 && clientes.some((c) => c.slug === param) ? param : null;
}
