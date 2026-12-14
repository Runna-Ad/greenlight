"use client";

import { useState } from "react";
import { ExternalLink, Pencil, Check, BookOpenCheck, EyeOff, Info } from "lucide-react";

import { parseReferencias, type TrendSegmento } from "@/lib/referencia";
import { clasificarReferencia, etiquetaLectura, type Lectura } from "@/lib/referencia-lectura-url";
import { CampoIntake } from "./campo-intake";

type RefLink = Extract<TrendSegmento, { tipo: "ref" }>;

/**
 * El "Trend / Referencias": una lista corta de ligas, cada una con el nombre que el
 * equipo le puso en el sheet ("Imagen 1", "Video para Imagen"); abre en otra pestaña.
 * La agencia edita las ligas con el lápiz (que revela el textarea crudo — lo que se
 * guarda en `ideas.trend`). El cliente y la vista de lectura sólo ven la lista.
 */
export function BotonReferencia({
  ideaId,
  valorInicial,
  lecturas,
  soloLectura,
  compacto,
}: {
  ideaId: string;
  valorInicial: string | null;
  /** Lo que H.Ü.E pudo leer de cada liga (caché, 0064). La página SÓLO la pasa al equipo:
   *  `undefined` = no eres equipo → el badge no se construye (el cliente no ve la cocina;
   *  `soloLectura` NO sirve de gate: una tarea abierta no es de sólo lectura para el cliente). */
  lecturas?: Lectura[];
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
        (() => {
          // Qué pudo leer H.Ü.E (0064): sólo para el equipo — `lecturas` sólo llega si lo eres.
          const notas = lecturas === undefined ? null : refs.map((r) => notaLectura(r.url, lecturas));
          // La misma nota bajo cada liga sólo amontona: si todas dicen lo mismo, va una vez.
          const unaSola = notas && notas.length > 1 && notas.every((x) => x.key === notas[0].key);
          return (
            <>
              <ul className="space-y-1">
                {refs.map((r, i) => (
                  <li key={`${i}-${r.url}`} className="min-w-0">
                    <LigaReferencia r={r} />
                    {notas && !unaSola && <div className="pl-5">{notas[i].nodo}</div>}
                  </li>
                ))}
              </ul>
              {unaSola && notas && <div className="mt-1">{notas[0].nodo}</div>}
            </>
          );
        })()
      )}
    </div>
  );
}

/** La nota de H.Ü.E de una liga; `key` = tono + texto, para saber si todas dicen lo mismo. */
function notaLectura(url: string, lecturas: Lectura[]): { key: string; nodo: React.ReactNode } {
  const c = clasificarReferencia(url);
  const l = lecturas.find((x) => x.url === c.canonica) ?? null;
  const e = etiquetaLectura(l, c.tipo);
  const Icono = e.tono === "ok" ? BookOpenCheck : e.tono === "aviso" ? EyeOff : Info;
  return {
    key: `${e.tono}|${e.texto}`,
    nodo: (
      <span
        className={`flex items-start gap-1 text-[11px] leading-snug ${
          e.tono === "ok" ? "text-emerald-700 dark:text-emerald-400" : e.tono === "aviso" ? "text-amber-700 dark:text-amber-400" : "text-muted-foreground"
        }`}
      >
        <Icono className="mt-0.5 size-3 shrink-0" aria-hidden />
        {e.texto}
      </span>
    ),
  };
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
