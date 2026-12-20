import { CalendarClock } from "lucide-react";

import { CORTO, cuentaRegresiva, etapaAbierta, fechaCorta, hora12, type CampoFecha, type EtapaTarea, type FechaTarea, type TonoCuenta } from "@/lib/fechas-clave";
import { hoyMexico } from "@/lib/talentos";

// Sin hooks ni "use client": sirve en páginas del servidor y dentro de los tableros (cliente).

const ESTILO: Record<TonoCuenta, string> = {
  ok: "bg-secondary text-muted-foreground",
  pronto: "bg-status-warning/12 text-status-warning",
  tarde: "bg-status-corrections/12 text-status-corrections",
};

/**
 * Una fecha clave con su cuenta regresiva: «Handover · en 3 días» (gris), «… · hoy» (ámbar),
 * «… · 2 días tarde» (rojo). Una etapa ya cerrada se enseña gris con la fecha, sin cuenta.
 * `hoy` en Ciudad de México; `suppressHydrationWarning` por si el servidor y el navegador
 * cruzan la medianoche entre los dos.
 */
export function FechaClaveChip({
  f,
  conFecha = false,
  sinCampo = false,
  prefijo,
  className = "",
}: {
  f: FechaTarea;
  conFecha?: boolean;
  /** En una lista que ya nombra la fecha a la izquierda. */
  sinCampo?: boolean;
  /** El flujo delante («Normal · Guiones · en 2 días») cuando el cliente tiene varios. */
  prefijo?: string;
  className?: string;
}) {
  const c = cuentaRegresiva(f.fecha, hoyMexico());
  const estilo = f.pendiente ? ESTILO[c.tono] : "bg-secondary/60 text-muted-foreground/80";
  const dia = f.hora ? `${fechaCorta(f.fecha)}, ${hora12(f.hora)}` : fechaCorta(f.fecha);
  const texto = f.pendiente ? (conFecha ? `${dia} · ${c.texto}` : c.texto) : dia;
  return (
    <span
      suppressHydrationWarning
      title={`${f.nombre}: ${dia}${f.pendiente ? ` (${c.texto})` : " (etapa cerrada)"}`}
      // Nunca se parte en renglones: si no cabe, la etiqueta entera baja de línea (flex-wrap del padre).
      className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded px-1.5 py-0.5 text-[10px] font-medium ${estilo} ${className}`}
    >
      <CalendarClock className="size-2.5 shrink-0" aria-hidden />
      <span suppressHydrationWarning>
        {[prefijo, sinCampo ? null : CORTO[f.campo], texto].filter(Boolean).join(" · ")}
      </span>
    </span>
  );
}

/**
 * Las fechas clave ABIERTAS de una tarjeta de tablero, sólo de los campos que ese tablero enseña.
 * `etapa`: el estado de la tarjeta AHORA (el tablero la mueve antes de recargar): la etapa se
 * vuelve a decidir con él, para que un guion que pasa a revisión suelte su etiqueta al instante.
 */
export function FechasDeTarjeta({ fechas, campos, etapa }: { fechas?: FechaTarea[]; campos: readonly CampoFecha[]; etapa?: EtapaTarea }) {
  const abiertas = (fechas ?? [])
    .map((f) => (etapa ? { ...f, pendiente: etapaAbierta(f.campo, etapa) } : f))
    .filter((f) => f.pendiente && campos.includes(f.campo));
  if (!abiertas.length) return null;
  return (
    <div className="relative z-10 mt-1.5 flex flex-wrap gap-1">
      {abiertas.map((f) => <FechaClaveChip key={f.campo} f={f} />)}
    </div>
  );
}
