import Link from "@/components/ui/link-intencion";
import { UserRound, Lock } from "lucide-react";
import { supabaseAdmin, hasSupabase } from "@/lib/supabase-admin";
import { getSoy } from "@/lib/soy";
import { getViewAs } from "@/lib/view-as";
import { ideasConCambiosDelCliente, ideasEnRondaDelCliente, ideasConRespuestaDelCliente } from "@/lib/cambios-pendientes";
import { ROLE_LABEL, canSee } from "@/lib/roles";
import { STATUS_LABEL, STATUS_TOKEN, type AssetStatus } from "@/lib/brand";
import { MyTasks, type MyTask } from "@/components/board/my-tasks";
import { paquetesDeTareas } from "@/lib/paquetes-data";
import { etiquetaBrief } from "@/lib/paquetes";
import { gruposMiTrabajo } from "@/lib/mi-trabajo-grupos";
import { misTarjetasProduccion, type MiTarjetaProduccion } from "@/lib/tablero-produccion-data";
import { COLUMNAS_PRODUCCION, esDeProduccion } from "@/lib/produccion";
import { COLUMNAS_DISENO, esDeDiseno } from "@/lib/diseno";
import { misTarjetasDiseno, type MiTarjetaDiseno } from "@/lib/tablero-diseno-data";
import { equipoPorArea } from "@/lib/equipo-por-area-data";
import { EquipoPorArea } from "@/components/ui/equipo-por-area";
import { ClienteMarca, ClienteTabs, franjaCliente } from "@/components/ui/cliente-marca";
import { identidadesClientes } from "@/lib/identidad-cliente-db";
import { clientesDe, clienteElegido, type IdentidadCliente } from "@/lib/identidad-cliente";

export const dynamic = "force-dynamic";

/**
 * Correcciones PRIMERO. Es el punto del flujo: una tarea devuelta no puede
 * quedar enterrada bajo el trabajo nuevo, o se pierde.
 */
const ORDEN: AssetStatus[] = ["in_corrections", "in_progress", "todo", "under_review", "pre_approved"];

export default async function MiTrabajoPage({
  searchParams,
}: {
  searchParams: Promise<{ cliente?: string }>;
}) {
  const [soy, role, sp] = await Promise.all([getSoy(), getViewAs(), searchParams]);

  if (!canSee(role, "mi-trabajo")) {
    return (
      <div className="mx-auto max-w-lg rounded-xl border border-dashed border-border p-8 text-center">
        <Lock className="mx-auto size-5 text-muted-foreground" />
        <p className="mt-3 text-sm text-foreground">
          Un {ROLE_LABEL[role]} no tiene tareas asignadas aquí.
        </p>
      </div>
    );
  }

  if (!soy) {
    return (
      <div className="mx-auto max-w-lg rounded-xl border border-dashed border-border p-8 text-center">
        <UserRound className="mx-auto size-5 text-muted-foreground" />
        <p className="mt-3 text-sm text-foreground">Inicia sesión</p>
        <p className="mt-1 text-xs text-muted-foreground">
          Entra con tu cuenta de Rünna para ver las tareas asignadas a ti.
        </p>
      </div>
    );
  }

  let tasks: MyTask[] = [];
  let produccion: MiTarjetaProduccion[] = [];
  let diseno: MiTarjetaDiseno[] = [];
  let clientes: IdentidadCliente[] = [];
  let elegido: string | null = null;
  let identidades = new Map<string, IdentidadCliente>();
  if (hasSupabase()) {
    const db = supabaseAdmin();
    // Lo que el Lead de Producción le asignó (0104): vive aparte, sin los botones de Creativo.
    // Y lo que el Lead de Diseño le asignó (0119), igual: aparte.
    [produccion, diseno] = await Promise.all([misTarjetasProduccion(soy.id), misTarjetasDiseno(soy.id)]);
    const { data } = await db
      .from("board_tasks")
      .select("*")
      .contains("member_ids", [soy.id])
      .limit(300)
      .returns<MyTask[]>();
    tasks = data ?? [];

    // Cambios del CLIENTE son cancha del LEAD: para un especialista (creative), una
    // tarea en in_corrections con cambios del cliente sin resolver NO es suya hasta que
    // se la reasignen — fuera de su lista. El lead SÍ la ve (se marca "Cambios del cliente").
    const enCorr = tasks.filter((t) => t.status === "in_corrections").map((t) => t.id);
    // "El cliente respondió": la conversación con el cliente es del LEAD (a él le llega el
    // aviso), así que el especialista no ve la pastilla.
    const [conCambios, rondaCliente, respondio] = await Promise.all([
      ideasConCambiosDelCliente(db, enCorr),
      ideasEnRondaDelCliente(db, enCorr),
      role === "creative" ? Promise.resolve(new Set<string>()) : ideasConRespuestaDelCliente(db, enCorr),
    ]);
    if (conCambios.size || rondaCliente.size || respondio.size) {
      tasks = tasks
        .map((t) => ({
          ...t,
          clientChangesPending: conCambios.has(t.id),
          cambiosDelCliente: rondaCliente.has(t.id),
          clienteRespondio: respondio.has(t.id),
        }))
        .filter((t) => !(role === "creative" && t.clientChangesPending));
    }

    // Paquete y pestaña de cada tarea (fase 2): "LT AfterBF" como grupo y "Brief 30/10 · Real"
    // en la fila (antes decía el nombre de la pestaña, igual para Real y Normal).
    const briefIds = [...new Set(tasks.map((t) => t.brief_id))];
    const [paqDe, { data: fechas }, equipoDe, ids] = await Promise.all([
      paquetesDeTareas(tasks.map((t) => t.id)),
      briefIds.length
        ? db.from("briefs").select("id, brief_date, brief_name, code").in("id", briefIds)
            .returns<{ id: string; brief_date: string | null; brief_name: string | null; code: string | null }[]>()
        : Promise.resolve({ data: [] as { id: string; brief_date: string | null; brief_name: string | null; code: string | null }[] }),
      // Todos los de cada tarea, por área (Pedro 2026-12-09): también en Mi trabajo.
      equipoPorArea([...tasks.map((t) => t.id), ...produccion.map((t) => t.id), ...diseno.map((t) => t.id)]),
      identidadesClientes(db),
    ]);
    identidades = ids;
    const briefDe = new Map((fechas ?? []).map((b) => [b.id, b]));
    produccion = produccion.map((t) => ({ ...t, equipo: equipoDe.get(t.id) ?? [] }));
    diseno = diseno.map((t) => ({ ...t, equipo: equipoDe.get(t.id) ?? [] }));
    tasks = tasks.map((t) => {
      const b = briefDe.get(t.brief_id);
      return {
        ...t,
        equipo: equipoDe.get(t.id) ?? [],
        paquete: paqDe.get(t.id) ?? null,
        briefLabel: b ? etiquetaBrief({ ...b, track: t.track }) : t.brief_tab,
        briefDeGrupo: b ? etiquetaBrief(b) : null,
        cliente: t.client_slug ? identidades.get(t.client_slug) ?? null : null,
      };
    });

    // Pestañas por cliente (Pedro 2026-12-10): sólo si lo asignado viene de 2 o más clientes.
    clientes = clientesDe([...tasks, ...produccion, ...diseno], (t) => t.client_slug, identidades);
    elegido = clienteElegido(sp.cliente, clientes);
    if (elegido) {
      tasks = tasks.filter((t) => t.client_slug === elegido);
      produccion = produccion.filter((t) => t.client_slug === elegido);
      diseno = diseno.filter((t) => t.client_slug === elegido);
    }
  }

  const grupos = ORDEN.map((status) => ({
    status,
    // Lo que el cliente acaba de contestar va ARRIBA de su grupo (orden estable para el resto).
    items: tasks
      .filter((t) => t.status === status)
      .sort((a, b) => Number(!!b.clienteRespondio) - Number(!!a.clienteRespondio)),
  })).filter((g) => g.items.length > 0);

  // En revisión y Pre-aprobados esperan al lead: no son pendientes de quien la trabaja.
  const pendientes = tasks.filter((t) => t.status !== "under_review" && t.status !== "pre_approved").length;

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-primary">
            <span className="size-2 rounded-full" style={{ backgroundColor: soy.color }} />
            {soy.name}
            {/* Producción no trabaja por Real/Normal: su etiqueta es la rama. */}
            {esDeProduccion({ role, rama: soy.rama }) ? " · Producción" : esDeDiseno({ role, rama: soy.rama }) ? " · Diseño" : soy.track ? ` · ${soy.track}` : ""}
          </p>
          <h1 className="mt-1 text-2xl font-semibold text-foreground">Mi trabajo</h1>
        </div>
        <p className="text-xs text-muted-foreground">
          {tasks.length === 0 && produccion.length === 0 && diseno.length === 0
            ? "Sin tareas asignadas"
            : tasks.length === 0
              ? [produccion.length ? `${produccion.length} en Producción` : "", diseno.length ? `${diseno.length} en Diseño` : ""].filter(Boolean).join(" · ")
              : `${pendientes} pendiente${pendientes === 1 ? "" : "s"} de ${tasks.length}`}
        </p>
      </div>

      <ClienteTabs clientes={clientes} elegido={elegido} hrefDe={(c) => (c ? `/mi-trabajo?cliente=${c}` : "/mi-trabajo")} />

      {produccion.length > 0 && <SeccionProduccion tarjetas={produccion} identidades={identidades} />}
      {diseno.length > 0 && <SeccionDiseno tarjetas={diseno} identidades={identidades} />}

      {tasks.length === 0 && (produccion.length > 0 || diseno.length > 0) ? null : tasks.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border p-10 text-center">
          <p className="text-sm text-muted-foreground">
            No tienes tareas asignadas ahora mismo.
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Aparecen aquí en cuanto alguien te asigne una en el tablero.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {grupos.map(({ status, items }) => (
            <section key={status}>
              <h3
                className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide"
                style={{ color: `var(--status-${STATUS_TOKEN[status]})` }}
              >
                <span
                  className="size-2 rounded-full"
                  style={{ backgroundColor: `var(--status-${STATUS_TOKEN[status]})` }}
                />
                {status === "in_corrections" ? "Cambios pedidos" : STATUS_LABEL[status]}
                <span className="text-muted-foreground">({items.length})</span>
              </h3>
              {/* Dentro del estado, por paquete (fase 2). Con un solo grupo «Sin paquete»
                  no hace falta título. */}
              <div className="space-y-3">
                {gruposMiTrabajo(items).map((g, _i, todos) => (
                  <div key={g.llave}>
                    {(g.nombre || todos.length > 1) && (
                      <p className="mb-1.5 flex items-baseline gap-1.5 text-[11px] font-semibold text-foreground">
                        {g.nombre ?? "Sin paquete"}
                        {g.brief && <span className="font-normal text-muted-foreground">· {g.brief}</span>}
                      </p>
                    )}
                    {/* La llave incluye la pestaña: MyTasks guarda sus filas en estado y, sin esto,
                        al cambiar de cliente se quedaban las del filtro anterior. */}
                    <MyTasks key={`${elegido ?? "todos"}:${status}:${g.llave}`} tasks={g.tareas} soyId={soy.id} role={role} />
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}

      {/* Un especialista no ve /clientes: el enlace lo mandaba a una tarjeta de "no entra". */}
      {canSee(role, "clientes") && (
        <p className="mt-8 text-xs text-muted-foreground">
          ¿Buscas el panorama completo?{" "}
          <Link href="/clientes" className="underline underline-offset-2">
            Ir a los tableros
          </Link>
        </p>
      )}
    </div>
  );
}

const ETIQUETA_COLUMNA = new Map(COLUMNAS_PRODUCCION.map((c) => [c.id, c]));

function SeccionProduccion({ tarjetas, identidades }: { tarjetas: MiTarjetaProduccion[]; identidades: Map<string, IdentidadCliente> }) {
  return (
    <section className="mb-6">
      <h3 className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-[#7c5cc4]">
        <span className="size-2 rounded-full bg-[#7c5cc4]" />
        Producción <span className="text-muted-foreground">({tarjetas.length})</span>
      </h3>
      <ul className="space-y-2">
        {tarjetas.map((t) => {
          const col = ETIQUETA_COLUMNA.get(t.columna);
          const cliente = t.client_slug ? identidades.get(t.client_slug) : undefined;
          return (
            <li key={t.id}>
              <Link
                href={t.client_slug ? `/${t.client_slug}/tablero?vista=produccion` : "/mi-trabajo"}
                style={franjaCliente(cliente)}
                className="flex items-center justify-between gap-3 rounded-lg border border-border bg-card px-3 py-2 hover:bg-secondary/40"
              >
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium text-foreground">{t.naming_base ?? "Sin nombre"}</span>
                  <span className="flex flex-wrap items-center gap-x-1 text-[11px] text-muted-foreground">
                    {cliente ? <ClienteMarca cliente={cliente} /> : (t.client_slug ?? "")}
                    {t.filmacion_fecha ? ` · Filmación ${t.filmacion_fecha}${t.filmacion_hora ? ` ${t.filmacion_hora}` : ""}` : ""}
                  </span>
                  {t.equipo && t.equipo.length > 0 && <EquipoPorArea grupos={t.equipo} vacio={null} className="mt-1" />}
                </span>
                {col && (
                  <span className="shrink-0 rounded px-1.5 py-0.5 text-[10px] font-semibold" style={{ color: col.accent, background: `color-mix(in srgb, ${col.accent} 12%, transparent)` }}>
                    {col.label}
                  </span>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

const ETIQUETA_DISENO = new Map(COLUMNAS_DISENO.map((c) => [c.id, c]));

/** Lo que el Lead de Diseño le asignó (0119): abre el Tablero de Diseño. */
function SeccionDiseno({ tarjetas, identidades }: { tarjetas: MiTarjetaDiseno[]; identidades: Map<string, IdentidadCliente> }) {
  return (
    <section className="mb-6">
      <h3 className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-[#de5a5f]">
        <span className="size-2 rounded-full bg-[#de5a5f]" />
        Diseño <span className="text-muted-foreground">({tarjetas.length})</span>
      </h3>
      <ul className="space-y-2">
        {tarjetas.map((t) => {
          const col = ETIQUETA_DISENO.get(t.columna);
          const cliente = t.client_slug ? identidades.get(t.client_slug) : undefined;
          return (
            <li key={t.id}>
              <Link
                href={t.client_slug ? `/${t.client_slug}/tablero?vista=diseno` : "/mi-trabajo"}
                style={franjaCliente(cliente)}
                className="flex items-center justify-between gap-3 rounded-lg border border-border bg-card px-3 py-2 hover:bg-secondary/40"
              >
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium text-foreground">{t.naming_base ?? "Sin nombre"}</span>
                  <span className="flex flex-wrap items-center gap-x-1 text-[11px] text-muted-foreground">
                    {cliente ? <ClienteMarca cliente={cliente} /> : (t.client_slug ?? "")}
                  </span>
                  {t.equipo && t.equipo.length > 0 && <EquipoPorArea grupos={t.equipo} vacio={null} className="mt-1" />}
                </span>
                {col && (
                  <span className="shrink-0 rounded px-1.5 py-0.5 text-[10px] font-semibold" style={{ color: col.accent, background: `color-mix(in srgb, ${col.accent} 12%, transparent)` }}>
                    {col.label}
                  </span>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
