"use client";

import { useId, useRef } from "react";
import { NotebookPen } from "lucide-react";

import { guardarNotasLeads } from "@/app/(app)/[cliente]/tareas/[id]/actions";
import { MAX_NOTAS_LEADS } from "@/lib/campos";
import { TextoRico } from "@/components/ui/linkify";
import { ATAJO_NEGRITA, BotonesMarca, atajoNegrita } from "@/components/ui/botones-marca";
import { Indicador, PanelConflicto, useAutoguardado } from "./campo";

/**
 * «NOTAS LEADS» (0125, F3): la caja libre al final del documento de la tarea, debajo de los
 * legales. Escriben los leads de las tres áreas y admin/master (`puedeEditar` = canNotasLeads, y
 * el servidor lo vuelve a revisar); el especialista la lee y, si está vacía, no la ve. Sólo la
 * página de la tarea la carga: el cliente nunca la recibe. Se ve igual en Modo Lectura y en Modo
 * Edición: es una nota del equipo, no parte del guion que se revisa.
 */
export function NotasLeads({
  ideaId,
  valorInicial,
  puedeEditar,
}: {
  ideaId: string;
  valorInicial: string | null;
  puedeEditar: boolean;
}) {
  if (!puedeEditar && !valorInicial?.trim()) return null;
  return (
    <section
      aria-labelledby={`notas-leads-${ideaId}`}
      className="overflow-hidden rounded-xl border border-primary/25 bg-card shadow-sm"
    >
      <div className="flex items-center gap-2 bg-primary px-4 py-2.5 text-primary-foreground">
        <NotebookPen className="size-4" aria-hidden />
        <h3 id={`notas-leads-${ideaId}`} className="text-[12px] font-bold uppercase tracking-widest">
          Notas Leads
        </h3>
        <span className="ml-auto text-[11px] font-medium uppercase tracking-wide text-primary-foreground">
          {puedeEditar ? "Sólo equipo" : "Sólo lectura"}
        </span>
      </div>
      <div className="p-4">
        {puedeEditar ? (
          <Editor ideaId={ideaId} valorInicial={valorInicial} />
        ) : (
          <TextoRico className="block text-sm leading-relaxed text-foreground">{valorInicial}</TextoRico>
        )}
      </div>
    </section>
  );
}

function Editor({ ideaId, valorInicial }: { ideaId: string; valorInicial: string | null }) {
  const ayudaId = useId();
  const g = useAutoguardado(valorInicial, (anterior, nuevo) => guardarNotasLeads(ideaId, anterior, nuevo));
  const taRef = useRef<HTMLTextAreaElement>(null);
  return (
    <>
      <textarea
        ref={taRef}
        onKeyDown={(e) => atajoNegrita(e, g.alEscribir)}
        aria-keyshortcuts={ATAJO_NEGRITA}
        value={g.valor}
        rows={4}
        maxLength={MAX_NOTAS_LEADS}
        onChange={(e) => g.alEscribir(e.target.value)}
        onBlur={g.alSalir}
        placeholder="Notas para el equipo: qué cuidar, qué cambió, qué falta…"
        aria-label="Notas Leads"
        aria-describedby={ayudaId}
        className="w-full resize-y rounded-md border border-input bg-background px-3 py-2 text-sm leading-relaxed text-foreground outline-none placeholder:text-muted-foreground/60 focus-visible:ring-2 focus-visible:ring-ring"
      />
      <div className="mt-1.5 flex items-center gap-2 text-[11px] text-muted-foreground">
        <BotonesMarca taRef={taRef} onCambiar={g.alEscribir} />
        <span id={ayudaId}>Las ve todo el equipo de esta tarea. El cliente no.</span>
        <span className="ml-auto">
          <Indicador estado={g.estado} />
        </span>
      </div>
      {g.conflicto !== null && (
        <PanelConflicto valorAjeno={g.conflicto} quedarme={g.quedarme} tomarSuyo={g.tomarSuyo} />
      )}
    </>
  );
}
