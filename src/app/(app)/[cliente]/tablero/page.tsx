import Link from "@/components/ui/link-intencion";
import { RefreshCw, Lock, LayoutGrid } from "lucide-react";
import { ROLE_LABEL, canSee, canAssign, type ViewRole } from "@/lib/roles";
import { supabaseAdmin, hasSupabase } from "@/lib/supabase-admin";
import { getViewAs, esCuentaSoloLectura } from "@/lib/view-as";
import { ideasConCambiosDelCliente, ideasEnRondaDelCliente } from "@/lib/cambios-pendientes";
import { getSoy, type Soy } from "@/lib/soy";
import { paquetesDeTareas } from "@/lib/paquetes-data";
import { filasDeTareasOVacio } from "@/lib/equipo-por-area-data";
import { SIN_FILAS } from "@/lib/equipo-por-area";
import { revisoresDe, usuariosCliente, type PersonaCliente } from "@/lib/revisor-cliente-data";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Board, type BriefOption, type Member, type Task } from "@/components/board/board";
import { TableroProduccion } from "@/components/board/tablero-produccion";
import { cargarTableroProduccion } from "@/lib/tablero-produccion-data";
import { esDeProduccion, veInterruptorTableros } from "@/lib/produccion";
import { esDeDiseno } from "@/lib/diseno";
import { TableroDiseno } from "@/components/board/tablero-diseno";
import { cargarTableroDiseno } from "@/lib/tablero-diseno-data";
import { esDidiPorSlug } from "@/lib/formulario-cliente-db";
import { puedeVerCliente } from "@/lib/cuentas-db";
import { ClienteAjeno } from "@/components/cliente-ajeno";

export const dynamic = "force-dynamic";

/**
 * A CARD is one sheet row — one unit of work, one set of people, one status.
 * Its Tamaño × Plataforma files are counted inside it, never split into cards.
 */
type BoardData = { tasks: Task[]; members: Member[]; briefs: BriefOption[]; marcaColor: string | null; revisorOpciones: PersonaCliente[] };

/**
 * Qué tareas ve cada rol en el tablero. Espeja el gate de ESCRITURA
 * (assertCanActOnTask) del lado del servidor, que ya restringe: creative → sólo
 * asignado, lead → su track, admin/master → todo. El tablero SÓLO gateaba por
 * canSee (nav), así que un creative veía —y el payload RSC entregaba— el tablero
 * COMPLETO del cliente (todos los tracks, todas las asignaciones), e incluso el de
 * OTRO cliente por URL. Se filtra en el servidor (no sólo se oculta en el cliente:
 * `board.tsx` ya no filtra por soyId). (reap 2026-08-26)
 */
function visibleParaRol(tasks: Task[], role: ViewRole, soy: Soy | null): Task[] {
  if (role === "master" || role === "admin") return tasks;
  // Cuentas: todo el tablero del cliente (la página ya revisó que lo lleva), sólo para leer.
  if (role === "pm") return tasks;
  // Lead: su alcance EFECTIVO de tracks (grant multi-track puede ser uno o ambos).
  if (role === "lead") return soy?.tracks?.length ? tasks.filter((t) => soy.tracks.includes(t.track)) : [];
  // Creative: sólo lo asignado, y NO las tareas con cambios del cliente sin resolver
  // (esas son cancha del lead hasta que se reasignen).
  if (role === "creative")
    return soy
      ? tasks.filter(
          (t) =>
            t.members.some((m) => m.id === soy.id) &&
            !(t.status === "in_corrections" && t.clientChangesPending),
        )
      : [];
  return []; // client nunca llega aquí (canSee lo bloquea)
}

async function loadBoard(
  clienteSlug: string,
  role: ViewRole,
  soy: Soy | null,
): Promise<BoardData | null> {
  if (!hasSupabase()) return null;
  const db = supabaseAdmin();

  const { data: client } = await db
    .from("clients")
    .select("id, brand_color")
    .eq("slug", clienteSlug)
    .maybeSingle<{ id: string; brand_color: string | null }>();

  const empty: BoardData = { tasks: [], members: [], briefs: [], marcaColor: null, revisorOpciones: [] };
  if (!client) return empty;

  // board_tasks already carries the people and the file count (migration 0008),
  // so the board is one query instead of one-per-card.
  const [{ data: tasks }, { data: members }, { data: briefs }] = await Promise.all([
    db
      .from("board_tasks")
      .select("*")
      .eq("client_id", client.id)
      .order("created_at", { ascending: true })
      .limit(500)
      .returns<Task[]>(),
    // El roster sólo viaja a quien puede ASIGNAR (lead/admin/master): un especialista no
    // tiene picker, y mandarle el equipo entero en el payload era la única lectura que
    // una sesión sin identidad real conseguía. (reap pre-lanzamiento 2026-09-02)
    canAssign(role)
      ? db
          .from("track_members")
          // `role` viaja para que el picker del tablero separe Lead (rol `lead`) de
          // Especialistas (rol `creative`) — la misma regla rol+track del task section.
          .select("id, name, color, track, tracks, role, rama")
          .eq("active", true)
          .order("track")
          .order("sort_order")
          .returns<Member[]>()
      : Promise.resolve({ data: [] as Member[] }),
    db
      .from("briefs")
      .select("id, title, source_tab, brief_date, track")
      .eq("client_id", client.id)
      .is("deleted_at", null) // papelera 0057 (las tareas ya las filtra la vista board_tasks)
      .order("created_at", { ascending: false })
      .returns<{ id: string; title: string | null; source_tab: string | null; brief_date: string | null; track: string | null }[]>(),
  ]);

  // Anota qué tareas en in_corrections tienen cambios del CLIENTE sin resolver (cancha
  // del lead): el especialista no debe verlas. Se calcula ANTES de filtrar por rol para
  // que visibleParaRol pueda excluirlas del payload RSC del creative.
  // También qué tareas trabajan, en esta ronda, cambios pedidos por el CLIENTE (pastilla).
  let base = (tasks ?? []) as Task[];
  const enCorr = base.filter((t) => t.status === "in_corrections").map((t) => t.id);
  const [conCambios, rondaCliente] = await Promise.all([
    ideasConCambiosDelCliente(db, enCorr),
    ideasEnRondaDelCliente(db, enCorr),
  ]);
  if (conCambios.size || rondaCliente.size)
    base = base.map((t) =>
      conCambios.has(t.id) || rondaCliente.has(t.id)
        ? { ...t, clientChangesPending: conCambios.has(t.id), cambiosDelCliente: rondaCliente.has(t.id) }
        : t,
    );

  // La vista board_tasks no expone delivered_at; lo traemos SÓLO para las tareas
  // delivered (para que la columna Greenlit muestre las de ≤7 días). Consulta chica
  // y acotada — sin migración (delivered_at ya existe en ideas, auto-estampado).
  // Filtra por rol ANTES de enriquecer/entregar: un rol acotado no debe recibir
  // (ni en el payload RSC) las tareas que no le tocan.
  const rows = visibleParaRol(base, role, soy);
  const deliveredIds = rows.filter((t) => t.status === "delivered").map((t) => t.id);
  let conFecha = rows;
  if (deliveredIds.length) {
    const { data: dd } = await db
      .from("ideas")
      .select("id, delivered_at")
      .in("id", deliveredIds);
    const fecha = new Map(
      ((dd ?? []) as { id: string; delivered_at: string | null }[]).map((r) => [r.id, r.delivered_at]),
    );
    conFecha = rows.map((t) =>
      t.status === "delivered" ? { ...t, deliveredAt: fecha.get(t.id) ?? null } : t,
    );
  }

  // El paquete de cada tarjeta (fase 2): sólo de las tareas que este rol ya ve.
  const paq = await paquetesDeTareas(conFecha.map((t) => t.id));
  // Revisor del cliente (0099): el de cada tarjeta, validado al leer; y las opciones del
  // selector sólo para admin/master (los únicos que lo cambian desde el tablero).
  // Y las dos listas de gente de cada tarjeta, para enseñar a todos por área (Pedro 2026-12-09).
  const [revisores, revisorOpciones, filas] = await Promise.all([
    revisoresDe(conFecha.map((t) => t.id), client.id, db),
    role === "master" || role === "admin" ? usuariosCliente(client.id, db) : Promise.resolve([]),
    filasDeTareasOVacio(conFecha.map((t) => t.id)),
  ]);
  const conPaquete = conFecha.map((t) => ({
    ...t,
    paquete: paq.get(t.id) ?? null,
    revisorCliente: revisores[t.id] ?? null,
    // Si la lectura falló (null), la tarjeta pinta a los de Creativo como antes.
    filasArea: filas ? (filas.get(t.id) ?? SIN_FILAS) : undefined,
  }));

  return {
    revisorOpciones,
    tasks: conPaquete,
    members: members ?? [],
    briefs: (briefs ?? []).map((b) => ({ id: b.id, title: b.title, tab: b.source_tab, brief_date: b.brief_date, track: b.track })),
    marcaColor: client.brand_color,
  };
}

export default async function TableroPage({
  params,
  searchParams,
}: {
  params: Promise<{ cliente: string }>;
  searchParams: Promise<{ paquete?: string; vista?: string }>;
}) {
  const { cliente } = await params;
  // `?paquete=<id>` (fase 3): el buscador abre el tablero ya filtrado a ese paquete.
  const { paquete, vista } = await searchParams;
  const [role, soy, soloLectura] = await Promise.all([getViewAs(), getSoy(), esCuentaSoloLectura()]);

  // Quitar la entrada del menú no basta: la URL sigue siendo tecleable, y una
  // vista previa que se salta escribiendo la ruta no prueba nada.
  if (!canSee(role, "tablero")) {
    return (
      <div className="mx-auto max-w-lg rounded-xl border border-dashed border-border p-8 text-center">
        <Lock className="mx-auto size-5 text-muted-foreground" />
        <p className="mt-3 text-sm text-foreground">
          Un {ROLE_LABEL[role]} no entra al tablero de producción.
        </p>
        <p className="mt-1 text-xs text-muted-foreground">
          Si crees que deberías verlo, pídele acceso a tu lead o a un admin.
        </p>
      </div>
    );
  }

  if (!(await puedeVerCliente(cliente))) return <ClienteAjeno />;

  // Qué tablero: la rama Producción SIEMPRE ve el suyo, y Diseño el suyo (0119); admin/master
  // eligen con el interruptor Creativo | Producción | Diseño (Pedro, P2); los demás, Creativo.
  const rama = soy?.rama ?? null;
  const conInterruptor = veInterruptorTableros(role);
  const diseno = esDeDiseno({ role, rama }) || (conInterruptor && vista === "diseno");
  const produccion = !diseno && (esDeProduccion({ role, rama }) || (conInterruptor && vista === "produccion"));

  if (diseno) {
    const datos = hasSupabase() ? await cargarTableroDiseno(cliente, { role, rama, memberId: soy?.id ?? null, soloLectura }) : null;
    return (
      <div>
        <Encabezado cliente={cliente} titulo="Diseño" interruptor={conInterruptor} activo="diseno">
          {datos === null ? "Base de datos no configurada" : `${datos.tareas.length} tarea${datos.tareas.length === 1 ? "" : "s"}`}
        </Encabezado>
        {datos !== null && datos.tareas.length === 0 ? (
          <EmptyState
            icon={LayoutGrid}
            titulo={datos.manda ? "Todavía no hay ideas" : "Todavía no tienes tarjetas"}
            descripcion={
              datos.manda
                ? "Aquí llegan las ideas de este cliente. Las Greenlit (y las de Producción enviadas a diseño) pasan a Ideas/Content Greenlit."
                : "Cuando tu Lead de Diseño te asigne una tarjeta, aparece aquí."
            }
          />
        ) : datos ? (
          <TableroDiseno cliente={cliente} datos={datos} soyId={soy?.id ?? null} />
        ) : null}
      </div>
    );
  }

  if (produccion) {
    const datos = hasSupabase() ? await cargarTableroProduccion(cliente, { role, rama, memberId: soy?.id ?? null, soloLectura }) : null;
    return (
      <div>
        <Encabezado cliente={cliente} titulo="Producción" interruptor={conInterruptor} activo="produccion">
          {datos === null ? "Base de datos no configurada" : `${datos.tareas.length} tarea${datos.tareas.length === 1 ? "" : "s"} Real`}
        </Encabezado>
        {datos !== null && datos.tareas.length === 0 ? (
          <EmptyState
            icon={LayoutGrid}
            titulo={datos.manda ? "Todavía no hay ideas Real" : "Todavía no tienes tarjetas"}
            descripcion={
              datos.manda
                ? "Aquí llegan las ideas Real de este cliente. Las Greenlit se convierten en plan de rodaje."
                : "Cuando tu Lead de Producción te asigne una tarjeta, aparece aquí."
            }
          />
        ) : datos ? (
          <TableroProduccion cliente={cliente} datos={datos} soyId={soy?.id ?? null} />
        ) : null}
      </div>
    );
  }

  const [data, esDidi] = await Promise.all([
    loadBoard(cliente, role, soy),
    hasSupabase() ? esDidiPorSlug(supabaseAdmin(), cliente) : Promise.resolve(true),
  ]);
  const totalFiles = (data?.tasks ?? []).reduce((n, t) => n + t.file_count, 0);

  return (
    <div>
      <Encabezado cliente={cliente} titulo="Creativo" interruptor={conInterruptor} activo="creativo">
        {data === null
          ? "Base de datos no configurada"
          : `${data.tasks.length} tarea${data.tasks.length === 1 ? "" : "s"} · ${totalFiles} archivos`}
      </Encabezado>

      {data !== null && data.tasks.length === 0 ? (
        <EmptyState
          icon={LayoutGrid}
          titulo="Todavía no hay tareas"
          descripcion={canSee(role, "sync") ? "Trae un proyecto del Google Sheet para empezar a producir." : "Aquí salen las tareas en cuanto el equipo las cree."}
        >
          {canSee(role, "sync") && (
            <Button asChild variant="outline">
              <Link href={`/${cliente}/sync`}>
                <RefreshCw className="size-4" /> Sincronizar
              </Link>
            </Button>
          )}
        </EmptyState>
      ) : (
        <Board
          // Otro paquete desde el buscador = otro filtro de entrada: se vuelve a montar.
          key={paquete ?? "todos"}
          paqueteInicial={paquete ?? null}
          cliente={cliente}
          tasks={data?.tasks ?? []}
          members={data?.members ?? []}
          briefs={data?.briefs ?? []}
          role={role}
          soyId={soy?.id ?? null}
          marcaColor={data?.marcaColor ?? null}
          revisorOpciones={data?.revisorOpciones ?? []}
          soloLectura={soloLectura || role === "pm"}
          esDidi={esDidi}
        />
      )}
    </div>
  );
}

function Encabezado({
  cliente,
  titulo,
  interruptor,
  activo,
  children,
}: {
  cliente: string;
  titulo: string;
  interruptor: boolean;
  activo: "creativo" | "produccion" | "diseno";
  children: React.ReactNode;
}) {
  const opcion = (id: "creativo" | "produccion" | "diseno", label: string) => (
    <Link
      href={`/${cliente}/tablero${id === "creativo" ? "" : `?vista=${id}`}`}
      aria-current={activo === id ? "page" : undefined}
      className={`rounded-md px-3 py-1 text-xs font-semibold transition-colors ${
        activo === id ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
      }`}
    >
      {label}
    </Link>
  );
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-primary">{cliente} · Tablero</p>
        <h1 className="mt-1 text-2xl font-semibold text-foreground">{titulo}</h1>
      </div>
      <div className="flex items-center gap-3">
        {interruptor && (
          <nav aria-label="Elegir tablero" className="flex rounded-lg bg-secondary p-0.5">
            {opcion("creativo", "Creativo")}
            {opcion("produccion", "Producción")}
            {opcion("diseno", "Diseño")}
          </nav>
        )}
        <p className="text-xs text-muted-foreground">{children}</p>
      </div>
    </div>
  );
}
