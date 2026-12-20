"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { guardarFechasClave } from "@/app/(app)/[cliente]/briefs/actions";
import {
  claveTocado,
  filasParaGuardar,
  hora12,
  paquetesAMano,
  renglonesDe,
  tituloFlujo,
  valoresIniciales,
  type FilaFechas,
  type Flujo,
  type LlaveFecha,
} from "@/lib/fechas-clave";

/**
 * El pop up de FECHAS CLAVE (0118, Pedro 2026-12-11): una columna por flujo (DiDi: Real y Normal),
 * sus fechas en cada una. En Real el handover va aparte para UGC e in-house (F4); la Revisión de
 * cliente lleva además una hora opcional. Desde el brief guarda en todos sus paquetes; desde un paquete, sólo en él.
 * Abre con lo que ya está guardado; si los paquetes no coinciden en una fecha, dice «Varía» y esa
 * fecha no se toca a menos que alguien la cambie.
 */
export function FechasClaveDialog({
  open,
  onOpenChange,
  cliente,
  destino,
  titulo,
  subtitulo,
  flujos,
  porPaquete,
  editable,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  cliente: string;
  destino: { briefIds: string[] } | { paqueteId: string };
  titulo: string;
  subtitulo: string;
  flujos: Flujo[];
  /** Las filas guardadas de cada paquete al que aplica (uno solo desde un paquete). */
  porPaquete: FilaFechas[][];
  editable: boolean;
}) {
  const router = useRouter();
  const [valores, setValores] = useState(() => valoresIniciales(flujos, porPaquete));
  const [tocados, setTocados] = useState<Set<string>>(() => new Set());
  const [guardando, startGuardar] = useTransition();
  const desdeBrief = "briefIds" in destino;
  const aMano = desdeBrief ? paquetesAMano(porPaquete) : 0;

  const cambiar = (div: string | null, key: LlaveFecha, v: string) => {
    const k = div ?? "";
    // Quitar el día de la Revisión de cliente se lleva su hora: sola no dice nada.
    const llaves: LlaveFecha[] = key === "revision" && !v ? ["revision", "revision_hora"] : [key];
    setValores((prev) => ({ ...prev, [k]: { ...prev[k], ...Object.fromEntries(llaves.map((x) => [x, { ...prev[k][x], v }])) } }));
    setTocados((prev) => new Set([...prev, ...llaves.map((x) => claveTocado(div, x))]));
  };
  const variaAun = (div: string | null, key: LlaveFecha) => valores[div ?? ""][key].varia && !tocados.has(claveTocado(div, key));

  const guardar = () => {
    const r = filasParaGuardar(flujos, valores, tocados);
    if (!r.ok) {
      toast.error(r.error);
      return;
    }
    if (!r.filas.length) {
      toast.info("No cambiaste ninguna fecha.");
      onOpenChange(false);
      return;
    }
    startGuardar(async () => {
      try {
        const res = await guardarFechasClave(cliente, destino, r.filas);
        if (!res.ok) {
          toast.error(res.error);
          return;
        }
        toast.success(
          desdeBrief
            ? `Fechas guardadas en ${res.paquetes === 1 ? "1 paquete" : `${res.paquetes} paquetes`}.`
            : "Fechas del paquete guardadas.",
        );
        onOpenChange(false);
        router.refresh();
      } catch {
        toast.error("No hubo conexión. Las fechas no se guardaron.");
      }
    });
  };

  return (
    <Dialog open={open} onOpenChange={(v) => !guardando && onOpenChange(v)}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle className="uppercase tracking-wide">{titulo}</DialogTitle>
          <DialogDescription>{subtitulo}</DialogDescription>
        </DialogHeader>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (editable && !guardando) guardar();
          }}
          className="space-y-3"
        >
          <div className="overflow-x-auto">
            <table className="w-full border-separate border-spacing-y-1.5 text-xs">
              <thead>
                <tr>
                  <th className="w-48" />
                  {flujos.map((f) => (
                    <th key={f.id ?? "uno"} scope="col" className="px-1 text-left text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                      {tituloFlujo(f)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {renglonesDe(flujos).map(({ key, label, aplica }) => (
                  <tr key={label}>
                    <th scope="row" className="pr-2 text-left align-top font-medium leading-8 text-foreground">
                      {label}
                      {key === "revision" && <span className="block text-[10px] font-normal leading-tight text-muted-foreground">La hora es opcional, hora de México</span>}
                    </th>
                    {flujos.map((f) => {
                      if (!aplica(f)) {
                        return (
                          <td key={f.id ?? "uno"} className="px-1 align-top leading-8 text-muted-foreground">
                            <span aria-hidden>—</span>
                            <span className="sr-only">No aplica</span>
                          </td>
                        );
                      }
                      const { v } = valores[f.id ?? ""][key];
                      const { v: hora } = valores[f.id ?? ""].revision_hora;
                      const varia = variaAun(f.id, key);
                      const variaHora = key === "revision" && variaAun(f.id, "revision_hora");
                      const nombre = `${label}, ${tituloFlujo(f)}`;
                      const idVaria = varia || variaHora ? `varia-${f.id ?? "uno"}-${key}` : undefined;
                      return (
                        <td key={f.id ?? "uno"} className="px-1 align-top">
                          {editable ? (
                            <>
                              <input
                                type="date"
                                min="2020-01-01"
                                max="2100-12-31"
                                value={v}
                                onChange={(e) => cambiar(f.id, key, e.target.value)}
                                aria-label={nombre}
                                aria-describedby={idVaria}
                                className={CAJA}
                              />
                              {key === "revision" && (
                                <input
                                  type="time"
                                  value={hora}
                                  // Sin día no hay hora que poner (salvo que cada paquete ya tenga su día).
                                  disabled={!v && !varia}
                                  onChange={(e) => cambiar(f.id, "revision_hora", e.target.value)}
                                  aria-label={`Hora de ${nombre}`}
                                  aria-describedby={idVaria}
                                  className={`${CAJA} mt-1 disabled:opacity-50`}
                                />
                              )}
                            </>
                          ) : (
                            <span className="leading-8 text-foreground">
                              {varia ? "" : v ? `${fechaLarga(v)}${key === "revision" && hora ? `, ${hora12(hora)}` : ""}` : "—"}
                            </span>
                          )}
                          {idVaria && (
                            <span id={idVaria} className="mt-0.5 block text-[10px] text-muted-foreground">
                              {varia ? "Varía entre paquetes" : "La hora varía entre paquetes"}
                            </span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {editable && aMano > 0 && (
            <p className="rounded-md border border-status-corrections/40 bg-status-corrections/10 px-2.5 py-1.5 text-[11px] text-foreground">
              {aMano === 1 ? "1 paquete tiene" : `${aMano} paquetes tienen`} fechas cambiadas desde «Ver fechas clave».
              Las fechas que guardes aquí reemplazan las de esos paquetes.
            </p>
          )}

          <DialogFooter>
            <Button type="button" variant="ghost" size="sm" onClick={() => onOpenChange(false)} disabled={guardando}>
              {editable ? "Cancelar" : "Cerrar"}
            </Button>
            {editable && (
              <Button type="submit" size="sm" disabled={guardando}>
                {guardando ? "Guardando…" : "Guardar fechas"}
              </Button>
            )}
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

const CAJA = "h-8 w-full min-w-[8.5rem] rounded-md border border-border bg-background px-1.5 text-xs text-foreground";

/** 2026-12-18 → «18 dic 2026», sin correr el día por la zona horaria. */
function fechaLarga(s: string) {
  return new Date(`${s}T12:00:00Z`).toLocaleDateString("es-MX", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}
