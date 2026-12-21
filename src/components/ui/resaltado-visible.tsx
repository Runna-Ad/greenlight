"use client";

import { createContext, useContext, type ReactNode } from "react";

/**
 * ¿Se pinta el resaltado `==…==`? Es sólo del equipo (C5, Pedro 2026-12-20, opción 1): el portal
 * ya recibe el texto sin `==` (portal-data lo quita en el servidor), y la «Vista cliente» del
 * equipo lo apaga con este contexto para enseñar lo mismo que ve el cliente.
 */
const ResaltadoVisible = createContext(true);

export function SinResaltado({ children, activo = true }: { children: ReactNode; activo?: boolean }) {
  return activo ? <ResaltadoVisible.Provider value={false}>{children}</ResaltadoVisible.Provider> : <>{children}</>;
}

export const useResaltadoVisible = () => useContext(ResaltadoVisible);

/** El color del resaltado del equipo: el mismo verde del plan de rodaje (pantalla y PDF). */
export const CLASE_RESALTADO = "rounded-sm bg-[#39ff14] text-black";
