"use client";

import type { KeyboardEvent, RefObject } from "react";
import { Bold, Highlighter } from "lucide-react";
import { toast } from "sonner";

import { alternarSigno, type SignoMarca } from "@/lib/negrita";
import { cn } from "@/lib/utils";

/**
 * Pone o quita una marca en lo que está elegido de la caja (C5, Pedro 2026-12-20, opción 1: los
 * signos se ven mientras se escribe; al leer se pintan). Devuelve true si cambió algo.
 */
function aplicar(ta: HTMLTextAreaElement | null, signo: SignoMarca, onCambiar: (v: string) => void): boolean {
  if (!ta || ta.readOnly) return false;
  const r = alternarSigno(ta.value, ta.selectionStart, ta.selectionEnd, signo);
  if (!r) {
    toast.info(signo === "**" ? "Elige primero el texto que va en negrita." : "Elige primero el texto que quieres resaltar.");
    return false;
  }
  if (ta.maxLength > 0 && r.valor.length > ta.maxLength) {
    toast.error("No cabe: el texto llegaría al máximo de la caja.");
    return false;
  }
  onCambiar(r.valor);
  // React pinta el valor nuevo y luego se deja elegido el mismo texto (ya con o sin sus signos).
  requestAnimationFrame(() => {
    ta.focus();
    ta.setSelectionRange(r.inicio, r.fin);
  });
  return true;
}

/** ⌘B / Ctrl+B = negrita en la caja. Se engancha en el `onKeyDown` del textarea. */
export function atajoNegrita(e: KeyboardEvent<HTMLTextAreaElement>, onCambiar: (v: string) => void) {
  if ((e.metaKey || e.ctrlKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === "b") {
    e.preventDefault();
    aplicar(e.currentTarget, "**", onCambiar);
  }
}

/**
 * Los botones «Negrita» y «Resaltar» de una caja de texto. `onMouseDown` no quita el foco: así
 * la caja no se guarda a medias ni pierde lo elegido al picar el botón.
 */
export function BotonesMarca({
  taRef,
  onCambiar,
  className,
}: {
  taRef: RefObject<HTMLTextAreaElement | null>;
  onCambiar: (v: string) => void;
  className?: string;
}) {
  const boton =
    "grid size-6 place-items-center rounded text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
  return (
    <div
      role="toolbar"
      aria-label="Formato del texto"
      className={cn("inline-flex items-center gap-0.5 rounded-md border border-border bg-card p-0.5 shadow-sm", className)}
    >
      <button
        type="button"
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => aplicar(taRef.current, "**", onCambiar)}
        title="Negrita (⌘B o Ctrl+B). Elige el texto primero."
        aria-label="Negrita"
        className={boton}
      >
        <Bold className="size-3.5" aria-hidden />
      </button>
      <button
        type="button"
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => aplicar(taRef.current, "==", onCambiar)}
        title="Resaltar. Sólo lo ve el equipo: el cliente no. Elige el texto primero."
        aria-label="Resaltar (sólo equipo)"
        className={boton}
      >
        <Highlighter className="size-3.5" aria-hidden />
      </button>
    </div>
  );
}
