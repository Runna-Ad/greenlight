"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { ArrowRightLeft, Clapperboard, GripVertical, Lock } from "lucide-react";
import { toast } from "sonner";

import { COLUMNAS_DISENO, destinosDiseno, etapaDeColumna, type ColumnaDiseno } from "@/lib/diseno";
import { asignarDiseno, moverDiseno } from "@/app/(app)/[cliente]/tablero/diseno-actions";
import type { DatosDiseno, TareaDiseno } from "@/lib/tablero-diseno-data";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Pill } from "@/components/ui/pill";
import { EquipoPorArea } from "@/components/ui/equipo-por-area";
import { gruposDe } from "@/lib/equipo-por-area";
import { FechasDeTarjeta } from "@/components/fecha-clave-chip";
import { camposDelTablero } from "@/lib/fechas-clave";
import { PickerArea } from "./tablero-produccion";

const TODOS = "__todos__";
const LABEL = new Map(COLUMNAS_DISENO.map((c) => [c.id, c.label]));

type Ctx = {
  cliente: string;
  datos: DatosDiseno;
  soyId: string | null;
  ocupado: boolean;
  mover: (t: TareaDiseno, hacia: ColumnaDiseno) => void;
  asignar: (t: TareaDiseno, leadId: string | null, esp: string[]) => void;
};

const destinosDe = (t: TareaDiseno, c: Pick<Ctx, "datos" | "soyId">) =>
  destinosDiseno(t.columna, c.datos.manda, !!c.soyId && t.equipo.some((p) => p.id === c.soyId));

/** Tablero de Diseño (0119). Las tarjetas se arrastran entre columnas (Pedro: «design can move a
 *  task to any column after it») o se mueven con «Mover a». WiP sólo se ve: ahí sólo se asigna. */
export function TableroDiseno({ cliente, datos, soyId }: { cliente: string; datos: DatosDiseno; soyId: string | null }) {
  const router = useRouter();
  const [pendiente, startTransition] = useTransition();
  const [brief, setBrief] = useState(TODOS);
  // Columna local: la tarjeta cambia al soltarla, antes de que conteste el servidor.
  const [movidas, setMovidas] = useState<Map<string, ColumnaDiseno>>(new Map());
  const [arrastrando, setArrastrando] = useState<TareaDiseno | null>(null);

  const tareas = useMemo(
    () =>
      datos.tareas.map((t) => {
        const col = movidas.get(t.id);
        return col && col !== t.columna ? { ...t, columna: col, etapa: col === "wip" ? t.etapa : etapaDeColumna(col) } : t;
      }),
    [datos.tareas, movidas],
  );

  const briefs = useMemo(() => {
    const m = new Map<string, string>();
    for (const t of tareas) if (!m.has(t.brief_id)) m.set(t.brief_id, t.brief_title ?? "Sin título");
    return [...m.entries()];
  }, [tareas]);
  const briefActivo = briefs.some(([id]) => id === brief) ? brief : TODOS;
  const visibles = briefActivo === TODOS ? tareas : tareas.filter((t) => t.brief_id === briefActivo);
  const porColumna = useMemo(() => {
    const m = new Map<ColumnaDiseno, TareaDiseno[]>(COLUMNAS_DISENO.map((c) => [c.id, []]));
    for (const t of visibles) m.get(t.columna)?.push(t);
    return m;
  }, [visibles]);

  const sensors = useSensors(
    // Un poco de distancia: un clic para abrir el selector o la tarjeta no empieza a arrastrar.
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 8 } }),
    useSensor(KeyboardSensor),
  );

  const mover = (t: TareaDiseno, hacia: ColumnaDiseno) => {
    if (hacia === t.columna) return;
    if (!destinosDe(t, { datos, soyId }).includes(hacia)) {
      toast.error(hacia === "wip" ? "WiP lo deciden Creativo y Producción." : "Sólo el Lead de Diseño regresa una tarjeta.");
      return;
    }
    // Si falla, se OLVIDA el cambio local (no se fija la columna vieja): así manda lo que diga el
    // servidor en el siguiente refresco, aunque la tarjeta se haya movido en medio. (reap 0119)
    const olvidar = () =>
      setMovidas((m) => {
        const n = new Map(m);
        n.delete(t.id);
        return n;
      });
    setMovidas((m) => new Map(m).set(t.id, hacia));
    startTransition(async () => {
      try {
        const r = await moverDiseno(t.id, hacia);
        if (!r.ok) {
          olvidar();
          toast.error(r.error);
          startTransition(() => router.refresh());
          return;
        }
        if (r.aviso?.fallo) toast.warning(r.aviso.texto, { duration: 15_000 });
        else toast.success(r.aviso ? `Movida a ${LABEL.get(hacia)}. ${r.aviso.texto}` : `Movida a ${LABEL.get(hacia)}`);
        startTransition(() => {
          router.refresh();
          olvidar();
        });
      } catch {
        olvidar();
        toast.error("No hubo conexión. La tarjeta no se movió.");
      }
    });
  };

  const asignar = (t: TareaDiseno, leadId: string | null, esp: string[]) =>
    startTransition(async () => {
      try {
        const r = await asignarDiseno(t.id, leadId, esp);
        if (!r.ok) toast.error(r.error);
        else {
          toast.success("Asignación guardada");
          startTransition(() => router.refresh());
        }
      } catch {
        toast.error("No hubo conexión. Intenta otra vez.");
      }
    });

  const ctx: Ctx = { cliente, datos, soyId, ocupado: pendiente, mover, asignar };

  const onDragStart = (e: DragStartEvent) => setArrastrando(tareas.find((t) => t.id === e.active.id) ?? null);
  const onDragEnd = (e: DragEndEvent) => {
    const t = arrastrando;
    setArrastrando(null);
    if (t && e.over) mover(t, e.over.id as ColumnaDiseno);
  };
  // Mientras se arrastra, cada columna dice si se puede soltar ahí.
  const permitidas = arrastrando ? destinosDe(arrastrando, { datos, soyId }) : null;

  return (
    <div className={pendiente ? "cursor-progress" : undefined}>
      {briefs.length > 1 && (
        <div className="mb-3 flex items-center gap-2">
          <label htmlFor="filtro-brief-diseno" className="text-xs text-muted-foreground">
            Brief
          </label>
          <select
            id="filtro-brief-diseno"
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

      {/* id fijo: sin él dnd-kit numera su descripción accesible distinto en servidor y navegador. */}
      <DndContext id="tablero-diseno" sensors={sensors} onDragStart={onDragStart} onDragEnd={onDragEnd} onDragCancel={() => setArrastrando(null)}>
        <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:overflow-x-auto lg:pb-2">
          {COLUMNAS_DISENO.map((col) => (
            <Columna
              key={col.id}
              id={col.id}
              label={col.label}
              accent={col.accent}
              tareas={porColumna.get(col.id) ?? []}
              soltable={permitidas === null ? null : permitidas.includes(col.id)}
              ctx={ctx}
            />
          ))}
        </div>
        <DragOverlay dropAnimation={null}>{arrastrando ? <Cuerpo t={arrastrando} ctx={ctx} flotando /> : null}</DragOverlay>
      </DndContext>
    </div>
  );
}

function Columna({
  id,
  label,
  accent,
  tareas,
  soltable,
  ctx,
}: {
  id: ColumnaDiseno;
  label: string;
  accent: string;
  tareas: TareaDiseno[];
  /** null = nadie arrastra; true/false = se puede o no soltar aquí la tarjeta que se arrastra. */
  soltable: boolean | null;
  ctx: Ctx;
}) {
  const { setNodeRef, isOver } = useDroppable({ id, disabled: soltable === false });
  const tono = `color-mix(in srgb, ${accent} 78%, #000)`;
  const marco = soltable === true ? (isOver ? "ring-2 ring-primary" : "ring-1 ring-primary/40") : soltable === false ? "opacity-60" : "";
  if (tareas.length === 0) {
    return (
      <div
        ref={setNodeRef}
        className={`flex w-full shrink-0 items-center gap-2 rounded-lg border border-t-[3px] border-border bg-secondary/25 px-3 py-2 lg:min-h-[160px] lg:w-11 lg:flex-col lg:justify-start lg:px-0 lg:py-3 ${marco}`}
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
    <div ref={setNodeRef} className={`w-full rounded-lg lg:w-72 lg:shrink-0 ${marco}`}>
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
          <Tarjeta key={t.id} t={t} ctx={ctx} />
        ))}
      </div>
    </div>
  );
}

function Tarjeta({ t, ctx }: { t: TareaDiseno; ctx: Ctx }) {
  const destinos = destinosDe(t, ctx);
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: t.id, disabled: destinos.length === 0 || ctx.ocupado });
  return (
    <div ref={setNodeRef} className={isDragging ? "opacity-40" : ""}>
      <Cuerpo t={t} ctx={ctx} destinos={destinos} asa={destinos.length ? { ...listeners, ...attributes } : undefined} />
    </div>
  );
}

function Cuerpo({
  t,
  ctx,
  destinos = [],
  asa,
  flotando,
}: {
  t: TareaDiseno;
  ctx: Ctx;
  destinos?: ColumnaDiseno[];
  asa?: Record<string, unknown>;
  flotando?: boolean;
}) {
  const enWip = t.columna === "wip";
  return (
    <article
      className={`relative rounded-lg border border-border bg-card p-2.5 shadow-sm transition-all duration-200 ${
        flotando ? "rotate-1 shadow-lg" : "hover:-translate-y-0.5 hover:shadow-md"
      }`}
    >
      <Link
        href={`/${ctx.cliente}/tareas/${t.id}`}
        aria-label={`Abrir ${t.naming_base ?? "tarea"}`}
        className="absolute inset-0 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      />
      <div className="flex items-center gap-1.5">
        {asa && (
          <button
            type="button"
            {...asa}
            aria-label={`Arrastrar ${t.naming_base ?? "tarea"} a otra columna`}
            className="relative z-10 -ml-1 cursor-grab touch-none rounded p-0.5 text-muted-foreground hover:bg-secondary active:cursor-grabbing"
          >
            <GripVertical className="size-3.5" />
          </button>
        )}
        {t.marca_logo_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={t.marca_logo_url} alt={t.marca ?? "Marca"} className="h-8 w-auto max-w-[120px] object-contain object-left" />
        ) : t.marca ? (
          <span className="rounded bg-secondary px-1.5 py-0.5 text-[10px] font-semibold text-secondary-foreground">{t.marca}</span>
        ) : null}
        {enWip && (
          <span className="ml-auto inline-flex items-center gap-1 text-[10px] text-muted-foreground" title="Todavía no le toca a Diseño">
            <Lock className="size-3" /> {t.enProduccion ? "En Producción" : "En Creativo"}
          </span>
        )}
      </div>

      <p className="mt-1.5 line-clamp-2 text-[13px] font-semibold leading-snug text-foreground">{t.naming_base ?? "Sin nombre"}</p>
      {t.concepto && <p className="mt-0.5 line-clamp-2 text-[11px] text-muted-foreground">{t.concepto}</p>}
      <p className="mt-1 truncate text-[10px] text-muted-foreground">
        {t.brief_title ?? "Sin brief"}
        {t.paquete ? ` · ${t.paquete.nombre}` : ""}
        {t.track ? ` · ${t.track === "real" ? "Real" : "Normal"}` : ""}
      </p>

      {t.frameio && !enWip && (
        <a
          href={t.frameio}
          target="_blank"
          rel="noopener noreferrer"
          className="relative z-10 mt-1.5 inline-flex items-center gap-1 text-[11px] font-semibold text-[#1a73e8] underline underline-offset-2 hover:text-[#1557b0] dark:text-[#8ab4f8]"
        >
          <Clapperboard className="size-3" /> Frame.io
        </a>
      )}

      <div className="relative z-10 mt-2 flex flex-wrap items-center gap-1.5">
        {ctx.datos.manda && ctx.datos.miembros && !flotando ? (
          <PickerArea
            area="diseno"
            // Datos nuevos del servidor = la selección local vuelve a empezar desde ellos.
            key={t.equipo.map((p) => `${p.id}${p.es_lead ? "*" : ""}`).join(",")}
            t={t}
            miembros={ctx.datos.miembros}
            ocupado={ctx.ocupado}
            onAsignar={ctx.asignar}
          />
        ) : (
          <EquipoPorArea grupos={gruposDe(t.filasArea)} />
        )}
      </div>

      {/* Fechas clave de Diseño (0118): Masters, Adaptaciones y Hub, mientras su etapa siga abierta. */}
      <FechasDeTarjeta
        fechas={t.paquete?.fechas}
        campos={camposDelTablero("diseno", t.track)}
        etapa={{ status: t.status, track: t.track, namingKind: t.naming_kind, produccionEtapa: t.produccion_etapa, disenoEtapa: t.etapa }}
      />

      {destinos.length > 0 && !flotando && (
        <div className="relative z-10 mt-2">
          <Popover>
            <PopoverTrigger asChild>
              <button
                type="button"
                disabled={ctx.ocupado}
                className="inline-flex items-center gap-1 rounded border border-border px-1.5 py-0.5 text-[11px] text-muted-foreground hover:bg-secondary hover:text-foreground disabled:opacity-50"
              >
                <ArrowRightLeft className="size-3" /> Mover a
              </button>
            </PopoverTrigger>
            <PopoverContent align="start" className="w-56 p-1">
              <ul>
                {destinos.map((d) => (
                  <li key={d}>
                    <button
                      type="button"
                      onClick={() => ctx.mover(t, d)}
                      className="w-full rounded px-2 py-1.5 text-left text-xs hover:bg-secondary"
                    >
                      {LABEL.get(d)}
                    </button>
                  </li>
                ))}
              </ul>
            </PopoverContent>
          </Popover>
        </div>
      )}
    </article>
  );
}
