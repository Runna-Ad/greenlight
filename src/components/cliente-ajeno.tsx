import { Lock } from "lucide-react";

/** Lo que ve un Project Manager al abrir un cliente que no lleva (lib/cuentas-db). */
export function ClienteAjeno() {
  return (
    <div className="mx-auto max-w-lg rounded-xl border border-dashed border-border p-8 text-center">
      <Lock className="mx-auto size-5 text-muted-foreground" aria-hidden />
      <p className="mt-3 text-sm text-foreground">No llevas este cliente.</p>
      <p className="mt-1 text-xs text-muted-foreground">Si te toca, pide a un admin que te lo agregue en Admin › Equipo.</p>
    </div>
  );
}
