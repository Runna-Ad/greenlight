"use client";

import { Check, X, AlertTriangle } from "lucide-react";
import { Tooltip as TooltipPrimitive } from "radix-ui";
import type { VeredictoCambio } from "@/app/(app)/[cliente]/tareas/[id]/validar-actions";

// La etiqueta ADVISORY de la IA sobre si un cambio ya se hizo. Sólo ayuda a
// revisar — el lead decide y confirma.
const CFG = {
  si: { label: "H.Ü.E: parece hecho", tone: "var(--status-completed)", Icon: Check },
  no: { label: "H.Ü.E: no parece hecho", tone: "var(--status-corrections)", Icon: X },
  parcial: { label: "H.Ü.E: a medias", tone: "var(--status-progress)", Icon: AlertTriangle },
} as const;

/**
 * Un CHIP compacto con el veredicto de H.Ü.E (verde=hecho, ámbar=a medias,
 * rojo=no). Al pasar el ratón (o con el foco del teclado) despliega una tarjetita con la
 * razón y la sugerencia. Mismo chip en el panel y en las tarjetas flotantes — consistente.
 * ADVISORY: el revisor sigue confirmando.
 *
 * La tarjetita va en un PORTAL (Radix, igual que el globo de los círculos del equipo): el
 * Control de Cambios ahora tiene su propio scroll (C3, 2026-12-17) y una tarjetita dentro de
 * él se cortaba en sus bordes. Radix además la voltea hacia arriba o la corre si no cabe.
 */
export function VeredictoChip({ v }: { v: VeredictoCambio | undefined }) {
  if (!v) return null;
  const c = CFG[v.hecho];
  const tint = c.tone;
  const chip = (
    <span
      tabIndex={0}
      className="inline-flex cursor-help items-center gap-1 rounded-full px-1.5 py-0.5 align-middle text-[10px] font-semibold outline-none focus-visible:ring-2 focus-visible:ring-ring"
      style={{
        background: `color-mix(in srgb, ${tint} 16%, transparent)`,
        color: `color-mix(in srgb, ${tint} 78%, #000)`,
      }}
    >
      <c.Icon className="size-3" /> {c.label}
    </span>
  );
  if (!v.razon && !v.sugerencia) return chip;
  return (
    <TooltipPrimitive.Provider delayDuration={100}>
      <TooltipPrimitive.Root>
        <TooltipPrimitive.Trigger asChild>{chip}</TooltipPrimitive.Trigger>
        <TooltipPrimitive.Portal>
          <TooltipPrimitive.Content
            side="bottom"
            align="end"
            sideOffset={4}
            collisionPadding={8}
            className="z-[70] w-64 max-w-[min(20rem,80vw)] rounded-lg border bg-card p-2 text-left shadow-lg"
            style={{ borderColor: `color-mix(in srgb, ${tint} 40%, var(--border))` }}
          >
            {v.razon && <span className="block text-[11px] leading-snug text-foreground">{v.razon}</span>}
            {v.sugerencia && (
              <span className="mt-1 block text-[11px] leading-snug text-muted-foreground">
                <b className="text-foreground">Sugerencia:</b> {v.sugerencia}
              </span>
            )}
          </TooltipPrimitive.Content>
        </TooltipPrimitive.Portal>
      </TooltipPrimitive.Root>
    </TooltipPrimitive.Provider>
  );
}
