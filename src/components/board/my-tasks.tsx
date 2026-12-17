"use client";

import { ClienteMarca, franjaCliente } from "@/components/ui/cliente-marca";
import type { IdentidadCliente } from "@/lib/identidad-cliente";
import { useState, useTransition } from "react";
import Link from "@/components/ui/link-intencion";
import { Files, CheckCircle2, MessageSquare } from "lucide-react";
import { toast } from "sonner";
import { EmptyState } from "@/components/ui/empty-state";

import { STATUS_TOKEN, type AssetStatus } from "@/lib/brand";
import { actionsFor, waitingLabel, type TaskAction } from "@/lib/task-actions";
import type { ViewRole } from "@/lib/roles";
import type { GrupoArea } from "@/lib/equipo-por-area";
import { EquipoPorArea } from "@/components/ui/equipo-por-area";
import { EJECUTA_VERBO, TOAST_VERBO } from "@/components/board/verbos";
import { Button } from "@/components/ui/button";
import { proximaFecha, type FechaTarea } from "@/lib/fechas-clave";
import { FechaClaveChip } from "@/components/fecha-clave-chip";

export type MyTask = {
  id: string;
  code: string | null;
  status: AssetStatus;
  track: "real" | "normal";
  naming_base: string | null;
  concepto: string | null;
  tipo_asset: string | null;
  duracion: string[] | null;
  marca: string | null;
  brief_tab: string | null;
  brief_id: string;
  client_slug: string | null;
  file_count: number;
  member_ids: string[];
  /** in_corrections con cambios del cliente sin resolver — cancha del lead. El
   *  especialista no llega aquí (se filtra); al lead se le marca "Cambios del cliente". */
  clientChangesPending?: boolean;
  /** La ronda actual trae cambios pedidos por el CLIENTE (pastilla, igual que el tablero). */
  cambiosDelCliente?: boolean;
  /** El cliente contestó en el hilo de un cambio y espera al lead (pastilla "El cliente respondió"). */
  clienteRespondio?: boolean;
  /** Fase 2 (los pone la página): su paquete, "Brief 30/10 · Real" para la fila y "Brief 30/10"
   *  para el título del grupo. */
  paquete?: { id: string; nombre: string; fechas?: FechaTarea[] } | null;
  briefLabel?: string | null;
  briefDeGrupo?: string | null;
  /** Todos los de la tarea por área (Pedro 2026-12-09): Creativo · Diseño · Producción. */
  equipo?: GrupoArea[];
  /** Logo, nombre y color de su cliente (Pedro 2026-12-10): Mi trabajo junta varios clientes. */
  cliente?: IdentidadCliente | null;
};

/**
 * La lista personal. Renderiza la MISMA decisión de botones que el tablero
 * (actionsFor), para que las dos pantallas no ofrezcan cosas distintas sobre
 * la misma tarea.
 */
export function MyTasks({
  tasks,
  soyId,
  role,
}: {
  tasks: MyTask[];
  soyId: string;
  role: ViewRole;
}) {
  const [rows, setRows] = useState(tasks);
  const [, startTransition] = useTransition();

  const run = (task: MyTask, action: TaskAction, body?: string) => {
    const from = task.status;
    setRows((prev) => prev.map((t) => (t.id === task.id ? { ...t, status: action.to } : t)));

    startTransition(async () => {
      const res = await EJECUTA_VERBO[action.verb](task.id, body);

      if (!res.ok) {
        setRows((prev) => prev.map((t) => (t.id === task.id ? { ...t, status: from } : t)));
        toast.error(res.error ?? "No se pudo completar la acción.");
      } else {
        const msg = TOAST_VERBO[action.verb];
        if (msg) toast.success(msg);
      }
    });
  };

  return (
    <ul className="space-y-2">
      {rows.map((t) => {
        const ctx = {
          isAssignee: t.member_ids.includes(soyId),
          role,
          hasAssignee: t.member_ids.length > 0,
          clientChangesPending: t.clientChangesPending,
        };
        const acciones = actionsFor(t.status, ctx);
        const espera = waitingLabel(t.status, ctx);
        const enCorrecciones = t.status === "in_corrections";
        // Las fases de CORRECCIONES (especialista) y REVISIÓN (lead) se trabajan dentro
        // de la tarea — la fila la abre, sin botón inline que difiera del task page. (reap S5/I3)
        // "Mandar a revisión" TAMBIÉN se hace dentro: ahí corre el corrector de H.Ü.E (y el
        // aviso de cortinilla) antes de soltar la tarea. El botón inline se lo saltaba —
        // mandaba sin revisar ortografía, para todos (Pedro 2026-10-08).
        const mandaARevision = acciones.some((a) => a.verb === "submit_review");
        const necesitaContexto =
          ((t.status === "in_corrections" || t.status === "under_review" || t.status === "pre_approved") &&
            acciones.length > 0) ||
          mandaARevision;

        return (
          <li
            key={t.id}
            // En «Cambios pedidos» manda el borde rojo; la franja del cliente se cede.
            style={enCorrecciones ? undefined : franjaCliente(t.cliente)}
            className={`relative flex flex-wrap items-center gap-x-3 gap-y-2 rounded-lg border bg-card p-3 ${
              enCorrecciones
                ? "border-status-corrections ring-1 ring-[color-mix(in_srgb,var(--status-corrections)_35%,transparent)]"
                : "border-border"
            }`}
          >
            {/* Toda la fila abre la tarea (link estirado); los botones de acción
                van con relative z-10 para seguir clicables encima. */}
            {t.client_slug && (
              <Link
                href={`/${t.client_slug}/tareas/${t.id}`}
                aria-label={`Abrir ${t.naming_base ?? "tarea"}`}
                className="absolute inset-0 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
            )}
            <span
              className="h-8 w-1 shrink-0 rounded-full"
              style={{ backgroundColor: `var(--status-${STATUS_TOKEN[t.status]})` }}
            />

            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-1.5">
                {t.cliente && <ClienteMarca cliente={t.cliente} className="mr-0.5" />}
                {t.code && (
                  <span className="rounded bg-secondary px-1.5 py-0.5 font-mono text-[10px] font-semibold text-secondary-foreground">
                    {t.code}
                  </span>
                )}
                <span className="font-mono text-[12px] font-semibold text-foreground">
                  {t.naming_base ?? "—"}
                </span>
                {/* La marca, salvo que sea el mismo nombre que el cliente (Quiksilver · Quiksilver). */}
                {t.marca && t.marca !== t.cliente?.name && (
                  <span className="rounded bg-secondary px-1.5 py-0.5 text-[10px] text-secondary-foreground">
                    {t.marca}
                  </span>
                )}
                {enCorrecciones && t.clienteRespondio && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-primary px-2 py-0.5 text-[10.5px] font-bold text-primary-foreground shadow-sm">
                    <MessageSquare className="size-3" aria-hidden />
                    El cliente respondió
                  </span>
                )}
                {enCorrecciones && t.cambiosDelCliente && (
                  <span className="rounded bg-[color-mix(in_srgb,var(--status-corrections)_14%,transparent)] px-1.5 py-0.5 text-[10px] font-semibold text-status-corrections">
                    Cambios pedidos por el cliente
                  </span>
                )}
                {t.tipo_asset && (
                  <span className="rounded bg-secondary px-1.5 py-0.5 text-[10px] text-secondary-foreground">
                    {t.tipo_asset}
                  </span>
                )}
                <span className="flex items-center gap-1 text-[10px] text-muted-foreground">
                  <Files className="size-2.5" />
                  {t.file_count}
                </span>
                {/* Su siguiente fecha clave con la etapa abierta (0118): lo que vence primero. */}
                {(() => {
                  const f = proximaFecha(t.paquete?.fechas ?? []);
                  return f ? <FechaClaveChip f={f} conFecha className="relative z-10" /> : null;
                })()}
              </div>
              <p className="mt-0.5 line-clamp-1 text-[13px] text-muted-foreground">
                {t.concepto ?? "Sin concepto"}
              </p>
              {(t.briefLabel ?? t.brief_tab) && (
                <p className="mt-0.5 text-[10px] text-muted-foreground/70">{t.briefLabel ?? t.brief_tab}</p>
              )}
              {/* Todos los de la tarea por área (Pedro 2026-12-09). Encima del link de la fila
                  para que el nombre salga al pasar el mouse por un círculo. */}
              {t.equipo && t.equipo.length > 0 && (
                <EquipoPorArea grupos={t.equipo} vacio={null} className="relative z-10 mt-1 w-fit" />
              )}
            </div>

            <div className="relative z-10 flex shrink-0 items-center gap-1.5">
              {necesitaContexto ? (
                // Correcciones (especialista) y revisión (lead) se HACEN dentro de la
                // tarea (ahí están los cambios): la fila la abre — no un botón inline que
                // divergía del task page (Retomar vs Devolver; Aprobar-con-correcciones-
                // abiertas). Cue con pointer-events-none → el clic cae al link de la fila. (reap S5/I3)
                <span className="pointer-events-none text-[11px] font-medium text-primary">
                  {t.status === "under_review"
                    ? "Revisar →"
                    : t.status === "pre_approved"
                      ? "Abrir para aprobar →"
                      : mandaARevision
                        ? "Abrir para mandar a revisión →"
                        : "Abrir para corregir →"}
                </span>
              ) : (
                <>
                  {acciones
                    .filter((a) => !a.needsBody)
                    .map((a) => (
                      <Button
                        key={a.verb}
                        size="sm"
                        className="h-7 px-2.5 text-[11px]"
                        onClick={() => run(t, a)}
                      >
                        {a.label}
                      </Button>
                    ))}
                  {espera && acciones.length === 0 && (
                    <span className="text-[11px] italic text-muted-foreground">{espera}</span>
                  )}
                </>
              )}
            </div>
          </li>
        );
      })}
      {rows.length === 0 && (
        <li>
          <EmptyState
            icon={CheckCircle2}
            titulo="Nada por aquí"
            descripcion="No tienes tareas asignadas ahora mismo."
          >
            <Link
              href="/clientes"
              className="text-xs font-medium text-primary underline-offset-2 hover:underline"
            >
              Ver tableros
            </Link>
          </EmptyState>
        </li>
      )}
    </ul>
  );
}
