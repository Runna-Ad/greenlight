"use client";

import { CalendarDays, ChevronDown } from "lucide-react";

import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { FechaClaveChip } from "@/components/fecha-clave-chip";
import { LARGO, proximaFecha, type FechaTarea } from "@/lib/fechas-clave";

/**
 * «Fechas clave ▾» + la más cercana al lado (Pedro 2026-12-11): el botón abre la lista de las
 * cinco fechas de la tarea (las de etapas cerradas, en gris); afuera sólo se ve la siguiente.
 */
export function FechasClavePopover({ fechas, className = "" }: { fechas: FechaTarea[]; className?: string }) {
  if (!fechas.length) return null;
  const siguiente = proximaFecha(fechas);
  return (
    <div className={`flex flex-wrap items-center gap-1.5 ${className}`}>
      <Popover>
        <PopoverTrigger asChild>
          <button
            type="button"
            className="inline-flex items-center gap-1 rounded-md border border-border bg-card px-2 py-0.5 text-[11px] font-medium text-foreground hover:bg-secondary/60"
          >
            <CalendarDays className="size-3" aria-hidden />
            Fechas clave
            <ChevronDown className="size-3 text-muted-foreground" aria-hidden />
          </button>
        </PopoverTrigger>
        <PopoverContent align="start" className="w-80 p-2">
          <p className="px-1 pb-1 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Fechas clave</p>
          <ul className="divide-y divide-border/50">
            {fechas.map((f) => (
              <li key={f.campo} className="flex items-center justify-between gap-3 px-1 py-1.5 text-xs">
                <span className={f.pendiente ? "text-foreground" : "text-muted-foreground"}>{LARGO[f.campo]}</span>
                <FechaClaveChip f={f} conFecha sinCampo />
              </li>
            ))}
          </ul>
        </PopoverContent>
      </Popover>
      {siguiente && <FechaClaveChip f={siguiente} conFecha className="text-[11px]" />}
    </div>
  );
}
