"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Check, Plus, ClipboardList, UserPlus, AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { divisionesConBrief, ejemplo, formulaDe, unirConO, type FormularioCliente } from "@/lib/formulario-cliente";
import {
  aCodigoCon,
  ajustarPorFormula,
  combosDeTarjeta,
  faltantesDraft,
  idsIdeaRepetida,
  idsNombreRepetido,
  nextVariantForLetter,
  splitIdeaCode,
  tarjetaEnBlanco,
  vocabDelBrief,
  type BriefHeader,
  type TaskDraft,
} from "@/lib/intake-crear";
import { crearBrief, type NuevaPersona } from "@/app/(app)/[cliente]/briefs/nuevo/actions";
import { TaskCard, type PoolMember } from "./task-card";
import type { PickCard } from "./copy-to-picker";

const uid = () => crypto.randomUUID();
const clone = <T,>(v: T): T => (Array.isArray(v) ? ([...v] as T) : v);

// Tope para "Agregar varias": evita que un click cree cientos de tarjetas en blanco.
const MAX_BULK = 50;

const IDEA_REPETIDA = "# Idea repetido";
const NOMBRE_REPETIDO = "Nombre de archivo repetido";

export function BriefBuilder({
  cliente,
  pool,
  form,
}: {
  cliente: string;
  pool: PoolMember[];
  /** Divisiones, listas, reglas y ejemplos de ESTE cliente (leerFormularioCliente). */
  form: FormularioCliente;
}) {
  const router = useRouter();
  // La página sólo dibuja el formulario si hay al menos una (hasta F5: con Real/Normal).
  const divisiones = divisionesConBrief(form);

  const [header, setHeader] = useState<BriefHeader>({
    divisionId: divisiones[0]?.id ?? null,
    title: "",
    briefName: "",
    mes: "",
  });
  // Un cliente con UNA sola marca (Quiksilver): cada tarjeta nueva ya la trae puesta. Con 2+
  // (DiDi: Card, Préstamos) se elige, como siempre. Misma idea que las divisiones (0 o 1 = no se pregunta).
  const enBlanco = (): TaskDraft => {
    const t = tarjetaEnBlanco(uid());
    return form.marcas.length === 1 ? { ...t, marca: [form.marcas[0]] } : t;
  };
  const [tasks, setTasks] = useState<TaskDraft[]>(() => [enBlanco()]);
  const [expanded, setExpanded] = useState<Record<string, boolean>>(() => {
    const t = tasks[0];
    return t ? { [t.id]: true } : {};
  });
  const [lastTargets, setLastTargets] = useState<string[]>([]);
  const [nBulk, setNBulk] = useState(5);
  const [submitting, setSubmitting] = useState(false);
  const [faltantes, setFaltantes] = useState<string[] | null>(null);

  // Lo que la fórmula del cliente deja fuera no se pide: # Idea se numera solo (A1, A2…)
  // y Versión queda V1. Lo que se ve, se valida y se manda es ESTO (el servidor repite el ajuste).
  const formula = formulaDe(form);
  const efectivas = useMemo(() => ajustarPorFormula(tasks, formula), [tasks, formula]);

  // ── validación en vivo (mismo gate que el servidor, para bloquear el botón) ──
  // Género y Formato van con el código de la lista, como en el servidor (no la etiqueta).
  const divPreview = divisiones.find((d) => d.id === header.divisionId) ?? null;
  const aCodigo = useMemo(
    () => aCodigoCon(vocabDelBrief(form.listas, divPreview?.id ?? null, divPreview?.track ?? "normal"), divPreview?.track ?? "normal"),
    [form.listas, divPreview],
  );
  const problemas = useMemo(() => {
    const repetidas = idsIdeaRepetida(efectivas);
    const nombreRepetido = idsNombreRepetido(efectivas, header.mes, form.reglas, formula, aCodigo);
    const map = new Map<string, string[]>();
    for (const t of efectivas) {
      const m: string[] = [...faltantesDraft(t)];
      if (repetidas.has(t.id)) m.push(IDEA_REPETIDA);
      if (nombreRepetido.has(t.id)) m.push(NOMBRE_REPETIDO);
      if (m.length) map.set(t.id, m);
    }
    return map;
  }, [efectivas, header.mes, form.reglas, formula, aCodigo]);

  const totalEntregables = useMemo(
    () => tasks.reduce((n, t) => n + combosDeTarjeta(t, form.reglas).length, 0),
    [tasks, form.reglas],
  );

  const ready = tasks.length > 0 && problemas.size === 0 && header.title.trim().length > 0;

  // Tarjetas para el selector "copiar a…" (etiqueta + marca/tipo para los atajos).
  const pickCards: PickCard[] = efectivas.map((t, i) => ({
    id: t.id,
    label: (t.numIdea.trim() || `Tarea ${i + 1}`) + (t.concepto ? ` · ${t.concepto.slice(0, 24)}` : ""),
    marca: t.marca[0] ?? "",
    tipo: t.tipoAsset[0] ?? "",
  }));

  // ── mutadores ──
  const division = divisiones.find((d) => d.id === header.divisionId) ?? null;

  const switchDivision = (divisionId: string) => {
    if (divisionId === header.divisionId) return;
    setHeader((h) => ({ ...h, divisionId }));
    // Asignación, Tipo de Asset y Formato tienen pools distintos por división.
    setTasks((prev) => prev.map((t) => ({ ...t, asignacion: [], tipoAsset: [], formato: [] })));
  };

  const setChip = (id: string, key: keyof TaskDraft) => (updater: (prev: string[]) => string[]) =>
    setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, [key]: updater(t[key] as string[]) } : t)));

  const setText = (id: string, key: keyof TaskDraft, value: string) =>
    setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, [key]: value } : t)));

  const copyField = (sourceId: string, key: keyof TaskDraft, targetIds: string[]) => {
    setTasks((prev) => {
      const src = prev.find((t) => t.id === sourceId);
      if (!src) return prev;
      const val = clone(src[key]);
      return prev.map((t) => (targetIds.includes(t.id) ? { ...t, [key]: val } : t));
    });
    setLastTargets(targetIds); // recuerda para el próximo campo
  };

  // Copiar VARIOS campos a la vez a las tarjetas elegidas (3er gesto).
  const copyFields = (sourceId: string, keys: (keyof TaskDraft)[], targetIds: string[]) => {
    setTasks((prev) => {
      const src = prev.find((t) => t.id === sourceId);
      if (!src) return prev;
      const patch: Partial<TaskDraft> = {};
      for (const k of keys) (patch as Record<string, unknown>)[k] = clone(src[k]);
      return prev.map((t) => (targetIds.includes(t.id) ? { ...t, ...patch } : t));
    });
    setLastTargets(targetIds);
  };

  const addTasks = (n: number) => {
    const count = Math.min(MAX_BULK, Math.max(1, n));
    const nuevas = Array.from({ length: count }, () => enBlanco());
    setTasks((prev) => [...prev, ...nuevas]);
    setExpanded((e) => ({ ...e, [nuevas[0].id]: true }));
  };

  const duplicate = (id: string) => {
    setTasks((prev) => {
      const i = prev.findIndex((t) => t.id === id);
      if (i < 0) return prev;
      const src = prev[i];
      const { letter } = splitIdeaCode(src.numIdea);
      const variant = nextVariantForLetter(prev, letter);
      const copia: TaskDraft = {
        ...src,
        id: uid(),
        // Copiar TODO menos la identidad: # Idea avanza a la siguiente variante
        // libre de su familia (A1 → A2) para no chocar en la base.
        numIdea: src.numIdea.trim() ? `${letter}${variant}` : "",
        entrega: [...src.entrega],
        asignacion: [...src.asignacion],
        marca: [...src.marca],
        plataforma: [...src.plataforma],
        tipoAsset: [...src.tipoAsset],
        formato: [...src.formato],
        tamano: [...src.tamano],
        genero: [...src.genero],
      };
      const next = [...prev];
      next.splice(i + 1, 0, copia);
      setExpanded((e) => ({ ...e, [copia.id]: true }));
      return next;
    });
  };

  const remove = (id: string) =>
    setTasks((prev) => (prev.length === 1 ? prev : prev.filter((t) => t.id !== id)));

  const submit = async (nuevos?: NuevaPersona[]) => {
    setSubmitting(true);
    try {
      const r = await crearBrief(cliente, { header, tasks: efectivas }, nuevos);
      if (r.ok) {
        toast.success(`Brief creado — ${r.created} tarea${r.created === 1 ? "" : "s"}, ${r.assets} entregable${r.assets === 1 ? "" : "s"}`);
        router.push(`/${cliente}/briefs`);
        router.refresh();
        return;
      }
      // Fail-safe: hay personas nombradas que no están en la plataforma → preguntar.
      if (r.personasFaltantes?.length && !nuevos) {
        setFaltantes(r.personasFaltantes);
        return;
      }
      setFaltantes(null);
      if (r.blocked.length) {
        toast.error(`${r.blocked.length} tarjeta(s) con datos faltantes: ${r.blocked.map((b) => b.titulo).join(", ")}`);
      } else {
        toast.error(r.errors.join(" · ") || "No se pudo crear el brief");
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl pb-28">
      <div className="mb-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-primary">
        {cliente} · Nuevo brief
      </div>
      <h1 className="mb-5 text-2xl font-semibold text-foreground">Capturar brief</h1>

      {/* ── Encabezado del brief (aplica a todas las tareas) ── */}
      <section className="gl-card mb-5 rounded-xl border border-border bg-card p-5">
        {/* Selector de división: sólo si el cliente tiene más de una (con una, se guarda sola). */}
        {divisiones.length > 1 && (
          <div className="mb-4">
            <Label id="division-pregunta" className="mb-2 block">¿{unirConO(divisiones.map((d) => d.nombre))}?</Label>
            <div role="group" aria-labelledby="division-pregunta" className="flex flex-wrap gap-2">
              {divisiones.map((d) => (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => switchDivision(d.id)}
                  aria-pressed={header.divisionId === d.id}
                  className={cn(
                    "flex-1 min-w-[200px] rounded-lg border p-3 text-left transition-colors",
                    header.divisionId === d.id ? "border-primary bg-primary/10" : "border-input hover:border-primary",
                  )}
                >
                  <span className="flex items-center gap-2 font-semibold text-foreground">
                    {header.divisionId === d.id && <Check className="size-4 text-primary" />}
                    {d.nombre}
                  </span>
                  {d.descripcion && (
                    <span className="mt-0.5 block text-xs text-muted-foreground">{d.descripcion}</span>
                  )}
                </button>
              ))}
            </div>
            <p className="mt-2 text-xs text-muted-foreground">
              {divisiones.length === 2 ? (
                <>Un brief es {divisiones[0].nombre} <em>o</em> {divisiones[1].nombre}</>
              ) : (
                <>Un brief es de una sola división</>
              )}{" "}
              — cambia las opciones de Asignación, Tipo de Asset y Formato de todas las tareas.
            </p>
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <Label htmlFor="f-t-tulo-del-brief" className="mb-1 block">Título del brief</Label>
            <input id="f-t-tulo-del-brief"
              value={header.title}
              onChange={(e) => setHeader((h) => ({ ...h, title: e.target.value }))}
              placeholder="Brief 05/08"
              className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </div>
          <div>
            <Label htmlFor="f-brief-name" className="mb-1 block">Brief Name</Label>
            <input id="f-brief-name"
              value={header.briefName}
              onChange={(e) => setHeader((h) => ({ ...h, briefName: e.target.value }))}
              placeholder={ejemplo(form, "brief_name")}
              className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </div>
          <div>
            <Label htmlFor="f-mes" className="mb-1 block">Mes</Label>
            <input id="f-mes"
              value={header.mes}
              onChange={(e) => setHeader((h) => ({ ...h, mes: e.target.value }))}
              placeholder={ejemplo(form, "mes")}
              className="h-9 w-full rounded-md border border-input bg-background px-3 font-mono text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </div>
        </div>
      </section>

      {/* ── Tareas ── */}
      <div className="mb-3 flex items-center justify-between">
        <p className="text-sm font-semibold text-foreground">
          {tasks.length} tarea{tasks.length === 1 ? "" : "s"}
        </p>
        <div className="flex items-center gap-2">
          <Button type="button" variant="outline" size="sm" onClick={() => addTasks(1)}>
            <Plus /> Agregar tarea
          </Button>
          <div className="flex items-center gap-1 rounded-md border border-input px-1.5">
            <input
              type="number"
              min={1}
              max={MAX_BULK}
              value={nBulk}
              onChange={(e) => setNBulk(Math.min(MAX_BULK, Math.max(1, Number(e.target.value) || 1)))}
              aria-label="Cuántas tareas agregar"
              className="h-8 w-12 bg-transparent text-center text-sm outline-none"
            />
            <Button type="button" variant="ghost" size="sm" onClick={() => addTasks(nBulk)}>
              Agregar varias
            </Button>
          </div>
        </div>
      </div>

      <div className="space-y-3">
        {efectivas.map((t, i) => (
          <TaskCard
            key={t.id}
            task={t}
            index={i}
            division={division}
            form={form}
            pool={pool}
            expanded={!!expanded[t.id]}
            onToggle={() => setExpanded((e) => ({ ...e, [t.id]: !e[t.id] }))}
            onChip={(key, updater) => setChip(t.id, key)(updater)}
            onText={(key, value) => setText(t.id, key, value)}
            onCopy={(key, ids) => copyField(t.id, key, ids)}
            onCopyFields={(keys, ids) => copyFields(t.id, keys, ids)}
            onDuplicate={() => duplicate(t.id)}
            onRemove={() => remove(t.id)}
            cards={pickCards}
            lastTargets={lastTargets}
            mes={header.mes}
            blocked={problemas.get(t.id)?.filter((p) => p !== IDEA_REPETIDA && p !== NOMBRE_REPETIDO)}
            ideaRepetida={problemas.get(t.id)?.includes(IDEA_REPETIDA)}
            nombreRepetido={problemas.get(t.id)?.includes(NOMBRE_REPETIDO)}
          />
        ))}
      </div>

      {/* ── Barra fija de guardado ── */}
      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-border bg-background/90 backdrop-blur">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-4 px-4 py-3">
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <ClipboardList className="size-4" />
            {tasks.length} tarea{tasks.length === 1 ? "" : "s"} · {totalEntregables} entregable{totalEntregables === 1 ? "" : "s"}
          </p>
          <div className="flex items-center gap-3">
            {!ready && (
              <span className="hidden text-xs text-muted-foreground sm:inline">
                {header.title.trim() ? `${problemas.size} tarjeta(s) por completar` : "Falta el título del brief"}
              </span>
            )}
            <Button type="button" disabled={!ready || submitting} onClick={() => submit()}>
              {submitting ? "Creando…" : "Crear brief"}
            </Button>
          </div>
        </div>
      </div>

      {faltantes && (
        <FaltantesDialog
          nombres={faltantes}
          submitting={submitting}
          onCancel={() => setFaltantes(null)}
          onConfirm={(nuevos) => submit(nuevos)}
        />
      )}
    </div>
  );
}

/**
 * Fail-safe: el brief nombró personas que no están en la plataforma. Se listan
 * para darlas de alta como Especialista, con correo opcional (se llena solo al
 * entrar) y la opción de mandarles un correo de bienvenida.
 */
function FaltantesDialog({
  nombres,
  submitting,
  onCancel,
  onConfirm,
}: {
  nombres: string[];
  submitting: boolean;
  onCancel: () => void;
  onConfirm: (nuevos: NuevaPersona[]) => void;
}) {
  const [emails, setEmails] = useState<Record<string, string>>({});
  const [enviar, setEnviar] = useState(true);

  const confirmar = () =>
    onConfirm(nombres.map((n) => ({ nombre: n, email: emails[n]?.trim() || null, enviarCorreo: enviar })));

  return (
    // Dialog compartido (Radix): trampa de foco, Escape para cerrar y restauración
    // del foco de forma nativa. Se mantiene abierto mientras se está guardando para
    // que no se pueda cancelar a media creación (igual que el botón Cancelar deshabilitado).
    <Dialog open onOpenChange={(o) => { if (!o && !submitting) onCancel(); }}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <div className="flex items-start gap-3">
            <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/10">
              <UserPlus className="size-4 text-primary" />
            </span>
            <div>
              <DialogTitle className="text-base font-semibold text-foreground">
                Personas nuevas en el brief
              </DialogTitle>
              <DialogDescription className="mt-0.5 text-sm text-muted-foreground">
                Estas personas todavía no están en la plataforma. ¿Las agrego al equipo como Especialista?
                Pon su correo <span className="font-medium text-foreground">@runna.com.mx</span> — el mismo
                con el que iniciarán sesión: así al entrar reclaman su usuario y ven estas tareas.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <ul className="space-y-2">
          {nombres.map((n, i) => (
            <li key={n} className="flex items-start gap-2">
              <span className="mt-2 w-28 shrink-0 truncate text-sm font-medium text-foreground">{n}</span>
              <div className="flex-1">
                <input
                  type="email"
                  placeholder="correo @runna.com.mx"
                  aria-label={`Correo de ${n}`}
                  autoFocus={i === 0}
                  value={emails[n] ?? ""}
                  onChange={(e) => setEmails((m) => ({ ...m, [n]: e.target.value }))}
                  className="h-9 w-full rounded-md border border-input bg-background px-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
                />
                {!emails[n]?.trim() && (
                  <p className="mt-1 flex items-start gap-1 text-[11px] leading-snug text-status-corrections">
                    <AlertTriangle className="mt-px size-3 shrink-0" />
                    Sin correo entrará como usuario nuevo y no verá estas tareas.
                  </p>
                )}
              </div>
            </li>
          ))}
        </ul>

        <label className="flex items-center gap-2 text-sm text-muted-foreground">
          <input type="checkbox" checked={enviar} onChange={(e) => setEnviar(e.target.checked)} className="size-4" />
          Enviarles un correo de bienvenida (a quienes tengan correo)
        </label>

        <DialogFooter>
          <Button type="button" variant="outline" disabled={submitting} onClick={onCancel}>
            Cancelar
          </Button>
          <Button type="button" disabled={submitting} onClick={confirmar}>
            {submitting ? "Agregando…" : "Agregar y crear brief"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
