"use client";

import { useEffect, useState, useTransition } from "react";
import { Mail, MessageSquare } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { guardarMisAvisos, leerMisAvisos } from "@/app/(app)/mis-avisos-actions";
import { MODOS_AVISO, type CanalAviso, type MisAvisos, type ModoAviso } from "@/lib/avisos-modo";
import { cn } from "@/lib/utils";

/**
 * «Mis avisos» del CLIENTE, desde su menú de cuenta (F5, equipo 2026-12-20): por correo y por
 * Slack, cada pieza, el paquete completo o nada. La campana de su portal no cambia.
 * Se monta sólo mientras está abierto (topbar): cada vez que se abre lee lo guardado desde cero.
 */
export function MisAvisosDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  const [cargado, setCargado] = useState<{ modos: MisAvisos; correo: string | null; slackConectado: boolean } | null>(null);
  const [modos, setModos] = useState<MisAvisos | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [guardando, startGuardar] = useTransition();

  useEffect(() => {
    if (!open) return;
    let vivo = true;
    leerMisAvisos()
      .then((r) => {
        if (!vivo) return;
        if (!r.ok) { setError(r.error); return; }
        setCargado(r);
        setModos(r.modos);
      })
      .catch(() => vivo && setError("No hubo conexión. Intenta de nuevo."));
    return () => { vivo = false; };
  }, [open]);

  const guardar = () => {
    if (!modos) return;
    startGuardar(async () => {
      try {
        const r = await guardarMisAvisos(modos);
        if (!r.ok) { toast.error(r.error); return; }
        toast.success("Listo. Así te avisaremos.");
        onOpenChange(false);
      } catch {
        toast.error("No hubo conexión. Tus avisos no se guardaron.");
      }
    });
  };

  const sinCambios = !!cargado && !!modos && cargado.modos.email === modos.email && cargado.modos.slack === modos.slack;

  return (
    <Dialog open={open} onOpenChange={(v) => !guardando && onOpenChange(v)}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Mis avisos</DialogTitle>
          <DialogDescription>
            Cuándo te escribimos que tienes algo por revisar. En tu portal siempre lo ves, con o sin aviso.
          </DialogDescription>
        </DialogHeader>

        {error ? (
          <p className="text-sm text-destructive">{error}</p>
        ) : !modos || !cargado ? (
          <p className="text-sm text-muted-foreground">Cargando…</p>
        ) : (
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              if (!guardando) guardar();
            }}
          >
            <Canal
              canal="email"
              titulo="Correo"
              Icon={Mail}
              nota={cargado.correo ? `A ${cargado.correo}` : "Tu cuenta no tiene correo: pídele al equipo que lo agregue."}
              valor={modos.email}
              onChange={(v) => setModos({ ...modos, email: v })}
            />
            <Canal
              canal="slack"
              titulo="Slack"
              Icon={MessageSquare}
              nota={
                cargado.slackConectado
                  ? "Por mensaje directo en el Slack de tu empresa."
                  : "Tu empresa todavía no conecta su Slack con Greenlight. Lo que elijas aquí aplica cuando lo conecte."
              }
              valor={modos.slack}
              onChange={(v) => setModos({ ...modos, slack: v })}
            />
            <p className="text-[11px] text-muted-foreground">
              Con un canal apagado tampoco te llegan por ahí las respuestas del equipo a tus cambios.
            </p>
            <DialogFooter>
              <Button type="button" variant="ghost" size="sm" onClick={() => onOpenChange(false)} disabled={guardando}>
                Cancelar
              </Button>
              <Button type="submit" size="sm" disabled={guardando || sinCambios}>
                {guardando ? "Guardando…" : "Guardar"}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}

function Canal({
  canal, titulo, Icon, nota, valor, onChange,
}: {
  canal: CanalAviso;
  titulo: string;
  Icon: typeof Mail;
  nota: string;
  valor: ModoAviso;
  onChange: (v: ModoAviso) => void;
}) {
  return (
    <fieldset className="space-y-1.5">
      <legend className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
        <Icon className="size-4" aria-hidden /> {titulo}
      </legend>
      <p className="text-[11px] text-muted-foreground">{nota}</p>
      <div className="grid gap-1.5 sm:grid-cols-3">
        {MODOS_AVISO.map((m) => (
          <label
            key={m.key}
            className={cn(
              "flex cursor-pointer flex-col gap-0.5 rounded-md border px-2.5 py-2 text-xs transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring",
              valor === m.key ? "border-primary bg-primary/10 text-foreground" : "border-border hover:bg-secondary",
            )}
          >
            <span className="flex items-center gap-1.5 font-medium">
              <input
                type="radio"
                name={`aviso-${canal}`}
                value={m.key}
                checked={valor === m.key}
                onChange={() => onChange(m.key)}
                className="accent-[var(--primary)]"
              />
              {m.label}
            </span>
            <span className="text-[11px] leading-snug text-muted-foreground">{m.hint}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
