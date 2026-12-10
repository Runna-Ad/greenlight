import { PersonaAvatar, PersonaAvatares } from "@/components/ui/persona-avatar";
import type { GrupoArea } from "@/lib/equipo-por-area";
import type { Rama } from "@/lib/equipo";
import { cn } from "@/lib/utils";

// La gente de una tarea por área (Pedro 2026-12-09, opción 3): en cada grupo su nombre de área y
// los círculos de su gente (foto o iniciales, nombre al pasar el mouse, corona del lead). Es el
// ÚNICO dibujo de «quién tiene esta tarea»: tableros, la tarea, Entregas y Mi trabajo lo usan, así
// la misma tarea enseña la misma gente en todos lados. Sólo enseña; asignar sigue en su selector.

// Color de cada área (Pedro 2026-12-09): Creativo morado, Producción naranja Rünna, Diseño rojo
// Rünna. Los tonos de marca (#775cbf, #fbae42, #de5a5f) van de fondo y de borde; el texto va en el
// tono oscuro de cada uno (los de Rünna Social), porque naranja o rojo chicos sobre blanco no se leen.
const COLOR_AREA: Record<Rama, { marca: string; texto: string }> = {
  creativo: { marca: "#775cbf", texto: "#5b43a3" },
  produccion: { marca: "#fbae42", texto: "#8a5300" },
  diseno: { marca: "#de5a5f", texto: "#b0353a" },
};

function EtiquetaArea({ area, label, className }: { area: Rama; label: string; className?: string }) {
  const c = COLOR_AREA[area];
  return (
    <span
      className={cn("inline-flex shrink-0 items-center rounded px-1.5 py-0.5 text-[10px] font-semibold leading-none", className)}
      style={{
        color: c.texto,
        backgroundColor: `color-mix(in srgb, ${c.marca} 16%, var(--card))`,
        boxShadow: `inset 0 0 0 1px color-mix(in srgb, ${c.marca} 45%, var(--card))`,
      }}
    >
      {label}
    </span>
  );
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
          <EtiquetaArea area={g.area} label={g.label} />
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
          <EtiquetaArea area={g.area} label={g.label} className="uppercase tracking-wide" />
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
