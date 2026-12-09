"use client";

import { useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { ArrowDown, ArrowUp } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";

/** Estilo de los campos de texto del panel (igual que Admin › Clientes). */
export const CAMPO =
  "h-9 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground placeholder:text-muted-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60";

export function Seccion({ id, titulo, ayuda, children }: { id: string; titulo: string; ayuda?: ReactNode; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-t`} className="scroll-mt-6">
      <h2 id={`${id}-t`} className="text-lg font-semibold text-foreground">{titulo}</h2>
      {ayuda && <p className="mb-3 mt-0.5 max-w-2xl text-sm text-muted-foreground">{ayuda}</p>}
      <div className="rounded-xl border border-border bg-card p-4 shadow-sm">{children}</div>
    </section>
  );
}

/**
 * Corre una acción del servidor: al terminar avisa, y si salió bien recarga los datos de
 * la página (las acciones ya revalidan la ruta; `refresh` trae las props nuevas).
 */
export function useAccion() {
  const router = useRouter();
  const [pendiente, start] = useTransition();
  const correr = (fn: () => Promise<{ ok: true } | { ok: false; error: string }>, exito?: string, despues?: () => void) =>
    start(async () => {
      let r: { ok: true } | { ok: false; error: string };
      try {
        r = await fn();
      } catch {
        // Sin conexión o el servidor tronó: que se vea, no que parezca guardado.
        toast.error("No se pudo guardar. Revisa tu conexión e intenta otra vez.");
        return;
      }
      if (!r.ok) {
        toast.error(r.error);
        return;
      }
      if (exito) toast.success(exito);
      despues?.();
      router.refresh();
    });
  return { pendiente, correr };
}

/** Mueve un id una posición arriba (-1) o abajo (+1). null = no se puede. */
export function mover<T extends string>(ids: T[], id: T, paso: -1 | 1): T[] | null {
  const i = ids.indexOf(id);
  const j = i + paso;
  if (i < 0 || j < 0 || j >= ids.length) return null;
  const otro = [...ids];
  [otro[i], otro[j]] = [otro[j], otro[i]];
  return otro;
}

export function Flechas({
  nombre, arriba, abajo, disabled,
}: { nombre: string; arriba: (() => void) | null; abajo: (() => void) | null; disabled?: boolean }) {
  return (
    <span className="flex shrink-0">
      <Button size="icon-sm" variant="ghost" aria-label={`Subir ${nombre}`} disabled={disabled || !arriba} onClick={() => arriba?.()}>
        <ArrowUp />
      </Button>
      <Button size="icon-sm" variant="ghost" aria-label={`Bajar ${nombre}`} disabled={disabled || !abajo} onClick={() => abajo?.()}>
        <ArrowDown />
      </Button>
    </span>
  );
}
