"use client";

import { createContext, memo, useCallback, useContext, useMemo, useState, useTransition, type CSSProperties } from "react";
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
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Files, Plus, X, GripVertical, Users, Crown, Check, AlertTriangle } from "lucide-react";
import { toast } from "sonner";

import {
  ALLOWED_TRANSITIONS,
  KANBAN_STATUSES,
  STATUS_LABEL,
  STATUS_TOKEN,
  canMove,
  type AssetStatus,
} from "@/lib/brand";
import { moveTask, asignarTarea, reasignarCambios } from "@/app/(app)/[cliente]/tablero/actions";
import { haceDeDoer, transicionRequiereLead } from "@/lib/task-actions";
import { esGreenlitReciente as esGreenlitRecienteFecha } from "@/lib/bundle";
import {
  DEFAULT_ROLE,
  canAssign,
  canMoveStatus,
  canOverrideStatus,
  puedeSerLead,
  puedeSerEspecialista,
  type ViewRole,
} from "@/lib/roles";
import { contentType, canales } from "@/lib/iconos";
import { gruposFiltroBrief, pasaFiltroBrief, type GrupoFiltro } from "@/lib/filtro-tablero";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { Pill, type PillStatus } from "@/components/ui/pill";
import { RevisorClientePill } from "@/components/revisor-cliente-pill";
import { PersonaAvatares, nombresParaLector } from "@/components/ui/persona-avatar";
import { EquipoPorArea } from "@/components/ui/equipo-por-area";
import { gruposDe, personasDeGrupos, type FilaAsignacion, type FilasTarea } from "@/lib/equipo-por-area";
import { esRama } from "@/lib/equipo";
import { equipoPuedeCambiar, faltaRevisor, type PersonaCliente } from "@/lib/revisor-cliente";
import { camposDelTablero, type FechaTarea } from "@/lib/fechas-clave";
import { FechasDeTarjeta } from "@/components/fecha-clave-chip";

/** Revisor del cliente (0099): las opciones del selector viajan una vez por tablero, no por
 *  tarjeta. `editable` = admin/master (el servidor vuelve a validar). */
/** Fuera de DiDi la tarjeta dice «Video», no «Video animado» (contentType). */
const EsDidiCtx = createContext(true);
const RevisorCtx = createContext<{ opciones: PersonaCliente[]; editable: boolean; role?: string }>({ opciones: [], editable: false });

export type Member = {
  id: string;
  name: string;
  color: string;
  /** `null` en los roles GLOBALES (admin/master): no viven en un track. */
  track: "real" | "normal" | null;
  /** Tracks OTORGADOS (0059). null/vacío = usa el HOME. Sin esto el picker mandaba a
   *  todo el mundo a su track home y un multi-track sólo salía en un equipo. */
  tracks: ("real" | "normal")[] | null;
  /** Rol REAL del miembro (track_members.role). Quién puede ser Lead o Especialista
   *  lo deciden `puedeSerLead`/`puedeSerEspecialista` (lib/roles), compartidas con el
   *  gate del servidor: `lead` sólo en su track, `creative` sólo en su track, y
   *  admin/master como Lead en cualquiera (Pedro 2026-09-01). */
  role: string;
  /** Rama (0089): la gente de Producción no sale en los pickers de Creativo (0104). */
  rama: string | null;
};

export type Task = {
  id: string;
  code: string | null;
  status: AssetStatus;
  track: "real" | "normal";
  naming_base: string | null;
  concepto: string | null;
  tipo_asset: string | null;
  formato_code: string | null;
  duracion: string[] | null;
  tamanos: string[] | null;
  plataformas: string[] | null;
  marca: string | null;
  marca_logo_url: string | null;
  brief_id: string;
  brief_title: string | null;
  file_count: number;
  members: { id: string; name: string; color: string }[];
  /** Asignados partidos por es_lead (los expone board_tasks: `leads` / `team`).
   *  El picker usa `leads[0]` como el Lead actual y `team` como Especialistas —
   *  así editar no pierde al lead ni degrada a nadie a Especialista por error. */
  leads: { id: string; name: string; color: string }[];
  team: { id: string; name: string; color: string }[];
  /** Cuándo se hizo Greenlit (delivered). Sólo lo trae el loader para tareas delivered;
   *  la columna Greenlit muestra únicamente las de ≤7 días (el resto va a Entregas). */
  deliveredAt?: string | null;
  /** in_corrections con cambios del cliente sin resolver — cancha del lead; se oculta al
   *  especialista y en la tarjeta se marca "Sin especialista"/aviso al lead. */
  clientChangesPending?: boolean;
  /** La ronda ACTUAL de correcciones trae cambios pedidos por el CLIENTE → pastilla
   *  "Cambios pedidos por el cliente" (lead antes de enrutar, especialista después). */
  cambiosDelCliente?: boolean;
  /** Su paquete dentro del brief (0097, fase 2). Lo pone el loader desde `ideas`
   *  (board_tasks no lo trae); null = sin paquete. */
  paquete?: { id: string; nombre: string; fechas?: FechaTarea[] } | null;
  /** Revisor del cliente (0099), ya validado al leer. null/undefined = sin revisor. */
  revisorCliente?: PersonaCliente | null;
  /** Las dos listas de gente (Creativo y Producción), para enseñar a todos por área (Pedro
   *  2026-12-09). Lo pone el loader; asignar aquí sólo reescribe la de Creativo. */
  filasArea?: FilasTarea;
};

export type BriefOption = { id: string; title: string | null; tab: string | null; brief_date: string | null; track: string | null };

const ALL = "__todas__";

// El tablero re-etiqueta y re-colorea las columnas del ciclo cliente (propio del board,
// sin tocar STATUS_LABEL/STATUS_TOKEN globales que usan otras vistas): interno
// "Listo para enviar" (teal, NO verde — el verde es sólo para aprobado/Greenlit),
// "Con Cliente" (azul --status-published) y "Greenlit" (verde neón del logo).
const BOARD_LABEL: Partial<Record<AssetStatus, string>> = {
  completed: "Listo para enviar",
  published: "Con Cliente",
  delivered: "Greenlit",
};
/** Label del tablero: el propio (Con Cliente/Greenlit/Listo para enviar) o el global. */
const boardLabel = (s: AssetStatus): string => BOARD_LABEL[s] ?? STATUS_LABEL[s];
// Acentos propios (hex, para que <Pill color> mida el contraste). published no se
// sobreescribe: su token --status-published ya es azul. Sólo completed→teal, delivered→neón.
const BOARD_ACCENT: Partial<Record<AssetStatus, string>> = {
  completed: "#0d9488", // teal — acción pendiente (listo para enviar), no aprobado
  delivered: "#00e676", // verde neón del logo — Greenlit
};

/** ¿Greenlit hace ≤7 días? Las más viejas salen del board y viven en Entregas-archivo.
 *  La VENTANA vive en lib/bundle (MS_VENTANA_GREENLIT), compartida con la lista de
 *  briefs: dos definiciones de "7 días" acabarían diciendo cosas distintas. */
function esGreenlitReciente(t: Task): boolean {
  return esGreenlitRecienteFecha(t.deliveredAt);
}

// Referencia estable para columnas sin tarjetas: evita crear un [] nuevo por
// render, que rompería el React.memo de <Column>.
const EMPTY_TASKS: Task[] = [];
const EMPTY_PERSONAS: PersonaCliente[] = [];

export function Board({
  cliente,
  tasks: initialTasks,
  members,
  briefs,
  role = DEFAULT_ROLE,
  soyId = null,
  marcaColor = null,
  paqueteInicial = null,
  revisorOpciones = EMPTY_PERSONAS,
  soloLectura = false,
  esDidi = true,
}: {
  cliente: string;
  /** Las palabras «animado» / «persona real» son de DiDi; los demás clientes ven «Video». */
  esDidi?: boolean;
  /** Admin Jr (0113): ve el tablero de admin, sin arrastrar, mover, asignar ni cambiar revisor. */
  soloLectura?: boolean;
  /** Usuarios activos de la empresa (sólo llegan a admin/master). */
  revisorOpciones?: PersonaCliente[];
  /** `?paquete=<id>` (fase 3): el filtro arranca en ese paquete si tiene tarjetas aquí. */
  paqueteInicial?: string | null;
  tasks: Task[];
  members: Member[];
  briefs: BriefOption[];
  role?: ViewRole;
  /** Quién dice ser quien mira, para saber cuáles son "sus" tareas. */
  soyId?: string | null;
  /** Color de marca del cliente (clients.brand_color): pinta la pastilla de cambios del
   *  cliente, igual que el badge "Cliente" de la tarea. Viaja como variable CSS. */
  marcaColor?: string | null;
}) {
  const router = useRouter();
  const mayMove = !soloLectura && canMoveStatus(role);
  const mayOverride = !soloLectura && canOverrideStatus(role);
  const mayAssign = !soloLectura && canAssign(role);
  // Revisor del cliente: sólo admin/master lo cambian desde el tablero (y lo ven brillar).
  const esAdmin = !soloLectura && (role === "master" || role === "admin");
  const revisorCtx = useMemo(() => ({ opciones: revisorOpciones, editable: esAdmin, role }), [revisorOpciones, esAdmin, role]);

  const [tasks, setTasks] = useState(initialTasks);
  // Live refresh (0062): `tasks` es estado propio (para el drag optimista), así que un
  // `router.refresh()` ajeno NO lo tocaba — el tablero se quedaba viejo aunque el servidor
  // ya hubiera re-entregado. Patrón de React "ajustar estado cuando cambia una prop":
  // cuando llega una entrega NUEVA del servidor (identidad distinta), se adopta entera.
  // Un movimiento en vuelo no se pierde: el refresh llega DESPUÉS del commit del cambio
  // que lo disparó, así que la entrega ya trae ese estado.
  // Mientras una acción PROPIA está en vuelo (drag / asignación optimista) NO se adopta:
  // un refresh ajeno traería el estado de ANTES del commit propio y la tarjeta brincaría.
  // La acción, al terminar, re-entrega (revalidatePath) y entonces sí se adopta.
  const [dragging, setDragging] = useState<Task | null>(null);
  const [enVuelo, startTransition] = useTransition();
  const [tasksEntregadas, setTasksEntregadas] = useState(initialTasks);
  if (initialTasks !== tasksEntregadas) {
    setTasksEntregadas(initialTasks);
    if (!enVuelo) setTasks(initialTasks);
  }

  // ── filters ──
  const [fPersona, setFPersona] = useState(ALL);
  const [fBrief, setFBrief] = useState(() =>
    paqueteInicial && initialTasks.some((t) => t.paquete?.id === paqueteInicial) ? `p:${paqueteInicial}` : ALL,
  );
  const [fPlataforma, setFPlataforma] = useState(ALL);
  const [fMarca, setFMarca] = useState(ALL);

  const plataformas = useMemo(
    () => [...new Set(tasks.flatMap((t) => t.plataformas ?? []))].filter(Boolean).sort(),
    [tasks],
  );
  const marcas = useMemo(
    () => [...new Set(tasks.map((t) => t.marca).filter(Boolean) as string[])].sort(),
    [tasks],
  );

  // «Brief / paquete» (fase 2): cada brief UNA vez (Real y Normal juntos) y sus paquetes.
  const gruposBrief = useMemo(() => gruposFiltroBrief(briefs, tasks), [briefs, tasks]);

  const visible = useMemo(
    () =>
      tasks.filter(
        (t) =>
          (fPersona === ALL || t.members.some((m) => m.id === fPersona)) &&
          pasaFiltroBrief(fBrief, ALL, gruposBrief, t) &&
          (fPlataforma === ALL || (t.plataformas ?? []).includes(fPlataforma)) &&
          (fMarca === ALL || t.marca === fMarca),
      ),
    [tasks, fPersona, fBrief, gruposBrief, fPlataforma, fMarca],
  );

  // Agrupa las tarjetas visibles por columna UNA sola vez por render. Así cada
  // <Column> recibe su propio array (misma referencia mientras `visible` no
  // cambie) y su React.memo puede saltarse el re-render — antes se hacía un
  // visible.filter(...) inline por columna, creando un array nuevo cada vez.
  // La columna Greenlit (delivered) sólo lista las de ≤7 días (el resto vive en
  // Entregas-archivo); las demás columnas, todo su estado.
  const tasksByStatus = useMemo(() => {
    const map = new Map<AssetStatus, Task[]>();
    for (const status of KANBAN_STATUSES) map.set(status, []);
    for (const t of visible) {
      if (t.status === "delivered" && !esGreenlitReciente(t)) continue;
      map.get(t.status)?.push(t);
    }
    return map;
  }, [visible]);

  const filtersOn = [fPersona, fBrief, fPlataforma, fMarca].some((f) => f !== ALL);
  const clearFilters = () => {
    setFPersona(ALL);
    setFBrief(ALL);
    setFPlataforma(ALL);
    setFMarca(ALL);
  };

  const sensors = useSensors(
    // A small distance keeps a click-to-open-popover from starting a drag.
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 8 } }),
    useSensor(KeyboardSensor),
  );

  /** Optimistic move; the DB is still the authority, so revert on error.
   *  useCallback: su identidad estable deja que <Column>/<TaskCard> memoizados
   *  se salten el re-render (se pasa como onMove). */
  const applyMove = useCallback(
    (task: Task, to: AssetStatus) => {
      if (task.status === to || !mayMove) return;
      const from = task.status;
      // Mandar a revisión (desde En progreso o Correcciones) se hace DENTRO de la tarea:
      // ahí corre el corrector de H.Ü.E antes de soltarla. Arrastrar o usar "Mover" se lo
      // saltaba (Pedro 2026-10-08). Sólo para quien tiene el botón en la tarea (el
      // especialista asignado y el master — haceDeDoer); para el lead/admin la tarea no
      // ofrece "Mandar a revisión", así que su arrastre sigue siendo la escotilla de siempre.
      const ctxDoer = {
        isAssignee: !!soyId && task.members.some((m) => m.id === soyId),
        role,
        hasAssignee: task.members.length > 0,
      };
      // Con cambios del CLIENTE esperando al lead la tarea no ofrece "Devolver" (sólo el
      // banner del lead) → abrirla sería un callejón; ese arrastre sigue directo.
      if (
        to === "under_review" &&
        (from === "in_progress" || from === "in_corrections") &&
        !task.clientChangesPending &&
        haceDeDoer(ctxDoer)
      ) {
        toast.info("Mándala a revisión desde la tarea: H.Ü.E revisa la ortografía antes de soltarla.");
        router.push(`/${cliente}/tareas/${task.id}`);
        return;
      }
      const esOverride = !canMove(from, to);
      setTasks((prev) => prev.map((t) => (t.id === task.id ? { ...t, status: to } : t)));

      startTransition(async () => {
        const res = await moveTask(
          cliente,
          task.id,
          to,
          esOverride ? `${boardLabel(from)} → ${boardLabel(to)} fuera del flujo` : undefined,
        );
        if (!res.ok) {
          setTasks((prev) => prev.map((t) => (t.id === task.id ? { ...t, status: from } : t)));
          toast.error(res.error ?? "No se pudo mover la tarea.");
        } else if (esOverride) {
          toast.success(`Movida fuera del flujo — queda registrada.`);
        }
      });
    },
    [cliente, mayMove, role, soyId, router],
  );

  const onDragStart = useCallback(
    (e: DragStartEvent) => setDragging(tasks.find((t) => t.id === e.active.id) ?? null),
    [tasks],
  );

  const onDragEnd = useCallback(
    (e: DragEndEvent) => {
      const task = dragging;
      setDragging(null);
      if (!task || !e.over) return;
      applyMove(task, e.over.id as AssetStatus);
    },
    [dragging, applyMove],
  );

  // Asignar en el tablero = MISMA regla que el task section: un Lead (rol `lead`)
  // + Especialistas (rol `creative`), atados al track de la tarea, vía `asignarTarea`
  // (re-valida rol+track+activo en el SERVIDOR). Antes iba por `setAssignees`, que no
  // validaba nada y metía a todos como Especialista (es_lead=false). (Pedro)
  const applyAssignees = useCallback(
    (task: Task, leadId: string | null, especialistaIds: string[]) => {
      const before = { members: task.members, leads: task.leads, team: task.team, filasArea: task.filasArea };
      const chip = (id: string) => {
        const m = members.find((x) => x.id === id);
        return m ? { id: m.id, name: m.name, color: m.color } : null;
      };
      const leadChip = leadId ? chip(leadId) : null;
      const teamChips = especialistaIds.map(chip).filter(Boolean) as Task["team"];
      const nextLeads = leadChip ? [leadChip] : [];
      const nextMembers = [...nextLeads, ...teamChips];

      // La lista de Creativo nueva, con la rama de cada quien, para redibujar los grupos al
      // instante; la de Producción no se toca desde aquí.
      const fila = (id: string, es_lead: boolean): FilaAsignacion | null => {
        const i = members.findIndex((x) => x.id === id);
        const m = members[i];
        return m ? { member_id: m.id, es_lead, name: m.name, color: m.color, role: m.role, rama: esRama(m.rama) ? m.rama : "creativo", sort_order: i } : null;
      };
      const nextCreativo = [
        ...(leadId ? [fila(leadId, true)] : []),
        ...especialistaIds.map((id) => fila(id, false)),
      ].filter((f): f is FilaAsignacion => !!f);
      const nextFilas: FilasTarea = { creativo: nextCreativo, produccion: task.filasArea?.produccion ?? [], diseno: task.filasArea?.diseno ?? [] };

      setTasks((prev) =>
        prev.map((t) =>
          t.id === task.id ? { ...t, members: nextMembers, leads: nextLeads, team: teamChips, filasArea: nextFilas } : t,
        ),
      );

      startTransition(async () => {
        // Cambios del cliente esperando al lead: asignar especialista(s) desde el tablero
        // ES pasárselos (aunque sea quien ya estaba) — misma acción que "Asignar" del banner.
        // Con asignarTarea a secas, re-guardar a la misma persona no la enrutaba.
        const res =
          task.clientChangesPending && especialistaIds.length
            ? await reasignarCambios(task.id, leadId, especialistaIds)
            : await asignarTarea(task.id, leadId, especialistaIds);
        if (!res.ok) {
          setTasks((prev) => prev.map((t) => (t.id === task.id ? { ...t, ...before } : t)));
          toast.error(res.error ?? "No se pudo guardar la asignación.");
        }
      });
    },
    [members],
  );

  // Aviso agregado "Sin lead": tareas con especialistas pero sin lead responsable.
  // Sólo para quien asigna (lead/admin/master) — el especialista no puede arreglarlo.
  const sinLeadN = mayAssign
    ? visible.filter((t) => t.team.length > 0 && t.leads.length === 0).length
    : 0;

  return (
    <div style={{ "--marca-cliente": marcaColor || "var(--primary)" } as CSSProperties}>
      {sinLeadN > 0 && (
        <div className="mb-3 flex items-center gap-2 rounded-lg border border-status-warning/40 bg-status-warning/10 px-3 py-2 text-[13px] text-status-warning">
          <AlertTriangle className="size-4 shrink-0" />
          <span>
            <b className="font-semibold">{sinLeadN}</b> tarea{sinLeadN === 1 ? "" : "s"} con
            especialistas pero <b className="font-semibold">sin lead responsable</b> — asígnales un
            lead antes de que se trabajen (revisa/aprueba/enruta los cambios del cliente).
          </span>
        </div>
      )}
      <FilterBar
        members={members}
        grupos={gruposBrief}
        plataformas={plataformas}
        marcas={marcas}
        fPersona={fPersona}
        fBrief={fBrief}
        fPlataforma={fPlataforma}
        fMarca={fMarca}
        setFPersona={setFPersona}
        setFBrief={setFBrief}
        setFPlataforma={setFPlataforma}
        setFMarca={setFMarca}
        onClear={filtersOn ? clearFilters : undefined}
        showing={visible.length}
        total={tasks.length}
      />

      {/* A stable id is required: without it dnd-kit numbers its a11y description
          element from a module counter, which lands on a different value during
          SSR than on the client and hydration fails ("DndDescribedBy-1" vs "-0"). */}
      <EsDidiCtx.Provider value={esDidi}>
      <RevisorCtx.Provider value={revisorCtx}>
      <DndContext
        id="tablero"
        sensors={sensors}
        onDragStart={onDragStart}
        onDragEnd={onDragEnd}
        onDragCancel={() => setDragging(null)}
      >
        {/* Columns stack vertically below lg — the board must never scroll
            horizontally on a narrow screen (Pedro, 2026-07-30). */}
        <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:overflow-x-auto lg:pb-2">
          {KANBAN_STATUSES.map((status) => (
            <Column
              key={status}
              cliente={cliente}
              status={status}
              // Slice ya agrupado (ver tasksByStatus): la columna Greenlit
              // (delivered) trae SÓLO las de ≤7 días; las más viejas viven en
              // Entregas-archivo. Referencia estable → React.memo puede saltar.
              tasks={tasksByStatus.get(status) ?? EMPTY_TASKS}
              members={mayAssign ? members : undefined}
              dragging={dragging}
              mayOverride={mayOverride}
              role={role}
              soyId={soyId}
              onAssign={applyAssignees}
              onMove={mayMove ? applyMove : undefined}
            />
          ))}
        </div>

        <DragOverlay dropAnimation={null}>
          {dragging ? <CardBody cliente={cliente} task={dragging} mayOverride={mayOverride} dragging /> : null}
        </DragOverlay>
      </DndContext>
      </RevisorCtx.Provider>
      </EsDidiCtx.Provider>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// Column
// ─────────────────────────────────────────────────────────────
const Column = memo(function Column({
  cliente,
  status,
  tasks,
  members,
  dragging,
  mayOverride,
  role,
  soyId,
  onAssign,
  onMove,
}: {
  cliente: string;
  status: AssetStatus;
  tasks: Task[];
  members?: Member[];
  dragging: Task | null;
  mayOverride: boolean;
  role: ViewRole;
  soyId: string | null;
  onAssign: (t: Task, leadId: string | null, especialistaIds: string[]) => void;
  onMove?: (t: Task, to: AssetStatus) => void;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: status });
  const token = STATUS_TOKEN[status];
  // Label y acento propios del tablero (Con Cliente / Greenlit / Listo para enviar);
  // el resto cae a los globales.
  const accent = BOARD_ACCENT[status] ?? `var(--status-${token})`;
  const label = boardLabel(status);

  // While dragging, say up front which columns this card can reach. The DB
  // enforces it either way; showing it beats an error toast after the drop.
  // A lead reaches everywhere — the move is logged as an override. A non-lead only
  // reaches DOER targets: approve/send-to-client/deliver are lead-only, so those
  // columns aren't drop targets for a creative (the server also blocks it). (reap C1)
  const reachable =
    !dragging ||
    mayOverride ||
    (canMove(dragging.status, status) && !transicionRequiereLead(dragging.status, status));
  const fueraDeFlujo =
    dragging && mayOverride && !canMove(dragging.status, status);
  const isSource = dragging?.status === status;

  // Auto-colapso (estilo Trello): una columna VACÍA se pliega a una tira delgada para
  // ahorrar espacio horizontal. Durante un drag se expande (para poder soltar ahí).
  const collapsed = tasks.length === 0 && !dragging;
  if (collapsed) {
    return (
      <div
        className="flex w-full shrink-0 items-center gap-2 rounded-lg border border-t-[3px] border-border bg-secondary/25 px-3 py-2 lg:w-11 lg:flex-col lg:justify-start lg:px-0 lg:py-3"
        style={{ borderTopColor: accent }}
        title={`${label} · 0`}
      >
        <span
          className="text-[13px] font-semibold lg:tracking-wide lg:[writing-mode:vertical-rl]"
          style={{ color: `color-mix(in srgb, ${accent} 78%, #000)` }}
        >
          {label}
        </span>
        <span className="text-[11px] tabular-nums text-muted-foreground lg:mt-1">0</span>
      </div>
    );
  }

  return (
    <div
      className={`w-full transition-opacity lg:w-72 lg:shrink-0 ${
        dragging && !reachable ? "opacity-35" : "opacity-100"
      }`}
    >
      <div
        className="flex items-center justify-between rounded-t-lg border-t-[3px] px-3 py-2"
        style={{
          borderColor: accent,
          backgroundColor: `color-mix(in srgb, ${accent} 8%, var(--card))`,
        }}
      >
        <span
          className="text-sm font-semibold"
          style={{ color: `color-mix(in srgb, ${accent} 78%, #000)` }}
        >
          {label}
        </span>
        {BOARD_ACCENT[status] ? (
          <Pill color={accent} fill="solid" className="text-[11px]">
            {tasks.length}
          </Pill>
        ) : (
          <Pill status={token as PillStatus} className="text-[11px]">
            {tasks.length}
          </Pill>
        )}
      </div>

      <div
        ref={setNodeRef}
        className={`min-h-[120px] space-y-2 rounded-b-lg border border-t-0 p-2 transition-colors ${
          isOver && reachable && !isSource
            ? "border-primary bg-primary/5 ring-2 ring-primary/30"
            : "border-border bg-secondary/25"
        }`}
      >
        {dragging && !isSource && reachable && fueraDeFlujo && (
          <p className="mb-1 rounded bg-status-warning/15 px-2 py-1 text-center text-[10px] font-medium text-status-warning">
            Fuera del flujo · queda registrado
          </p>
        )}
        {tasks.length === 0 ? (
          <p className="py-6 text-center text-xs text-muted-foreground">
            {dragging && reachable && !isSource ? "Suelta aquí" : "Sin tarjetas"}
          </p>
        ) : (
          tasks.map((t) => (
            <TaskCard
              key={t.id}
              cliente={cliente}
              task={t}
              members={members}
              mayOverride={mayOverride}
              role={role}
              soyId={soyId}
              onAssign={onAssign}
              onMove={onMove}
            />
          ))
        )}
      </div>
    </div>
  );
});

// ─────────────────────────────────────────────────────────────
// Card
// ─────────────────────────────────────────────────────────────
const TaskCard = memo(function TaskCard({
  cliente,
  task,
  members,
  mayOverride,
  role,
  soyId,
  onAssign,
  onMove,
}: {
  cliente: string;
  task: Task;
  members?: Member[];
  mayOverride: boolean;
  role: ViewRole;
  soyId: string | null;
  onAssign: (t: Task, leadId: string | null, especialistaIds: string[]) => void;
  onMove?: (t: Task, to: AssetStatus) => void;
}) {
  // "Con Cliente" (published) queda DRAG-LOCKED: la tarjeta no se arrastra hacia
  // adelante — el cliente la mueve desde el portal (aprobar / pedir cambios). Sí se
  // puede SOLTAR una tarjeta EN esta columna (= enviar a cliente) porque el drop-target
  // es la columna, no la tarjeta; y el lead conserva el menú "Mover" para overrides.
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: task.id,
    disabled: !onMove || task.status === "published",
  });

  // dnd-kit ya memoiza `listeners` y `attributes`; el spread creaba un objeto
  // nuevo por render que rompía el React.memo de <CardBody>. Lo fijamos aquí.
  // Sin grip de arrastre en "Con Cliente" (drag-locked); el menú "Mover" (onMove) sí sigue.
  const handleProps = useMemo<Record<string, unknown> | undefined>(
    () =>
      onMove && task.status !== "published" ? { ...listeners, ...attributes } : undefined,
    [onMove, task.status, listeners, attributes],
  );

  return (
    <div ref={setNodeRef} className={isDragging ? "opacity-40" : ""}>
      <CardBody
        cliente={cliente}
        task={task}
        members={members}
        mayOverride={mayOverride}
        role={role}
        soyId={soyId}
        onAssign={onAssign}
        onMove={onMove}
        handleProps={handleProps}
      />
    </div>
  );
});

const CardBody = memo(function CardBody({
  cliente,
  task,
  members,
  mayOverride,
  onAssign,
  onMove,
  handleProps,
  dragging,
}: {
  cliente: string;
  task: Task;
  members?: Member[];
  mayOverride?: boolean;
  /** role/soyId ya no se usan aquí (se quitaron los botones del tablero: el
      trabajo se empuja arrastrando o desde el workspace), pero se dejan en el
      tipo por si vuelven — los padres los siguen pasando sin costo. */
  role?: ViewRole;
  soyId?: string | null;
  onAssign?: (t: Task, leadId: string | null, especialistaIds: string[]) => void;
  onMove?: (t: Task, to: AssetStatus) => void;
  handleProps?: Record<string, unknown>;
  dragging?: boolean;
}) {
  const typeToken = task.track === "real" ? "real" : "normal";
  const tipo = contentType(task.tipo_asset, useContext(EsDidiCtx));
  const IconoTipo = tipo.icon;
  const enCorrecciones = task.status === "in_corrections";
  // Revisor del cliente (0099): admin/master lo cambian en «Con Cliente» / «En cambios»; la
  // tarjeta en «Con Cliente» sin revisor brilla, sólo para ellos (Pedro 2026-11-17).
  const revisorUi = useContext(RevisorCtx);
  const revisor = task.revisorCliente ?? null;
  const revisorEditable = revisorUi.editable && equipoPuedeCambiar(revisorUi.role, task.status);
  const pideRevisor = revisorUi.editable && faltaRevisor(task.status, !!revisor);
  // Un no-lead sólo ve destinos de DOER (empezar/mandar a revisión/retomar/devolver);
  // aprobar/enviar-a-cliente/entregar son del lead (el server también lo bloquea). Así
  // el menú "Mover" no ofrece un movimiento que el servidor rechazaría. (reap C1)
  const targets = ALLOWED_TRANSITIONS[task.status].filter(
    (to) => mayOverride || !transicionRequiereLead(task.status, to),
  );
  // Todo lo demás sólo aparece para quien puede sacar la tarea del flujo.
  const fueraDeFlujo = mayOverride
    ? KANBAN_STATUSES.filter((s) => s !== task.status && !targets.includes(s))
    : [];

  return (
    <article
      className={`relative rounded-lg border bg-card p-2.5 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md ${
        enCorrecciones
          ? "border-status-corrections ring-1 ring-[color-mix(in_srgb,var(--status-corrections)_35%,transparent)]"
          : pideRevisor
            ? "border-status-warning shadow-[0_0_0_3px_color-mix(in_srgb,var(--status-warning)_22%,transparent),0_0_14px_color-mix(in_srgb,var(--status-warning)_35%,transparent)] hover:shadow-[0_0_0_3px_color-mix(in_srgb,var(--status-warning)_30%,transparent),0_0_18px_color-mix(in_srgb,var(--status-warning)_45%,transparent)]"
            : "border-border"
      } ${dragging ? "rotate-1 scale-[1.03] shadow-lg" : ""}`}
    >
      {/* Toda la tarjeta abre la tarea: un link estirado por debajo. Los
          controles (asa de arrastre, gente, Mover) van con `relative z-10` para
          quedar por encima y seguir siendo clicables. */}
      <Link
        href={`/${cliente}/tareas/${task.id}`}
        aria-label={`Abrir ${task.naming_base ?? "tarea"}`}
        className="absolute inset-0 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      />
      {enCorrecciones && task.cambiosDelCliente ? (
        // Cambios del CLIENTE: pastilla en el color de marca (como el badge "Cliente" de la
        // tarea). Mientras esperan al lead, dice qué toca: hacerlos o asignarlos.
        <p
          className="mb-1.5 rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide"
          style={{
            background: "color-mix(in srgb, var(--marca-cliente) 16%, transparent)",
            color: "color-mix(in srgb, var(--marca-cliente) 82%, #000)",
          }}
        >
          Cambios pedidos por el cliente
          {task.clientChangesPending && mayOverride && (
            <span className="block font-medium normal-case tracking-normal">
              Hazlos tú o asígnalos a un especialista
            </span>
          )}
        </p>
      ) : enCorrecciones ? (
        <p className="mb-1.5 rounded bg-[color-mix(in_srgb,var(--status-corrections)_12%,transparent)] px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-status-corrections">
          Cambios pedidos
        </p>
      ) : null}
      <div className="flex items-center gap-1.5">
        {/* Only the handle starts a drag, so the chips below stay clickable. */}
        <button
          {...handleProps}
          aria-label="Arrastrar tarea"
          className="relative z-10 -ml-1 cursor-grab touch-none rounded p-0.5 text-muted-foreground hover:bg-secondary active:cursor-grabbing"
        >
          <GripVertical className="size-3.5" />
        </button>

        {/* La MARCA en lugar del código A2/B1: si tiene logo, SÓLO el logo (más
            grande, sin repetir el nombre); si no, el nombre como pastilla. */}
        {task.marca_logo_url ? (
          // Logo por card → un <img> plano es más ligero que next/image; el
          // archivo ya es chico y público.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={task.marca_logo_url}
            alt={task.marca ?? "Marca"}
            className="h-9 w-auto max-w-[132px] object-contain object-left"
          />
        ) : task.marca ? (
          <span className="rounded bg-secondary px-1.5 py-0.5 text-[10px] font-semibold text-secondary-foreground">
            {task.marca}
          </span>
        ) : null}
        {/* Tipo (real/animado/estático) + conteo de archivos van a la DERECHA,
            para dejarle todo el ancho de la izquierda al logo de la marca. */}
        <span
          className="ml-auto flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-medium uppercase"
          title={tipo.label}
          style={{
            color: `var(--type-${typeToken})`,
            backgroundColor: `color-mix(in srgb, var(--type-${typeToken}) 12%, transparent)`,
          }}
        >
          <IconoTipo className="size-3" />
          {task.track}
        </span>

        {/* Files this ONE task delivers — a count, never separate cards. */}
        <span
          className="flex items-center gap-1 rounded bg-secondary px-1.5 py-0.5 text-[10px] font-medium text-secondary-foreground"
          title={`${(task.tamanos ?? []).join(", ")} × ${(task.plataformas ?? []).join(", ")}`}
        >
          <Files className="size-2.5" />
          {task.file_count}
        </span>
      </div>

      {/* Toda la tarjeta es el link (arriba); el título es sólo texto para no
          anidar un <a> dentro de otro. */}
      {/* El PAQUETE de la tarea (fase 2): de qué tema del brief es, de un vistazo. */}
      {task.paquete && (
        <p
          className="mt-1.5 truncate text-[10px] font-semibold uppercase tracking-wide text-primary"
          title={`Paquete: ${task.paquete.nombre}`}
        >
          {task.paquete.nombre}
        </p>
      )}
      <p className={`${task.paquete ? "mt-0.5" : "mt-1.5"} font-mono text-[11px] font-semibold text-foreground`}>
        {task.naming_base ?? "Abrir tarea"}
      </p>
      <p className="mt-0.5 line-clamp-2 text-[13px] leading-snug text-muted-foreground">
        {task.concepto ?? "Sin concepto"}
      </p>

      {/* Los CANALES a los que va la pieza (Google / Facebook / TikTok), cada uno
          en su color — más útil de un vistazo que tipo/formato/duración. */}
      <div className="mt-1.5 flex flex-wrap gap-1">
        {canales(task.plataformas ?? []).map((c) => (
          <span
            key={c.code}
            className="rounded px-1.5 py-0.5 text-[10px] font-medium"
            style={{
              color: c.color,
              backgroundColor: `color-mix(in srgb, ${c.color} 14%, transparent)`,
            }}
          >
            {c.label}
          </span>
        ))}
      </div>

      {/* Sin botones de flujo aquí: en el tablero el trabajo se empuja
          arrastrando (o con "Mover"), y el auto-move + la barra del workspace
          los hacían redundantes. (Decisión de Pedro.) */}

      {/* Revisor del cliente: se ve si hay uno (aunque lo haya puesto el cliente en producción)
          y, para admin/master, en «Con Cliente» / «En cambios» aunque falte. */}
      {(revisor || revisorEditable) && (
        <div className="relative z-10 mt-2 flex min-w-0 items-center gap-1">
          <span className="shrink-0 text-[10px] text-muted-foreground">Revisa:</span>
          <RevisorClientePill
            ideaId={task.id}
            revisor={revisor}
            opciones={revisorUi.opciones}
            editable={revisorEditable && !dragging}
            alerta={pideRevisor}
          />
        </div>
      )}

      {/* people + the no-drag way to change status (mobile, keyboard).
          relative z-10: por encima del link estirado, para seguir clicables. */}
      <div className="relative z-10 mt-2 flex items-center gap-1 border-t border-border/60 pt-2">
        {members && onAssign ? (
          <AssignPicker task={task} members={members} onAssign={onAssign} />
        ) : (
          <PeopleChips task={task} />
        )}

        {/* Aviso "Sin lead": tiene especialistas pero NADIE marcado como lead. Toda
            tarea necesita un lead responsable (revisa/aprueba/enruta los cambios del
            cliente). Sólo para quien asigna (mayAssign → members presente). (Pedro) */}
        {members && task.team.length > 0 && task.leads.length === 0 && (
          <span
            className="inline-flex shrink-0 items-center gap-1 rounded border border-status-warning/40 bg-status-warning/10 px-1.5 py-0.5 text-[10px] font-semibold text-status-warning"
            title="Sin lead responsable — asígnale uno"
          >
            <AlertTriangle className="size-2.5" /> Sin lead
          </span>
        )}

        {onMove && (targets.length > 0 || fueraDeFlujo.length > 0) && (
          <Popover>
            <PopoverTrigger asChild>
              <Button
                variant="ghost"
                size="sm"
                className="ml-auto h-6 px-1.5 text-[10px] text-muted-foreground"
              >
                Mover
              </Button>
            </PopoverTrigger>
            <PopoverContent align="end" className="w-56 p-1">
              {targets.length > 0 && (
                <>
                  <p className="px-2 py-1.5 text-[10px] uppercase tracking-wide text-muted-foreground">
                    Mover a
                  </p>
                  {targets.map((to) => (
                    <button
                      key={to}
                      onClick={() => onMove(task, to)}
                      className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-xs hover:bg-secondary"
                    >
                      <span
                        className="size-2 rounded-full"
                        style={{ backgroundColor: `var(--status-${STATUS_TOKEN[to]})` }}
                      />
                      {boardLabel(to)}
                    </button>
                  ))}
                </>
              )}

              {/* Separado a propósito: sacar una tarea del flujo no debe ser un
                  clic indistinguible de seguirlo. Queda registrado con motivo. */}
              {fueraDeFlujo.length > 0 && (
                <>
                  <p className="mt-1 border-t border-border px-2 pb-1 pt-2 text-[10px] uppercase tracking-wide text-status-warning">
                    Fuera del flujo · queda registrado
                  </p>
                  {fueraDeFlujo.map((to) => (
                    <button
                      key={to}
                      onClick={() => onMove(task, to)}
                      className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-xs text-muted-foreground hover:bg-status-warning/10"
                    >
                      <span
                        className="size-2 rounded-full opacity-60"
                        style={{ backgroundColor: `var(--status-${STATUS_TOKEN[to]})` }}
                      />
                      {boardLabel(to)}
                    </button>
                  ))}
                </>
              )}
            </PopoverContent>
          </Popover>
        )}
      </div>

      {/* Fechas clave (0118) bajo los responsables, sólo las de este tablero y con su etapa
          abierta (captura 3 de Pedro): Normal guiones y handover, Real guiones. */}
      <FechasDeTarjeta
        fechas={task.paquete?.fechas}
        campos={camposDelTablero("creativo", task.track)}
        // Guiones y handover de Creativo dependen sólo del estado y el flujo de la tarjeta.
        etapa={{ status: task.status, track: task.track, namingKind: null, produccionEtapa: null }}
      />
    </article>
  );
});


function PeopleChips({ task }: { task: Task }) {
  // Todos los de la tarea por área (Pedro 2026-12-09). Sin las dos listas (otro loader),
  // como antes: sólo los de Creativo.
  if (task.filasArea) return <EquipoPorArea grupos={gruposDe(task.filasArea)} />;
  if (!task.members.length)
    return <span className="text-[10px] text-muted-foreground">Sin asignar</span>;
  return <PersonaAvatares personas={personasDeTarea(task)} />;
}

/** Lo que pinta la tarjeta: todos por área si hay las dos listas; si no, los de Creativo. */
function personasDeTarjeta(task: Task) {
  return task.filasArea
    ? personasDeGrupos(gruposDe(task.filasArea)).map((p) => ({ ...p, lead: p.es_lead }))
    : personasDeTarea(task);
}

/** Leads primero (con corona) y luego el equipo, sin repetir a nadie. */
function personasDeTarea(task: Task) {
  const leads = task.leads.map((m) => ({ ...m, lead: true }));
  return [...leads, ...task.members.filter((m) => !task.leads.some((l) => l.id === m.id))];
}

/**
 * Picker de asignación del tablero — PARIDAD con el task section: un Lead (rol
 * `lead`) y Especialistas (rol `creative`), ambos del TRACK de la tarea. Los pools
 * salen de `members` filtrando por track+rol, así admin/master no aparecen (no son
 * "doers"). Controlado por `task` (lee leads/team en cada render) y auto-guarda cada
 * cambio vía `onAssign` → `asignarTarea`, que re-valida rol+track+activo en el
 * SERVIDOR. Antes era una lista plana por `setAssignees` sin validar, que metía a
 * todos como Especialista aunque fueran Lead. (Pedro)
 */
function AssignPicker({
  task,
  members,
  onAssign,
}: {
  task: Task;
  members: Member[];
  onAssign: (t: Task, leadId: string | null, especialistaIds: string[]) => void;
}) {
  // Mismas funciones que el gate del servidor y que el picker de la tarea — un
  // admin/master puede ser lead de cualquier track (es global). (Pedro 2026-09-01)
  // Quien YA está asignado sigue en la lista aunque hoy no califique (p. ej. lo pasaron a la
  // rama Producción), para que el lead lo pueda quitar. (reap 0104)
  const leadsPool = members.filter((m) => puedeSerLead(m, task.track) || task.leads.some((l) => l.id === m.id));
  const espPool = members.filter((m) => puedeSerEspecialista(m, task.track) || task.team.some((e) => e.id === m.id));
  const leadId = task.leads[0]?.id ?? null;
  const teamIds = new Set(task.team.map((m) => m.id));

  const pickLead = (id: string | null) => onAssign(task, id, [...teamIds]);
  const toggleEsp = (id: string) => {
    const next = new Set(teamIds);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    onAssign(task, leadId, [...next]);
  };

  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          className="flex min-w-0 flex-1 items-center gap-1 rounded px-1 py-0.5 text-left hover:bg-secondary"
          // El aria-label tapa lo de adentro: tiene que decir quién está asignado.
          aria-label={personasDeTarjeta(task).length ? `Asignar personas de Creativo. Asignados: ${nombresParaLector(personasDeTarjeta(task))}` : "Asignar personas de Creativo"}
        >
          {task.filasArea && personasDeTarjeta(task).length ? (
            <EquipoPorArea grupos={gruposDe(task.filasArea)} />
          ) : task.members.length ? (
            <PersonaAvatares personas={personasDeTarea(task)} />
          ) : (
            <span className="flex items-center gap-1 text-[10px] text-muted-foreground">
              <Plus className="size-3" /> Asignar
            </span>
          )}
        </button>
      </PopoverTrigger>

      <PopoverContent align="start" className="w-60 p-1.5">
        <p className="flex items-center gap-1.5 px-1 py-1 text-[10px] uppercase tracking-wide text-muted-foreground">
          <Users className="size-3" />
          Asignación · {task.track}
        </p>

        <p className="mt-1 px-1 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
          Lead <span className="font-normal normal-case text-muted-foreground/60">· uno</span>
        </p>
        {leadsPool.length === 0 ? (
          <p className="px-1 py-1 text-[11px] text-muted-foreground/70">No hay Leads en este track.</p>
        ) : (
          <ul className="space-y-0.5">
            <li>
              <button
                onClick={() => pickLead(null)}
                className="flex w-full items-center gap-2 rounded px-2 py-1 text-left text-xs hover:bg-secondary"
              >
                <Radio activo={leadId === null} />
                Sin lead
              </button>
            </li>
            {leadsPool.map((l) => (
              <li key={l.id}>
                <button
                  onClick={() => pickLead(l.id)}
                  className="flex w-full items-center gap-2 rounded px-2 py-1 text-left text-xs hover:bg-secondary"
                >
                  <Radio activo={leadId === l.id} />
                  <Crown className="size-3 shrink-0" style={{ color: l.color }} /> {l.name}
                </button>
              </li>
            ))}
          </ul>
        )}

        <p className="mt-2 px-1 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
          Especialistas <span className="font-normal normal-case text-muted-foreground/60">· varios</span>
        </p>
        {espPool.length === 0 ? (
          <p className="px-1 py-1 text-[11px] text-muted-foreground/70">
            No hay Especialistas en este track.
          </p>
        ) : (
          <ul className="max-h-40 space-y-0.5 overflow-y-auto">
            {espPool.map((e) => {
              const on = teamIds.has(e.id);
              return (
                <li key={e.id}>
                  <button
                    onClick={() => toggleEsp(e.id)}
                    className="flex w-full items-center gap-2 rounded px-2 py-1 text-left text-xs hover:bg-secondary"
                  >
                    <span
                      className="flex size-4 shrink-0 items-center justify-center rounded border"
                      style={{ borderColor: e.color }}
                    >
                      {on && <Check className="size-3" style={{ color: e.color }} />}
                    </span>
                    <span className="flex-1">{e.name}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </PopoverContent>
    </Popover>
  );
}

/** Círculo estilo radio (el Lead es uno solo). */
export function Radio({ activo }: { activo: boolean }) {
  return (
    <span
      className={`flex size-4 shrink-0 items-center justify-center rounded-full border ${
        activo ? "border-primary bg-primary" : "border-muted-foreground/40"
      }`}
    >
      {activo && <span className="size-1.5 rounded-full bg-white" />}
    </span>
  );
}

// ─────────────────────────────────────────────────────────────
// Filters
// ─────────────────────────────────────────────────────────────
function FilterBar(props: {
  members: Member[];
  grupos: GrupoFiltro[];
  plataformas: string[];
  marcas: string[];
  fPersona: string;
  fBrief: string;
  fPlataforma: string;
  fMarca: string;
  setFPersona: (v: string) => void;
  setFBrief: (v: string) => void;
  setFPlataforma: (v: string) => void;
  setFMarca: (v: string) => void;
  onClear?: () => void;
  showing: number;
  total: number;
}) {
  const sel =
    "h-8 rounded-md border border-border bg-card px-2 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30";

  return (
    <div className="mb-4 flex flex-wrap items-center gap-2">
      <select
        className={sel}
        value={props.fPersona}
        onChange={(e) => props.setFPersona(e.target.value)}
        aria-label="Filtrar por persona"
      >
        <option value={ALL}>Todas las personas</option>
        {props.members.map((m) => (
          <option key={m.id} value={m.id}>
            {m.name} · {m.track}
          </option>
        ))}
      </select>

      <select
        className={sel}
        value={props.fBrief}
        onChange={(e) => props.setFBrief(e.target.value)}
        aria-label="Filtrar por brief o paquete"
      >
        <option value={ALL}>Todos los briefs</option>
        {props.grupos.map((g) =>
          g.paquetes.length ? (
            <optgroup key={g.valor} label={g.etiqueta}>
              <option value={g.valor}>Todo el {g.etiqueta}</option>
              {g.paquetes.map((p) => (
                <option key={p.valor} value={p.valor}>
                  {p.nombre}
                </option>
              ))}
            </optgroup>
          ) : (
            <option key={g.valor} value={g.valor}>
              {g.etiqueta}
            </option>
          ),
        )}
      </select>

      <select
        className={sel}
        value={props.fPlataforma}
        onChange={(e) => props.setFPlataforma(e.target.value)}
        aria-label="Filtrar por plataforma"
      >
        <option value={ALL}>Todas las plataformas</option>
        {props.plataformas.map((p) => (
          <option key={p} value={p}>
            {p}
          </option>
        ))}
      </select>

      {props.marcas.length > 0 && (
        <select
          className={sel}
          value={props.fMarca}
          onChange={(e) => props.setFMarca(e.target.value)}
          aria-label="Filtrar por marca"
        >
          <option value={ALL}>Todas las marcas</option>
          {props.marcas.map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </select>
      )}

      {props.onClear && (
        <Button variant="ghost" size="sm" className="h-8 text-xs" onClick={props.onClear}>
          <X className="size-3" /> Limpiar
        </Button>
      )}

      <span className="ml-auto text-xs text-muted-foreground">
        {props.showing === props.total
          ? `${props.total} tarea${props.total === 1 ? "" : "s"}`
          : `${props.showing} de ${props.total} tareas`}
      </span>
    </div>
  );
}
