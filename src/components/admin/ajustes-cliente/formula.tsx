"use client";

import { useState } from "react";
import { Plus, X } from "lucide-react";

import type { AjustesCliente } from "@/lib/ajustes-cliente-db";
import { FORMULA_DIDI, PIEZAS, ejemploNombre, type Pieza } from "@/lib/ajustes-cliente";
import { guardarFormula } from "@/app/(app)/admin/ajustes-cliente-actions";
import { Button } from "@/components/ui/button";
import { CAMPO, Flechas, Seccion, mover, useAccion } from "./comun";

const nombrePieza = (id: Pieza) => PIEZAS.find((p) => p.id === id)!.nombre;

export function Formula({ d }: { d: AjustesCliente }) {
  const [piezas, setPiezas] = useState<Pieza[]>(d.formula ?? FORMULA_DIDI);
  const [nueva, setNueva] = useState("");
  const { pendiente, correr } = useAccion();
  const sobran = PIEZAS.filter((p) => !piezas.includes(p.id));
  const cambiado = d.formula === null || piezas.join(",") !== d.formula.join(",");

  return (
    <Seccion
      id="formula"
      titulo="Nombre de archivo"
      ayuda="Las piezas del nombre de cada entregable, en orden, separadas por «_». Aplica a los entregables nuevos y a los que se editen después de guardarla. Sin # Idea, el Nuevo brief numera las tareas solo (A1, A2…); sin Versión, todas son V1."
    >
      {d.esDidi ? (
        <>
          <ol className="flex flex-wrap gap-1.5">
            {piezas.map((id) => (
              <li key={id} className="rounded-md border border-border bg-background px-2 py-0.5 text-sm">{nombrePieza(id)}</li>
            ))}
          </ol>
          <p className="mt-3 break-all rounded-md bg-muted px-3 py-2 font-mono text-xs text-foreground">{ejemploNombre(piezas)}.mp4</p>
          <p className="mt-2 text-xs text-muted-foreground">La fórmula de DiDi no se cambia aquí: su Google Sheet y sus entregas usan estos nombres tal cual.</p>
        </>
      ) : (
      <>
      {d.formula === null && (
        <p className="mb-3 text-xs text-amber-700 dark:text-amber-400">Sin guardar todavía: abajo está la de DiDi como punto de partida.</p>
      )}
      <ol className="flex flex-wrap gap-1.5">
        {piezas.map((id) => (
          <li key={id} className="flex items-center gap-0.5 rounded-md border border-border bg-background py-0.5 pl-2 pr-0.5 text-sm">
            {nombrePieza(id)}
            <Flechas
              nombre={nombrePieza(id)}
              arriba={mover(piezas, id, -1) ? () => setPiezas(mover(piezas, id, -1)!) : null}
              abajo={mover(piezas, id, 1) ? () => setPiezas(mover(piezas, id, 1)!) : null}
            />
            <Button size="icon-sm" variant="ghost" aria-label={`Quitar ${nombrePieza(id)}`} onClick={() => setPiezas(piezas.filter((p) => p !== id))}>
              <X />
            </Button>
          </li>
        ))}
      </ol>
      <p className="mt-3 break-all rounded-md bg-muted px-3 py-2 font-mono text-xs text-foreground" aria-live="polite">
        {piezas.length ? `${ejemploNombre(piezas)}.mp4` : "Sin piezas"}
      </p>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        {sobran.length > 0 ? (
          <div className="flex items-center gap-2">
            <select value={nueva} onChange={(e) => setNueva(e.target.value)} aria-label="Pieza para agregar" className={`${CAMPO} w-48`}>
              <option value="">Agregar pieza…</option>
              {sobran.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
            </select>
            <Button size="sm" variant="outline" disabled={!nueva} onClick={() => { setPiezas([...piezas, nueva as Pieza]); setNueva(""); }}>
              <Plus /> Agregar
            </Button>
          </div>
        ) : <span />}
        <Button size="sm" disabled={pendiente || !piezas.length || !cambiado} onClick={() => correr(() => guardarFormula(d.cliente.id, piezas), "Fórmula guardada.")}>
          Guardar fórmula
        </Button>
      </div>
      </>
      )}
    </Seccion>
  );
}
