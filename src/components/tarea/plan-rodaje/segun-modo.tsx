"use client";

import type { ReactNode } from "react";
import { useWorkspaceView } from "../workspace-provider";

/**
 * El documento de Creativo o el plan de rodaje, según la barra inferior. Los dos se quedan
 * MONTADOS (sólo se esconde uno): cambiar de modo no pierde lo que se estaba escribiendo.
 */
export function SegunModo({ plan, children }: { plan: ReactNode; children: ReactNode }) {
  const { vistaPlan } = useWorkspaceView();
  if (!plan) return <>{children}</>;
  return (
    <>
      <div hidden={vistaPlan} className="space-y-4">
        {children}
      </div>
      <div hidden={!vistaPlan}>{plan}</div>
    </>
  );
}
