"use client";

import { useRef, useState, useTransition } from "react";
import Link from "@/components/ui/link-intencion";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Pill, type PillStatus } from "@/components/ui/pill";
import { CampoDrive, CampoLinkBrief } from "@/components/paquetes/campo-drive";
import { CalendarDays, ChevronDown, Files, Layers, Package, Sparkles, Trash2 } from "lucide-react";

import { contentType } from "@/lib/iconos";
import { desgloseDeBundle, gruposPorPaquete, type Bundle, type BundleTask, type PaqueteEquipo } from "@/lib/bundle";
import { STATUS_LABEL, STATUS_TOKEN } from "@/lib/brand";
import { notaEntrega, type TonoEntrega } from "@/lib/paquetes";
import { asignarRevisorPaquete, eliminarBrief, ponerFechaPaquete } from "@/app/(app)/[cliente]/briefs/actions";
import { RevisorClientePill } from "@/components/revisor-cliente-pill";
import { notaOtroRevisor, textoRevisorPaquete, type PersonaCliente } from "@/lib/revisor-cliente";
import { tieneFechasClave, type Flujo } from "@/lib/fechas-clave";
import { FechasClaveDialog } from "@/components/briefs/fechas-clave-dialog";
import { FechaClaveChip } from "@/components/fecha-clave-chip";

/** Color del texto de la fecha según cómo va el paquete. Tarde = rojo, sólo lo ve el equipo. */
const TONO_COLOR: Record<TonoEntrega, string> = {
  antes: "color-mix(in srgb, #00e676 60%, var(--foreground))",
  a_tiempo: "var(--foreground)",
  tarde: "var(--status-corrections)",
  pendiente: "var(--muted-foreground)",
};

/**
 * Un paquete dentro del card de su brief: nombre, sus ideas y sus piezas por tipo, y su fecha.
 * Admin/master y el PM del cliente ponen o cambian la fecha aquí mismo; los demás la ven.
 */
// El padre le pone `key` con la fecha guardada: si cambia (otra persona, o tras guardar), el
// campo arranca de nuevo con el valor real en vez de quedarse con uno viejo.
function PaqueteFila({
  p,
  cliente,
  puedeEditar,
  puedeFecha,
  tareas,
  esDidi,
  revisores,
  flujos,
}: {
  p: PaqueteEquipo;
  cliente: string;
  /** admin/master: la carpeta de Drive y el revisor. */
  puedeEditar: boolean;
  /** admin/master y el PM de este cliente (F1): las fechas. */
  puedeFecha: boolean;
  esDidi: boolean;
  /** Los flujos del cliente (DiDi: Real y Normal): las columnas del pop up de fechas clave. */
  flujos: Flujo[];
  /** Usuarios activos del portal de este cliente (las opciones del revisor, 0117). */
  revisores: PersonaCliente[];
  /** Las tareas de ESTE card que son de este paquete (el resto del paquete puede vivir en el card Real/Normal hermano). */
  tareas: TareaConLugar[];
}) {
  const router = useRouter();
  const [abierto, setAbierto] = useState(false);
  const [verFechas, setVerFechas] = useState(false);
  const [fecha, setFecha] = useState(p.fechaEntrega ?? "");
  // Con Entrega en Hub (0118), la fecha del paquete la pone el pop up: la caja sólo la enseña.
  const fechaFija = !!p.hubClave;
  // La más cercana entre las siguientes de cada flujo (empate: la que va antes en el flujo).
  const cercana = [...p.proximas].sort((a, b) => a.f.fecha.localeCompare(b.f.fecha))[0] ?? null;
  const [guardando, startGuardar] = useTransition();
  const nota = notaEntrega({ entregadoEl: p.entregadoEl, diasAntes: p.diasAntes }, p.fechaEntrega, "equipo");
  // Un revisor dado de baja o de otra empresa no está entre los usuarios activos: cuenta como «sin revisor».
  const revisor = revisores.find((r) => r.id === p.revisorId) ?? null;
  const puedeRevisor = puedeEditar; // admin y master, en cualquier estado (Pedro 2026-12-11)
  const guardarRevisor = async (id: string | null) => {
    const r = await asignarRevisorPaquete(cliente, p.id, id);
    if (!r.ok) return r;
    return { ok: true as const, aviso: textoRevisorPaquete(revisores.find((x) => x.id === id)?.name ?? null, r.tareas) };
  };

  // Se guarda al SALIR del campo (o con Enter), no en cada cambio: mientras se teclea el año,
  // el navegador va mandando 0002, 0020, 0202… y cada uno se guardaba.
  const guardar = (nueva: string) => {
    if (nueva === (p.fechaEntrega ?? "")) return;
    startGuardar(async () => {
      const r = await ponerFechaPaquete(cliente, p.id, nueva || null);
      if (!r.ok) {
        setFecha(p.fechaEntrega ?? "");
        toast.error(r.error);
        return;
      }
      toast.success(nueva ? "Fecha del paquete guardada." : "Fecha del paquete quitada.");
      router.refresh();
    });
  };

  return (
    <li className="py-1.5">
    <div className="flex items-start gap-2">
      <Package className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" aria-hidden />
      <div className="min-w-0 flex-1">
        <p className="truncate text-xs font-medium text-foreground" title={p.nombre}>{p.nombre}</p>
        <p className="text-[11px] text-muted-foreground">{p.lineaIdeas}</p>
        <p className="text-[11px] text-muted-foreground">{p.lineaPiezas}</p>
        {nota && (p.entregadoEl || !puedeFecha) && (
          <p className="text-[11px] font-medium" style={{ color: TONO_COLOR[nota.tono] }}>{nota.texto}</p>
        )}
        {/* La carpeta de Drive: admin/master la pega en cualquier momento (Pedro 2026-11-19).
            Los demás sólo la ven si ya hay link o el paquete está Greenlit («pendiente»). */}
        {(puedeEditar || p.driveUrl || p.entregadoEl) && (
          <CampoDrive key={p.driveUrl ?? ""} cliente={cliente} paqueteId={p.id} nombre={p.nombre} driveUrl={p.driveUrl} puedeEditar={puedeEditar} />
        )}
        <BotonTareas n={tareas.length} abierto={abierto} onClick={() => setAbierto((v) => !v)} />
        {verFechas && (
          <FechasClaveDialog
            open
            onOpenChange={setVerFechas}
            cliente={cliente}
            destino={{ paqueteId: p.id }}
            titulo="Fechas clave del paquete"
            subtitulo={puedeFecha ? `Sólo para ${p.nombre}. Las tareas de cada flujo usan sus fechas.` : p.nombre}
            flujos={flujos}
            porPaquete={[p.fechasClave]}
            editable={puedeFecha}
          />
        )}
      </div>
      {(puedeFecha || revisor) && (
        <div className="flex shrink-0 flex-col items-end gap-0.5">
          {puedeFecha && (
          <>
          <label className="flex items-center gap-1 text-[11px] text-muted-foreground">
            Fecha
            <input
              type="date"
              min="2020-01-01"
              max="2100-12-31"
              value={fecha}
              readOnly={fechaFija}
              onChange={(e) => setFecha(e.target.value)}
              onBlur={() => !fechaFija && guardar(fecha)}
              onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }}
              aria-label={fechaFija ? `Fecha de entrega de ${p.nombre} (su Entrega en Hub; se cambia en Ver fechas clave)` : `Fecha de entrega de ${p.nombre}`}
              title={fechaFija ? "Es la Entrega en Hub. Se cambia en «Ver fechas clave»." : undefined}
              tabIndex={fechaFija ? -1 : undefined}
              className={`h-7 rounded-md border border-border px-1.5 text-[11px] text-foreground ${fechaFija ? "cursor-not-allowed bg-secondary/50" : "bg-background"}`}
            />
          </label>
          {fechaFija ? (
            <span className="text-[11px] text-muted-foreground">Entrega en Hub</span>
          ) : guardando ? (
            <span className="text-[11px] text-muted-foreground">Guardando…</span>
          ) : (
            p.fechaEntrega && (
              <button
                type="button"
                onClick={() => { setFecha(""); guardar(""); }}
                className="text-[11px] text-muted-foreground underline-offset-2 hover:text-foreground hover:underline"
              >
                Quitar fecha
              </button>
            )
          )}
          </>
          )}
          {/* Revisor del cliente del paquete (0117): lo pone en todas sus tareas. Sin usuarios en
              el portal no hay a quién elegir: se ve apagado en vez de invitar a un selector vacío. */}
          {(revisor || puedeRevisor) && (
            <div className="mt-1 flex max-w-44 justify-end">
              <RevisorClientePill
                ideaId={p.id}
                revisor={revisor}
                opciones={revisores}
                editable={puedeRevisor && revisores.length > 0}
                guardar={guardarRevisor}
                reaplicar={p.tareasOtroRevisor > 0}
                textoVacio="Asignar revisor"
                etiqueta="Revisor del paquete"
                className="min-h-7"
              />
            </div>
          )}
          {puedeRevisor && !revisor && revisores.length === 0 && (
            <span className="max-w-44 text-right text-[10px] text-muted-foreground">Este cliente no tiene usuarios en el portal</span>
          )}
          {notaOtroRevisor(!!revisor, p.tareasOtroRevisor) && (
            <span className="max-w-44 text-right text-[10px] text-muted-foreground">
              {notaOtroRevisor(!!revisor, p.tareasOtroRevisor)}
              {puedeRevisor && revisor && " · elige al revisor otra vez para ponerlo en todas"}
            </span>
          )}
        </div>
      )}
    </div>
    {/* Fechas clave (0118): una sola línea a todo lo ancho, el botón que abre todas y, al lado,
        sólo la más cercana de sus flujos (Pedro 2026-12-11: nada de bloques altos). */}
    {(puedeFecha || tieneFechasClave(p.fechasClave)) && (
      <div className="ml-5.5 mt-1 flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => setVerFechas(true)}
          className="inline-flex items-center gap-1 rounded-md border border-border bg-card px-2 py-0.5 text-[11px] font-medium text-foreground hover:bg-secondary/60"
        >
          <CalendarDays className="size-3" aria-hidden /> Fechas clave
        </button>
        {cercana && (
          // Sin el día (cabe junto al botón); el día sale al pasar el mouse y en el pop up.
          <FechaClaveChip
            f={cercana.f}
            prefijo={cercana.divisionId ? flujos.find((x) => x.id === cercana.divisionId)?.nombre : undefined}
          />
        )}
      </div>
    )}
    {abierto && <ListaTareas tareas={tareas} cliente={cliente} esDidi={esDidi} />}
    </li>
  );
}

/** Una tarea con su lugar n/N dentro del card (en el orden en que se ven, por paquete). */
type TareaConLugar = { t: BundleTask; n: number; total: number; pestana?: "Real" | "Normal" };

/** "Ver 3 tareas ▾": abre las tareas de un paquete (o de "Sin paquete") debajo de su fila. */
function BotonTareas({ n, abierto, onClick }: { n: number; abierto: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-expanded={abierto}
      className="mt-0.5 flex items-center gap-0.5 text-[11px] font-medium text-muted-foreground hover:text-foreground"
    >
      {abierto ? "Ocultar tareas" : `Ver ${n} ${n === 1 ? "tarea" : "tareas"}`}
      <ChevronDown className={`size-3.5 transition-transform ${abierto ? "rotate-180" : ""}`} />
    </button>
  );
}

function ListaTareas({ tareas, cliente, sangria = true, esDidi }: { tareas: TareaConLugar[]; cliente: string; sangria?: boolean; esDidi: boolean }) {
  return (
    <ul className={`mt-1 overflow-hidden rounded-md border border-border/60 ${sangria ? "ml-5" : ""}`}>
      {tareas.map(({ t, n, total, pestana }) => {
        // Imagen o video en vez del código A1 (Pedro 2026-11-12); el código queda en el tooltip.
        const tipo = contentType(t.tipo_asset, esDidi);
        const IconoTipo = tipo.icon;
        return (
        <li key={t.id} className="border-t border-border/40 first:border-t-0">
          <Link
            href={`/${cliente}/tareas/${t.id}`}
            className="flex items-center gap-2.5 px-3 py-2 text-xs hover:bg-secondary/40"
          >
            <span className="w-8 shrink-0 font-mono text-[11px] text-muted-foreground">
              {n}/{total}
            </span>
            <span
              className="grid size-6 shrink-0 place-items-center rounded bg-secondary text-secondary-foreground"
              title={t.code ? `${tipo.label} · ${t.code}` : tipo.label}
            >
              <IconoTipo className="size-3.5" aria-hidden />
              <span className="sr-only">{tipo.label}</span>
            </span>
            {/* En un card con Real y Normal, los códigos se repiten (A1 en cada pestaña). */}
            {pestana && (
              <span className="shrink-0 text-[11px] font-medium text-muted-foreground">{pestana}</span>
            )}
            <span className="min-w-0 truncate font-mono font-medium text-foreground">
              {t.naming_base ?? "Sin naming"}
            </span>
            <Pill status={STATUS_TOKEN[t.status] as PillStatus} className="ml-auto shrink-0 text-[9px] uppercase">
              {STATUS_LABEL[t.status]}
            </Pill>
            <span className="flex shrink-0 items-center gap-1 text-[11px] text-muted-foreground">
              <Files className="size-3" /> {t.file_count}
            </span>
          </Link>
        </li>
        );
      })}
    </ul>
  );
}

/** Las tareas sin paquete de un brief que sí tiene paquetes: su propia fila, al final. */
function SinPaqueteFila({ tareas, cliente, esDidi }: { tareas: TareaConLugar[]; cliente: string; esDidi: boolean }) {
  const [abierto, setAbierto] = useState(false);
  return (
    <li className="py-1.5">
      <div className="flex items-start gap-2">
        <Package className="mt-0.5 size-3.5 shrink-0 text-muted-foreground/50" aria-hidden />
        <div className="min-w-0 flex-1">
          <p className="text-xs font-medium text-muted-foreground">Sin paquete</p>
          <BotonTareas n={tareas.length} abierto={abierto} onClick={() => setAbierto((v) => !v)} />
        </div>
      </div>
      {abierto && <ListaTareas tareas={tareas} cliente={cliente} esDidi={esDidi} />}
    </li>
  );
}

/**
 * El card de un bundle (wireframe "Brief View"): el brief con cuántas tareas
 * trae adentro. Clic en el card → directo al workspace de la PRIMERA tarea;
 * el chevron despliega la lista por si quieres entrar a una en específico.
 *
 * Para el especialista el conteo ya viene filtrado (sólo sus tareas) — el
 * filtro vive en lib/bundle.ts, no aquí.
 */
export function BundleCard({
  bundle,
  cliente,
  puedeBorrar = false,
  puedeEditar = false,
  puedeFecha = false,
  esDidi = true,
  revisores = [],
  flujos = [{ id: null, nombre: "", dosHandovers: false }],
}: {
  bundle: Bundle;
  cliente: string;
  /** Los flujos del cliente (DiDi: Real y Normal): las columnas del pop up de fechas clave. */
  flujos?: Flujo[];
  /** Usuarios activos del portal de este cliente: las opciones del revisor de cada paquete. */
  revisores?: PersonaCliente[];
  /** Fuera de DiDi el tipo dice «Video», no «Video animado» (contentType). */
  esDidi?: boolean;
  /** master/admin: puede borrar el brief entero (con todas sus tareas). */
  puedeBorrar?: boolean;
  /** master/admin: link del brief, carpeta de Drive y revisor de cada paquete. */
  puedeEditar?: boolean;
  /** master/admin (Pedro 2026-11-12) y el PM de este cliente (F1): fechas de brief y paquetes. */
  puedeFecha?: boolean;
}) {
  const router = useRouter();
  const [abierto, setAbierto] = useState(false);
  const [confirmando, setConfirmando] = useState(false);
  const [fechasBrief, setFechasBrief] = useState(false);
  const [borrando, startBorrar] = useTransition();
  const primera = bundle.tasks[0];
  const conPaquetes = bundle.paquetes.length > 0;
  // n/N en el orden en que se ven (por paquete, y "Sin paquete" al final).
  const mixto = new Set(bundle.tasks.map((t) => t.track)).size > 1;
  let n = 0;
  const grupos = gruposPorPaquete(bundle.tasks, bundle.paquetes).map((g) => ({
    paqueteId: g.paqueteId,
    tareas: g.tasks.map((t) => ({
      t,
      n: ++n,
      total: bundle.tasks.length,
      pestana: mixto ? (t.track === "real" ? ("Real" as const) : ("Normal" as const)) : undefined,
    })),
  }));
  const tareasDe = (id: string | null) => grupos.find((g) => g.paqueteId === id)?.tareas ?? [];
  const sinPaquete = tareasDe(null);

  // Cuántas tareas del brief ya tiene el cliente: lo cuenta el servidor al primer «Sí» (sin borrar
  // nada) y entonces se pide confirmar sabiéndolo (Pedro 2026-12-04, igual que «Borrar tarea»).
  const [conCliente, setConCliente] = useState(0);
  const basuraRef = useRef<HTMLButtonElement>(null);
  const cerrarConfirmacion = () => {
    setConfirmando(false);
    setConCliente(0);
    // La confirmación desaparece: el foco vuelve al bote de basura.
    setTimeout(() => basuraRef.current?.focus(), 0);
  };
  const borrar = () =>
    startBorrar(async () => {
      try {
        // Se manda el número que la persona vio: si hoy son otras, el servidor vuelve a preguntar.
        const r = await eliminarBrief(cliente, bundle.brief_ids, conCliente);
        if (!r.ok) {
          if (r.conCliente) setConCliente(r.conCliente);
          else toast.error(r.error ?? "No se pudo borrar el brief.");
          return;
        }
        if (r.aviso?.fallo) toast.warning(r.aviso.texto, { duration: 15_000 });
        else toast.success(r.aviso?.texto ?? "Brief borrado — con todas sus tareas.");
        cerrarConfirmacion();
        router.refresh();
      } catch {
        toast.error("No hubo conexión. El brief no se borró.");
      }
    });

  return (
    <div className="gl-card-interactive overflow-hidden">
      {/* El card entero abre la primera tarea: el botón va DEBAJO del contenido (capa completa)
          para que el «Link a Brief» pueda vivir junto al nombre sin quedar dentro de un botón. */}
      <div className="relative p-4">
        <button
          type="button"
          onClick={() => primera && router.push(`/${cliente}/tareas/${primera.id}`)}
          className="absolute inset-0 rounded-t-[inherit]"
          aria-label={`Abrir ${bundle.brief_title ?? "brief"} (${bundle.tasks.length} tareas)`}
        />
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="truncate text-sm font-semibold text-foreground">
              {bundle.brief_title ?? bundle.brief_tab ?? "Brief sin título"}
            </h3>
            {/* Cuántas tareas de cada equipo, en todos los cards (Pedro 2026-11-20), junten o no
                Real y Normal. */}
            <p className="mt-0.5 truncate text-[11px] text-muted-foreground">{desgloseDeBundle(bundle.tasks)}</p>
            {/* El Google Sheet del brief (0102): encima de la capa del botón para poder darle clic. */}
            {(puedeEditar || bundle.briefUrl) && (
              <div className="relative z-10 w-fit">
                <CampoLinkBrief
                  key={bundle.briefUrl ?? ""}
                  cliente={cliente}
                  briefIds={bundle.brief_ids}
                  nombre={bundle.brief_title ?? "el brief"}
                  briefUrl={bundle.briefUrl ?? null}
                  puedeEditar={puedeEditar}
                />
              </div>
            )}
            {/* Fechas clave del brief (0118): van a todos sus paquetes. Sin paquetes no hay dónde guardarlas. */}
            {puedeFecha && conPaquetes && (
              <button
                type="button"
                onClick={() => setFechasBrief(true)}
                className="relative z-10 mt-1 flex w-fit items-center gap-1 rounded-md border border-border px-2 py-0.5 text-[11px] font-medium text-foreground hover:bg-secondary/60"
              >
                <CalendarDays className="size-3" aria-hidden />
                {bundle.paquetes.some((p) => tieneFechasClave(p.fechasClave)) ? "Editar fechas" : "Agregar fechas"}
              </button>
            )}
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            {/* Brief GREENLIT: todas sus tareas entregadas. Se queda 7 días en la lista y
                luego vive sólo en Entregas — mismo verde neón que la columna Greenlit del
                tablero, para que se lea como lo mismo. (Pedro 2026-09-01) */}
            {bundle.greenlitAt && (
              <span
                className="flex items-center gap-1 rounded-full px-2 py-1 text-[11px] font-semibold"
                style={{
                  background: "color-mix(in srgb, #00e676 18%, transparent)",
                  color: "color-mix(in srgb, #00e676 72%, #000)",
                }}
                title="Todas sus tareas están entregadas. Vive en Entregas."
              >
                <Sparkles className="size-3" /> Greenlit
              </span>
            )}
            <span className="flex items-center gap-1.5 rounded-full bg-secondary px-2.5 py-1 text-[11px] font-semibold text-secondary-foreground">
              <Layers className="size-3" /> {bundle.tasks.length}
            </span>
          </div>
        </div>

        {/* mini-resumen por estado */}
        <div className="mt-3 flex flex-wrap gap-1.5">
          {resumenEstados(bundle).map(([status, n]) => (
            <Pill
              key={status}
              status={STATUS_TOKEN[status as keyof typeof STATUS_TOKEN] as PillStatus}
              className="text-[10px]"
            >
              {n} {STATUS_LABEL[status as keyof typeof STATUS_LABEL]}
            </Pill>
          ))}
        </div>
      </div>

      {fechasBrief && (
        <FechasClaveDialog
          open
          onOpenChange={setFechasBrief}
          cliente={cliente}
          destino={{ briefIds: bundle.brief_ids }}
          titulo="Fechas clave de brief"
          subtitulo={`Se guardan en ${bundle.paquetes.length === 1 ? "su paquete" : `sus ${bundle.paquetes.length} paquetes`}. Las tareas de cada flujo usan sus fechas.`}
          flujos={flujos}
          porPaquete={bundle.paquetes.map((p) => p.fechasClave)}
          editable
        />
      )}

      {/* Brief › PAQUETE › Tarea (0097): los paquetes del brief con su fecha. */}
      {conPaquetes && (
        <div className="border-t border-border/60 px-4 py-1.5">
          <p className="pt-1 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
            {bundle.paquetes.length === 1 ? "1 paquete" : `${bundle.paquetes.length} paquetes`}
          </p>
          <ul className="divide-y divide-border/40">
            {bundle.paquetes.map((p) => (
              <PaqueteFila key={`${p.id}|${p.fechaEntrega ?? ""}`} p={p} cliente={cliente} puedeEditar={puedeEditar} puedeFecha={puedeFecha} tareas={tareasDe(p.id)} esDidi={esDidi} revisores={revisores} flujos={flujos} />
            ))}
            {sinPaquete.length > 0 && <SinPaqueteFila tareas={sinPaquete} cliente={cliente} esDidi={esDidi} />}
          </ul>
        </div>
      )}

      {/* Con paquetes, las tareas se abren debajo de cada paquete (Pedro 2026-11-12): aquí sólo
          queda "Ver tareas" para un brief sin paquetes, y el bote de basura. */}
      {(!conPaquetes || puedeBorrar) && (
      <div className="flex items-stretch justify-end border-t border-border/60">
        {!conPaquetes && (
        <button
          onClick={() => setAbierto((v) => !v)}
          aria-expanded={abierto}
          className="flex flex-1 items-center justify-center gap-1 py-1.5 text-[11px] text-muted-foreground hover:bg-secondary/40 hover:text-foreground"
        >
          {abierto ? "Ocultar tareas" : "Ver tareas"}
          <ChevronDown className={`size-3.5 transition-transform ${abierto ? "rotate-180" : ""}`} />
        </button>
        )}
        {puedeBorrar &&
          (confirmando ? (
            // `key`: al pasar al aviso del cliente se vuelve a montar y el foco regresa a «No».
            <span
              key={conCliente}
              role="alertdialog"
              aria-label="Borrar brief"
              onKeyDown={(e) => {
                if (e.key !== "Escape" || borrando) return;
                e.stopPropagation();
                cerrarConfirmacion();
              }}
              className="flex flex-wrap items-center gap-1 border-l border-border/60 px-2 py-1 text-[11px] text-muted-foreground"
            >
              {conCliente > 0 ? (
                <span className="basis-full font-medium text-foreground">
                  El cliente ya tiene {conCliente === 1 ? "1 tarea" : `${conCliente} tareas`} de este brief en su portal. ¿Seguro? Desaparecen
                  de su portal y se avisa a los admins por Slack.
                </span>
              ) : (
                "¿Borrar todo?"
              )}
              <button
                type="button"
                onClick={borrar}
                disabled={borrando}
                className="rounded px-1.5 py-0.5 text-[10px] font-bold text-white disabled:opacity-60"
                style={{ background: "color-mix(in srgb, var(--status-corrections) 80%, #000)" }}
              >
                {borrando ? "…" : conCliente > 0 ? "Sí, borrar brief" : "Sí"}
              </button>
              <button
                type="button"
                autoFocus
                onClick={cerrarConfirmacion}
                className="rounded border border-border px-1.5 py-0.5 text-[10px] font-medium text-foreground hover:bg-background"
              >
                No
              </button>
            </span>
          ) : (
            <button
              ref={basuraRef}
              type="button"
              onClick={() => setConfirmando(true)}
              aria-label={bundle.brief_ids.length > 1 ? "Borrar el brief (Real y Normal) y todas sus tareas" : "Borrar brief y todas sus tareas"}
              title={bundle.brief_ids.length > 1 ? "Borrar el brief (Real y Normal) y todas sus tareas" : "Borrar brief y todas sus tareas"}
              className="flex items-center border-l border-border/60 px-3 text-muted-foreground hover:bg-secondary/40 hover:text-status-corrections"
            >
              <Trash2 className="size-3.5" />
            </button>
          ))}
      </div>
      )}

      {abierto && !conPaquetes && (
        <div className="border-t border-border/60 px-4 py-2">
          <ListaTareas tareas={tareasDe(null)} cliente={cliente} sangria={false} esDidi={esDidi} />
        </div>
      )}
    </div>
  );
}

function resumenEstados(bundle: Bundle): [string, number][] {
  const conteo = new Map<string, number>();
  for (const t of bundle.tasks) conteo.set(t.status, (conteo.get(t.status) ?? 0) + 1);
  return [...conteo.entries()];
}
