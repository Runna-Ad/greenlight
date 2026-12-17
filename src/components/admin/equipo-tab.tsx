"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Plus, UserRoundX, Trash2, Check, Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { Pill } from "@/components/ui/pill";
import { PersonaAvatar } from "@/components/ui/persona-avatar";
import { ROLE_LABEL, type ViewRole } from "@/lib/roles";
import { RAMAS, RAMA_LABEL, ROLES_ASIGNABLES, acomodarRolRama, esRolGlobal, esSinTrack, ramaDe, type MiembroRow, type Rama, type RolAsignable } from "@/lib/equipo";
import { crearMiembro, guardarMiembro, eliminarMiembro, enviarInvitacion, ponerClienteCuentas } from "@/app/(app)/admin/actions";

// admin_jr no es un rol de vista (ve como admin), así que su nombre vive aquí.
const rolLabel = (r: string) => (r === "admin_jr" ? "Admin Jr" : (ROLE_LABEL[r as ViewRole] ?? r));

type ClienteOpcion = { id: string; name: string };

export function EquipoTab({ inicial, esMaster, clientes }: { inicial: MiembroRow[]; esMaster: boolean; clientes: ClienteOpcion[] }) {
  const [miembros, setMiembros] = useState<MiembroRow[]>(inicial);
  const [confirmar, setConfirmar] = useState<MiembroRow | null>(null);
  const [confirmarBorrar, setConfirmarBorrar] = useState<MiembroRow | null>(null);
  const [agregando, setAgregando] = useState(false);

  async function borrar(m: MiembroRow) {
    const r = await eliminarMiembro(m.id);
    if (!r.ok) {
      toast.error(r.error ?? "No se pudo borrar.");
      return;
    }
    setMiembros((ms) => ms.filter((x) => x.id !== m.id));
    toast.success(`${m.name} eliminado.`);
  }

  async function guardar(id: string, patch: Partial<MiembroRow>) {
    const prev = miembros.find((m) => m.id === id);
    // Espejo del invariante del server (track ↔ rol): al cambiar el rol a global se
    // limpia el track localmente; al pasar de global a doer sin track, default normal.
    // Así la UI no muestra un estado imposible entre el guardado y el revalidate.
    const local: Partial<MiembroRow> = { ...patch };
    if (prev && ("role" in patch || "rama" in patch)) {
      // Cuentas ⇔ Project Manager: la misma regla que el servidor completa el que falte.
      const par = acomodarRolRama(prev, { role: patch.role, rama: patch.rama });
      Object.assign(local, par);
      const rol = par.role ?? prev.role;
      if (esSinTrack(rol)) local.track = null;
      else if (prev.track == null) local.track = "normal";
      // Entrar o salir de Cuentas empieza sin clientes (0130).
      if ((rol === "pm") !== (prev.role === "pm")) local.clientes = [];
    }
    setMiembros((ms) => ms.map((m) => (m.id === id ? { ...m, ...local } : m)));
    const r = await guardarMiembro(id, patch);
    if (!r.ok) {
      // Sólo lo que tocó este guardado: otro cambio pudo salir bien mientras tanto.
      if (prev) {
        const antes = Object.fromEntries(Object.keys(local).map((k) => [k, prev[k as keyof MiembroRow]])) as Partial<MiembroRow>;
        setMiembros((ms) => ms.map((m) => (m.id === id ? { ...m, ...antes } : m)));
      }
      toast.error(r.error ?? "No se pudo guardar.");
    } else if (prev && local.rama && local.rama !== prev.rama) {
      // La tarjeta salta a otro grupo: se dice a dónde se fue.
      toast.success(
        local.rama === "cuentas"
          ? `${prev.name} ahora es Project Manager en Cuentas. Elige qué clientes lleva.`
          : `${prev.name} ahora está en ${RAMA_LABEL[local.rama]}.`,
      );
    }
  }

  async function ponerCliente(m: MiembroRow, clientId: string, lleva: boolean) {
    const con = (l: boolean) => (ms: MiembroRow[]) =>
      ms.map((x) => (x.id !== m.id ? x : { ...x, clientes: l ? [...new Set([...x.clientes, clientId])] : x.clientes.filter((c) => c !== clientId) }));
    setMiembros(con(lleva));
    const r = await ponerClienteCuentas(m.id, clientId, lleva).catch(() => ({ ok: false, error: "No hubo conexión." }));
    if (!r.ok) {
      setMiembros(con(!lleva));
      toast.error(r.error ?? "No se pudo guardar.");
    }
  }

  // Desactivar: si tiene carga, se confirma; si no, directo. Reactivar es directo.
  function alternarActivo(m: MiembroRow, next: boolean) {
    if (!next && m.carga > 0) setConfirmar(m);
    else guardar(m.id, { active: next });
  }

  // Admin/master son GLOBALES: van a su propio grupo. Los demás, por su rama (Pedro 2026-11-03).
  const global = miembros.filter((m) => ramaDe(m) == null);

  return (
    <div>
      <div className="mb-4 flex items-center justify-between">
        <p className="text-sm text-muted-foreground">
          {miembros.filter((m) => m.active).length} activos · {miembros.length} en total
        </p>
        <Button type="button" size="sm" onClick={() => setAgregando(true)}>
          <Plus /> Agregar persona
        </Button>
      </div>

      <Grupo titulo="Vista global · Admins y Master" esMaster={esMaster} miembros={global} guardar={guardar} onActivo={alternarActivo} onBorrar={setConfirmarBorrar} />
      {RAMAS.map((r) => (
        <Grupo
          key={r}
          titulo={RAMA_LABEL[r]}
          esMaster={esMaster}
          vacio="Nadie en esta rama todavía."
          miembros={miembros.filter((m) => ramaDe(m) === r)}
          guardar={guardar}
          onActivo={alternarActivo}
          onBorrar={setConfirmarBorrar}
          clientes={clientes}
          onCliente={ponerCliente}
        />
      ))}

      {/* Confirmar desactivación de alguien con carga */}
      <Dialog open={!!confirmar} onOpenChange={(o) => !o && setConfirmar(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>¿Desactivar a {confirmar?.name}?</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            Tiene <strong className="text-foreground">{confirmar?.carga} tarea{confirmar?.carga === 1 ? "" : "s"} activa{confirmar?.carga === 1 ? "" : "s"}</strong>. No se borran, pero ya no
            se le podrá asignar trabajo. Puedes reactivarla cuando quieras.
          </p>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setConfirmar(null)}>
              Cancelar
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={() => {
                if (confirmar) guardar(confirmar.id, { active: false });
                setConfirmar(null);
              }}
            >
              <UserRoundX /> Desactivar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Confirmar BORRADO (hard delete) */}
      <Dialog open={!!confirmarBorrar} onOpenChange={(o) => !o && setConfirmarBorrar(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>¿Borrar a {confirmarBorrar?.name}?</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            Se elimina de forma permanente. Si ya tiene historial en tareas, no se podrá
            borrar — mejor desactívala. Un admin no puede borrar a otro admin: sólo el
            Master Builder.
          </p>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setConfirmarBorrar(null)}>
              Cancelar
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={() => {
                const m = confirmarBorrar;
                setConfirmarBorrar(null);
                if (m) borrar(m);
              }}
            >
              <Trash2 /> Borrar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AgregarPersona
        open={agregando}
        onOpenChange={setAgregando}
        onCreado={(m) => setMiembros((ms) => [...ms, m])}
      />
    </div>
  );
}

/** Envío MANUAL de la invitación (correo de bienvenida). No hay envío automático al
 *  dar de alta: el admin lo dispara cuando la persona está lista. Necesita email. */
function BotonInvitar({ m }: { m: MiembroRow }) {
  const [pending, start] = useTransition();
  const enviar = () =>
    start(async () => {
      const res = await enviarInvitacion(m.id);
      if (res.ok) toast.success(`Invitación enviada a ${m.name}.`);
      else toast.error(res.error ?? "No se pudo enviar.");
    });
  const sinEmail = !m.email;
  return (
    <button
      type="button"
      onClick={enviar}
      disabled={pending || sinEmail}
      aria-label={`Enviar invitación a ${m.name}`}
      title={sinEmail ? "Agrégale un correo para invitarla" : "Enviar invitación por correo"}
      className="shrink-0 rounded-md p-1.5 text-muted-foreground hover:bg-secondary hover:text-primary disabled:opacity-40 disabled:hover:bg-transparent disabled:hover:text-muted-foreground"
    >
      <Mail className="size-4" />
    </button>
  );
}

function Grupo({
  titulo,
  vacio,
  esMaster,
  miembros,
  guardar,
  onActivo,
  onBorrar,
  clientes,
  onCliente,
}: {
  titulo: string;
  /** Con esto, el grupo se ve aunque no tenga a nadie. */
  vacio?: string;
  esMaster: boolean;
  miembros: MiembroRow[];
  guardar: (id: string, patch: Partial<MiembroRow>) => void;
  onActivo: (m: MiembroRow, next: boolean) => void;
  onBorrar: (m: MiembroRow) => void;
  /** Cuentas: los clientes entre los que se elige y cómo se guarda cada uno. */
  clientes?: ClienteOpcion[];
  onCliente?: (m: MiembroRow, clientId: string, lleva: boolean) => void;
}) {
  if (miembros.length === 0 && !vacio) return null;
  return (
    <section className="mb-6">
      <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
        {titulo}
      </p>
      {miembros.length === 0 && <p className="text-sm text-muted-foreground">{vacio}</p>}
      <div className="space-y-2">
        {miembros.map((m) => (
          <MiembroCard key={m.id} m={m} esMaster={esMaster} guardar={guardar} onActivo={onActivo} onBorrar={onBorrar} clientes={clientes} onCliente={onCliente} />
        ))}
      </div>
    </section>
  );
}

function MiembroCard({
  m,
  esMaster,
  guardar,
  onActivo,
  onBorrar,
  clientes = [],
  onCliente,
}: {
  m: MiembroRow;
  esMaster: boolean;
  guardar: (id: string, patch: Partial<MiembroRow>) => void;
  onActivo: (m: MiembroRow, next: boolean) => void;
  onBorrar: (m: MiembroRow) => void;
  clientes?: ClienteOpcion[];
  onCliente?: (m: MiembroRow, clientId: string, lleva: boolean) => void;
}) {
  // El rol actual puede no estar en la lista corta (p.ej. un valor viejo): se
  // agrega para no perderlo del selector.
  const roles: string[] = ROLES_ASIGNABLES.includes(m.role as RolAsignable)
    ? [...ROLES_ASIGNABLES]
    : [m.role, ...ROLES_ASIGNABLES];
  // admin/master son globales: no tienen track (vista de todos los equipos).
  const esGlobal = esRolGlobal(m.role);
  // CUALQUIER doer —lead o especialista— puede tener grant multi-track: Real, Normal o
  // ambos (0059, Pedro 2026-09-01). Antes el multi-select era exclusivo del lead y el
  // creative quedaba atado a un solo track con un <select>. El grant efectivo cae al
  // track home mientras no se otorgue nada, así nadie se queda sin alcance.
  const tracksOtorgados =
    m.tracks && m.tracks.length ? m.tracks : m.track ? [m.track] : [];
  // Entrar a Cuentas o salir de ahí borra cosas que no regresan solas (tracks o clientes): se pregunta.
  const moverDeArea = (patch: { role?: string; rama?: Rama }) => {
    const pregunta =
      m.role === "pm"
        ? `¿Sacar a ${m.name} de Cuentas? Pierde la lista de clientes que lleva.`
        : patch.role === "pm" || patch.rama === "cuentas"
          ? `¿Pasar a ${m.name} a Cuentas como Project Manager? Deja su rol y sus tracks de ahora, y empieza sin clientes.`
          : null;
    if (pregunta && !window.confirm(pregunta)) return;
    guardar(m.id, patch);
  };

  return (
    <div
      className={cn(
        "gl-card rounded-xl border border-border bg-card p-3",
        !m.active && "opacity-55",
      )}
    >
      {/* fila 1: identidad + carga + activo */}
      <div className="flex items-center gap-3">
        {/* Su círculo (foto o iniciales). Clic = cambiar su color, como antes. */}
        <label className="relative shrink-0 cursor-pointer rounded-full transition-shadow hover:ring-2 hover:ring-ring/50 focus-within:ring-2 focus-within:ring-ring" title="Cambiar color">
          <PersonaAvatar id={m.id} name={m.name} color={m.color} size="lg" decorativo />
          <input
            type="color"
            value={m.color}
            onChange={(e) => guardar(m.id, { color: e.target.value })}
            aria-label={`Cambiar el color de ${m.name}`}
            className="absolute inset-0 size-full cursor-pointer opacity-0"
          />
        </label>
        <InlineText
          value={m.name}
          onSave={(v) => v.trim() && guardar(m.id, { name: v.trim() })}
          className="min-w-0 flex-1 font-medium"
          ariaLabel="Nombre"
        />
        {m.es_lead && (
          <span className="shrink-0 rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-medium text-primary">
            Lead
          </span>
        )}
        <Pill color={m.color} title="Tareas activas asignadas" className="shrink-0">
          {m.carga} activa{m.carga === 1 ? "" : "s"}
        </Pill>
        <label className="flex shrink-0 items-center gap-1.5 text-[11px] text-muted-foreground">
          <Switch checked={m.active} onCheckedChange={(v) => onActivo(m, v)} aria-label="Activo" />
          Activo
        </label>
        <BotonInvitar m={m} />
        <button
          type="button"
          onClick={() => onBorrar(m)}
          aria-label={`Borrar a ${m.name}`}
          title="Borrar persona"
          className="shrink-0 rounded-md p-1.5 text-muted-foreground hover:bg-secondary hover:text-destructive"
        >
          <Trash2 className="size-4" />
        </button>
      </div>

      {/* fila 2: controles */}
      <div className="mt-3 grid gap-2 border-t border-border pt-3 sm:grid-cols-2 lg:grid-cols-4">
        <Campo label="Rama">
          {esGlobal ? (
            <span
              className="flex h-8 items-center rounded-md border border-dashed border-border px-2 text-sm text-muted-foreground"
              title="Admin/Master son globales: no pertenecen a una rama"
            >
              Global · todas
            </span>
          ) : (
            <select
              value={m.rama}
              onChange={(e) => moverDeArea({ rama: e.target.value as Rama })}
              aria-label={`Rama de ${m.name}`}
              className="h-8 w-full rounded-md border border-input bg-background px-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {RAMAS.map((r) => (
                <option key={r} value={r}>{RAMA_LABEL[r]}</option>
              ))}
            </select>
          )}
        </Campo>
        <Campo label="Rol">
          <select
            value={m.role}
            onChange={(e) => moverDeArea({ role: e.target.value })}
            className="h-8 w-full rounded-md border border-input bg-background px-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {roles.map((r) => (
              <option key={r} value={r}>{rolLabel(r)}</option>
            ))}
          </select>
        </Campo>
        <Campo
          label={m.role === "pm" ? "Clientes que lleva" : "Tracks"}
          hint={esGlobal ? undefined : m.role === "pm" ? (m.clientes.length ? "sólo ve éstos" : "elige al menos uno") : "uno o ambos"}
        >
          {m.role === "pm" ? (
            <ClientesMultiSelect nombre={m.name} clientes={clientes} value={m.clientes} onChange={(id, v) => onCliente?.(m, id, v)} />
          ) : esGlobal ? (
            <span
              className="flex h-8 items-center rounded-md border border-dashed border-border px-2 text-sm text-muted-foreground"
              title="Admin/Master ven todos los equipos — no se acotan a un track"
            >
              Global · sin track
            </span>
          ) : (
            // Lead o especialista: uno o ambos tracks, mismo control.
            <TrackMultiSelect value={tracksOtorgados} onChange={(ts) => guardar(m.id, { tracks: ts })} />
          )}
        </Campo>
        <Campo label="Email">
          <InlineText
            value={m.email ?? ""}
            onSave={(v) => guardar(m.id, { email: v })}
            placeholder="correo@…"
            ariaLabel="Email"
            className="h-8 w-full rounded-md border border-input bg-background px-2 text-sm"
          />
        </Campo>
        <Campo label="Slack" hint="member ID">
          <InlineText
            value={m.slack_user_id ?? ""}
            onSave={(v) => guardar(m.id, { slack_user_id: v })}
            placeholder="U01234…"
            ariaLabel="Slack member ID"
            className="h-8 w-full rounded-md border border-input bg-background px-2 font-mono text-sm"
          />
        </Campo>
        {/* "Puede ser lead" se ELIMINÓ: ser lead se deriva del ROL (Dept Head /
            Lead). El badge "Lead" de arriba y la corona de Workload salen de ahí. */}
        <label className="flex items-center gap-2 text-sm text-foreground" title="Recibe emails de notificación (in-app siempre le llega)">
          <Switch checked={m.notify_email} onCheckedChange={(v) => guardar(m.id, { notify_email: v })} aria-label="Recibe emails" />
          Recibe emails
        </label>
        {/* Lo decide sólo el Master, y el Master siempre entra: su propio acceso no se apaga.
            Cuentas no usa HÜE: sus interruptores no salen (no le servirían de nada). */}
        {m.role !== "pm" && (<>
        <label
          className="flex items-center gap-2 text-sm text-foreground"
          title={m.role === "master" ? "El Master Builder siempre tiene acceso" : esMaster ? "Decide si esta persona ve y usa HÜE Prisma" : "Sólo el Master Builder lo cambia"}
        >
          <Switch
            checked={m.role === "master" || m.prisma_acceso}
            disabled={!esMaster || m.role === "master"}
            onCheckedChange={(v) => guardar(m.id, { prisma_acceso: v })}
            aria-label={`Acceso de ${m.name} a HÜE Prisma`}
          />
          HÜE Prisma
        </label>
        <label
          className="flex items-center gap-2 text-sm text-foreground"
          title={m.role === "master" ? "El Master Builder siempre tiene acceso" : esMaster ? "Decide si esta persona puede crear guión y copy con H.Ü.E" : "Sólo el Master Builder lo cambia"}
        >
          <Switch
            checked={m.role === "master" || m.hue_creativo}
            disabled={!esMaster || m.role === "master"}
            onCheckedChange={(v) => guardar(m.id, { hue_creativo: v })}
            aria-label={`Acceso de ${m.name} a HÜE Creativo`}
          />
          HÜE Creativo
        </label>
        </>)}
        {/* Pool de Talentos (0103): sólo Leads y arriba lo pueden usar, así que el
            interruptor no sale para un especialista (no le serviría de nada). */}
        {(esRolGlobal(m.role) || m.role === "lead") && (
          <label
            className="flex items-center gap-2 text-sm text-foreground"
            title={m.role === "master" ? "El Master Builder siempre tiene acceso" : esMaster ? "Decide si esta persona ve y edita el Pool de Talentos" : "Sólo el Master Builder lo cambia"}
          >
            <Switch
              checked={m.role === "master" || m.talentos_acceso}
              disabled={!esMaster || m.role === "master"}
              onCheckedChange={(v) => guardar(m.id, { talentos_acceso: v })}
              aria-label={`Acceso de ${m.name} al Pool de Talentos`}
            />
            Pool de Talentos
          </label>
        )}
      </div>
    </div>
  );
}

// Grant de tracks: Real / Normal / ambos. Requiere ≥1 (no se puede dejar a nadie sin
// ningún track — no podría ver ni asignar nada).
function TrackMultiSelect({
  value,
  onChange,
}: {
  value: ("real" | "normal")[];
  onChange: (tracks: ("real" | "normal")[]) => void;
}) {
  const has = (t: "real" | "normal") => value.includes(t);
  const toggle = (t: "real" | "normal") => {
    const next = has(t) ? value.filter((x) => x !== t) : [...value, t];
    if (!next.length) return; // necesita al menos un track
    onChange(next);
  };
  const chip = (t: "real" | "normal", label: string) => (
    <button
      type="button"
      onClick={() => toggle(t)}
      aria-pressed={has(t)}
      className={cn(
        "flex h-8 flex-1 items-center justify-center gap-1.5 rounded-md border px-2 text-sm transition-colors",
        has(t)
          ? "border-primary bg-primary/10 text-primary"
          : "border-input text-muted-foreground hover:border-primary",
      )}
    >
      {has(t) && <Check className="size-3.5" />}
      {label}
    </button>
  );
  return (
    <div className="flex gap-1.5" role="group" aria-label="Tracks">
      {chip("real", "Real")}
      {chip("normal", "Normal")}
    </div>
  );
}

/** Los clientes de un Project Manager (0130): un botón por cliente; sin ninguno no ve nada. */
function ClientesMultiSelect({
  nombre,
  clientes,
  value,
  onChange,
}: {
  nombre: string;
  clientes: ClienteOpcion[];
  value: string[];
  onChange: (clientId: string, lleva: boolean) => void;
}) {
  return (
    <div className="flex flex-wrap gap-1.5" role="group" aria-label={`Clientes de ${nombre}`}>
      {clientes.map((c) => {
        const lleva = value.includes(c.id);
        return (
          <button
            key={c.id}
            type="button"
            onClick={() => onChange(c.id, !lleva)}
            aria-pressed={lleva}
            className={cn(
              "flex h-8 items-center justify-center gap-1.5 rounded-md border px-2 text-sm transition-colors",
              lleva ? "border-primary bg-primary/10 text-primary" : "border-input text-muted-foreground hover:border-primary",
            )}
          >
            {lleva && <Check className="size-3.5" />}
            {c.name}
          </button>
        );
      })}
    </div>
  );
}

function Campo({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    // <label> y no <span>: asocia el rótulo al control de dentro (lector de pantalla).
    <label className="block">
      <span className="mb-0.5 block text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
        {label}
        {hint && <span className="ml-1 font-normal normal-case">· {hint}</span>}
      </span>
      {children}
    </label>
  );
}

// Texto editable inline: guarda al salir/Enter, sólo si cambió.
function InlineText({
  value,
  onSave,
  placeholder,
  className,
  ariaLabel,
}: {
  value: string;
  onSave: (v: string) => void;
  placeholder?: string;
  className?: string;
  ariaLabel: string;
}) {
  const [v, setV] = useState(value);
  // Baseline = último valor externo. Si la prop cambia (p.ej. un revert tras un
  // guardado fallido), se re-sincroniza en render — patrón oficial de React,
  // sin useEffect (evita renders en cascada).
  const [base, setBase] = useState(value);
  if (value !== base) {
    setBase(value);
    setV(value);
  }
  const commit = () => {
    if (v !== base) {
      onSave(v);
      setBase(v);
    }
  };
  return (
    <input
      value={v}
      onChange={(e) => setV(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === "Enter") e.currentTarget.blur();
        if (e.key === "Escape") {
          setV(base);
          e.currentTarget.blur();
        }
      }}
      placeholder={placeholder}
      aria-label={ariaLabel}
      className={cn(
        "bg-transparent outline-none focus-visible:ring-2 focus-visible:ring-ring",
        className,
      )}
    />
  );
}

function AgregarPersona({
  open,
  onOpenChange,
  onCreado,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  onCreado: (m: MiembroRow) => void;
}) {
  const [name, setName] = useState("");
  const [tracks, setTracks] = useState<("real" | "normal")[]>(["real"]);
  const [role, setRole] = useState<RolAsignable>("creative");
  const [rama, setRama] = useState<Rama>("creativo");
  const [color, setColor] = useState("#775cbf");
  const [email, setEmail] = useState("");
  const [slack, setSlack] = useState("");
  const [guardando, setGuardando] = useState(false);
  // admin/master son globales: sin track (el server lo pone null de todos modos).
  const esGlobalNuevo = esRolGlobal(role);
  const esPm = role === "pm";
  // Cuentas ⇔ Project Manager: elegir uno acomoda el otro (la misma regla del servidor).
  const cambiar = (patch: { role?: string; rama?: string }) => {
    const par = acomodarRolRama({ role, rama }, patch);
    if (par.role) setRole(par.role as RolAsignable);
    if (par.rama) setRama(par.rama as Rama);
  };

  const reset = () => {
    setName(""); setTracks(["real"]); setRole("creative"); setRama("creativo");
    setColor("#775cbf"); setEmail(""); setSlack("");
  };

  const crear = async () => {
    setGuardando(true);
    const r = await crearMiembro({
      name, tracks, role, color,
      rama: esGlobalNuevo ? undefined : rama,
      email: email || undefined,
      slack_user_id: slack || undefined,
    });
    setGuardando(false);
    if (r.ok && r.miembro) {
      onCreado(r.miembro);
      toast.success(`${r.miembro.name} agregado`);
      reset();
      onOpenChange(false);
    } else {
      toast.error(r.error ?? "No se pudo crear.");
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => { onOpenChange(o); if (!o) reset(); }}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Agregar persona</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div className="flex items-end gap-2">
            <div className="flex-1">
              <Label htmlFor="f-nombre" className="mb-1 block">Nombre</Label>
              <input id="f-nombre"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Nombre"
                autoFocus
                className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
            </div>
            <input
              type="color"
              value={color}
              onChange={(e) => setColor(e.target.value)}
              aria-label="Color"
              className="size-9 shrink-0 cursor-pointer rounded-md border border-border bg-transparent p-0.5"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <Label htmlFor="f-rama" className="mb-1 block">Rama</Label>
              {esGlobalNuevo ? (
                <span
                  className="flex h-9 items-center rounded-md border border-dashed border-border px-2 text-sm text-muted-foreground"
                  title="Admin/Master son globales: no pertenecen a una rama"
                >
                  Global · todas
                </span>
              ) : (
                <select id="f-rama" value={rama} onChange={(e) => cambiar({ rama: e.target.value })}
                  className="h-9 w-full rounded-md border border-input bg-background px-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring">
                  {RAMAS.map((r) => (
                    <option key={r} value={r}>{RAMA_LABEL[r]}</option>
                  ))}
                </select>
              )}
            </div>
            <div>
              <Label htmlFor="f-rol" className="mb-1 block">Rol</Label>
              <select id="f-rol" value={role} onChange={(e) => cambiar({ role: e.target.value })}
                className="h-9 w-full rounded-md border border-input bg-background px-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring">
                {ROLES_ASIGNABLES.map((r) => (
                  <option key={r} value={r}>{rolLabel(r)}</option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <Label className="mb-1 block">{esPm ? "Clientes" : "Tracks"} {!esGlobalNuevo && !esPm && <span className="text-muted-foreground">(uno o ambos)</span>}</Label>
            {esPm ? (
              <p className="rounded-md border border-dashed border-border px-2 py-2 text-sm text-muted-foreground">
                Al agregarla, elige en su tarjeta qué clientes lleva. Sin clientes no ve ninguno.
              </p>
            ) : esGlobalNuevo ? (
              <span
                className="flex h-9 items-center rounded-md border border-dashed border-border px-2 text-sm text-muted-foreground"
                title="Admin/Master ven todos los equipos — no se acotan a un track"
              >
                Global · sin track
              </span>
            ) : (
              <TrackMultiSelect value={tracks} onChange={setTracks} />
            )}
          </div>
          <div>
            <Label htmlFor="f-email" className="mb-1 block">Email <span className="text-muted-foreground">(opcional)</span></Label>
            <input id="f-email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="correo@…"
              className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring" />
          </div>
          <div>
            <Label htmlFor="f-slack-member-id" className="mb-1 block">Slack member ID <span className="text-muted-foreground">(opcional)</span></Label>
            <input id="f-slack-member-id" value={slack} onChange={(e) => setSlack(e.target.value)} placeholder="U01234…"
              className="h-9 w-full rounded-md border border-input bg-background px-3 font-mono text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring" />
          </div>
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button type="button" disabled={!name.trim() || guardando} onClick={crear}>
            {guardando ? "Agregando…" : "Agregar"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
