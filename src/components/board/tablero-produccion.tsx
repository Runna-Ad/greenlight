"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CalendarDays, Check, Plus, Undo2, Users, Lock } from "lucide-react";
import { toast } from "sonner";

import {
  ACCION_LABEL,
  COLUMNAS_PRODUCCION,
  accionesPermitidas,
  puedeFecharFilmacion,
  type AccionProduccion,
  type ColumnaProduccion,
} from "@/lib/produccion";
import { asignarProduccion, guardarFilmacion, moverProduccion } from "@/app/(app)/[cliente]/tablero/produccion-actions";
import type { DatosProduccion, MiembroPicker, PersonaProduccion, TareaProduccion } from "@/lib/tablero-produccion-data";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { Pill } from "@/components/ui/pill";
import { nombresParaLector } from "@/components/ui/persona-avatar";
import { EquipoPorArea } from "@/components/ui/equipo-por-area";
import { agruparPorArea, gruposDe, personasDeGrupos, type FilaAsignacion, type FilasTarea } from "@/lib/equipo-por-area";
import { Radio } from "./board";
import { FechasDeTarjeta } from "@/components/fecha-clave-chip";
import { camposDelTablero } from "@/lib/fechas-clave";

const TODOS = "__todos__";

/** Tablero de Producción (0104). Sin arrastrar: cada paso es un botón (Pedro, P5), así nadie
 *  mueve una tarjeta por accidente y el servidor vuelve a revisar cada clic. */
export function TableroProduccion({ cliente, datos, soyId }: { cliente: string; datos: DatosProduccion; soyId: string | null }) {
  const router = useRouter();
  const [pendiente, startTransition] = useTransition();
  const [brief, setBrief] = useState(TODOS);

  const briefs = useMemo(() => {
    const m = new Map<string, string>();
    for (const t of datos.tareas) if (!m.has(t.brief_id)) m.set(t.brief_id, t.brief_title ?? "Sin título");
    return [...m.entries()];
  }, [datos.tareas]);

  // Si el brief elegido ya no tiene tarjetas, el filtro vuelve solo a «Todos».
  const briefActivo = briefs.some(([id]) => id === brief) ? brief : TODOS;
  const visibles = briefActivo === TODOS ? datos.tareas : datos.tareas.filter((t) => t.brief_id === briefActivo);
  const porColumna = useMemo(() => {
    const m = new Map<ColumnaProduccion, TareaProduccion[]>(COLUMNAS_PRODUCCION.map((c) => [c.id, []]));
    for (const t of visibles) m.get(t.columna)?.push(t);
    // Con fecha de filmación: la más próxima arriba.
    for (const id of ["plan", "filmacion", "editar"] as const)
      m.get(id)?.sort((a, b) => (a.filmacion_fecha ?? "9999").localeCompare(b.filmacion_fecha ?? "9999"));
    return m;
  }, [visibles]);

  const correr = (fn: () => Promise<{ ok: true } | { ok: false; error: string }>, exito: string) =>
    startTransition(async () => {
      try {
        const r = await fn();
        if (!r.ok) toast.error(r.error);
        else {
          toast.success(exito);
          // Dentro de la transición: los botones siguen apagados hasta que llegan los datos nuevos.
          startTransition(() => router.refresh());
        }
      } catch {
        toast.error("No hubo conexión. Intenta otra vez.");
      }
    });

  const acciones = {
    mover: (t: TareaProduccion, a: AccionProduccion) =>
      correr(() => moverProduccion(t.id, a), a === "regresar" ? "Tarjeta regresada" : "Tarjeta movida"),
    fecha: (t: TareaProduccion, fecha: string, hora: string) =>
      correr(() => guardarFilmacion(t.id, fecha, hora), fecha ? "Fecha de filmación guardada" : "Fecha quitada"),
    asignar: (t: TareaProduccion, leadId: string | null, esp: string[]) =>
      correr(() => asignarProduccion(t.id, leadId, esp), "Asignación guardada"),
  };

  return (
    <div className={pendiente ? "cursor-progress" : undefined}>
      {briefs.length > 1 && (
        <div className="mb-3 flex items-center gap-2">
          <label htmlFor="filtro-brief-prod" className="text-xs text-muted-foreground">
            Brief
          </label>
          <select
            id="filtro-brief-prod"
            value={briefActivo}
            onChange={(e) => setBrief(e.target.value)}
            className="h-8 rounded-md border border-border bg-card px-2 text-xs"
          >
            <option value={TODOS}>Todos</option>
            {briefs.map(([id, titulo]) => (
              <option key={id} value={id}>
                {titulo}
              </option>
            ))}
          </select>
        </div>
      )}

      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:overflow-x-auto lg:pb-2">
        {COLUMNAS_PRODUCCION.map((col) => (
          <Columna
            key={col.id}
            cliente={cliente}
            label={col.label}
            accent={col.accent}
            tareas={porColumna.get(col.id) ?? []}
            datos={datos}
            soyId={soyId}
            ocupado={pendiente}
            acciones={acciones}
          />
        ))}
      </div>
    </div>
  );
}

type Acciones = {
  mover: (t: TareaProduccion, a: AccionProduccion) => void;
  fecha: (t: TareaProduccion, fecha: string, hora: string) => void;
  asignar: (t: TareaProduccion, leadId: string | null, esp: string[]) => void;
};

function Columna({
  cliente,
  label,
  accent,
  tareas,
  datos,
  soyId,
  ocupado,
  acciones,
}: {
  cliente: string;
  label: string;
  accent: string;
  tareas: TareaProduccion[];
  datos: DatosProduccion;
  soyId: string | null;
  ocupado: boolean;
  acciones: Acciones;
}) {
  const tono = `color-mix(in srgb, ${accent} 78%, #000)`;
  if (tareas.length === 0) {
    return (
      <div
        className="flex w-full shrink-0 items-center gap-2 rounded-lg border border-t-[3px] border-border bg-secondary/25 px-3 py-2 lg:w-11 lg:flex-col lg:justify-start lg:px-0 lg:py-3"
        style={{ borderTopColor: accent }}
        title={`${label} · 0`}
      >
        <span className="text-[13px] font-semibold lg:tracking-wide lg:[writing-mode:vertical-rl]" style={{ color: tono }}>
          {label}
        </span>
        <span className="text-[11px] tabular-nums text-muted-foreground lg:mt-1">0</span>
      </div>
    );
  }
  return (
    <div className="w-full lg:w-72 lg:shrink-0">
      <div
        className="flex items-center justify-between rounded-t-lg border-t-[3px] px-3 py-2"
        style={{ borderColor: accent, backgroundColor: `color-mix(in srgb, ${accent} 8%, var(--card))` }}
      >
        <span className="text-sm font-semibold" style={{ color: tono }}>
          {label}
        </span>
        <Pill color={accent} fill="solid" className="text-[11px]">
          {tareas.length}
        </Pill>
      </div>
      <div className="min-h-[120px] space-y-2 rounded-b-lg border border-t-0 border-border bg-secondary/25 p-2">
        {tareas.map((t) => (
          <Tarjeta key={t.id} cliente={cliente} t={t} datos={datos} soyId={soyId} ocupado={ocupado} acciones={acciones} />
        ))}
      </div>
    </div>
  );
}

function Tarjeta({
  cliente,
  t,
  datos,
  soyId,
  ocupado,
  acciones,
}: {
  cliente: string;
  t: TareaProduccion;
  datos: DatosProduccion;
  soyId: string | null;
  ocupado: boolean;
  acciones: Acciones;
}) {
  const asignado = !!soyId && t.equipo.some((p) => p.id === soyId);
  const botones = accionesPermitidas(t.columna, datos.manda, asignado);
  const fechable = puedeFecharFilmacion(t.columna, datos.manda, asignado);
  const enCreativo = t.columna === "wip";

  return (
    <article className="relative rounded-lg border border-border bg-card p-2.5 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md">
      <Link
        // Con plan, la tarjeta abre directo en él.
        href={`/${cliente}/tareas/${t.id}${t.plan ? "?modo=plan" : ""}`}
        aria-label={`Abrir ${t.naming_base ?? "tarea"}`}
        className="absolute inset-0 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      />
      <div className="flex items-center gap-1.5">
        {t.marca_logo_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={t.marca_logo_url} alt={t.marca ?? "Marca"} className="h-8 w-auto max-w-[120px] object-contain object-left" />
        ) : t.marca ? (
          <span className="rounded bg-secondary px-1.5 py-0.5 text-[10px] font-semibold text-secondary-foreground">{t.marca}</span>
        ) : null}
        {enCreativo && (
          <span className="ml-auto inline-flex items-center gap-1 text-[10px] text-muted-foreground" title="Creativo todavía la trabaja">
            <Lock className="size-3" /> Guion sólo lectura
          </span>
        )}
      </div>

      <p className="mt-1.5 line-clamp-2 text-[13px] font-semibold leading-snug text-foreground">{t.naming_base ?? "Sin nombre"}</p>
      {t.concepto && <p className="mt-0.5 line-clamp-2 text-[11px] text-muted-foreground">{t.concepto}</p>}
      <p className="mt-1 truncate text-[10px] text-muted-foreground">
        {t.brief_title ?? "Sin brief"}
        {t.paquete ? ` · ${t.paquete.nombre}` : ""}
      </p>

      {t.plan && (
        <div className="mt-1.5 flex flex-wrap gap-1">
          {(enCreativo || t.columna === "greenlit") && (
            <span className="rounded-full bg-[#7c5cc4]/15 px-2 py-0.5 text-[11px] font-semibold text-[#5b3fa3] dark:text-[#c9b8f0]">Plan iniciado</span>
          )}
          {t.plan.pendientes > 0 && t.columna !== "handover" && (
            <span className="rounded-full bg-status-warning/20 px-2 py-0.5 text-[11px] font-semibold text-foreground">
              {t.plan.pendientes === 1 ? "1 diálogo cambió" : `${t.plan.pendientes} diálogos cambiaron`}
            </span>
          )}
        </div>
      )}

      {/* En WiP Creativo también se asigna: así un especialista puede empezar su plan antes (P6). */}
      {(!enCreativo || datos.manda || t.equipo.length > 0 || t.filasArea.creativo.length > 0) && (
        <div className="relative z-10 mt-2 flex flex-wrap items-center gap-1.5">
          {datos.manda && datos.miembros ? (
            <PickerArea
              area="produccion"
              // Datos nuevos del servidor = la selección local vuelve a empezar desde ellos.
              key={t.equipo.map((p) => `${p.id}${p.es_lead ? "*" : ""}`).join(",")}
              t={t}
              miembros={datos.miembros}
              ocupado={ocupado}
              onAsignar={acciones.asignar}
            />
          ) : (
            <Equipo t={t} />
          )}
        </div>
      )}

      {/* Fecha clave de Producción (0118): el Handover a diseño, mientras no se envíe (captura 3). */}
      <FechasDeTarjeta
        fechas={t.paquete?.fechas}
        campos={camposDelTablero("produccion", t.track)}
        // Sólo video Real entra a Producción: su handover cierra con «Enviar a diseño».
        etapa={{ status: t.status, track: t.track, namingKind: null, produccionEtapa: t.etapa }}
      />

      {(fechable || t.filmacion_fecha) && t.columna !== "handover" && (
        <div className="relative z-10 mt-1.5">
          <FechaFilmacion t={t} editable={fechable} ocupado={ocupado} onGuardar={acciones.fecha} />
        </div>
      )}

      {botones.length > 0 && (
        <div className="relative z-10 mt-2 flex flex-wrap gap-1.5">
          {botones
            .filter((a) => a !== "regresar")
            .map((a) => (
              <Button key={a} size="sm" className="h-7 text-[11px]" disabled={ocupado} onClick={() => acciones.mover(t, a)}>
                {/* El plan ya existe (se empezó en WiP o la tarjeta regresó): aquí sólo cambia de columna. */}
                {a === "empezar" && t.plan ? "Pasar a Planes de Rodaje" : ACCION_LABEL[a]}
              </Button>
            ))}
          {botones.includes("regresar") && (
            <Button
              size="sm"
              variant="outline"
              className="h-7 text-[11px]"
              disabled={ocupado}
              onClick={() => acciones.mover(t, "regresar")}
              aria-label={ACCION_LABEL.regresar}
              title={t.columna === "handover" ? "Sale de Handover Arte y vuelve a Producción" : "Vuelve a Ideas Greenlit y borra la fecha de filmación"}
            >
              <Undo2 className="size-3" /> {ACCION_LABEL.regresar}
            </Button>
          )}
        </div>
      )}
    </article>
  );
}

/** Todos los de la tarea por área (Pedro 2026-12-09): Creativo, Diseño y Producción. */
function Equipo({ t }: { t: TareaProduccion }) {
  return <EquipoPorArea grupos={gruposDe(t.filasArea)} />;
}

const NOMBRE_AREA = { produccion: "Producción", diseno: "Diseño" } as const;

/** Mismo dibujo que el picker de Creativo: un Lead (radio) y varios especialistas (casillas).
 *  La selección vive aquí y cada clic manda la lista COMPLETA ya corregida: dos clics rápidos
 *  no se pisan aunque el tablero todavía no se haya refrescado. Lo usan Producción (0104) y
 *  Diseño (0119): cada uno con su propia lista por tarea. */
export function PickerArea<T extends { equipo: PersonaProduccion[]; filasArea: FilasTarea }>({
  area,
  t,
  miembros,
  ocupado,
  onAsignar,
}: {
  area: keyof typeof NOMBRE_AREA;
  t: T;
  miembros: MiembroPicker[];
  ocupado: boolean;
  onAsignar: (t: T, leadId: string | null, esp: string[]) => void;
}) {
  const nombreArea = NOMBRE_AREA[area];
  const [leadId, setLeadId] = useState<string | null>(t.equipo.find((p) => p.es_lead)?.id ?? null);
  const [esp, setEsp] = useState<string[]>(t.equipo.filter((p) => !p.es_lead).map((p) => p.id));
  // Quien ya está en la tarjeta sale en la lista aunque hoy no califique (lo desactivaron o
  // cambió de rama), para poder quitarlo.
  const extra = (p: { id: string; name: string; color: string }): MiembroPicker => ({ ...p, puedeLead: false, puedeEspecialista: false });
  const leads = [...miembros.filter((m) => m.puedeLead), ...t.equipo.filter((p) => p.es_lead && !miembros.some((m) => m.id === p.id && m.puedeLead)).map(extra)];
  const especialistas = [
    ...miembros.filter((m) => m.puedeEspecialista),
    ...t.equipo.filter((p) => !p.es_lead && !miembros.some((m) => m.id === p.id && m.puedeEspecialista)).map(extra),
  ];
  const nombre = new Map([...miembros, ...t.equipo].map((m) => [m.id, m]));
  const elegirLead = (id: string | null) => {
    const nuevosEsp = esp.filter((x) => x !== id);
    setLeadId(id);
    setEsp(nuevosEsp);
    onAsignar(t, id, nuevosEsp);
  };
  const toggle = (id: string) => {
    const nuevosEsp = esp.includes(id) ? esp.filter((x) => x !== id) : [...esp, id];
    setEsp(nuevosEsp);
    onAsignar(t, leadId, nuevosEsp);
  };
  const seleccion = [...(leadId ? [{ id: leadId, lead: true }] : []), ...esp.map((id) => ({ id, lead: false }))];
  const filasSel: FilaAsignacion[] = seleccion.map(({ id, lead }, i) => ({
    member_id: id,
    es_lead: lead,
    name: nombre.get(id)?.name ?? "—",
    color: nombre.get(id)?.color ?? "#999999",
    role: "lead",
    rama: area,
    sort_order: i,
  }));
  // Lo elegido aquí es el grupo de esta área; los demás se enseñan tal como están.
  const grupos =
    area === "diseno"
      ? agruparPorArea(t.filasArea.creativo, t.filasArea.produccion, filasSel)
      : agruparPorArea(t.filasArea.creativo, filasSel, t.filasArea.diseno);
  const personasSel = personasDeGrupos(grupos).map((p) => ({ ...p, lead: p.es_lead }));

  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          className="flex min-w-0 flex-1 items-center gap-1 rounded px-1 py-0.5 text-left hover:bg-secondary"
          aria-label={personasSel.length ? `Asignar personas de ${nombreArea}. Asignados: ${nombresParaLector(personasSel)}` : `Asignar personas de ${nombreArea}`}
        >
          {grupos.length ? (
            <EquipoPorArea grupos={grupos} />
          ) : (
            <span className="flex items-center gap-1 text-[10px] text-muted-foreground">
              <Plus className="size-3" /> Asignar
            </span>
          )}
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-60 p-1.5">
        <fieldset disabled={ocupado} className="disabled:opacity-60">
          <p className="flex items-center gap-1.5 px-1 py-1 text-[10px] uppercase tracking-wide text-muted-foreground">
            <Users className="size-3" /> Asignación · {nombreArea}
          </p>
          <p className="mt-1 px-1 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Lead</p>
          <ul className="space-y-0.5">
            <li>
              <button onClick={() => elegirLead(null)} className="flex w-full items-center gap-2 rounded px-2 py-1 text-left text-xs hover:bg-secondary">
                <Radio activo={leadId === null} /> Sin lead
              </button>
            </li>
            {leads.map((m) => (
              <li key={m.id}>
                <button
                  onClick={() => elegirLead(m.id)}
                  disabled={!m.puedeLead && leadId !== m.id}
                  className="flex w-full items-center gap-2 rounded px-2 py-1 text-left text-xs hover:bg-secondary"
                >
                  <Radio activo={leadId === m.id} /> {m.name}
                  {!m.puedeLead && <span className="text-[10px] text-muted-foreground">(ya no es lead de {nombreArea})</span>}
                </button>
              </li>
            ))}
          </ul>
          <p className="mt-2 px-1 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Especialistas</p>
          {especialistas.length === 0 ? (
            <p className="px-1 py-1 text-[11px] text-muted-foreground/70">
              Aún no hay especialistas en la rama {nombreArea}. Se cambia en Configuración › Equipo.
            </p>
          ) : (
            <ul className="max-h-40 space-y-0.5 overflow-y-auto">
              {especialistas.map((m) => (
                <li key={m.id}>
                  <button
                    onClick={() => toggle(m.id)}
                    disabled={!m.puedeEspecialista && !esp.includes(m.id)}
                    className="flex w-full items-center gap-2 rounded px-2 py-1 text-left text-xs hover:bg-secondary"
                  >
                    <span className="flex size-4 shrink-0 items-center justify-center rounded border" style={{ borderColor: m.color }}>
                      {esp.includes(m.id) && <Check className="size-3" style={{ color: m.color }} />}
                    </span>
                    <span className="flex-1">
                      {m.name}
                      {!m.puedeEspecialista && <span className="ml-1 text-[10px] text-muted-foreground">(ya no está en {nombreArea})</span>}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </fieldset>
      </PopoverContent>
    </Popover>
  );
}

function textoFecha(fecha: string, hora: string | null): string {
  const [y, m, d] = fecha.split("-").map(Number);
  const dia = new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("es-MX", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
  return hora ? `${dia} · ${hora}` : dia;
}

function FechaFilmacion({
  t,
  editable,
  ocupado,
  onGuardar,
}: {
  t: TareaProduccion;
  editable: boolean;
  ocupado: boolean;
  onGuardar: (t: TareaProduccion, fecha: string, hora: string) => void;
}) {
  const [abierto, setAbierto] = useState(false);
  const [fecha, setFecha] = useState(t.filmacion_fecha ?? "");
  const [hora, setHora] = useState(t.filmacion_hora ?? "");
  const etiqueta = t.filmacion_fecha ? `Filmación: ${textoFecha(t.filmacion_fecha, t.filmacion_hora)}` : "Poner fecha de filmación";

  if (!editable) {
    return (
      <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
        <CalendarDays className="size-3" /> {etiqueta}
      </span>
    );
  }
  return (
    <Popover
      open={abierto}
      onOpenChange={(o) => {
        setAbierto(o);
        if (o) {
          setFecha(t.filmacion_fecha ?? "");
          setHora(t.filmacion_hora ?? "");
        }
      }}
    >
      <PopoverTrigger asChild>
        <button
          disabled={ocupado}
          className={`inline-flex items-center gap-1 rounded px-1 py-0.5 text-[11px] hover:bg-secondary ${
            t.filmacion_fecha ? "text-foreground" : "text-[#1a73e8] underline"
          }`}
        >
          <CalendarDays className="size-3" /> {etiqueta}
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-64 space-y-2 p-3">
        <label className="block text-[11px] font-medium text-muted-foreground">
          Día
          <input type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} className="mt-1 h-8 w-full rounded-md border border-border bg-card px-2 text-xs text-foreground" />
        </label>
        <label className="block text-[11px] font-medium text-muted-foreground">
          Hora <span className="font-normal">(opcional)</span>
          <input type="time" value={hora} onChange={(e) => setHora(e.target.value)} className="mt-1 h-8 w-full rounded-md border border-border bg-card px-2 text-xs text-foreground" />
        </label>
        <p className="text-[10px] text-muted-foreground">
          El día de la filmación pasa sola a En Filmación, y al día siguiente a Listo para editar.
        </p>
        <div className="flex justify-between gap-2">
          {t.filmacion_fecha ? (
            <Button
              size="sm"
              variant="ghost"
              className="h-7 text-[11px]"
              onClick={() => {
                setAbierto(false);
                onGuardar(t, "", "");
              }}
            >
              Quitar fecha
            </Button>
          ) : (
            <span />
          )}
          <Button
            size="sm"
            className="h-7 text-[11px]"
            disabled={!fecha}
            onClick={() => {
              setAbierto(false);
              onGuardar(t, fecha, hora);
            }}
          >
            Guardar
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
