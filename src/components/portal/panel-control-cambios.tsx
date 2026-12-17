"use client";

import { useState } from "react";
import { Check, ChevronDown, ArrowRight, Trash2, SlidersHorizontal, MessageSquare } from "lucide-react";
import { useCorrecciones, type Ctx } from "@/components/tarea/correcciones/contexto";
import { HiloRespuestas } from "@/components/tarea/correcciones/hilo-respuestas";
import { keyCampo, porRonda, ultimoVisibleDe, type Correccion } from "@/lib/correcciones";
import { cn } from "@/lib/utils";
import { TextoConLigas } from "@/components/tarea/correcciones/texto-con-ligas";

// Semáforo del flujo de cambios (Pedro): SOLICITADO=rojo (sin enviar) → HECHO/APLICADO=
// amarillo (el equipo lo hizo) → APROBADO=verde (a nivel tarea). Mismo lenguaje que el
// panel interno (open=coral, done=amber, closed=green).
const CORAL = "color-mix(in srgb, var(--status-corrections) 78%, #000)";
// APLICADO: turquesa ("listo para que lo revises"). Pedro 2026-10-27: nada neutro, y el
// amarillo pasó a "En proceso".
const AMARILLO = "var(--status-completed)";
// EN PROCESO (enviado, el equipo trabajando): gris neutro — ni rojo (sin enviar), ni
// amarillo (aplicado), ni verde (aprobado). Un estado de ESPERA, sin colisión semántica.
const GRIS = "#f2b705"; // EN PROCESO: amarillo vivo (texto oscuro encima)
// Cerrado "sin cambio" de común acuerdo (0085): azul.
const AZUL = "var(--status-published)";
/** Texto legible sobre cada color de estado (el amarillo lleva texto oscuro). */
const tinta = (fondo: string) => (fondo === GRIS ? "#3b2a00" : "#fff");
// El equipo te contestó en ESTE cambio: la barra y la pastilla pasan a morado ("Te respondieron").
const MORADO = "color-mix(in srgb, var(--primary) 88%, #000)";

// Salta al campo del cambio y lo hace parpadear (mismo data-campo-key + gl-flash que el
// panel interno) — así "Ver" lleva al cliente justo a donde está el cambio.
function verCampo(c: Correccion) {
  const k = keyCampo(c.targetTabla, c.targetFilaId, c.targetCampo);
  const el = document.querySelector<HTMLElement>(`[data-campo-key="${k}"]`);
  if (!el) return;
  el.scrollIntoView({ behavior: "smooth", block: "center" });
  el.classList.remove("gl-flash");
  void el.offsetWidth;
  el.classList.add("gl-flash");
  // Además del scroll+flash, RELOCALIZA el foco (teclado/lector de pantalla) al campo:
  // si el ancla no es enfocable de origen, la hacemos enfocable con tabindex="-1"
  // (fuera del orden de tabulación) antes de enfocarla. preventScroll evita pisar el
  // scroll suave de arriba.
  if (el.tabIndex < 0) el.setAttribute("tabindex", "-1");
  el.focus({ preventScroll: true });
}

/**
 * "Control de Cambios" del portal — el MISMO formato que la columna derecha interna,
 * adaptado al cliente: sin H.Ü.E, sin confirmar/atender. Muestra TODOS los cambios del
 * cliente: sin enviar (con "Quitar"), en proceso (enviados, el equipo trabajando) y los que
 * el equipo YA aplicó (read-only "Aplicado"), agrupados; "Ver" salta al campo. `mobile` lo vuelve colapsable
 * (arriba del contenido en móvil); en desktop va como panel fijo a la derecha.
 */
export function PanelControlCambios({ mobile = false, colorCliente }: { mobile?: boolean; colorCliente?: string }) {
  const ctx = useCorrecciones();
  const [colMovil, setColMovil] = useState(true); // en móvil arranca colapsado
  const [colapsadas, setColapsadas] = useState<Set<number>>(new Set());
  // Respuestas a medio escribir, por cambio: viven aquí para sobrevivir a colapsar una ronda.
  const [borradores, setBorradores] = useState<Map<string, string>>(new Map());
  const hilo = (c: Correccion) =>
    hiloDe(c, ctx, colorCliente, borradores.get(c.id) ?? "", (t) =>
      setBorradores((prev) => {
        const n = new Map(prev);
        if (t.trim()) n.set(c.id, t);
        else n.delete(c.id);
        return n;
      }),
    );

  const drafts = ctx?.correcciones ?? []; // sin enviar
  const enProceso = ctx?.enProceso ?? []; // enviados, el equipo trabajando
  const aplicados = ctx?.revisiones ?? []; // ya aplicados
  const total = drafts.length + enProceso.length + aplicados.length;
  if (!ctx || !total) return null;

  const grupos = porRonda(aplicados);
  const rondaActual = grupos[0]?.ronda;
  const gruposProceso = porRonda(enProceso);

  const cuerpo = (
    <div>
      {/* Grupo: cambios SIN ENVIAR (borradores del cliente) — con Quitar. */}
      {drafts.length > 0 && (
        <div className="border-b border-border last:border-b-0">
          <div className="flex items-center gap-2 px-3.5 pb-1.5 pt-2.5 text-[11px] font-bold uppercase tracking-wide" style={{ color: CORAL }}>
            Sin enviar
            <span className="ml-auto rounded-full px-2 py-0.5 text-[10.5px] font-semibold normal-case tracking-normal text-white" style={{ background: CORAL }}>
              {drafts.length}
            </span>
          </div>
          <div className="grid gap-2 px-2.5 pb-2.5">
            {drafts.map((c) => (
              <Tarjeta key={c.id} c={c} tono={CORAL} etiqueta="Sin enviar" onQuitar={() => ctx.descartar(c.id)} pendiente={ctx.pendiente} />
            ))}
          </div>
        </div>
      )}

      {/* Grupo: cambios ENVIADOS que el equipo aún trabaja — read-only, "En proceso". */}
      {gruposProceso.map(({ ronda, items }) => (
        <div key={`proc-${ronda}`} className="border-b border-border last:border-b-0">
          <div className="flex items-center gap-2 px-3.5 pb-1.5 pt-2.5 text-[11px] font-bold uppercase tracking-wide text-[#8a6500] dark:text-[#f2b705]">
            En proceso
            <span className="ml-auto rounded-full px-2 py-0.5 text-[10.5px] font-semibold normal-case tracking-normal" style={{ background: GRIS, color: tinta(GRIS) }}>
              {items.length}
            </span>
          </div>
          <div className="grid gap-2 px-2.5 pb-2.5">
            {items.map((c) => (
              <Tarjeta key={c.id} c={c} tono={GRIS} etiqueta="En proceso" hilo={hilo(c)} />
            ))}
          </div>
        </div>
      ))}

      {/* Grupos: rondas ya aplicadas — read-only. */}
      {grupos.map(({ ronda, items }) => {
        const visible = (ronda === rondaActual) !== colapsadas.has(ronda);
        return (
          <div key={ronda} className="border-b border-border last:border-b-0">
            <button
              type="button"
              onClick={() =>
                setColapsadas((prev) => {
                  const n = new Set(prev);
                  if (n.has(ronda)) n.delete(ronda);
                  else n.add(ronda);
                  return n;
                })
              }
              className="flex w-full items-center gap-2 px-3.5 pb-1.5 pt-2.5 text-[11px] font-bold uppercase tracking-wide text-muted-foreground"
            >
              <ChevronDown className={cn("size-3.5 transition-transform", visible ? "" : "-rotate-90")} />
              Ronda {ronda}
              <span className="ml-auto rounded-full bg-secondary px-2 py-0.5 text-[10.5px] font-semibold normal-case tracking-normal text-muted-foreground">
                {items.length}
              </span>
            </button>
            {visible && (
              <div className="grid gap-2 px-2.5 pb-2.5">
                {items.map((c) => (
                  // Cerrado "sin cambio" de común acuerdo (0085): gris, no "Aplicado".
                  <Tarjeta key={c.id} c={c} tono={c.sinCambio ? AZUL : AMARILLO} etiqueta={c.sinCambio ? "Sin cambio" : "Aplicado"} hilo={hilo(c)} />
                ))}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );

  return (
    <aside className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
      <div className="border-b border-border p-3.5">
        {mobile ? (
          <button
            type="button"
            onClick={() => setColMovil((v) => !v)}
            aria-expanded={!colMovil}
            className="flex w-full items-center gap-2 text-sm font-semibold"
          >
            <SlidersHorizontal className="size-4 text-primary" />
            Control de Cambios
            <span className="rounded-full bg-secondary px-1.5 text-[11px] font-medium tabular-nums text-muted-foreground">{total}</span>
            <ChevronDown className={cn("ml-auto size-4 text-muted-foreground transition-transform", colMovil && "-rotate-90")} />
          </button>
        ) : (
          <>
            <h2 className="flex items-center gap-2 text-sm font-semibold">
              <SlidersHorizontal className="size-4 text-primary" />
              Control de Cambios
            </h2>
            <p className="mt-1 text-[11.5px] text-muted-foreground">
              Lo que pediste y su estado: sin enviar (los puedes quitar), en proceso (el equipo trabajando)
              y aplicados (para que los revises).
            </p>
          </>
        )}
      </div>
      {(!mobile || !colMovil) && cuerpo}
    </aside>
  );
}

function Tarjeta({
  c,
  tono,
  etiqueta,
  onQuitar,
  pendiente,
  hilo,
}: {
  c: Correccion;
  tono: string;
  etiqueta: string;
  onQuitar?: () => void;
  pendiente?: boolean;
  /** El hilo con el equipo (sólo cambios ya enviados). */
  hilo?: React.ReactNode;
}) {
  // Barra de color a la izquierda = estado (Pedro 2026-10-27, opción 1). Si lo último del
  // hilo es del equipo, manda el morado: le toca al cliente contestar.
  const teRespondieron = !!hilo && c.estado !== "closed" && ultimoVisibleDe(c) === "equipo";
  const color = teRespondieron ? MORADO : tono;
  return (
    // Ya NO es role="button": dentro puede ir la caja de respuesta, y los hijos de un botón
    // ARIA son "presentacionales" (el lector perdía el textarea). El clic de ratón sigue
    // saltando al campo; con teclado, el botón "Ver campo" de abajo hace lo mismo.
    <div
      className="min-w-0 cursor-pointer rounded-lg border border-l-4 border-border bg-card p-2.5 transition-colors [overflow-wrap:anywhere] hover:border-[color-mix(in_srgb,var(--primary)_45%,transparent)]"
      style={{ borderLeftColor: color }}
      onClick={() => verCampo(c)}
    >
      <div className="mb-1 flex flex-wrap items-center gap-1.5">
        {c.targetLabel && (
          <span className="rounded bg-secondary px-1.5 py-0.5 text-[10px] font-bold text-secondary-foreground">
            {c.targetLabel}
          </span>
        )}
        <span
          className="ml-auto inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[10px] font-bold"
          style={{ background: color, color: tinta(color) }}
        >
          {teRespondieron ? <MessageSquare className="size-2.5" aria-hidden /> : etiqueta === "Aplicado" && <Check className="size-2.5" />}
          {teRespondieron ? "Te respondieron" : etiqueta}
        </span>
      </div>
      {c.targetQuote && (
        <p className="mb-0.5 flex flex-wrap items-center gap-1 text-[11px] italic text-muted-foreground">
          <span>&laquo;<TextoConLigas texto={c.targetQuote} />&raquo;</span>
          <ArrowRight className="size-3 not-italic" />
        </p>
      )}
      <p className="text-[12.5px] leading-snug text-foreground"><TextoConLigas texto={c.body} /></p>
      {c.autor && <p className="mt-1 text-[11px] text-muted-foreground">{c.autor}</p>}
      {hilo}

      <div className="mt-2 flex flex-wrap gap-1.5" onClick={(e) => e.stopPropagation()}>
        <button
          type="button"
          onClick={() => verCampo(c)}
          className="inline-flex items-center rounded-md border border-border bg-card min-h-11 px-3 py-1.5 text-[11px] font-semibold text-foreground transition-colors hover:bg-secondary"
        >
          Ver campo
        </button>
        {onQuitar && (
          <button
            type="button"
            disabled={pendiente}
            onClick={onQuitar}
            className="ml-auto inline-flex items-center gap-1 rounded-md border border-border bg-card min-h-11 px-3 py-1.5 text-[11px] font-semibold text-muted-foreground transition-colors hover:border-[color-mix(in_srgb,var(--status-corrections)_45%,transparent)] hover:text-status-corrections disabled:opacity-50"
          >
            <Trash2 className="size-3" /> Quitar
          </button>
        )}
      </div>
    </div>
  );
}

/** El hilo de un cambio enviado, visto por el cliente: lo suyo va siempre al equipo. */
function hiloDe(c: Correccion, ctx: Ctx | null, colorCliente: string | undefined, texto: string, setTexto: (t: string) => void) {
  if (!ctx) return null;
  return (
    <HiloRespuestas
      c={c}
      // Un cambio cerrado (aplicado o sin cambio) se lee, ya no se contesta: si algo sigue
      // mal, el cliente pide un cambio nuevo (la base también lo niega, 0086).
      responder={c.estado === "closed" ? null : ctx.responder ?? null}
      texto={texto}
      setTexto={setTexto}
      vaPara="el equipo de Rünna"
      alCliente={false}
      colorCliente={colorCliente}
      vistaCliente
    />
  );
}

