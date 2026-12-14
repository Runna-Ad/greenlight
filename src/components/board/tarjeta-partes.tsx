"use client";

import { createContext, useContext, type ReactNode } from "react";
import { Files } from "lucide-react";

import { contentType, canales } from "@/lib/iconos";
import { RevisorClientePill } from "@/components/revisor-cliente-pill";
import { equipoPuedeCambiar, faltaRevisor, type PersonaCliente } from "@/lib/revisor-cliente";
import type { AssetStatus } from "@/lib/brand";

// Las partes de la tarjeta de una tarea que son IGUALES en los tres tableros (Creativo,
// Producción y Diseño). Pedro 2026-12-14: «the tasks cards are not the same… it's missing data
// which is important». Una sola fuente: si cambia aquí, cambia en los tres.

/** Fuera de DiDi la tarjeta dice «Video», no «Video animado» (contentType). */
export const EsDidiCtx = createContext(true);

/** Revisor del cliente (0099): las opciones del selector viajan una vez por tablero, no por
 *  tarjeta. `editable` = admin/master (el servidor vuelve a validar). */
export type RevisorUi = { opciones: PersonaCliente[]; editable: boolean; role?: string };
export const RevisorCtx = createContext<RevisorUi>({ opciones: [], editable: false });

/** Lo que las partes leen de la tarea (las tres tarjetas lo traen de board_tasks). */
export type TareaTarjeta = {
  id: string;
  status: AssetStatus;
  track: string | null;
  tipo_asset: string | null;
  marca: string | null;
  marca_logo_url: string | null;
  tamanos: string[] | null;
  plataformas: string[] | null;
  file_count: number;
  naming_base: string | null;
  concepto: string | null;
  paquete?: { nombre: string } | null;
  revisorCliente?: PersonaCliente | null;
};

/** ¿La tarjeta brilla porque le falta revisor? (sólo admin/master, en «Con Cliente»). */
export function usePideRevisor(t: Pick<TareaTarjeta, "status" | "revisorCliente">): boolean {
  const ui = useContext(RevisorCtx);
  return ui.editable && faltaRevisor(t.status, !!t.revisorCliente);
}

/** Renglón de arriba: (asa de arrastre) · logo de la marca · tipo REAL/NORMAL · # de archivos. */
export function CabeceraTarjeta({ t, asa }: { t: TareaTarjeta; asa?: ReactNode }) {
  const typeToken = t.track === "real" ? "real" : "normal";
  const tipo = contentType(t.tipo_asset, useContext(EsDidiCtx));
  const IconoTipo = tipo.icon;
  return (
    <div className="flex items-center gap-1.5">
      {asa}
      {/* La MARCA en lugar del código A2/B1: si tiene logo, SÓLO el logo (más grande, sin
          repetir el nombre); si no, el nombre como pastilla. */}
      {t.marca_logo_url ? (
        // Logo por card → un <img> plano es más ligero que next/image; el archivo ya es chico y público.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={t.marca_logo_url} alt={t.marca ?? "Marca"} className="h-9 w-auto max-w-[132px] object-contain object-left" />
      ) : t.marca ? (
        <span className="rounded bg-secondary px-1.5 py-0.5 text-[10px] font-semibold text-secondary-foreground">{t.marca}</span>
      ) : null}
      {/* Tipo (real/animado/estático) + conteo de archivos van a la DERECHA, para dejarle todo
          el ancho de la izquierda al logo de la marca. */}
      {t.track && (
        <span
          className="ml-auto flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-medium uppercase"
          title={tipo.label}
          style={{
            color: `var(--type-${typeToken})`,
            backgroundColor: `color-mix(in srgb, var(--type-${typeToken}) 12%, transparent)`,
          }}
        >
          <IconoTipo className="size-3" />
          {t.track}
        </span>
      )}
      {/* Files this ONE task delivers — a count, never separate cards. */}
      <span
        className={`${t.track ? "" : "ml-auto "}flex items-center gap-1 rounded bg-secondary px-1.5 py-0.5 text-[10px] font-medium text-secondary-foreground`}
        title={`${(t.tamanos ?? []).join(", ")} × ${(t.plataformas ?? []).join(", ")}`}
      >
        <Files className="size-2.5" />
        {t.file_count}
      </span>
    </div>
  );
}

/** Paquete · nombre de la tarea · concepto · canales (Google / Facebook / TikTok en su color). */
export function DatosTarjeta({ t }: { t: TareaTarjeta }) {
  return (
    <>
      {/* El PAQUETE de la tarea (fase 2): de qué tema del brief es, de un vistazo. */}
      {t.paquete && (
        <p className="mt-1.5 truncate text-[10px] font-semibold uppercase tracking-wide text-primary" title={`Paquete: ${t.paquete.nombre}`}>
          {t.paquete.nombre}
        </p>
      )}
      <p className={`${t.paquete ? "mt-0.5" : "mt-1.5"} font-mono text-[11px] font-semibold text-foreground`}>
        {t.naming_base ?? "Abrir tarea"}
      </p>
      <p className="mt-0.5 line-clamp-2 text-[13px] leading-snug text-muted-foreground">{t.concepto ?? "Sin concepto"}</p>
      <div className="mt-1.5 flex flex-wrap gap-1">
        {canales(t.plataformas ?? []).map((c) => (
          <span
            key={c.code}
            className="rounded px-1.5 py-0.5 text-[10px] font-medium"
            style={{ color: c.color, backgroundColor: `color-mix(in srgb, ${c.color} 14%, transparent)` }}
          >
            {c.label}
          </span>
        ))}
      </div>
    </>
  );
}

/** «Revisa:» el revisor del cliente. Se ve si hay uno (aunque lo haya puesto el cliente) y,
 *  para admin/master, cuando lo pueden cambiar aunque falte. Misma regla en los tres tableros.
 *  `soloVer`: la tarjeta está en WiP de Producción o Diseño (la tarea aún es de Creativo): se lee
 *  pero no se cambia desde ahí (Pedro 2026-12-14). */
export function RevisaTarjeta({ t, dragging, soloVer }: { t: TareaTarjeta; dragging?: boolean; soloVer?: boolean }) {
  const ui = useContext(RevisorCtx);
  const revisor = t.revisorCliente ?? null;
  // Quién lo ve es la misma regla en todos lados; en WiP sólo deja de poder cambiarse.
  const podria = ui.editable && equipoPuedeCambiar(ui.role, t.status);
  const editable = podria && !soloVer;
  const alerta = editable && faltaRevisor(t.status, !!revisor);
  if (!revisor && !podria) return null;
  return (
    <div className="relative z-10 mt-2 flex min-w-0 items-center gap-1">
      <span className="shrink-0 text-[10px] text-muted-foreground">Revisa:</span>
      <RevisorClientePill ideaId={t.id} revisor={revisor} opciones={ui.opciones} editable={editable && !dragging} alerta={alerta} />
    </div>
  );
}
