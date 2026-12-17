"use client";

import NextLink from "next/link";
import { useState, type ComponentProps } from "react";

/**
 * El <Link> de toda la app: pre-carga la página de destino sólo cuando la persona
 * muestra intención (pasa el mouse, la enfoca con el teclado o la toca), nunca por
 * el simple hecho de estar en pantalla.
 *
 * Por qué (2026-12-17): cada cambio de estado o asignación hace `router.refresh()`
 * en la pantalla de todo el equipo (LiveRefresh, 0062), y el <Link> normal de Next
 * vuelve a pre-cargar CADA enlace visible: los ~11 del menú y cada tarjeta de tarea.
 * Con el equipo activo eso tumbó la base compartida (p95 de 5.5 s, páginas de tarea
 * cortadas a los 60 s). Así, un refresh cuesta una página, no una por enlace.
 *
 * Es la receta de la guía de Next (docs/01-app/02-guides/prefetching.md, «Hover-
 * triggered prefetch»): `prefetch={false}` hasta la intención y luego `null` (el
 * comportamiento normal). Al salir el mouse o el foco vuelve a `false`: si no, quien
 * pasa el mouse por 30 tarjetas las deja «encendidas» y cada refresh en vivo las
 * vuelve a pre-cargar. Si quien lo usa pasa `prefetch` a propósito (también `null` o
 * "auto"), se respeta tal cual y vuelve la pre-carga por pantalla.
 * `import Link from "next/link"` está bloqueado por eslint fuera de este archivo.
 */
export default function Link({
  prefetch,
  onMouseEnter,
  onMouseLeave,
  onFocus,
  onBlur,
  onTouchStart,
  ...props
}: ComponentProps<typeof NextLink>) {
  const [intencion, setIntencion] = useState(false);

  return (
    <NextLink
      {...props}
      prefetch={prefetch !== undefined ? prefetch : intencion ? null : false}
      onMouseEnter={(e) => {
        setIntencion(true);
        onMouseEnter?.(e);
      }}
      onMouseLeave={(e) => {
        setIntencion(false);
        onMouseLeave?.(e);
      }}
      onFocus={(e) => {
        setIntencion(true);
        onFocus?.(e);
      }}
      onBlur={(e) => {
        setIntencion(false);
        onBlur?.(e);
      }}
      onTouchStart={(e) => {
        setIntencion(true);
        onTouchStart?.(e);
      }}
    />
  );
}
