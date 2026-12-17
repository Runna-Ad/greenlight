import { PersonaAvatar, PersonaAvatares } from "@/components/ui/persona-avatar";
import type { GrupoArea } from "@/lib/equipo-por-area";
import type { Rama } from "@/lib/equipo";
import { cn } from "@/lib/utils";

// La gente de una tarea por área (Pedro 2026-12-09, opción 3): en cada grupo su nombre de área y
// los círculos de su gente (foto o iniciales, nombre al pasar el mouse, corona del lead). Es el
// ÚNICO dibujo de «quién tiene esta tarea»: tableros, la tarea, Entregas y Mi trabajo lo usan, así
// la misma tarea enseña la misma gente en todos lados. Sólo enseña; asignar sigue en su selector.

// Cada círculo lleva el color de su ÁREA, no el de la persona (Pedro 2026-12-09: «all members of
// creativo have their circles purple, produccion orange»): Creativo morado, Producción naranja
// Rünna, Diseño rojo Rünna. Los nombres de área se quedan en gris. El círculo pone el color de borde
// y de tinte, y las letras en el color de texto normal, así se leen con los tres.
const COLOR_AREA: Record<Rama, string> = {
  creativo: "#775cbf",
  produccion: "#fbae42",
  diseno: "#de5a5f",
  cuentas: "#64748b", // nadie de Cuentas se asigna a una tarea: sólo completa el mapa
};

function EtiquetaArea({ label, className }: { label: string; className?: string }) {
  return <span className={cn("shrink-0 text-[10px] text-muted-foreground", className)}>{label}</span>;
}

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
          <EtiquetaArea label={g.label} />
          <PersonaAvatares personas={g.personas.map((p) => ({ id: p.id, name: p.name, color: COLOR_AREA[g.area], lead: p.es_lead }))} />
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
          <EtiquetaArea label={g.label} className="font-bold uppercase tracking-wide" />
          {g.personas.map((p) => (
            <span key={p.id} className="flex items-center gap-1.5 text-xs text-foreground">
              <PersonaAvatar id={p.id} name={p.name} color={COLOR_AREA[g.area]} lead={p.es_lead} size="sm" decorativo />
              {p.name}
              {p.es_lead && <span className="sr-only"> (lead)</span>}
            </span>
          ))}
        </div>
      ))}
    </div>
  );
}
