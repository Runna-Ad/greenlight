import { Pill } from "@/components/ui/pill";
import type { PildorasTarea } from "@/lib/frameio";

/** Lo que dice Frame.io de una tarea (paso 6): la etiqueta del cliente («Interno», «Cliente») y,
 *  junto, su estado. UNA sola pieza para la tarjeta de Diseño y la cabecera de la tarea. */
export function PildorasFrameio({ p, className }: { p: PildorasTarea; className?: string }) {
  return (
    <span className={`inline-flex flex-wrap items-center gap-1 ${className ?? ""}`} aria-label="Estado en Frame.io">
      <Pill status="review" title="Etapa en Frame.io">{p.etiqueta}</Pill>
      {p.estados.map((e) => <Pill key={e} title="Estado en Frame.io">{e}</Pill>)}
    </span>
  );
}
