"use client";

import { useMemo } from "react";
import { Timer, BookOpen, Clapperboard, Puzzle, type LucideIcon } from "lucide-react";

import { cn } from "@/lib/utils";
import { readTimeS, type Plantilla } from "@/lib/plantilla";
import { useWorkspace } from "./workspace-provider";

/**
 * La barra inferior (fila B del mockup) = el MENÚ de la sección del guión.
 * Izquierda: el read-time total ("N s de lectura total"). Derecha: el toggle
 * "Vista cliente / Vista editor" (page-level: pasa TODO el workspace a lectura) y, para
 * Producción, "Plan de Rodaje" (0105) con su "Exportar PDF".
 * Sólo el guión tiene read-time (diálogo por plano); estático y copies no.
 */
export function BottomBarTarea({
  plantilla,
  cortinillaS = 0,
  conEdicion = true,
  conPlan = false,
}: {
  plantilla: Plantilla;
  cortinillaS?: number;
  /** La rama Producción sólo lee el guion: sin «Modo Edición». */
  conEdicion?: boolean;
  /** Quien puede abrir el plan de rodaje de esta tarea. */
  conPlan?: boolean;
}) {
  const { verCliente, setVerCliente, vistaPlan, setVistaPlan, setSlotPlan, planos } = useWorkspace();
  // El tiempo de lectura suma el diálogo de los planos + la CORTINILLA DE CIERRE
  // (el legal también se lee en pantalla) — Pedro. `cortinillaS` se calcula en el
  // servidor sobre el legal guardado (snippet elegido o texto libre).
  const totalS = useMemo(
    () => planos.reduce((n, p) => n + readTimeS(p.dialogo), 0) + cortinillaS,
    [planos, cortinillaS],
  );
  const modo = (label: string, Icono: LucideIcon, activo: boolean, alElegir: () => void) => (
    <button
      type="button"
      onClick={alElegir}
      aria-pressed={activo}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 transition-colors",
        activo ? "bg-secondary text-foreground" : "text-muted-foreground hover:text-foreground",
      )}
    >
      <Icono className="size-3.5" /> {label}
    </button>
  );
  const documento = (cliente: boolean) => () => {
    setVistaPlan(false);
    setVerCliente(cliente);
  };

  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      {/* El plan no es el guion: su tiempo de lectura no aplica ahí. */}
      <span className={cn("flex items-center gap-1.5 text-sm text-muted-foreground", vistaPlan && "invisible")}>
        <Timer className="size-4 text-status-progress" />
        <b className="font-semibold text-foreground">{plantilla === "guion" ? `${totalS} s` : "—"}</b>{" "}
        de lectura total
      </span>

      <div className="flex flex-wrap items-center gap-3">
        {/* El plan pinta aquí «Exportar PDF» (portal), sólo en su modo. */}
        {conPlan && <span ref={setSlotPlan} className="contents" />}
        <div className="inline-flex rounded-lg border border-border bg-card p-0.5 text-[12px] font-medium shadow-sm">
          {modo("Modo Lectura", BookOpen, !vistaPlan && (verCliente || !conEdicion), documento(true))}
          {conEdicion && modo("Modo Edición", Puzzle, !vistaPlan && !verCliente, documento(false))}
          {conPlan && modo("Plan de Rodaje", Clapperboard, vistaPlan, () => setVistaPlan(true))}
        </div>
      </div>
    </div>
  );
}
