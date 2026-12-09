"use client";

import { useState } from "react";
import { ChevronRight, Plus, Trash2 } from "lucide-react";

import type { AjustesCliente, TerminoAjuste } from "@/lib/ajustes-cliente-db";
import { LISTAS, NOMBRE_LISTA, codigoPlataformaValido, type Lista, type Media } from "@/lib/ajustes-cliente";
import { agregarSugeridos, agregarTerminos, borrarTermino, editarTermino, ordenarTerminos } from "@/app/(app)/admin/ajustes-cliente-actions";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { CAMPO, Flechas, Seccion, mover, useAccion } from "./comun";

const AYUDA: Partial<Record<Lista, string>> = {
  tipo: "Cada tipo dice si es video o imagen: decide qué tamaños y plataformas aplican.",
  tamano: "Un tamaño no se renombra (lo usa la tabla de tamaños): desactívalo y agrega otro.",
  plataforma: "El código corto (GG, FB, TT) va en el nombre de archivo; se agregan de una en una.",
};

export function Listas({ d }: { d: AjustesCliente }) {
  return (
    <Seccion
      id="listas"
      titulo="Listas del brief"
      ayuda="Las opciones que el Nuevo brief ofrece. Lo que ya usan tareas no se borra: se desactiva y deja de ofrecerse."
    >
      <div className="space-y-6">
        {LISTAS.map((set) => (
          <UnaLista key={set} d={d} set={set} />
        ))}
      </div>
    </Seccion>
  );
}

function UnaLista({ d, set }: { d: AjustesCliente; set: Lista }) {
  const todos = d.terminos.filter((t) => t.set === set);
  const activos = todos.filter((t) => t.activo);
  const inactivos = todos.filter((t) => !t.activo);
  const { pendiente, correr } = useAccion();
  const ordenar = (id: string, paso: -1 | 1) => {
    // Sube o baja entre los ACTIVOS; los desactivados se quedan al final del orden.
    const nuevo = mover(activos.map((t) => t.id), id, paso);
    return nuevo ? () => correr(() => ordenarTerminos(d.cliente.id, set, [...nuevo, ...inactivos.map((t) => t.id)])) : null;
  };
  const divNombre = new Map(d.divisiones.map((x) => [x.id, x.nombre]));

  return (
    <div>
      <h3 className="text-sm font-semibold text-foreground">
        {NOMBRE_LISTA[set]} <span className="font-normal text-muted-foreground">({activos.length})</span>
      </h3>
      {AYUDA[set] && <p className="text-xs text-muted-foreground">{AYUDA[set]}</p>}
      {activos.length === 0 && <p className="mt-2 text-sm text-muted-foreground">Vacía.</p>}
      <ul className="mt-2 divide-y divide-border/60 rounded-lg border border-border/70">
        {activos.map((t) => (
          <FilaTermino
            key={t.id}
            t={t}
            fijo={d.esDidi}
            clientId={d.cliente.id}
            division={t.divisionId ? divNombre.get(t.divisionId) ?? "?" : null}
            arriba={ordenar(t.id, -1)}
            abajo={ordenar(t.id, 1)}
            ocupado={pendiente}
          />
        ))}
      </ul>
      {inactivos.length > 0 && (
        <details className="group mt-2">
          <summary className="flex w-fit cursor-pointer list-none items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground [&::-webkit-details-marker]:hidden">
            <ChevronRight className="size-3 transition-transform group-open:rotate-90" aria-hidden /> Desactivados ({inactivos.length})
          </summary>
          <ul className="mt-1 divide-y divide-border/60 rounded-lg border border-border/70 opacity-70">
            {inactivos.map((t) => (
              <FilaTermino key={t.id} t={t} fijo={d.esDidi} clientId={d.cliente.id} division={t.divisionId ? divNombre.get(t.divisionId) ?? "?" : null} arriba={null} abajo={null} ocupado={pendiente} />
            ))}
          </ul>
        </details>
      )}
      <Agregar d={d} set={set} />
    </div>
  );
}

function FilaTermino({
  t, fijo, clientId, division, arriba, abajo, ocupado,
}: {
  t: TerminoAjuste;
  /** DiDi: su Google Sheet usa estos textos tal cual; no se renombran todavía. */
  fijo: boolean;
  clientId: string; division: string | null; arriba: (() => void) | null; abajo: (() => void) | null; ocupado: boolean;
}) {
  const [label, setLabel] = useState(t.label);
  const { pendiente, correr } = useAccion();
  const cambiado = label.trim() !== t.label;
  const guardar = () => correr(() => editarTermino(clientId, t.id, { label }), "Guardado.");
  return (
    <li className="flex flex-wrap items-center gap-2 px-2 py-1.5">
      {t.activo && <Flechas nombre={t.label} arriba={arriba} abajo={abajo} disabled={ocupado || pendiente} />}
      {t.set === "tamano" || fijo ? (
        <span className="min-w-32 flex-1 px-1 text-sm text-foreground">{t.label}</span>
      ) : (
        <input
          value={label}
          onChange={(e) => setLabel(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" && cambiado && label.trim() && !pendiente) guardar(); }}
          maxLength={60}
          aria-label={`Texto de ${t.label}`}
          className={`${CAMPO} h-8 min-w-32 flex-1`}
        />
      )}
      {cambiado && (
        <Button size="sm" disabled={pendiente || !label.trim()} onClick={guardar}>
          Guardar
        </Button>
      )}
      <span className="font-mono text-[11px] text-muted-foreground" title="El código que guardan las tareas; no cambia">{t.code}</span>
      {division && <span className="rounded bg-secondary px-1.5 py-0.5 text-[11px] text-secondary-foreground">Sólo {division}</span>}
      {t.set === "tipo" && (
        <select
          value={t.media ?? ""}
          disabled={pendiente}
          onChange={(e) => correr(() => editarTermino(clientId, t.id, { media: e.target.value as Media }))}
          aria-label={`${t.label}: video o imagen`}
          className={`${CAMPO} h-8 w-28 ${t.media ? "" : "border-amber-400"}`}
        >
          {!t.media && <option value="">¿Video o imagen?</option>}
          <option value="video">Video</option>
          <option value="static">Imagen</option>
        </select>
      )}
      <Switch
        size="sm"
        checked={t.activo}
        disabled={pendiente}
        onCheckedChange={(v) => correr(() => editarTermino(clientId, t.id, { activo: v }), v ? "Activado." : "Desactivado: ya no se ofrece.")}
        aria-label={`${t.label} activo`}
      />
      {/* Sólo lo que ninguna tarea ni archivo usa se borra de verdad; lo usado se desactiva. */}
      {t.borrable && (
        <Button
          size="icon-sm"
          variant="ghost"
          disabled={pendiente}
          aria-label={`Borrar ${t.label}`}
          title="Nadie lo ha usado: se puede borrar"
          onClick={() => {
            if (!window.confirm(`¿Borrar «${t.label}»? Ninguna tarea lo usa; se quita de la lista.`)) return;
            correr(() => borrarTermino(clientId, t.id), `«${t.label}» borrado.`);
          }}
        >
          <Trash2 />
        </Button>
      )}
    </li>
  );
}

function Agregar({ d, set }: { d: AjustesCliente; set: Lista }) {
  const [texto, setTexto] = useState("");
  const [division, setDivision] = useState("");
  const [media, setMedia] = useState<Media | "">("");
  const [codigo, setCodigo] = useState("");
  const { pendiente, correr } = useAccion();
  const divisiones = d.divisiones.filter((x) => x.activa);
  const esPlat = set === "plataforma";
  const falta = !texto.trim() || (set === "tipo" && !media) || (esPlat && !codigoPlataformaValido(codigo));
  const sugeridas = d.sugerencias[set];
  const sugerir = (ids: string[]) =>
    correr(() => agregarSugeridos(d.cliente.id, set, division || null, ids), ids.length > 1 ? "Agregadas." : "Agregado.");
  return (
    <div className="mt-2 space-y-2">
      {sugeridas.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label={`Sugerencias para ${NOMBRE_LISTA[set]}`}>
          <span className="text-xs font-medium text-muted-foreground">Sugerencias:</span>
          {sugeridas.map((x) => (
            <Button
              key={x.id}
              size="xs"
              variant="outline"
              disabled={pendiente}
              onClick={() => sugerir([x.id])}
              title={`Código ${x.code}${x.media ? ` · ${x.media === "video" ? "video" : "imagen"}` : ""}`}
              aria-label={`Agregar ${x.label}`}
            >
              <Plus /> {x.label}
              {x.media && <span className="text-muted-foreground">· {x.media === "video" ? "video" : "imagen"}</span>}
            </Button>
          ))}
          {sugeridas.length > 1 && (
            <Button size="xs" variant="ghost" disabled={pendiente} onClick={() => sugerir(sugeridas.map((x) => x.id))}>
              Agregar todas ({sugeridas.length})
            </Button>
          )}
        </div>
      )}
    <div className="flex flex-wrap items-start gap-2">
      {esPlat && (
        <input
          value={codigo}
          onChange={(e) => setCodigo(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6))}
          placeholder="Código (FB)"
          aria-label="Código corto de la plataforma"
          className={`${CAMPO} w-28 font-mono uppercase`}
        />
      )}
      <textarea
        value={texto}
        onChange={(e) => setTexto(e.target.value)}
        rows={esPlat ? 1 : Math.min(5, Math.max(1, texto.split("\n").length))}
        placeholder={esPlat ? "Nombre (Facebook)" : `Agregar a ${NOMBRE_LISTA[set]}: uno por renglón`}
        aria-label={`Agregar a ${NOMBRE_LISTA[set]}, uno por renglón`}
        className={`${CAMPO} h-auto min-w-56 flex-1 py-1.5`}
      />
      {divisiones.length > 0 && (
        <select value={division} onChange={(e) => setDivision(e.target.value)} aria-label="Para qué división" className={`${CAMPO} w-44`}>
          <option value="">Todas las divisiones</option>
          {divisiones.map((x) => <option key={x.id} value={x.id}>Sólo {x.nombre}</option>)}
        </select>
      )}
      {set === "tipo" && (
        <select value={media} onChange={(e) => setMedia(e.target.value as Media)} aria-label="Video o imagen" className={`${CAMPO} w-36`}>
          <option value="">¿Video o imagen?</option>
          <option value="video">Video</option>
          <option value="static">Imagen</option>
        </select>
      )}
      <Button
        size="sm"
        variant="outline"
        className="h-9"
        disabled={pendiente || falta}
        onClick={() =>
          correr(
            () => agregarTerminos(d.cliente.id, set, division || null, texto, set === "tipo" ? (media as Media) : null, esPlat ? codigo : null),
            "Agregado.",
            () => { setTexto(""); setCodigo(""); },
          )
        }
      >
        <Plus /> Agregar
      </Button>
    </div>
    </div>
  );
}
