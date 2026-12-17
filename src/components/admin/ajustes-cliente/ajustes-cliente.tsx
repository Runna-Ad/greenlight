"use client";

import { useState } from "react";
import Link from "@/components/ui/link-intencion";
import { ArrowLeft, CheckCircle2, CircleAlert, ExternalLink, Lock, Plus } from "lucide-react";

import type { AjustesCliente, DivisionAjuste } from "@/lib/ajustes-cliente-db";
import { CAMPOS_EJEMPLO, ZONAS, pendientes, prefijoValido } from "@/lib/ajustes-cliente";
import { EJEMPLOS_NEUTROS } from "@/lib/formulario-cliente";
import { crearDivision, editarDivision, guardarGenerales, ordenarDivisiones } from "@/app/(app)/admin/ajustes-cliente-actions";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { CAMPO, Flechas, Seccion, mover, useAccion } from "./comun";
import { Listas } from "./listas";
import { TablaTamanosEditor } from "./tabla-tamanos";
import { Formula } from "./formula";
import { Equipo } from "./equipo";

const NOMBRE_EJEMPLO: Record<string, string> = {
  brief_name: "Brief Name", mes: "Mes", naming: "Naming", version: "Versión",
  concepto: "Concepto", peloteo: "Peloteo (notas)", selling_points: "Selling Points", referencias: "Referencias",
};

export function AjustesClienteVista({ datos, esMaster }: { datos: AjustesCliente; esMaster: boolean }) {
  const d = datos;
  const falta = pendientes({
    marcasActivas: d.marcas.filter((m) => m.active).length,
    prefijo: d.prefijo,
    tipos: d.terminos.filter((t) => t.set === "tipo").map((t) => ({ activo: t.activo, media: t.media })),
    tamanos: d.terminos.filter((t) => t.set === "tamano" && t.activo).length,
    plataformas: d.terminos.filter((t) => t.set === "plataforma" && t.activo).length,
    formula: d.formula,
    leads: d.equipo.filter((e) => e.esLead).length,
    divisionesActivas: d.divisiones.filter((x) => x.activa).length,
    divisionesConEquipo: d.divisiones.filter((x) => x.activa && x.legacy).length,
  });

  return (
    <div className="mx-auto max-w-4xl space-y-8 pb-16">
      <div>
        <Link href="/admin?tab=clientes" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-3.5" aria-hidden /> Admin › Clientes
        </Link>
        <h1 className="mt-2 text-2xl font-semibold text-foreground">Ajustes de {d.cliente.name}</h1>
        <p className="mt-0.5 font-mono text-xs text-muted-foreground">/{d.cliente.slug}</p>
      </div>

      <div role="status" className={`rounded-xl border p-4 ${falta.length ? "border-amber-300/60 bg-amber-50/60 dark:bg-amber-950/20" : "border-emerald-300/60 bg-emerald-50/60 dark:bg-emerald-950/20"}`}>
        {falta.length ? (
          <>
            <p className="flex items-center gap-2 text-sm font-medium text-foreground">
              <CircleAlert className="size-4 text-amber-600" aria-hidden /> Falta para recibir briefs ({falta.length})
            </p>
            <ul className="mt-2 list-disc space-y-0.5 pl-9 text-sm text-muted-foreground">
              {falta.map((f) => <li key={f}>{f}</li>)}
            </ul>
          </>
        ) : (
          <p className="flex items-center gap-2 text-sm font-medium text-foreground">
            <CheckCircle2 className="size-4 text-emerald-600" aria-hidden /> Todas las preguntas del onboarding están contestadas.
          </p>
        )}
      </div>

      <Generales d={d} />
      <Marcas d={d} />
      <Divisiones d={d} />
      <Listas d={d} />
      <TablaTamanosEditor d={d} />
      <Formula d={d} />
      <Equipo d={d} />
      <ReglasYLegales d={d} esMaster={esMaster} />
    </div>
  );
}

function Generales({ d }: { d: AjustesCliente }) {
  const [prefijo, setPrefijo] = useState(d.prefijo ?? "");
  const [zona, setZona] = useState(d.zona);
  const [usaHoja, setUsaHoja] = useState(d.usaHoja);
  const [ejemplos, setEjemplos] = useState<Record<string, string>>(d.ejemplos);
  const { pendiente, correr } = useAccion();
  const pre = prefijo.trim().toUpperCase();
  const prefijoMal = pre !== "" && !prefijoValido(pre);
  const zonas = ZONAS.some((z) => z.id === zona) ? ZONAS : [...ZONAS, { id: zona, nombre: zona }];

  return (
    <Seccion id="generales" titulo="Datos generales" ayuda="El prefijo va al inicio del código de cada brief (DiDi: DIDI-AUG-REAL).">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block text-sm">
          <span className="font-medium text-foreground">Prefijo del brief</span>
          <input
            value={prefijo}
            onChange={(e) => setPrefijo(e.target.value.toUpperCase())}
            maxLength={8}
            placeholder="QS"
            aria-invalid={prefijoMal}
            aria-describedby="prefijo-ayuda"
            className={`${CAMPO} mt-1 font-mono uppercase`}
          />
          <span id="prefijo-ayuda" className={`mt-1 block text-xs ${prefijoMal ? "text-destructive" : "text-muted-foreground"}`}>
            {prefijoMal ? "De 2 a 8 letras o números, sin espacios." : `Código de ejemplo: ${pre || "PREFIJO"}-AUG`}
          </span>
        </label>
        <label className="block text-sm">
          <span className="font-medium text-foreground">Zona horaria</span>
          <select value={zona} onChange={(e) => setZona(e.target.value)} className={`${CAMPO} mt-1`}>
            {zonas.map((z) => <option key={z.id} value={z.id}>{z.nombre}</option>)}
          </select>
        </label>
      </div>

      <div className="mt-4 flex items-start gap-3">
        <Switch id="usa-hoja" checked={usaHoja} onCheckedChange={setUsaHoja} className="mt-0.5" />
        <label htmlFor="usa-hoja" className="text-sm">
          <span className="font-medium text-foreground">También manda briefs por Google Sheet</span>
          <span className="block text-xs text-muted-foreground">Todavía no conecta ninguna hoja: sólo queda anotado.</span>
        </label>
      </div>

      <details className="mt-4 rounded-lg border border-border/70 p-3">
        <summary className="cursor-pointer text-sm font-medium text-foreground">Textos de ejemplo del Nuevo brief</summary>
        <p className="mt-1 text-xs text-muted-foreground">Los textos grises dentro de cada campo. Vacío = uno neutro.</p>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {CAMPOS_EJEMPLO.map((k) => (
            <label key={k} className="block text-sm">
              <span className="text-muted-foreground">{NOMBRE_EJEMPLO[k] ?? k}</span>
              <input
                value={ejemplos[k] ?? ""}
                maxLength={200}
                placeholder={EJEMPLOS_NEUTROS[k]}
                onChange={(e) => setEjemplos((p) => ({ ...p, [k]: e.target.value }))}
                className={`${CAMPO} mt-1`}
              />
            </label>
          ))}
        </div>
      </details>

      <div className="mt-4 flex justify-end">
        <Button
          size="sm"
          disabled={pendiente || prefijoMal}
          onClick={() => {
            // Cambiar un prefijo que ya existe sólo afecta los briefs NUEVOS; se confirma.
            if (d.prefijo && pre !== d.prefijo && !window.confirm(`Los briefs nuevos de ${d.cliente.name} empezarán con ${pre || "(nada)"} en vez de ${d.prefijo}. Los que ya existen no cambian. ¿Seguir?`)) return;
            correr(() => guardarGenerales(d.cliente.id, { prefijo: pre, zona, usaHoja, ejemplos }), "Datos generales guardados.");
          }}
        >
          Guardar datos generales
        </Button>
      </div>
    </Seccion>
  );
}

function Marcas({ d }: { d: AjustesCliente }) {
  const activas = d.marcas.filter((m) => m.active);
  return (
    <Seccion id="marcas" titulo="Marcas" ayuda="Las marcas, sus logos y tipografías se editan en Admin › Marcas.">
      <div className="flex flex-wrap items-center gap-2">
        {activas.length ? (
          activas.map((m) => (
            <span key={m.id} className="rounded-full bg-secondary px-2.5 py-1 text-xs font-medium text-secondary-foreground">{m.name}</span>
          ))
        ) : (
          <span className="text-sm text-muted-foreground">Todavía no tiene marcas.</span>
        )}
        <Link href="/admin?tab=marcas" className="ml-auto inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline">
          Ir a Marcas <ExternalLink className="size-3.5" aria-hidden />
        </Link>
      </div>
    </Seccion>
  );
}

function Divisiones({ d }: { d: AjustesCliente }) {
  const { pendiente, correr } = useAccion();
  const [nombre, setNombre] = useState("");
  const [descripcion, setDescripcion] = useState("");
  const [produccion, setProduccion] = useState(false);
  const ids = d.divisiones.map((x) => x.id);
  const ordenar = (id: string, paso: -1 | 1) => {
    const nuevo = mover(ids, id, paso);
    return nuevo ? () => correr(() => ordenarDivisiones(d.cliente.id, nuevo)) : null;
  };

  return (
    <Seccion
      id="divisiones"
      titulo="Divisiones"
      ayuda="Grupos dentro del cliente que se trabajan aparte (DiDi: Real y Normal). Puede tener ninguna, una o varias. Con 0 o 1 no se pregunta en el Nuevo brief."
    >
      {d.divisiones.length === 0 && (
        <p className="mb-3 text-sm text-muted-foreground">
          Sin divisiones: todos sus briefs van juntos y los trabaja el equipo Normal de Rünna (su lead y sus especialistas). Normal y Real son los equipos de servicio de Rünna, compartidos entre clientes.
        </p>
      )}
      <ul className="divide-y divide-border/60">
        {d.divisiones.map((x) => (
          <FilaDivision
            key={x.id}
            x={x}
            clientId={d.cliente.id}
            arriba={ordenar(x.id, -1)}
            abajo={ordenar(x.id, 1)}
            ocupado={pendiente}
          />
        ))}
      </ul>

      <div className="mt-4 grid gap-2 rounded-lg border border-dashed border-border p-3 sm:grid-cols-[1fr_1.5fr_auto_auto] sm:items-center">
        <input value={nombre} onChange={(e) => setNombre(e.target.value)} maxLength={40} placeholder="Nombre de la división" aria-label="Nombre de la división nueva" className={CAMPO} />
        <input value={descripcion} onChange={(e) => setDescripcion(e.target.value)} maxLength={120} placeholder="Descripción corta (opcional)" aria-label="Descripción de la división nueva" className={CAMPO} />
        <label className="flex items-center gap-2 text-xs text-muted-foreground">
          <Switch size="sm" checked={produccion} onCheckedChange={setProduccion} aria-label="Su video entra a Producción" /> Entra a Producción
        </label>
        <Button
          size="sm"
          variant="outline"
          disabled={pendiente || !nombre.trim()}
          onClick={() =>
            correr(() => crearDivision(d.cliente.id, { nombre, descripcion, entraProduccion: produccion }), "División creada.", () => {
              setNombre("");
              setDescripcion("");
              setProduccion(false);
            })
          }
        >
          <Plus /> Agregar
        </Button>
      </div>
    </Seccion>
  );
}

function FilaDivision({
  x, clientId, arriba, abajo, ocupado,
}: { x: DivisionAjuste; clientId: string; arriba: (() => void) | null; abajo: (() => void) | null; ocupado: boolean }) {
  const [nombre, setNombre] = useState(x.nombre);
  const [descripcion, setDescripcion] = useState(x.descripcion ?? "");
  const { pendiente, correr } = useAccion();
  const cambiado = nombre.trim() !== x.nombre || descripcion.trim() !== (x.descripcion ?? "");
  const guardar = () => correr(() => editarDivision(clientId, x.id, { nombre, descripcion }), "División guardada.");

  return (
    <li className={`flex flex-wrap items-center gap-2 py-2.5 ${x.activa ? "" : "opacity-60"}`}>
      <Flechas nombre={x.nombre} arriba={arriba} abajo={abajo} disabled={ocupado || pendiente} />
      <input value={nombre} onChange={(e) => setNombre(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && cambiado && nombre.trim() && !pendiente) guardar(); }} maxLength={40} aria-label={`Nombre de ${x.nombre}`} className={`${CAMPO} w-40`} />
      <input value={descripcion} onChange={(e) => setDescripcion(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && cambiado && nombre.trim() && !pendiente) guardar(); }} maxLength={120} placeholder="Descripción" aria-label={`Descripción de ${x.nombre}`} className={`${CAMPO} min-w-48 flex-1`} />
      {!x.activa && <span className="rounded bg-secondary px-1.5 py-0.5 text-[11px] font-medium text-secondary-foreground">Inactiva</span>}
      {cambiado && <Button size="sm" disabled={pendiente || !nombre.trim()} onClick={guardar}>Guardar</Button>}
      <span className="font-mono text-[11px] text-muted-foreground" title="Va en el código del brief; no cambia">{x.slug.toUpperCase()}</span>
      {x.legacy ? (
        <span className="flex items-center gap-1 text-xs text-muted-foreground" title="Las divisiones Real y Normal de DiDi son fijas: las trabajan los equipos Real y Normal de Rünna">
          <Lock className="size-3" aria-hidden /> {x.entraProduccion ? "Entra a Producción" : "No entra a Producción"}
        </span>
      ) : (
        <>
          <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Switch
              size="sm"
              checked={x.entraProduccion}
              disabled={pendiente}
              onCheckedChange={(v) => correr(() => editarDivision(clientId, x.id, { entraProduccion: v }))}
              aria-label={`${x.nombre}: su video entra a Producción`}
            />
            Producción
          </label>
          <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Switch
              size="sm"
              checked={x.activa}
              disabled={pendiente}
              onCheckedChange={(v) => correr(() => editarDivision(clientId, x.id, { activa: v }), v ? "División activada." : "División desactivada: sus tareas se quedan.")}
              aria-label={`${x.nombre} activa`}
            />
            Activa
          </label>
        </>
      )}
    </li>
  );
}

function ReglasYLegales({ d, esMaster }: { d: AjustesCliente; esMaster: boolean }) {
  return (
    <Seccion id="reglas" titulo="Reglas de marca y legales" ayuda="H.Ü.E usa las reglas de marca al revisar; los legales son los textos que se copian a las piezas.">
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-lg border border-border/70 p-3">
          <p className="text-sm font-medium text-foreground">Reglas de marca: {d.reglasHue}</p>
          {esMaster ? (
            <Link href={`/admin?tab=hue&cliente=${d.cliente.id}`} className="mt-1 inline-flex items-center gap-1 text-sm text-primary hover:underline">
              Abrir en el HÜE Hub <ExternalLink className="size-3.5" aria-hidden />
            </Link>
          ) : (
            <p className="mt-1 text-xs text-muted-foreground">Las edita el Master en el HÜE Hub.</p>
          )}
        </div>
        <div className="rounded-lg border border-border/70 p-3">
          <p className="text-sm font-medium text-foreground">Legales: {d.legales}</p>
          <Link href={`/admin?tab=biblioteca&cliente=${d.cliente.id}`} className="mt-1 inline-flex items-center gap-1 text-sm text-primary hover:underline">
            Abrir en la Biblioteca <ExternalLink className="size-3.5" aria-hidden />
          </Link>
        </div>
      </div>
    </Seccion>
  );
}
