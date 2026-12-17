"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Send, Check, CheckCheck, RotateCcw, PlayCircle, CornerUpLeft } from "lucide-react";
import { toast } from "sonner";

import { actionsFor, haceDeDoer, veTodo, waitingLabel, type TaskContext, type TaskVerb } from "@/lib/task-actions";
import type { AssetStatus } from "@/lib/brand";
import { canOverrideStatus } from "@/lib/roles";
import { EJECUTA_VERBO, TOAST_VERBO } from "@/components/board/verbos";
import {
  mandarCorrecciones,
  devolverARevision,
} from "@/app/(app)/[cliente]/tareas/[id]/correcciones-actions";
import { enviarClienteSolo } from "@/app/(app)/[cliente]/tablero/actions";
import {
  revisarOrtografia,
  marcarOrtografiaIgnorada,
  type ErrorOrtografia,
  type FlagRevision,
} from "@/app/(app)/[cliente]/tareas/[id]/ortografia-actions";
import { DialogoOrtografia } from "./dialogo-ortografia";
import { useWorkspace } from "./workspace-provider";
import { useCorrecciones } from "./correcciones/contexto";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

/** Los verbos del workspace: los de flujo + los dos de correcciones localizadas + el envío
 *  directo del lead-solo (sin especialista → él es el revisor, publica sin ronda). */
type WorkspaceVerb = TaskVerb | "mandar_correcciones" | "devolver" | "send_client_solo";
type Tono = "primary" | "danger" | "secondary";
type Accion = { verb: WorkspaceVerb; label: string; tone: Tono };

const ICONO: Record<WorkspaceVerb, typeof Send> = {
  start: PlayCircle,
  submit_review: Send,
  request_changes: RotateCcw,
  pre_approve: Check,
  approve: CheckCheck,
  send_client: Send,
  send_client_solo: Send,
  mandar_correcciones: RotateCcw,
  devolver: CornerUpLeft,
};

const TOAST_EXTRA: Partial<Record<WorkspaceVerb, string>> = {
  mandar_correcciones: "Mandada a correcciones — el especialista ya tiene el aviso.",
  devolver: "Devuelta a revisión — el Dept Head ya tiene el aviso.",
  send_client_solo: "Enviada al cliente — ya está en su portal para revisión.",
};

/**
 * Los botones de flujo del workspace. La fase de REVISIÓN es consciente de las
 * correcciones localizadas:
 *   - under_review + revisor: hay algo en rojo → "Mandar a correcciones";
 *     no queda nada → "Pre-aprobar" (C2, 0127).
 *   - pre_approved + revisor (cualquier lead o admin): hay algo en rojo → "Pedir cambios";
 *     no → "Aprobar" (paso aparte de "Enviar a cliente", decisión de Pedro).
 *   - in_corrections + quien la trabaja: "Devolver a revisión" (dispara el aviso al lead).
 * Las demás fases delegan en la MISMA decisión que el tablero (actionsFor + EJECUTA_VERBO).
 */
export function AccionesTarea({
  ideaId,
  clienteSlug,
  status,
  ctx,
  abiertas,
  faltaLegal = false,
  bloqueoAprobar = null,
  variante = "compacta",
}: {
  ideaId: string;
  clienteSlug: string;
  status: AssetStatus;
  ctx: TaskContext;
  /** Correcciones sin atender (rojas) en la ronda actual. */
  abiertas: number;
  /** Falta la cortinilla obligatoria (legales) → no se puede mandar a revisión. */
  faltaLegal?: boolean;
  /** Hay conversación abierta con el cliente: aprobar marcaría esos cambios como aplicados
   *  (la base también lo niega, 0086). El texto dice qué falta. */
  bloqueoAprobar?: string | null;
  variante?: "compacta" | "prominente";
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const esRevisor = canOverrideStatus(ctx.role);
  // Chequeo de ortografía (H.Ü.E) al mandar a revisión: si hay errores se abre el
  // diálogo; el especialista aplica los que quiera y SIEMPRE puede enviar igual.
  const [errores, setErrores] = useState<ErrorOrtografia[] | null>(null);
  const [flags, setFlags] = useState<FlagRevision[]>([]);
  const [pendiente, setPendiente] = useState<Accion | null>(null);
  // Cuántos fixes aplicó el usuario en el diálogo. El editor tiene el texto en
  // estado propio (Campo uncontrolled) y el fix lo escribe una acción HERMANA
  // (el diálogo), así que el campo no refleja el cambio hasta recargar. Si aplicó
  // algo, recargamos al cerrar/enviar para que VEA el cambio (bug reportado por Pedro).
  const [aplicados, setAplicados] = useState(0);
  // El cuerpo vivo del editor (texto actual en pantalla) para que el chequeo no
  // dependa de que el autosave ya haya escrito en la BD.
  const { planos, estatico } = useWorkspace();
  // Recordatorio (equipo, 2026-11-05): devolver a revisión con ajustes que nadie marcó
  // "atendido" suele ser un cambio que se pasó. No bloquea: avisa y deja seguir.
  const [avisoSinAtender, setAvisoSinAtender] = useState<Accion | null>(null);
  // El conteo vivo del panel (marcar atendido actualiza el contexto al instante); el
  // número del servidor sólo como respaldo si no hay panel.
  const corr = useCorrecciones();
  const sinAtender = corr ? corr.correcciones.filter((c) => c.estado === "open").length : abiertas;

  const acciones = accionesDe(status, ctx, esRevisor, abiertas);
  const espera = waitingLabel(status, ctx);

  const ejecutarVerbo = async (a: Accion) => {
    const res =
      a.verb === "mandar_correcciones"
        ? await mandarCorrecciones(clienteSlug, ideaId)
        : a.verb === "devolver"
          ? await devolverARevision(clienteSlug, ideaId)
          : a.verb === "send_client_solo"
            ? await enviarClienteSolo(ideaId)
            : await EJECUTA_VERBO[a.verb](ideaId);
    if (!res.ok) {
      toast.error(res.error ?? "No se pudo completar la acción.");
      return;
    }
    const msg = TOAST_EXTRA[a.verb] ?? TOAST_VERBO[a.verb as TaskVerb];
    if (msg) toast.success(msg);
    // Mandar a revisión es SOLTAR la tarea: pasa a la cancha del lead y se congela
    // para el especialista (ESTADOS_SOLO_LECTURA). Quedarse en una página que ya no
    // se puede editar sólo invita a pelearse con ella; se vuelve al tablero, que es
    // donde está el resto de su trabajo. (Pedro 2026-09-01)
    // El envío directo del lead-solo también SUELTA la tarea (pasa a published, cancha del
    // cliente) → mismo regreso al tablero.
    if (a.verb === "submit_review" || a.verb === "send_client_solo") {
      router.push(`/${clienteSlug}/tablero`);
      return;
    }
    router.refresh();
  };

  const ejecutar = (a: Accion, yaAvisado = false) => {
    if (a.verb === "devolver" && sinAtender > 0 && !yaAvisado) {
      setAvisoSinAtender(a);
      return;
    }
    ejecutarConfirmado(a);
  };

  const ejecutarConfirmado = (a: Accion) =>
    startTransition(async () => {
      if ((a.verb === "approve" || a.verb === "pre_approve") && bloqueoAprobar) {
        toast.error(bloqueoAprobar);
        return;
      }
      // Mandar a revisión, devolver a revisión (tras corregir) Y el envío directo del lead-solo
      // pasan por el corrector de H.Ü.E: se revisa CADA vez que la tarea deja las manos de quien
      // la trabaja — sea la 1ª o la 4ª (Pedro 2026-09-03). El lead-solo es el ÚNICO checkpoint
      // antes del cliente (nunca pasó por la revisión de un especialista), así que aquí importa
      // doble: mismo gate de ortografía + cortinilla (faltaLegal) que "Mandar a revisión".
      if (a.verb === "submit_review" || a.verb === "devolver" || a.verb === "send_client_solo") {
        // Cortinilla de cierre (legales) obligatoria: sin ella no se manda ni se envía al
        // cliente (Pedro). El servidor lo gatea igual; aquí se evita el viaje y se dice qué falta.
        if (faltaLegal) {
          const destino = a.verb === "send_client_solo" ? "enviar al cliente" : "mandar a revisión";
          toast.error(`Agrega la cortinilla de cierre (legales) antes de ${destino}.`);
          return;
        }
        const r = await revisarOrtografia(ideaId, { planos, estatico });
        if (r.ok && (r.errores.length > 0 || r.flags.length > 0)) {
          setErrores(r.errores);
          setFlags(r.flags);
          setPendiente(a);
          return;
        }
        // Sin errores → manda directo. Si el chequeo NO corrió (sin clave, modelo caído),
        // se manda igual pero se DICE: antes fallaba en silencio y parecía revisado.
        if (!r.ok) toast.warning("H.Ü.E no pudo revisar la ortografía; se manda sin revisar.", { description: r.error });
      }
      await ejecutarVerbo(a);
    });

  const enviarDeTodosModos = () =>
    startTransition(async () => {
      const a = pendiente;
      const recargar = aplicados > 0;
      const restantes = errores ?? [];
      setErrores(null);
      setPendiente(null);
      setAplicados(0);
      // Adopción: las sugerencias que quedaron sin aplicar al mandar de todos modos =
      // ignoradas (best-effort, no bloquea el envío).
      if (restantes.length)
        void marcarOrtografiaIgnorada(restantes.map((e) => ({ filaId: e.filaId, campo: e.campo, sugerencia: e.sugerencia })));
      if (a) await ejecutarVerbo(a);
      // Si se aplicaron fixes, recargar para que el campo muestre el texto corregido
      // (la tarea ya se envió; el reviewer ya lo ve — esto es para la vista del envío).
      if (recargar) window.location.reload();
    });

  const cerrarOrtografia = () => {
    const recargar = aplicados > 0;
    const restantes = errores ?? [];
    setErrores(null);
    setPendiente(null);
    setAplicados(0);
    // Adopción: lo que quedó sin aplicar al cerrar el diálogo = ignorado (best-effort).
    if (restantes.length)
      void marcarOrtografiaIgnorada(restantes.map((e) => ({ filaId: e.filaId, campo: e.campo, sugerencia: e.sugerencia })));
    if (recargar) window.location.reload();
  };

  const dialogoSinAtender = avisoSinAtender && (
    <Dialog open onOpenChange={(o) => { if (!o) setAvisoSinAtender(null); }}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            {sinAtender === 1 ? "Falta 1 ajuste por marcar como atendido" : `Faltan ${sinAtender} ajustes por marcar como atendidos`}
          </DialogTitle>
          <DialogDescription>
            Revisa el panel de cambios: si ya los hiciste, márcalos como atendidos antes de devolver la tarea. Si no, se
            regresa con esos cambios pendientes.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={() => setAvisoSinAtender(null)}>
            Revisar ajustes
          </Button>
          <Button
            onClick={() => {
              const a = avisoSinAtender;
              setAvisoSinAtender(null);
              ejecutar(a, true);
            }}
          >
            Devolver de todos modos
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );

  const dialogoOrtografia = errores && (
    <DialogoOrtografia
      errores={errores}
      flags={flags}
      enviando={pending}
      onAplicado={(id) => {
        setErrores((prev) => prev?.filter((e) => e.id !== id) ?? null);
        setAplicados((n) => n + 1);
      }}
      onEnviar={enviarDeTodosModos}
      onCerrar={cerrarOrtografia}
    />
  );

  if (!acciones.length && !espera) return null;

  const prominente = variante === "prominente";
  // El master viendo una tarea que no tiene asignada: el copy no debe sonar a "tu tarea".
  const ajena = veTodo(ctx.role) && !ctx.isAssignee;

  const botones = acciones.map((a) => {
    const Icono = ICONO[a.verb];
    return (
      <Button
        key={a.verb}
        size={prominente ? "lg" : "default"}
        disabled={pending}
        variant={a.tone === "danger" ? "destructive" : a.tone === "secondary" ? "outline" : "default"}
        onClick={() => ejecutar(a)}
        className={cn(
          "gap-2 font-semibold shadow-sm transition-transform hover:-translate-y-0.5 hover:shadow-md",
          a.tone === "primary" &&
            "bg-gradient-to-r from-primary to-[color-mix(in_srgb,var(--primary)_70%,#7c3aed)] text-primary-foreground",
          prominente && "px-6",
        )}
      >
        <Icono className={prominente ? "size-5" : "size-4"} />
        {a.label}
      </Button>
    );
  });

  if (prominente) {
    return (
      <>
        <div className="flex flex-col items-center gap-2 rounded-xl border border-primary/20 bg-gradient-to-r from-primary/[0.07] to-secondary/40 px-4 py-5 shadow-sm sm:flex-row sm:justify-between">
          <div className="text-center sm:text-left">
            <p className="text-sm font-semibold text-foreground">
              {espera ? espera : ajena ? "Acciones de Master Builder" : "¿Lista esta tarea?"}
            </p>
            {!espera && (
              <p className="text-xs text-muted-foreground">
                {ajena
                  ? "No es tuya: puedes moverla al siguiente paso por quien la trabaja."
                  : "Cuando termines, mándala al siguiente paso desde aquí."}
              </p>
            )}
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2">{botones}</div>
        </div>
        {dialogoOrtografia}
        {dialogoSinAtender}
      </>
    );
  }

  return (
    <>
      <div className="flex items-center gap-2">
        {espera && (
          // Ámbar = "en espera / pendiente" (antes gris punteado, casi invisible — Pedro).
          <span className="inline-flex items-center gap-1.5 rounded-md border border-status-warning/40 bg-status-warning/10 px-2.5 py-1.5 text-[11px] font-semibold text-status-warning">
            <span className="size-1.5 rounded-full bg-status-warning" />
            {espera}
          </span>
        )}
        {botones}
      </div>
      {dialogoOrtografia}
      {dialogoSinAtender}
    </>
  );
}

/**
 * La decisión de qué botón toca. Las fases de revisión se computan aquí (miran
 * las correcciones); las demás salen de actionsFor(), la fuente compartida.
 */
function accionesDe(
  status: AssetStatus,
  ctx: TaskContext,
  esRevisor: boolean,
  abiertas: number,
): Accion[] {
  // El especialista ejecuta; el revisor (lead/admin/master) revisa. Quién ve los verbos de
  // doer lo decide `haceDeDoer` (task-actions): el especialista asignado y, además, el
  // master asignado o no (PEDRO_OVERRIDE 2026-10-08). Importada para que no deriven.

  // Cambios del CLIENTE en in_corrections: no hay acciones de flujo aquí — el lead los
  // resuelve con el banner "Cambios del cliente" (Enviar a cliente / Reasignar), y el
  // especialista ni llega (la tarea no está en su lista).
  if (status === "in_corrections" && ctx.clientChangesPending) return [];

  if (status === "under_review" && esRevisor) {
    return abiertas > 0
      ? [{ verb: "mandar_correcciones", label: "Pedir cambios", tone: "danger" }]
      : [{ verb: "pre_approve", label: "Pre-aprobar", tone: "primary" }];
  }
  // Pre-aprobados (0127): el lead todavía puede marcar en rojo y pedir cambios; si no hay
  // nada en rojo, cualquier lead o admin la aprueba.
  if (status === "pre_approved" && esRevisor) {
    return abiertas > 0
      ? [{ verb: "mandar_correcciones", label: "Pedir cambios", tone: "danger" }]
      : [{ verb: "approve", label: "Aprobar", tone: "primary" }];
  }
  if (status === "in_corrections" && haceDeDoer(ctx)) {
    return [{ verb: "devolver", label: "Devolver a revisión", tone: "primary" }];
  }

  // Lead trabajando su tarea SOLO (asignado, sin especialista): es doer y revisor a la vez —
  // no hay a quién mandarle una revisión. Empieza y luego envía DIRECTO al cliente desde aquí
  // (mismo espíritu que reenviarACliente). El tablero NO ofrece esto: el envío directo va
  // gateado por H.Ü.E + cortinilla, que sólo viven en este workspace — ver ejecutar().
  const leadSolo = esRevisor && ctx.isAssignee && !ctx.hasSpecialist;
  if (leadSolo && status === "todo") {
    return [{ verb: "start", label: "Empezar", tone: "primary" }];
  }
  if (leadSolo && status === "in_progress") {
    const solo: Accion = { verb: "send_client_solo", label: "Enviar a cliente", tone: "primary" };
    // El master ve también "Mandar a revisión" (nada escondido); el envío directo va primero
    // y el otro queda secundario (outline) para que no se confunda cuál salta la revisión.
    return veTodo(ctx.role)
      ? [solo, { verb: "submit_review", label: "Mandar a revisión", tone: "secondary" }]
      : [solo];
  }

  // Resto de fases: la misma decisión que el tablero.
  return actionsFor(status, ctx).map((a) => ({ verb: a.verb, label: a.label, tone: a.tone }));
}
