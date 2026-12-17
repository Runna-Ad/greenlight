"use client";

import { useState } from "react";
import { Lock, Plus, X } from "lucide-react";

import type { AjustesCliente } from "@/lib/ajustes-cliente-db";
import { agregarAlEquipo, cambiarLead, quitarDelEquipo } from "@/app/(app)/admin/ajustes-cliente-actions";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { CAMPO, Seccion, useAccion } from "./comun";

export function Equipo({ d }: { d: AjustesCliente }) {
  const { pendiente, correr } = useAccion();
  const [persona, setPersona] = useState("");
  const [division, setDivision] = useState("");
  const [lead, setLead] = useState(false);
  const divNombre = new Map(d.divisiones.map((x) => [x.id, x.nombre]));
  const esLeadDeRol = new Map(d.candidatos.map((c) => [c.id, c.esLeadDeRol]));
  const elegido = d.candidatos.find((c) => c.id === persona);

  return (
    <Seccion
      id="equipo"
      titulo="Equipo"
      ayuda={
        d.esDidi
          ? "DiDi lo trabajan los equipos Real y Normal de Rünna; se editan en Admin › Equipo."
          : "Quién lleva este cliente: del cliente entero o de una división, como lead o como creativo. Las tareas las ve y recibe el equipo de Rünna de su servicio (Normal o Real); esta lista no cambia eso."
      }
    >
      {d.equipo.length === 0 && <p className="text-sm text-muted-foreground">Nadie todavía.</p>}
      <ul className="divide-y divide-border/60">
        {d.equipo.map((e) => (
          <li key={e.id} className="flex flex-wrap items-center gap-3 py-2">
            <span className="min-w-40 flex-1 text-sm font-medium text-foreground">{e.nombre}</span>
            <span className="text-xs text-muted-foreground">{e.divisionId ? divNombre.get(e.divisionId) ?? "?" : "Todo el cliente"}</span>
            {e.esPm ? (
              <span className="flex items-center gap-1 text-xs text-muted-foreground" title="Sus clientes se eligen en Admin › Equipo">
                <Lock className="size-3" aria-hidden /> Project Manager
              </span>
            ) : d.esDidi ? (
              <span className="flex items-center gap-1 text-xs text-muted-foreground">
                <Lock className="size-3" aria-hidden /> {e.esLead ? "Lead" : "Creativo"}
              </span>
            ) : (
              <>
                <label
                  className="flex items-center gap-1.5 text-xs text-muted-foreground"
                  title={!e.esLead && !esLeadDeRol.get(e.memberId) ? "Sólo quien tiene rol de lead (Admin › Equipo)" : undefined}
                >
                  <Switch
                    size="sm"
                    checked={e.esLead}
                    disabled={pendiente || (!e.esLead && !esLeadDeRol.get(e.memberId))}
                    onCheckedChange={(v) => correr(() => cambiarLead(d.cliente.id, e.id, v))}
                    aria-label={`${e.nombre} es lead`}
                  />
                  Lead
                </label>
                <Button
                  size="icon-sm"
                  variant="ghost"
                  disabled={pendiente}
                  aria-label={`Quitar a ${e.nombre}`}
                  onClick={() => {
                    if (!window.confirm(`¿Quitar a ${e.nombre} del equipo de ${d.cliente.name}?`)) return;
                    correr(() => quitarDelEquipo(d.cliente.id, e.id), `${e.nombre} ya no está en el equipo.`);
                  }}
                >
                  <X />
                </Button>
              </>
            )}
          </li>
        ))}
      </ul>

      {!d.esDidi && (
        <div className="mt-3 flex flex-wrap items-center gap-2 rounded-lg border border-dashed border-border p-3">
          <select
            value={persona}
            onChange={(e) => { setPersona(e.target.value); setLead(false); }}
            aria-label="Persona"
            className={`${CAMPO} w-56`}
          >
            <option value="">Elegir persona…</option>
            {d.candidatos.map((c) => <option key={c.id} value={c.id}>{c.nombre}{c.esLeadDeRol ? " · lead" : ""}</option>)}
          </select>
          <select value={division} onChange={(e) => setDivision(e.target.value)} aria-label="División" className={`${CAMPO} w-48`}>
            <option value="">Todo el cliente</option>
            {d.divisiones.filter((x) => x.activa).map((x) => <option key={x.id} value={x.id}>{x.nombre}</option>)}
          </select>
          <label className="flex items-center gap-1.5 text-xs text-muted-foreground" title={elegido && !elegido.esLeadDeRol ? "Sólo quien tiene rol de lead" : undefined}>
            <Switch size="sm" checked={lead} disabled={!elegido?.esLeadDeRol} onCheckedChange={setLead} aria-label="Como lead" /> Como lead
          </label>
          <Button
            size="sm"
            variant="outline"
            disabled={pendiente || !persona}
            onClick={() =>
              correr(() => agregarAlEquipo(d.cliente.id, { memberId: persona, divisionId: division || null, esLead: lead }), "Agregado al equipo.", () => {
                setPersona("");
                setLead(false);
              })
            }
          >
            <Plus /> Agregar
          </Button>
        </div>
      )}
    </Seccion>
  );
}
