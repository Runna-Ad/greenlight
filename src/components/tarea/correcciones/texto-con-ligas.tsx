"use client";

import { Fragment } from "react";
import { partirLigas } from "@/lib/referencia";

/**
 * Texto de un cambio, su cita o una respuesta con cada link largo pintado CORTO
 * («dropbox.com/…»), clicable, y el link completo al pasar el ratón. El texto guardado
 * no cambia (Pedro 2026-12-17). `clicable={false}` para tarjetas que no reciben clics
 * (la tarjeta flotante del campo es pointer-events-none).
 */
export function TextoConLigas({ texto, clicable = true }: { texto: string; clicable?: boolean }) {
  const piezas = partirLigas(texto);
  return (
    <>
      {piezas.map((p, i) =>
        p.tipo === "texto" ? (
          <Fragment key={i}>{p.texto}</Fragment>
        ) : clicable ? (
          <a
            key={i}
            href={p.url}
            target="_blank"
            rel="noopener noreferrer"
            title={p.url}
            onClick={(e) => e.stopPropagation()}
            className="font-medium not-italic text-primary underline underline-offset-2 hover:opacity-80"
          >
            {p.corta}
          </a>
        ) : (
          <span key={i} className="font-medium not-italic underline underline-offset-2">
            {p.corta}
          </span>
        ),
      )}
    </>
  );
}
