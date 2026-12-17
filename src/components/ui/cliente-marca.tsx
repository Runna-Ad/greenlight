import type { CSSProperties } from "react";
import Link from "@/components/ui/link-intencion";
import { cn } from "@/lib/utils";
import { inicialDe, type IdentidadCliente } from "@/lib/identidad-cliente";

/**
 * Logo + nombre de un cliente, para las pantallas que juntan varios (Pedro 2026-12-10).
 * Sin logo, la inicial sobre el color del cliente. El nombre siempre va escrito: el color
 * solo no basta (dos clientes de color parecido, o quien no distingue colores).
 */
export function ClienteMarca({
  cliente,
  className,
  soloLogo = false,
}: {
  cliente: IdentidadCliente;
  className?: string;
  /** Sólo el logo (con el nombre como texto alternativo), para filas muy apretadas. */
  soloLogo?: boolean;
}) {
  return (
    <span className={cn("inline-flex min-w-0 items-center gap-1.5 text-[11px] font-medium text-foreground", className)}>
      {cliente.logoUrl ? (
        // El logo ya viene chico (Storage); next/image pediría dominios configurados.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={cliente.logoUrl}
          alt={soloLogo ? cliente.name : ""}
          className="size-4 shrink-0 rounded-sm bg-white object-contain"
        />
      ) : (
        <span
          aria-hidden={!soloLogo}
          aria-label={soloLogo ? cliente.name : undefined}
          className="grid size-4 shrink-0 place-items-center rounded-sm text-[9px] font-bold text-white"
          style={{ backgroundColor: cliente.color }}
        >
          {inicialDe(cliente.name)}
        </span>
      )}
      {!soloLogo && <span className="truncate">{cliente.name}</span>}
    </span>
  );
}

/** Franja del color del cliente a la izquierda de una tarjeta (acompaña al logo, no lo reemplaza). */
export function franjaCliente(cliente: IdentidadCliente | null | undefined): CSSProperties | undefined {
  return cliente ? { borderLeftColor: cliente.color, borderLeftWidth: 3 } : undefined;
}

/**
 * Pestañas «Todos · Cliente A · Cliente B». Sólo se pintan con 2 o más clientes en pantalla.
 * Son ligas (?cliente=slug): el filtro se hace en el servidor y la vista se puede compartir.
 */
export function ClienteTabs({
  clientes,
  elegido,
  hrefDe,
  className,
}: {
  clientes: IdentidadCliente[];
  elegido: string | null;
  /** La liga de cada pestaña; null = Todos. */
  hrefDe: (slug: string | null) => string;
  className?: string;
}) {
  if (clientes.length < 2) return null;
  const tab = (activo: boolean) =>
    cn(
      "-mb-px inline-flex items-center border-b-2 px-3 py-2 text-sm font-medium transition-colors",
      activo ? "border-primary text-foreground" : "border-transparent text-muted-foreground hover:text-foreground",
    );
  return (
    <nav aria-label="Filtrar por cliente" className={cn("mb-4 flex flex-wrap items-center gap-1 border-b border-border", className)}>
      <Link href={hrefDe(null)} scroll={false} aria-current={elegido === null ? "page" : undefined} className={tab(elegido === null)}>
        Todos
      </Link>
      {clientes.map((c) => (
        <Link key={c.slug} href={hrefDe(c.slug)} scroll={false} aria-current={elegido === c.slug ? "page" : undefined} className={tab(elegido === c.slug)}>
          <ClienteMarca cliente={c} className="text-sm" />
        </Link>
      ))}
    </nav>
  );
}
