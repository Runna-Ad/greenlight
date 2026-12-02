"use client";

import { useId, useState } from "react";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import type { Decision, Diferencia } from "@/lib/plan-rodaje";

const TEXTO: Record<Diferencia["tipo"], { que: string; usar: string; dejar: string }> = {
  cambio: { que: "El diálogo es distinto.", usar: "Usar el aprobado", dejar: "Dejar el mío" },
  falta: { que: "Este diálogo no está en tu plan.", usar: "Agregarlo", dejar: "Dejarlo fuera" },
  sobra: { que: "Este diálogo no está en la idea.", usar: "Quitarlo del plan", dejar: "Dejar el mío" },
};

/**
 * La revisión de diálogos (P7): enseña lo del plan y lo aprobado, y la persona decide cada uno.
 * Nada cambia hasta «Guardar decisiones».
 */
export function RevisionDialogos({
  diferencias,
  aprobada,
  paraExportar,
  ocupado,
  alCerrar,
  alGuardar,
}: {
  diferencias: Diferencia[];
  /** false = todavía no está Greenlit: se compara con lo que Creativo tiene hoy. */
  aprobada: boolean;
  paraExportar: boolean;
  ocupado: boolean;
  alCerrar: () => void;
  alGuardar: (d: Decision[]) => void;
}) {
  const base = useId();
  const [elegido, setElegido] = useState<Record<string, Decision["accion"]>>({});
  const faltan = diferencias.filter((d) => !elegido[d.clave]).length;
  const fuente = aprobada ? "Aprobado" : "Creativo hoy";
  const seDejan = diferencias.some((d) => elegido[d.clave] === "dejar");

  return (
    <Dialog open onOpenChange={(o) => !o && !ocupado && alCerrar()}>
      <DialogContent
        // Un clic afuera no tira lo que ya se decidió.
        onInteractOutside={(e) => e.preventDefault()}
        className="flex max-h-[85vh] flex-col sm:max-w-2xl"
      >
        <DialogTitle>
          {diferencias.length === 1 ? "1 diálogo es distinto" : `${diferencias.length} diálogos son distintos`}
        </DialogTitle>
        <DialogDescription>
          {aprobada
            ? "Compara tu plan con la idea aprobada y decide cada uno."
            : "La idea todavía no está Greenlit: se compara con lo que Creativo tiene hoy."}
        </DialogDescription>
        <ul className="min-h-0 flex-1 space-y-3 overflow-y-auto">
          {diferencias.map((d, i) => {
            const t = TEXTO[d.tipo];
            const opcion = (accion: Decision["accion"], label: string) => (
              <Button
                type="button"
                size="sm"
                variant={elegido[d.clave] === accion ? "default" : "outline"}
                aria-pressed={elegido[d.clave] === accion}
                disabled={ocupado}
                onClick={() => setElegido((e) => ({ ...e, [d.clave]: accion }))}
              >
                {label}
              </Button>
            );
            return (
              <li key={d.clave}>
                <div role="group" aria-labelledby={`${base}-${i}`} className="rounded-lg border border-border p-3">
                  <p id={`${base}-${i}`} className="text-xs font-semibold text-foreground">{d.titulo}</p>
                  <p className="text-[11px] text-muted-foreground">{t.que}</p>
                  <div className="mt-2 grid gap-2 sm:grid-cols-2">
                    <Lado rotulo="En tu plan" texto={d.mio} activo={elegido[d.clave] === "dejar"} />
                    <Lado rotulo={fuente} texto={d.aprobado} activo={elegido[d.clave] === "usar"} />
                  </div>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {opcion("usar", aprobada || d.tipo !== "cambio" ? t.usar : "Usar el de Creativo")}
                    {opcion("dejar", t.dejar)}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
        {seDejan && (
          <p className="rounded-md bg-status-warning/15 px-2.5 py-1.5 text-[11px] text-foreground">
            Al dejar tu versión se avisa por Slack al Lead de Producción que cambió el guion.
          </p>
        )}
        <DialogFooter>
          <Button variant="outline" disabled={ocupado} onClick={alCerrar}>
            Cancelar
          </Button>
          <Button
            disabled={ocupado || faltan > 0}
            onClick={() => alGuardar(diferencias.map((d) => ({ clave: d.clave, accion: elegido[d.clave], mio: d.mio, aprobado: d.aprobado })))}
          >
            {faltan > 0
              ? `Falta${faltan === 1 ? "" : "n"} ${faltan} por decidir`
              : paraExportar
                ? "Guardar y exportar"
                : "Guardar decisiones"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function Lado({ rotulo, texto, activo }: { rotulo: string; texto: string; activo: boolean }) {
  return (
    <div className={cn("rounded-md border p-2", activo ? "border-primary bg-primary/5" : "border-border")}>
      <p className="text-[11px] font-semibold text-muted-foreground">{rotulo}</p>
      <p className="mt-0.5 whitespace-pre-wrap text-xs text-foreground">{texto || "(sin diálogo)"}</p>
    </div>
  );
}
