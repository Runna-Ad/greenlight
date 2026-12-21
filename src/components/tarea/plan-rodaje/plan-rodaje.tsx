"use client";

import { useEffect, useId, useRef, useState, useTransition, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { AlertTriangle, ArrowDown, ArrowUp, Bold, Check, Clapperboard, Copy, FileDown, Highlighter, Info, MessageSquarePlus, Pencil, Plus, RefreshCw, Trash2, type LucideIcon } from "lucide-react";
import { toast } from "sonner";

import { borrarPlan, copiaDelGuion, decidirDialogos, empezarPlan, guardarPlan, revisarDialogos } from "@/app/(app)/[cliente]/tareas/[id]/plan-actions";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { Canal } from "@/lib/iconos";
import type { DatosPlan } from "@/lib/plan-rodaje-data";
import { MAX_BLOQUES, NOMENCLATURA, agregarBloque, devolverBloque, moverBloque, quitarBloque, type Bloque, type Decision, type Diferencia, type PlanEditable, type PlanGuardado } from "@/lib/plan-rodaje";
import { useWorkspaceView } from "../workspace-provider";
import { CabeceraPlan } from "./cabecera-plan";
import { RevisionDialogos } from "./revision-dialogos";
import { TextoMarcado, type TextoMarcadoRef } from "./texto-marcado";
import { ATAJO_NEGRITA, BotonesMarca, atajoNegrita, useFocoDentro } from "@/components/ui/botones-marca";

type Props = {
  ideaId: string;
  datos: DatosPlan;
  canales: Canal[];
  duracion: string;
  nombreArchivo: string;
  hero: ReactNode;
  referencia: ReactNode;
};

/** El modo «Plan de Rodaje» de una tarea (0105). Sin plan todavía: ofrece empezarlo. */
export function PlanRodaje(props: Props) {
  if (!props.datos.plan) return <SinPlan ideaId={props.ideaId} aprobada={props.datos.aprobada} soloLectura={props.datos.soloLectura} />;
  return <Editor {...props} plan={props.datos.plan} />;
}

function SinPlan({ ideaId, aprobada, soloLectura }: { ideaId: string; aprobada: boolean; soloLectura: boolean }) {
  const router = useRouter();
  const [ocupado, startTransition] = useTransition();
  const empezar = () =>
    startTransition(async () => {
      try {
        const r = await empezarPlan(ideaId);
        if (!r.ok) toast.error(r.error);
        else startTransition(() => router.refresh());
      } catch {
        toast.error("No hubo conexión. Intenta otra vez.");
      }
    });
  return (
    <div className="rounded-xl border border-dashed border-border p-10 text-center">
      <Clapperboard className="mx-auto size-6 text-muted-foreground" />
      <p className="mt-3 text-sm font-semibold text-foreground">Esta idea todavía no tiene plan de rodaje</p>
      <p className="mx-auto mt-1 max-w-md text-xs text-muted-foreground">
        Se copian las acciones y los diálogos del guion. Lo que cambies aquí no toca el guion de Creativo.
        {!aprobada && " La idea aún no está Greenlit: antes de exportar se revisa que los diálogos sigan iguales."}
      </p>
      {!soloLectura && (
        <Button className="mt-4" disabled={ocupado} onClick={empezar}>
          Empezar plan de rodaje
        </Button>
      )}
    </div>
  );
}

type Estado = "limpio" | "pendiente" | "guardando" | "guardado" | "error";
const ESTADO_INFO: Record<Estado, { texto: string; Icono: LucideIcon } | null> = {
  limpio: null,
  pendiente: { texto: "Sin guardar", Icono: Pencil },
  guardando: { texto: "Guardando…", Icono: RefreshCw },
  guardado: { texto: "Guardado", Icono: Check },
  error: { texto: "No se guardó", Icono: AlertTriangle },
};

const editable = (p: PlanGuardado): PlanEditable => ({
  locacion_id: p.locacion_id,
  horizontal: p.horizontal,
  vertical: p.vertical,
  notas: p.notas,
  props: p.props,
  vestuario: p.vestuario,
  llamado_fin: p.llamado_fin,
  talento_ids: p.talento_ids,
  bloques: p.bloques,
});

function Editor({ ideaId, datos, plan, canales, duracion, nombreArchivo, hero, referencia }: Props & { plan: PlanGuardado }) {
  const { vistaPlan, slotPlan, slotBorrarPlan } = useWorkspaceView();
  const router = useRouter();
  const [doc, setDoc] = useState<PlanEditable>(() => editable(plan));
  const [estado, setEstado] = useState<Estado>("limpio");
  const [ajeno, setAjeno] = useState(false);
  const [revision, setRevision] = useState<{ diferencias: Diferencia[]; aprobada: boolean; exportar: boolean } | null>(null);
  const [ocupado, setOcupado] = useState(false);
  // La firma de esta pestaña: el servidor reconoce su propio guardado si la respuesta se perdió.
  const [token] = useState(() => crypto.randomUUID());

  // Autoguardado del plan ENTERO, de a uno por vez. Los refs llevan lo último sin esperar un render.
  const docRef = useRef(doc);
  const version = useRef(plan.version);
  const sucio = useRef(false);
  const enVuelo = useRef<Promise<unknown> | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Se está borrando el plan: nada más se guarda (un guardado tardío lo haría volver).
  const borrando = useRef(false);

  const guardar = async (): Promise<boolean> => {
    if (timer.current) clearTimeout(timer.current);
    if (borrando.current) return false;
    while (enVuelo.current) await enVuelo.current;
    // Mientras esperaba, alguien pudo pedir «Borrar plan»: guardar ahora lo haría volver.
    if (borrando.current) return false;
    if (!sucio.current) return true;
    sucio.current = false;
    setEstado("guardando");
    const enviado = docRef.current;
    const vuelo = guardarPlan(ideaId, version.current, enviado, token).catch(() => ({
      ok: false as const,
      error: "No hubo conexión. Tus cambios siguen aquí; intenta guardar otra vez.",
      ajeno: false,
    }));
    enVuelo.current = vuelo;
    const r = await vuelo;
    enVuelo.current = null;
    if (r.ok) {
      version.current = r.version;
      if (r.sinLocacion && docRef.current.locacion_id === enviado.locacion_id) {
        docRef.current = { ...docRef.current, locacion_id: null };
        setDoc(docRef.current);
        toast("Alguien borró esa locación de la lista. El plan quedó sin locación.");
      }
      if (sucio.current) return guardar();
      setEstado("guardado");
      return true;
    }
    sucio.current = true;
    setEstado("error");
    if (r.ajeno) setAjeno(true);
    toast.error(r.error);
    return false;
  };

  const cambiar = (cambio: Partial<PlanEditable>) => {
    if (borrando.current) return;
    docRef.current = { ...docRef.current, ...cambio };
    setDoc(docRef.current);
    sucio.current = true;
    setEstado("pendiente");
    if (timer.current) clearTimeout(timer.current);
    // Si otra persona guardó antes, reintentar a cada letra sólo repetiría el error.
    if (!ajeno) timer.current = setTimeout(() => void guardar(), 900);
  };
  // Agregar, quitar o mover un plano corrige los «Plano N» de los encabezados (escribir no los toca).
  const cambiarBloques = (fn: (b: Bloque[]) => Bloque[]) => {
    const antes = docRef.current.bloques;
    const despues = fn(antes);
    if (despues !== antes) cambiar({ bloques: despues });
  };
  const cambiarBloque = (id: string, c: Partial<Bloque>) => cambiarBloques((bs) => bs.map((b) => (b.id === id ? { ...b, ...c } : b)));

  // Cerrar la pestaña con algo sin guardar pregunta; salir a otra página guarda lo que falte.
  useEffect(() => {
    const alCerrar = (e: BeforeUnloadEvent) => {
      if (sucio.current || enVuelo.current) e.preventDefault();
    };
    window.addEventListener("beforeunload", alCerrar);
    return () => {
      window.removeEventListener("beforeunload", alCerrar);
      if (timer.current) clearTimeout(timer.current);
      if (sucio.current && !enVuelo.current && !borrando.current) {
        sucio.current = false;
        void guardarPlan(ideaId, version.current, docRef.current, token)
          .then((r) => r.ok || toast.error(`Tu último cambio al plan no se guardó. ${r.error}`))
          .catch(() => toast.error("Tu último cambio al plan no se guardó: no hubo conexión."));
      }
    };
  }, [ideaId, token]);

  const mover = (id: string, d: -1 | 1) => cambiarBloques((bs) => moverBloque(bs, id, d));
  const nuevoBloque = (): Bloque => ({ id: crypto.randomUUID(), origen: null, titulo: "", accion: "", dialogo: "", comentario: "" });
  const agregar = (despuesDe: string | null) => cambiarBloques((bs) => agregarBloque(bs, despuesDe, nuevoBloque()));
  const quitar = (id: string) => {
    const b = docRef.current.bloques.find((x) => x.id === id);
    if (!b) return;
    const { antes } = quitarBloque(docRef.current.bloques, id);
    cambiarBloques((bs) => quitarBloque(bs, id).bloques);
    toast("Plano quitado del plan", {
      duration: 10_000,
      action: {
        label: "Deshacer",
        onClick: () => {
          const bs = docRef.current.bloques;
          const vuelta = devolverBloque(bs, b, antes);
          if (vuelta === bs && !bs.some((x) => x.id === b.id)) toast.error(`No se pudo regresar el plano: son máximo ${MAX_BLOQUES} planos.`);
          else cambiarBloques(() => vuelta);
        },
      },
    });
  };

  // El plan se quedó sin planos: se vuelve a copiar el guion de hoy (encabezado y talentos se quedan).
  const copiarOtraVez = async () => {
    if (ocupado || ajeno) return;
    setOcupado(true);
    try {
      const r = await copiaDelGuion(ideaId);
      if (!r.ok) toast.error(r.error);
      else if (docRef.current.bloques.length === 0) {
        cambiarBloques(() => r.bloques);
        toast.success(r.bloques.length === 1 ? "Se copió 1 plano del guion" : `Se copiaron ${r.bloques.length} planos del guion`);
      } else toast("Ya agregaste un plano: no se copió el guion.");
    } catch {
      toast.error("No hubo conexión. Intenta otra vez.");
    } finally {
      setOcupado(false);
    }
  };

  // «Borrar plan»: todo el plan se va y la tarjeta vuelve a Ideas Greenlit, lista para empezar de nuevo.
  const borrarTodo = async (): Promise<boolean> => {
    if (borrando.current) return true;
    if (ocupado) return false;
    // Antes de esperar nada: desde aquí ningún guardado sale (uno tardío haría volver el plan).
    borrando.current = true;
    setOcupado(true);
    if (timer.current) clearTimeout(timer.current);
    try {
      while (enVuelo.current) await enVuelo.current;
      const r = await borrarPlan(ideaId, version.current);
      if (!r.ok) {
        borrando.current = false;
        toast.error(r.error);
        if (r.ajeno) setAjeno(true);
        // Lo que no se guardó antes de borrar sigue pendiente.
        if (sucio.current && !r.ajeno) timer.current = setTimeout(() => void guardar(), 900);
        return false;
      }
      sucio.current = false;
      toast.success("Plan de rodaje borrado. Puedes empezarlo de nuevo.");
      router.refresh();
      return true;
    } catch {
      borrando.current = false;
      toast.error("No hubo conexión. El plan no se borró.");
      return false;
    } finally {
      setOcupado(false);
    }
  };

  const descargar = async () => {
    const res = await fetch(`/api/plan-rodaje/${ideaId}`, { cache: "no-store" });
    if (!res.ok) {
      const cuerpo = (await res.json().catch(() => null)) as { error?: string } | null;
      toast.error(cuerpo?.error ?? "No se pudo hacer el PDF. Intenta de nuevo.");
      return;
    }
    const url = URL.createObjectURL(await res.blob());
    const a = document.createElement("a");
    a.href = url;
    a.download = `${nombreArchivo.replace(/[^\p{L}\p{N}_-]+/gu, "_")}_plan-de-rodaje.pdf`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
    toast.success("PDF descargado");
  };

  /** Guarda lo pendiente, revisa los diálogos y, si se pidió y no falta nada, descarga. */
  const revisar = async (exportar: boolean) => {
    if (ocupado || ajeno) return;
    setOcupado(true);
    try {
      if (!(await guardar())) return;
      const r = await revisarDialogos(ideaId);
      if (!r.ok) {
        toast.error(r.error);
        return;
      }
      if (r.diferencias.length) setRevision({ diferencias: r.diferencias, aprobada: r.aprobada, exportar });
      else if (exportar) await descargar();
      else toast.success("Los diálogos están iguales.");
    } catch {
      toast.error("No hubo conexión. Intenta otra vez.");
    } finally {
      setOcupado(false);
    }
  };

  const decidir = async (decisiones: Decision[]) => {
    if (!revision || ocupado) return;
    setOcupado(true);
    try {
      // Lo escrito y no guardado va primero: la decisión se guarda sobre esa versión.
      if (!(await guardar())) return;
      const r = await decidirDialogos(ideaId, version.current, decisiones);
      if (!r.ok) {
        toast.error(r.error);
        if (r.ajeno) setAjeno(true);
        setRevision(null);
        return;
      }
      version.current = r.plan.version;
      docRef.current = editable(r.plan);
      sucio.current = false;
      setDoc(docRef.current);
      setRevision(null);
      setEstado("guardado");
      if (r.aviso) toast(r.aviso);
      if (revision.exportar && r.pendientes === 0) await descargar();
      else if (revision.exportar) toast("Creativo cambió otro diálogo mientras decidías. Exporta otra vez para revisarlo.");
    } catch {
      toast.error("No hubo conexión. Intenta otra vez.");
    } finally {
      setOcupado(false);
    }
  };

  const info = ESTADO_INFO[estado];
  return (
    // Admin Jr (0113): todo el plan queda de sólo lectura de un golpe. «Exportar PDF» vive en
    // un portal fuera de este fieldset, así que sigue funcionando.
    <fieldset disabled={datos.soloLectura} className="contents">
    <div className="space-y-4">
      {ajeno && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-status-warning bg-status-warning/10 px-3 py-2 text-xs text-foreground">
          Alguien más guardó este plan. Copia lo que quieras conservar y recarga: lo que escribiste aquí no se guardó.
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              // Ya se avisó que esto no se guardó: que el navegador no lo vuelva a preguntar.
              sucio.current = false;
              window.history.replaceState(null, "", "?modo=plan");
              window.location.reload();
            }}
          >
            <RefreshCw className="size-3.5" /> Recargar
          </Button>
        </div>
      )}
      {datos.pendientes > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-status-warning bg-status-warning/10 px-3 py-2 text-xs text-foreground">
          {datos.pendientes === 1 ? "1 diálogo del plan es distinto" : `${datos.pendientes} diálogos del plan son distintos`} de{" "}
          {datos.aprobada ? "la idea aprobada" : "lo que Creativo tiene hoy"}.
          <Button size="sm" variant="outline" aria-disabled={ocupado || ajeno} className="aria-disabled:opacity-50" onClick={() => void revisar(false)}>
            Revisar diálogos
          </Button>
        </div>
      )}

      <CabeceraPlan ideaId={ideaId} datos={datos} doc={doc} cambiar={cambiar} />
      {hero}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="flex items-center gap-1.5 text-[11px] italic text-muted-foreground">
          <Info className="size-3.5 shrink-0 text-status-warning" /> Nomenclatura de Tomas: {NOMENCLATURA}
        </p>
        <div className="flex flex-wrap items-center gap-2">
          {referencia}
          {canales.map((c) => (
            <span key={c.code} className="rounded-full px-3 py-1 text-[11px] font-semibold text-white" style={{ backgroundColor: `color-mix(in srgb, ${c.color} 80%, #000)` }}>
              {c.label}
            </span>
          ))}
          {duracion && <span className="rounded-full bg-secondary px-3 py-1 text-[11px] font-semibold text-secondary-foreground">{duracion}</span>}
        </div>
      </div>

      <p className="text-[11px] text-muted-foreground">{doc.bloques.length === 1 ? "1 plano" : `${doc.bloques.length} planos`}</p>

      {doc.bloques.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border p-8 text-center">
          <p className="text-sm text-muted-foreground">El plan no tiene planos.</p>
          <div className="mt-3 flex flex-wrap justify-center gap-2">
            <Button size="sm" aria-disabled={ocupado || ajeno} className="aria-disabled:opacity-50" onClick={() => void copiarOtraVez()}>
              <Copy className="size-3.5" /> Copiar el guion otra vez
            </Button>
            <Button size="sm" variant="outline" onClick={() => agregar(null)}>
              <Plus className="size-3.5" /> Agregar plano vacío
            </Button>
          </div>
        </div>
      ) : (
        <ol className="space-y-4 lg:space-y-0">
          {doc.bloques.map((b, i) => (
            <Plano
              key={b.id}
              bloque={b}
              numero={i + 1}
              primero={i === 0}
              ultimo={i === doc.bloques.length - 1}
              lleno={doc.bloques.length >= MAX_BLOQUES}
              alCambiar={(c) => cambiarBloque(b.id, c)}
              alSubir={() => mover(b.id, -1)}
              alBajar={() => mover(b.id, 1)}
              alAgregar={() => agregar(b.id)}
              alQuitar={() => quitar(b.id)}
            />
          ))}
        </ol>
      )}

      {vistaPlan &&
        slotPlan &&
        createPortal(
          <>
            {info && (
              <span className={cn("inline-flex items-center gap-1.5 text-xs", estado === "error" ? "font-semibold text-destructive" : "text-foreground")}>
                <info.Icono className="size-3.5" aria-hidden /> {info.texto}
              </span>
            )}
            {/* Sólo el error se anuncia: «Guardado» a cada pausa sería ruido. */}
            <span aria-live="polite" className="sr-only">
              {estado === "error" ? "No se guardó el plan." : ""}
            </span>
            {estado === "error" && !ajeno && (
              <Button size="sm" variant="outline" onClick={() => void guardar()}>
                Guardar otra vez
              </Button>
            )}
            <Button aria-disabled={ocupado || ajeno} className="aria-disabled:opacity-50" onClick={() => void revisar(true)}>
              <FileDown className="size-4" /> {ocupado ? "Revisando…" : "Exportar PDF"}
            </Button>
          </>,
          slotPlan,
        )}

      {vistaPlan && datos.manda && slotBorrarPlan && createPortal(<BorrarPlan ocupado={ocupado} alBorrar={borrarTodo} />, slotBorrarPlan)}

      {revision && (
        <RevisionDialogos
          diferencias={revision.diferencias}
          aprobada={revision.aprobada}
          paraExportar={revision.exportar}
          ocupado={ocupado}
          alCerrar={() => setRevision(null)}
          alGuardar={(d) => void decidir(d)}
        />
      )}
    </div>
    </fieldset>
  );
}

/** «Borrar plan», en el menú de arriba (donde en Creativo está «Borrar tarea»). Confirma en dos pasos. */
function BorrarPlan({ ocupado, alBorrar }: { ocupado: boolean; alBorrar: () => Promise<boolean> }) {
  const [confirmando, setConfirmando] = useState(false);
  const botonRef = useRef<HTMLButtonElement>(null);
  const textoId = useId();
  const cerrar = () => {
    setConfirmando(false);
    // La confirmación desaparece: el foco vuelve a «Borrar plan».
    setTimeout(() => botonRef.current?.focus(), 0);
  };
  if (confirmando) {
    return (
      <span
        role="alertdialog"
        aria-label="Borrar plan de rodaje"
        aria-describedby={textoId}
        onKeyDown={(e) => e.key === "Escape" && !ocupado && cerrar()}
        className="inline-flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground"
      >
        <span id={textoId}>
          ¿Borrar el plan de rodaje? No se puede deshacer: se pierden planos, talentos, locación, fecha y llamado, y la tarjeta vuelve a Ideas Greenlit.
        </span>
        <button
          type="button"
          onClick={() => void alBorrar().then((ok) => ok || cerrar())}
          disabled={ocupado}
          className="min-h-7 rounded px-2 py-1 text-xs font-bold text-white disabled:opacity-60"
          style={{ background: "color-mix(in srgb, var(--status-corrections) 80%, #000)" }}
        >
          {ocupado ? "Borrando…" : "Sí, borrar plan"}
        </button>
        <button
          type="button"
          autoFocus
          onClick={cerrar}
          className="min-h-7 rounded border border-border px-2 py-1 text-xs font-medium text-foreground hover:bg-background"
        >
          No
        </button>
      </span>
    );
  }
  return (
    <button
      ref={botonRef}
      type="button"
      onClick={() => setConfirmando(true)}
      title="Borrar el plan de rodaje (la tarea se queda)"
      className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-status-corrections"
    >
      <Trash2 className="size-3.5" /> Borrar plan
    </button>
  );
}

function Plano({
  bloque,
  numero,
  primero,
  ultimo,
  lleno,
  alCambiar,
  alSubir,
  alBajar,
  alAgregar,
  alQuitar,
}: {
  bloque: Bloque;
  numero: number;
  primero: boolean;
  ultimo: boolean;
  lleno: boolean;
  alCambiar: (c: Partial<Bloque>) => void;
  alSubir: () => void;
  alBajar: () => void;
  alAgregar: () => void;
  alQuitar: () => void;
}) {
  const [comentando, setComentando] = useState(false);
  const accionRef = useRef<TextoMarcadoRef>(null);
  const comentarioRef = useRef<TextoMarcadoRef>(null);
  // Negrita y resaltado en las dos cajas (C5): cada botón marca lo elegido en SU caja.
  const marcar = (ref: typeof accionRef, marca: "negrita" | "resaltado", caja: string) => {
    if (!ref.current?.alternar(marca)) toast(`Primero elige con el cursor las palabras ${caja}.`);
  };
  return (
    <li className="grid gap-2 lg:grid-cols-[minmax(0,1fr)_280px] lg:gap-3">
      <div className={cn("border border-border bg-card px-4 py-3 lg:border-b-0", primero && "lg:rounded-t-lg", ultimo && "lg:rounded-b-lg lg:border-b")}>
        <div className="flex items-start gap-2">
          <div className="min-w-0 flex-1">
            <Texto etiqueta={`Encabezado del plano ${numero}`} valor={bloque.titulo} max={2000} placeholder={`Plano ${numero}`} alCambiar={(titulo) => alCambiar({ titulo })} className="text-xs font-medium uppercase text-foreground" />
          </div>
          <div className="flex shrink-0">
            <BotonPlano label="Negrita en la acción" numero={numero} Icono={Bold} onClick={() => marcar(accionRef, "negrita", "de la acción")} />
            <BotonPlano label="Resaltar en la acción" numero={numero} Icono={Highlighter} onClick={() => marcar(accionRef, "resaltado", "de la acción")} />
            <BotonPlano label="Subir" numero={numero} Icono={ArrowUp} onClick={alSubir} disabled={primero} />
            <BotonPlano label="Bajar" numero={numero} Icono={ArrowDown} onClick={alBajar} disabled={ultimo} />
            <BotonPlano label="Agregar plano abajo" numero={numero} Icono={Plus} onClick={alAgregar} disabled={lleno} />
            <BotonPlano label="Quitar plano" numero={numero} Icono={Trash2} onClick={alQuitar} />
          </div>
        </div>
        <TextoMarcado
          ref={accionRef}
          etiqueta={`Acción del plano ${numero}`}
          valor={bloque.accion}
          max={20_000}
          placeholder="Acción"
          alCambiar={(accion) => alCambiar({ accion })}
          className="mt-1 text-left text-[13px] leading-relaxed text-foreground"
        />
        <Texto etiqueta={`Diálogo del plano ${numero}`} valor={bloque.dialogo} max={20_000} placeholder="Diálogo" alCambiar={(dialogo) => alCambiar({ dialogo })} className="mt-1 text-center text-[13px] font-semibold text-[#c5221f] dark:text-[#ff8a80]" />
      </div>
      <div className={cn("flex items-start gap-1 border border-dashed border-border p-2 lg:border-b-0", primero && "lg:rounded-t-lg", ultimo && "lg:rounded-b-lg lg:border-b")}>
        {comentando || bloque.comentario ? (
          <>
            <TextoMarcado
              ref={comentarioRef}
              etiqueta={`Comentario del plano ${numero}`}
              valor={bloque.comentario}
              max={4000}
              placeholder="Comentario de este plano"
              alCambiar={(comentario) => alCambiar({ comentario })}
              enfocar={comentando}
              // Con foco se queda abierto aunque se borre todo lo escrito.
              alEnfocar={() => setComentando(true)}
              alSalir={() => setComentando(false)}
              className="min-h-16 min-w-0 flex-1 text-xs text-foreground"
            />
            <div className="flex shrink-0 flex-col">
              <BotonPlano label="Negrita en el comentario" numero={numero} Icono={Bold} onClick={() => marcar(comentarioRef, "negrita", "del comentario")} />
              <BotonPlano label="Resaltar en el comentario" numero={numero} Icono={Highlighter} onClick={() => marcar(comentarioRef, "resaltado", "del comentario")} />
            </div>
          </>
        ) : (
          <button
            type="button"
            onClick={() => setComentando(true)}
            className="inline-flex items-center gap-1.5 self-start rounded px-1.5 py-1 text-[11px] text-muted-foreground hover:bg-secondary hover:text-foreground"
          >
            <MessageSquarePlus className="size-3.5" /> Agregar comentario
          </button>
        )}
      </div>
    </li>
  );
}

function BotonPlano({ label, numero, Icono, onClick, disabled = false }: { label: string; numero: number; Icono: LucideIcon; onClick: () => void; disabled?: boolean }) {
  return (
    <button
      type="button"
      aria-label={`${label} (plano ${numero})`}
      title={label}
      disabled={disabled}
      // Sin esto el clic se lleva el foco y se pierde lo que estaba elegido en el texto.
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      className="shrink-0 rounded p-1.5 text-muted-foreground hover:bg-secondary hover:text-foreground disabled:opacity-30"
    >
      <Icono className="size-3.5" />
    </button>
  );
}

/**
 * Un texto que crece con lo que se escribe. El espejo invisible mide el alto (CSS grid): así
 * también queda bien cuando el plan se monta escondido, donde medir con JS daría cero.
 */
function Texto({
  etiqueta,
  valor,
  max,
  placeholder,
  alCambiar,
  className,
}: {
  etiqueta: string;
  valor: string;
  max: number;
  placeholder: string;
  alCambiar: (v: string) => void;
  className: string;
}) {
  const base = "col-start-1 row-start-1 w-full whitespace-pre-wrap break-words rounded px-1.5 py-1 [line-height:inherit]";
  const taRef = useRef<HTMLTextAreaElement>(null);
  const foco = useFocoDentro();
  return (
    <div className={cn("relative grid leading-relaxed", className)} {...foco.props}>
      <div aria-hidden className={cn(base, "invisible")}>
        {valor || placeholder}{" "}
      </div>
      <textarea
        ref={taRef}
        aria-label={etiqueta}
        value={valor}
        maxLength={max}
        rows={1}
        placeholder={placeholder}
        onChange={(e) => alCambiar(e.target.value)}
        onKeyDown={(e) => atajoNegrita(e, alCambiar)}
        aria-keyshortcuts={ATAJO_NEGRITA}
        className={cn(base, "resize-none overflow-hidden bg-transparent text-inherit outline-none [font:inherit] [text-align:inherit] [text-transform:inherit] placeholder:font-normal placeholder:text-muted-foreground hover:bg-secondary/40 focus-visible:bg-secondary/40 focus-visible:ring-1 focus-visible:ring-ring")}
      />
      {/* Negrita y resaltado (C5): se ven los signos al escribir; el PDF los pinta. */}
      {foco.dentro && <BotonesMarca taRef={taRef} onCambiar={alCambiar} className="absolute right-0 top-full z-30 mt-1 normal-case" />}
    </div>
  );
}
