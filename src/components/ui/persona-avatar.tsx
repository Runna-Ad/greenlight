"use client";

import { createContext, useContext, useState } from "react";
import { Crown } from "lucide-react";
import { inicialesDe } from "@/lib/persona-avatar";
import { cn } from "@/lib/utils";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

// El círculo de una persona del equipo (Pedro 2026-12-09): su foto si la subió en Mi perfil,
// si no sus iniciales sobre su color. Es el ÚNICO dibujo de una persona en la app: tarjetas,
// Equipo, Actividad, Carga, Entregas, Evaluación, la tarea y el menú de cuenta.

/** id de la persona → liga de su foto. Lo llena el layout de la app (sólo para el equipo). */
const FotosEquipo = createContext<Record<string, string>>({});

/** Las fotos del equipo (id → liga), para quien necesita saber si alguien tiene foto. */
export const useFotosEquipo = () => useContext(FotosEquipo);

export function FotosEquipoProvider({ fotos, children }: { fotos: Record<string, string>; children: React.ReactNode }) {
  return <FotosEquipo.Provider value={fotos}>{children}</FotosEquipo.Provider>;
}

const COLOR_NEUTRO = "#9ca3af";

// El color de una persona puede ser un tono medio (#8e7cc3, #666666) donde ni blanco ni azul
// marino llegan a 4.5:1 (2.3:1 y 3.7:1 medidos). Por eso el color va en el borde y en un
// tinte de fondo, y las letras van en el color de texto normal: se leen con cualquier color.
const estiloIniciales = (color: string) => ({
  backgroundColor: `color-mix(in srgb, ${color} 30%, var(--card))`,
  boxShadow: `inset 0 0 0 1.5px ${color}`,
  color: "var(--foreground)",
});

const TAMANO = {
  /** tarjetas del tablero, Entregas */
  sm: "size-6 text-[10px]",
  /** menú de cuenta, Actividad, Carga, la tarea */
  md: "size-8 text-[11px]",
  /** Equipo, Evaluación */
  lg: "size-9 text-xs",
  /** Mi perfil */
  xl: "size-11 text-sm",
} as const;

export type TamanoAvatar = keyof typeof TAMANO;

export function PersonaAvatar({
  id,
  name,
  color,
  size = "md",
  lead = false,
  fotoUrl,
  decorativo = false,
  className,
}: {
  /** track_members.id; sin él no se busca foto. */
  id?: string | null;
  name: string;
  color?: string | null;
  size?: TamanoAvatar;
  /** Corona chica en la esquina (lead de la tarea). */
  lead?: boolean;
  /** Para forzar una foto (la vista previa de Mi perfil); si no, la del contexto. */
  fotoUrl?: string | null;
  /** El nombre ya está escrito al lado: el lector de pantalla no lo repite. */
  decorativo?: boolean;
  className?: string;
}) {
  const fotos = useContext(FotosEquipo);
  const url = fotoUrl !== undefined ? fotoUrl : id ? (fotos[id] ?? null) : null;
  // Si la foto no carga (la borraron, sin sesión), caen las iniciales en vez de un ícono roto.
  const [rota, setRota] = useState<string | null>(null);
  const conFoto = !!url && rota !== url;
  const fondo = color || COLOR_NEUTRO;

  const circulo = (
    <span
      className={cn("relative inline-flex shrink-0", className)}
      aria-hidden={decorativo || undefined}
    >
      <span
        className={cn(
          "grid place-items-center overflow-hidden rounded-full font-semibold leading-none select-none",
          TAMANO[size],
        )}
        style={conFoto ? undefined : estiloIniciales(fondo)}
      >
        {conFoto ? (
          // <img> y no next/image: la liga es nuestra ruta con sesión y ya viene del tamaño justo.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={url}
            alt=""
            loading="lazy"
            decoding="async"
            className="size-full object-cover"
            onError={() => setRota(url)}
            // Si falló antes de que React se conectara, onError ya no llega: se revisa al montar.
            ref={(img) => {
              if (img && img.complete && img.naturalWidth === 0) setRota(url);
            }}
          />
        ) : (
          <span aria-hidden>{inicialesDe(name)}</span>
        )}
        {!decorativo && <span className="sr-only">{lead ? `${name} (lead)` : name}</span>}
      </span>
      {lead && (
        <span
          aria-hidden
          // z-10: en los círculos encimados el siguiente se pinta encima y tapaba la corona.
          // Color de texto normal: el color de la persona (amarillo, lila) no llega a 3:1 sobre la tarjeta.
          className="absolute -right-1 -top-1 z-10 grid size-3.5 place-items-center rounded-full bg-card text-foreground ring-1 ring-border"
        >
          <Crown className="size-2.5" />
        </span>
      )}
    </span>
  );
  // Con el nombre escrito al lado no hace falta; si no, el nombre sale al pasar el mouse. Con el
  // tooltip de la app y no con `title`: el del navegador tarda y en algunos no sale (Pedro 2026-12-09).
  if (decorativo) return circulo;
  return <ConNombre texto={lead ? `${name} · Lead` : name}>{circulo}</ConNombre>;
}

/** El nombre al pasar el mouse (o al enfocar). Cada uno trae su Provider: la app no tiene uno arriba. */
function ConNombre({ texto, children }: { texto: string; children: React.ReactElement }) {
  return (
    <TooltipProvider delayDuration={100}>
      <Tooltip>
        <TooltipTrigger asChild>{children}</TooltipTrigger>
        <TooltipContent side="top" sideOffset={4}>
          {texto}
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

/** Varios círculos encimados (las tarjetas), en el orden en que llegan (leads primero, lo
 *  ordena quien llama). Con `max`, los que sobran van en una burbuja «+N» con sus nombres. */
export function PersonaAvatares({
  personas,
  size = "sm",
  max,
  etiqueta = "Asignados",
  className,
}: {
  personas: { id: string; name: string; color?: string | null; lead?: boolean }[];
  size?: TamanoAvatar;
  max?: number;
  /** Lo que el lector de pantalla dice antes de los nombres. */
  etiqueta?: string;
  className?: string;
}) {
  // La misma persona una sola vez (su círculo se llavea por id); si sale como lead, gana esa.
  const unicas = personas.filter((p, i) => {
    const primera = personas.findIndex((q) => q.id === p.id);
    const comoLead = personas.findIndex((q) => q.id === p.id && q.lead);
    return i === (comoLead >= 0 ? comoLead : primera);
  });
  const vista = max != null && unicas.length > max ? unicas.slice(0, max) : unicas;
  const resto = unicas.slice(vista.length);
  const nombresResto = resto.map((p) => p.name).join(", ");
  return (
    <span role="group" aria-label={etiqueta} className={cn("flex items-center -space-x-1.5", className)}>
      {/* El primero (el lead) va ENCIMA de los que siguen: si no, el especialista tapaba al lead
          y parecía ir primero (Pedro 2026-12-09). */}
      {vista.map((p, i) => (
        <span key={p.id} className="relative inline-flex rounded-full" style={{ zIndex: vista.length - i }}>
          <PersonaAvatar
            id={p.id}
            name={p.name}
            color={p.color}
            lead={p.lead}
            size={size}
            className="rounded-full ring-2 ring-card"
          />
        </span>
      ))}
      {resto.length > 0 && (
        <ConNombre texto={nombresResto}>
          <span
            className={cn("relative grid place-items-center rounded-full bg-secondary font-semibold text-foreground ring-2 ring-card", TAMANO[size])}
          >
            <span aria-hidden>+{resto.length}</span>
            <span className="sr-only">y {nombresResto}</span>
          </span>
        </ConNombre>
      )}
    </span>
  );
}

/** «Ana (lead), Beto»: para el aria-label de un botón que tiene círculos adentro. */
export const nombresParaLector = (personas: { name: string; lead?: boolean }[]): string =>
  personas.map((p) => (p.lead ? `${p.name} (lead)` : p.name)).join(", ");
