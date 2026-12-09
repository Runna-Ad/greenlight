import { PersonaAvatar, PersonaAvatares } from "@/components/ui/persona-avatar";
import type { GrupoArea } from "@/lib/equipo-por-area";
import { cn } from "@/lib/utils";

// La gente de una tarea por área (Pedro 2026-12-09, opción 3): en cada grupo su nombre de área y
// los círculos de su gente (foto o iniciales, nombre al pasar el mouse, corona del lead). Es el
// ÚNICO dibujo de «quién tiene esta tarea»: tableros, la tarea, Entregas y Mi trabajo lo usan, así
// la misma tarea enseña la misma gente en todos lados. Sólo enseña; asignar sigue en su selector.

/** Tarjetas y filas angostas: «Creativo ●● · Diseño ● · Producción ●», se parte en renglones si no cabe. */
export function EquipoPorArea({
  grupos,
  vacio = "Sin asignar",
  className,
}: {
  grupos: GrupoArea[];
  /** Texto si nadie la tiene; null = no pintar nada. */
  vacio?: string | null;
  className?: string;
}) {
  if (!grupos.length)
    return vacio ? <span className={cn("text-[10px] text-muted-foreground", className)}>{vacio}</span> : null;
  return (
    <span className={cn("flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1", className)}>
      {grupos.map((g) => (
        <span key={g.area} className="flex items-center gap-1">
          <span className="text-[10px] text-muted-foreground">{g.label}</span>
          <PersonaAvatares personas={g.personas.map((p) => ({ id: p.id, name: p.name, color: p.color, lead: p.es_lead }))} />
        </span>
      ))}
    </span>
  );
}

/** Cabecera de la tarea: el área y, por persona, su círculo con el nombre escrito al lado. */
export function EquipoPorAreaCabecera({ grupos, className }: { grupos: GrupoArea[]; className?: string }) {
  if (!grupos.length) return null;
  return (
    <div className={cn("flex flex-wrap items-center gap-x-5 gap-y-2", className)}>
      {grupos.map((g) => (
        <div key={g.area} className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="text-[10px] font-bold uppercase tracking-wide text-muted-foreground">{g.label}</span>
          {g.personas.map((p) => (
            <span key={p.id} className="flex items-center gap-1.5 text-xs text-foreground">
              <PersonaAvatar id={p.id} name={p.name} color={p.color} lead={p.es_lead} size="sm" decorativo />
              {p.name}
              {p.es_lead && <span className="sr-only"> (lead)</span>}
            </span>
          ))}
        </div>
      ))}
    </div>
  );
}
