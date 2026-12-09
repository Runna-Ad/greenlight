import { notFound } from "next/navigation";
import { Lock } from "lucide-react";

import { getViewAs, esCuentaSoloLectura } from "@/lib/view-as";
import { ROLE_LABEL, canAdmin } from "@/lib/roles";
import { supabaseAdmin, hasSupabase } from "@/lib/supabase-admin";
import { leerAjustesCliente } from "@/lib/ajustes-cliente-db";
import { AjustesClienteVista } from "@/components/admin/ajustes-cliente/ajustes-cliente";

export const dynamic = "force-dynamic";

// Ajustes de un cliente (fase 3 de «clientes a medida»): lo que pregunta el onboarding,
// editable después. Misma puerta que /admin; las acciones vuelven a revisar con el rol real.
export default async function AjustesClientePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const role = await getViewAs();
  if (!canAdmin(role)) {
    return (
      <div className="mx-auto max-w-lg rounded-xl border border-dashed border-border p-8 text-center">
        <Lock className="mx-auto size-5 text-muted-foreground" aria-hidden />
        <p className="mt-3 text-sm text-foreground">Un {ROLE_LABEL[role]} no entra a la configuración.</p>
      </div>
    );
  }
  if (!hasSupabase()) {
    return <p className="text-sm text-muted-foreground">La base de datos no está configurada.</p>;
  }

  let datos;
  try {
    datos = await leerAjustesCliente(supabaseAdmin(), slug);
  } catch (e) {
    return (
      <div role="alert" className="mx-auto max-w-lg rounded-xl border border-dashed border-border p-8 text-center text-sm text-foreground">
        No se pudieron leer los ajustes de este cliente. Recarga la página.
        <p className="mt-1 text-xs text-muted-foreground">{e instanceof Error ? e.message : ""}</p>
      </div>
    );
  }
  if (!datos) notFound();

  // Admin Jr (0113) ve los ajustes con los controles apagados; el servidor ya los rechaza.
  if (await esCuentaSoloLectura()) {
    return (
      <fieldset disabled className="contents">
        <AjustesClienteVista datos={datos} esMaster={false} />
      </fieldset>
    );
  }
  return <AjustesClienteVista datos={datos} esMaster={role === "master"} />;
}
