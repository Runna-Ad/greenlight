"use client";

import { AlarmClock } from "lucide-react";

import { textoLimite, type LimiteRevision, type TonoCuenta } from "@/lib/fechas-clave";
import { cn } from "@/lib/utils";

const ESTILO: Record<TonoCuenta, string> = {
  ok: "border-border bg-secondary text-secondary-foreground",
  pronto: "border-[#fbae42] bg-[#fff3dd] text-[#6b4300]",
  tarde: "border-[#de5a5f] bg-[#fdebec] text-[#8f2429]",
};

/**
 * El recordatorio del cliente (F4, equipo 2026-12-20): hasta cuándo tiene para revisar una pieza.
 * Morado con tiempo, ámbar cuando faltan dos días o menos, rojo si ya pasó. La hora es la de México
 * y sale al pasar el mouse. `suppressHydrationWarning`: el minuto puede cambiar entre el servidor y
 * el navegador.
 */
export function LimiteRevisionChip({ limite, conZona = false, className }: { limite: LimiteRevision | null; conZona?: boolean; className?: string }) {
  if (!limite) return null;
  const { texto, tono } = textoLimite(limite);
  return (
    <span
      suppressHydrationWarning
      title="Fecha límite para revisar, en hora de México"
      className={cn("inline-flex w-fit items-center gap-1.5 rounded-md border px-2 py-0.5 text-[11.5px] font-semibold", ESTILO[tono], className)}
    >
      <AlarmClock className="size-3.5 shrink-0" aria-hidden />
      <span suppressHydrationWarning>
        {texto}
        {conZona && limite.hora ? <span className="hidden sm:inline"> (hora de México)</span> : null}
      </span>
    </span>
  );
}
