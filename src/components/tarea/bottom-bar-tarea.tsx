"use client";

import { useMemo, useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { Timer, BookOpen, Clapperboard, Puzzle, Pencil, Sparkles, type LucideIcon } from "lucide-react";

import { cn } from "@/lib/utils";
import { readTimeS, type Plantilla } from "@/lib/plantilla";
import { guardarLecturaManual } from "@/app/(app)/[cliente]/tareas/[id]/actions";
import { Button } from "@/components/ui/button";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { useWorkspace } from "./workspace-provider";

/** El texto que pidió el equipo (C1, 2026-12-17), con la grafía de la app: HÜE. */
const TEXTO_CONFIRMAR =
  "Estás modificando la duración estimada por HÜE, ¿estás seguro de hacer este cambio? Si lo haces, agregaré este nuevo tiempo a mi conocimiento para ajustar el contador automático en futuros guiones.";

/**
 * La barra inferior (fila B del mockup) = el MENÚ de la sección del guión.
 * Izquierda: el read-time total ("N s de lectura total"). Derecha: el toggle
 * "Vista cliente / Vista editor" (page-level: pasa TODO el workspace a lectura) y, para
 * Producción, "Plan de Rodaje" (0105) con su "Exportar PDF".
 * Sólo el guión tiene read-time (diálogo por plano); estático y copies no.
 *
 * C1 (0125): quien edita el guion corrige el total con un clic en los segundos; antes de guardar
 * pide confirmación (TEXTO_CONFIRMAR) y cada corrección le enseña a HÜE el ritmo del cliente.
 * Con un número puesto a mano aparece «Calcular con HÜE», que vuelve a la cuenta automática.
 */
export function BottomBarTarea({
  ideaId,
  plantilla,
  cortinillaS = 0,
  lecturaManualS = null,
  puedeEditarLectura = false,
  conEdicion = true,
  conPlan = false,
}: {
  ideaId: string;
  plantilla: Plantilla;
  cortinillaS?: number;
  /** Segundos puestos por el equipo (0125); null = la cuenta de HÜE. */
  lecturaManualS?: number | null;
  /** Quien puede editar el guion corrige los segundos (el servidor lo vuelve a revisar). */
  puedeEditarLectura?: boolean;
  /** La rama Producción sólo lee el guion: sin «Modo Edición». */
  conEdicion?: boolean;
  /** Quien puede abrir el plan de rodaje de esta tarea. */
  conPlan?: boolean;
}) {
  const { verCliente, setVerCliente, vistaPlan, setVistaPlan, setSlotPlan, planos, msPorPalabra } = useWorkspace();
  // El tiempo de lectura suma el diálogo de los planos + la CORTINILLA DE CIERRE
  // (el legal también se lee en pantalla) — Pedro. `cortinillaS` se calcula en el
  // servidor sobre el legal guardado (snippet elegido o texto libre). El ritmo es el que el
  // equipo le enseñó a HÜE para este cliente (0125); el de siempre si aún no hay ejemplos.
  const autoS = useMemo(
    () => planos.reduce((n, p) => n + readTimeS(p.dialogo, msPorPalabra), 0) + cortinillaS,
    [planos, cortinillaS, msPorPalabra],
  );

  // El número a mano, optimista: cambia al instante y se regresa si el servidor dice que no.
  // Si la página trae uno nuevo (otra persona, o tras guardar), manda el de la página.
  const [manual, setManual] = useState(lecturaManualS);
  const [manualPagina, setManualPagina] = useState(lecturaManualS);
  if (manualPagina !== lecturaManualS) {
    setManualPagina(lecturaManualS);
    setManual(lecturaManualS);
  }
  const [editando, setEditando] = useState(false);
  const [borrador, setBorrador] = useState("");
  const [porConfirmar, setPorConfirmar] = useState<number | null>(null);
  const [pendiente, iniciar] = useTransition();
  const botonRef = useRef<HTMLButtonElement>(null);

  const esGuion = plantilla === "guion";
  const totalS = manual ?? autoS;
  const editable = esGuion && puedeEditarLectura;
  const nBorrador = Number(borrador.trim());
  const borradorValido = borrador.trim() !== "" && Number.isInteger(nBorrador) && nBorrador >= 1 && nBorrador <= 600;

  const abrirEditor = () => {
    setBorrador(String(totalS));
    setEditando(true);
  };
  const cerrarEditor = () => {
    setEditando(false);
    // El foco vuelve a los segundos (no se pierde al cerrar la caja).
    requestAnimationFrame(() => botonRef.current?.focus());
  };
  const revisarBorrador = () => {
    if (!borradorValido) return; // el aviso ya está junto a la caja
    if (nBorrador === totalS) return cerrarEditor(); // nada cambió: no pregunta ni aprende
    setPorConfirmar(nBorrador);
  };
  const guardar = (segundos: number | null) => {
    if (pendiente) return; // uno a la vez: así «volver al anterior» nunca pisa otro guardado
    const antes = manual;
    setManual(segundos);
    setPorConfirmar(null);
    // Al guardar o al picar «Calcular con HÜE» (que desaparece), el foco vuelve a los segundos.
    cerrarEditor();
    iniciar(async () => {
      const res = await guardarLecturaManual(ideaId, segundos);
      if (!res.ok) {
        setManual(antes);
        toast.error(res.error);
        return;
      }
      if (res.aviso) toast.warning(res.aviso);
      else if (segundos !== null) {
        toast.success(res.aprendido ? `Listo: ${segundos} s. HÜE lo toma en cuenta para los próximos guiones.` : `Listo: ${segundos} s.`);
      }
    });
  };

  const modo = (label: string, Icono: LucideIcon, activo: boolean, alElegir: () => void) => (
    <button
      type="button"
      onClick={alElegir}
      aria-pressed={activo}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 transition-colors",
        activo ? "bg-secondary text-foreground" : "text-muted-foreground hover:text-foreground",
      )}
    >
      <Icono className="size-3.5" /> {label}
    </button>
  );
  const documento = (cliente: boolean) => () => {
    setVistaPlan(false);
    setVerCliente(cliente);
  };

  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      {/* El plan no es el guion: su tiempo de lectura no aplica ahí. */}
      <span className={cn("flex items-center gap-1.5 text-sm text-muted-foreground", vistaPlan && "invisible")}>
        <Timer className="size-4 text-status-progress" aria-hidden />
        {!esGuion ? (
          <b className="font-semibold text-foreground">—</b>
        ) : editando ? (
          <form
            className="inline-flex items-center gap-1"
            onSubmit={(e) => {
              e.preventDefault();
              revisarBorrador();
            }}
          >
            <input
              type="number"
              min={1}
              max={600}
              step={1}
              inputMode="numeric"
              value={borrador}
              autoFocus
              onFocus={(e) => e.currentTarget.select()}
              onChange={(e) => setBorrador(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Escape") {
                  e.preventDefault();
                  cerrarEditor();
                }
              }}
              aria-label="Segundos de lectura total"
              aria-invalid={!borradorValido}
              aria-describedby={borradorValido ? undefined : `lectura-ayuda-${ideaId}`}
              className="h-7 w-16 rounded-md border border-input bg-background px-2 text-sm font-semibold text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring aria-invalid:border-status-corrections"
            />
            <span className="text-foreground">s</span>
            <Button type="submit" size="xs" disabled={!borradorValido}>Guardar</Button>
            <Button type="button" size="xs" variant="ghost" onClick={cerrarEditor}>Cancelar</Button>
            {!borradorValido && (
              <span id={`lectura-ayuda-${ideaId}`} className="text-[11px] text-status-corrections">
                Un número entero de 1 a 600
              </span>
            )}
          </form>
        ) : editable ? (
          <button
            ref={botonRef}
            type="button"
            onClick={() => !pendiente && abrirEditor()}
            aria-disabled={pendiente}
            title="Cambiar los segundos de lectura"
            aria-label={`Cambiar los segundos de lectura total (ahora ${totalS} s)`}
            className="group/seg inline-flex cursor-pointer items-center gap-1 rounded px-1 py-0.5 font-semibold text-foreground outline-none hover:bg-secondary focus-visible:ring-2 focus-visible:ring-ring aria-disabled:cursor-wait aria-disabled:opacity-60"
          >
            {totalS} s
            {/* El lápiz se ve siempre (tenue): sin él, el número parece texto fijo. */}
            <Pencil className="size-3 text-muted-foreground opacity-50 transition-opacity group-hover/seg:opacity-100 group-focus-visible/seg:opacity-100" aria-hidden />
          </button>
        ) : (
          <b className="font-semibold text-foreground">{totalS} s</b>
        )}
        {!editando && " de lectura total"}
        {/* «Calcular con HÜE»: discreto, sólo cuando el número es del equipo. */}
        {editable && !editando && manual !== null && (
          <button
            type="button"
            onClick={() => guardar(null)}
            disabled={pendiente}
            title={`Volver a la cuenta de HÜE (${autoS} s)`}
            aria-label={`Calcular con HÜE: vuelve a ${autoS} s`}
            className="ml-1 inline-flex cursor-pointer items-center gap-1 rounded px-1 py-1 text-[11px] text-muted-foreground underline-offset-2 outline-none hover:text-primary hover:underline focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-wait disabled:opacity-60"
          >
            <Sparkles className="size-3" aria-hidden /> Calcular con HÜE
          </button>
        )}
      </span>

      <div className="flex flex-wrap items-center gap-3">
        {/* El plan pinta aquí «Exportar PDF» (portal), sólo en su modo. */}
        {conPlan && <span ref={setSlotPlan} className="contents" />}
        <div className="inline-flex rounded-lg border border-border bg-card p-0.5 text-[12px] font-medium shadow-sm">
          {modo("Modo Lectura", BookOpen, !vistaPlan && (verCliente || !conEdicion), documento(true))}
          {conEdicion && modo("Modo Edición", Puzzle, !vistaPlan && !verCliente, documento(false))}
          {conPlan && modo("Plan de Rodaje", Clapperboard, vistaPlan, () => setVistaPlan(true))}
        </div>
      </div>

      <Dialog open={porConfirmar !== null} onOpenChange={(o) => !o && setPorConfirmar(null)}>
        <DialogContent
          // Guardado → la caja del número ya no existe: el foco vuelve a los segundos. Cancelado →
          // Radix lo regresa a la caja, que sigue abierta.
          onCloseAutoFocus={(e) => {
            if (editando) return;
            e.preventDefault();
            botonRef.current?.focus();
          }}
        >
          <DialogHeader>
            <DialogTitle className="text-sm">¿Cambiar a {porConfirmar} s de lectura?</DialogTitle>
            <DialogDescription>{TEXTO_CONFIRMAR}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPorConfirmar(null)}>Cancelar</Button>
            <Button disabled={pendiente} onClick={() => porConfirmar !== null && guardar(porConfirmar)}>Sí, cambiar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
