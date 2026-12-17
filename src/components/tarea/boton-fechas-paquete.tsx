"use client";

import { useState } from "react";
import { CalendarDays } from "lucide-react";

import { FechasClaveDialog } from "@/components/briefs/fechas-clave-dialog";
import { tieneFechasClave, type FilaFechas, type Flujo } from "@/lib/fechas-clave";

/**
 * Desde la tarea, las fechas de SU paquete (F1, Pedro 2026-12-17: una tarea no tiene fechas propias).
 * Es el mismo pop up que «Ver fechas clave» en Briefs. Sólo lo pinta quien puede ponerlas
 * (puedeFechar: admin, Master y el Project Manager del cliente).
 */
export function BotonFechasPaquete({
  cliente,
  paquete,
  flujos,
}: {
  cliente: string;
  paquete: { id: string; nombre: string; filas: FilaFechas[] };
  flujos: Flujo[];
}) {
  const [abierto, setAbierto] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setAbierto(true)}
        className="inline-flex items-center gap-1 rounded-md border border-border bg-card px-2 py-0.5 text-[11px] font-medium text-foreground hover:bg-secondary/60"
      >
        <CalendarDays className="size-3" aria-hidden />
        {tieneFechasClave(paquete.filas) ? "Editar fechas del paquete" : "Agregar fechas al paquete"}
      </button>
      {abierto && (
        <FechasClaveDialog
          open
          onOpenChange={setAbierto}
          cliente={cliente}
          destino={{ paqueteId: paquete.id }}
          titulo="Fechas clave del paquete"
          subtitulo={`Para todo ${paquete.nombre}, no sólo esta tarea. Las tareas de cada flujo usan sus fechas.`}
          flujos={flujos}
          porPaquete={[paquete.filas]}
          editable
        />
      )}
    </>
  );
}
