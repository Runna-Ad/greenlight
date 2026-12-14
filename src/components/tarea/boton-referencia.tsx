"use client";

import { useState } from "react";
import { ExternalLink, Pencil, Check } from "lucide-react";

import { parseReferencias, type TrendSegmento } from "@/lib/referencia";
import { CampoIntake } from "./campo-intake";

type RefLink = Extract<TrendSegmento, { tipo: "ref" }>;

/**
 * El "Trend / Referencias": una lista corta de ligas, cada una con el nombre que el
 * equipo le puso en el sheet ("Imagen 1", "Video para Imagen"); abre en otra pestaña.
 * La agencia edita las ligas con el lápiz (que revela el textarea crudo — lo que se
 * guarda en `ideas.trend`). El cliente y la vista de lectura sólo ven la lista.
 * Sin la nota de qué pudo leer H.Ü.E de cada liga (Pedro 2026-12-14: «sólo ocupa
 * espacio»); H.Ü.E las sigue leyendo al guardar y al escribir el guion.
 */
export function BotonReferencia({
  ideaId,
  valorInicial,
  soloLectura,
  compacto,
}: {
  ideaId: string;
  valorInicial: string | null;
  soloLectura?: boolean;
  /** En un renglón de pastillas (plan de rodaje): las ligas en línea, sin encabezado. */
  compacto?: boolean;
}) {
  const [valor, setValor] = useState(valorInicial ?? "");
  const [editando, setEditando] = useState(false);
  const refs = parseReferencias(valor).filter((r): r is RefLink => r.tipo === "ref");

  if (!soloLectura && editando) {
    return (
      <div className="min-w-0">
        <div className="mb-1 flex items-center justify-between gap-1.5">
          <span className="text-[9px] font-bold uppercase tracking-wide text-muted-foreground">
            Referencia · una liga por línea
          </span>
          <button
            type="button"
            onClick={() => setEditando(false)}
            className="inline-flex items-center gap-1 rounded-md border border-border px-2 py-0.5 text-[10px] font-semibold text-muted-foreground transition-colors hover:border-primary/45 hover:text-foreground"
          >
            <Check className="size-3" /> Listo
          </button>
        </div>
        <CampoIntake
          ideaId={ideaId}
          campo="trend"
          label=""
          // El valor VIVO (no `valorInicial`), porque este editor se desmonta al
          // colapsar en botón: si re-sembramos `useAutoguardado` con el valor
          // ORIGINAL, su compare-and-set choca contra lo ya guardado en la 2ª
          // edición y NO escribe (conflicto espurio → "no se guardó"). Con el
          // valor vivo la base de comparación es lo que de verdad está en la BD.
          valorInicial={valor}
          placeholder="Pega aquí la liga de referencia (una por línea)…"
          rows={2}
          caja
          onCambio={setValor}
        />
      </div>
    );
  }

  const lapiz = !soloLectura && (
    <button
      type="button"
      onClick={() => setEditando(true)}
      aria-label={refs.length ? "Editar referencias" : "Agregar referencia"}
      className="inline-flex items-center gap-1 text-[11px] font-medium text-muted-foreground/70 hover:text-foreground"
    >
      <Pencil className="size-3" /> {refs.length ? null : "Agregar"}
    </button>
  );

  // Plan de rodaje: renglón de pastillas → la lista va en línea, sin encabezado.
  if (compacto) {
    if (!refs.length) return null;
    return (
      <span className="inline-flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px]">
        <span className="font-bold uppercase tracking-wide text-muted-foreground">Referencias</span>
        {refs.map((r, i) => (
          <LigaReferencia key={`${i}-${r.url}`} r={r} />
        ))}
      </span>
    );
  }

  // Lista corta de ligas con su nombre (Pedro 2026-12-14: con 3-5 ligas, un botón
  // grande por cada una amontonaba la tarea).
  return (
    <div className="min-w-0 leading-tight">
      <div className="mb-1 flex items-center gap-2">
        <span className="text-[10px] font-bold uppercase tracking-wide text-muted-foreground">Referencias</span>
        {lapiz}
      </div>
      {refs.length === 0 ? (
        <p className="text-xs text-muted-foreground">Sin referencias.</p>
      ) : (
        <ul className="space-y-1">
          {refs.map((r, i) => (
            <li key={`${i}-${r.url}`} className="min-w-0">
              <LigaReferencia r={r} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Una referencia: su nombre del sheet ("Imagen 1") es la liga; abre en otra pestaña. */
function LigaReferencia({ r }: { r: RefLink }) {
  return (
    <a
      href={r.url}
      target="_blank"
      rel="noreferrer"
      title={r.url}
      className="inline-flex max-w-full items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
    >
      <ExternalLink className="size-3.5 shrink-0" aria-hidden />
      <span className="truncate">{r.label}</span>
    </a>
  );
}
