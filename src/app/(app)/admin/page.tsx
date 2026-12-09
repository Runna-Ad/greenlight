import { Lock } from "lucide-react";

import { getViewAs, esCuentaSoloLectura } from "@/lib/view-as";
import { getSoy } from "@/lib/soy";
import { ROLE_LABEL, canAdmin } from "@/lib/roles";
import { AdminShell } from "@/components/admin/admin-shell";
import {
  listarEquipo,
  listarActividad,
  estadoIntegraciones,
  listarBiblioteca,
  listarMarcasPorCliente,
  listarTipografiasGoogle,
} from "./actions";
import { listarInvitaciones, listarClientesUsuarios } from "./clientes-actions";

export const dynamic = "force-dynamic";
// «Buscar en Slack» recorre la lista de usuarios de cada espacio y puede esperar a Slack.
export const maxDuration = 60;

// El panel de administración. Sólo master/admin. Con el login apagado (beta)
// todos son admin, así que en la práctica está abierto — es a propósito: la app
// no sale de beta test sin login (decisión de Pedro).
export default async function AdminPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; cliente?: string }>;
}) {
  const role = await getViewAs();
  const { tab, cliente } = await searchParams;
  const TABS_VALIDAS = new Set([
    "perfil", "equipo", "invitaciones", "clientes", "marcas",
    "actividad", "notificaciones", "integraciones", "biblioteca", "hue", "papelera",
  ]);
  const initialTab = tab && TABS_VALIDAS.has(tab) ? (tab as never) : undefined;

  if (!canAdmin(role)) {
    return (
      <div className="mx-auto max-w-lg rounded-xl border border-dashed border-border p-8 text-center">
        <Lock className="mx-auto size-5 text-muted-foreground" />
        <p className="mt-3 text-sm text-foreground">
          Un {ROLE_LABEL[role]} no entra a la configuración.
        </p>
      </div>
    );
  }

  const soloLectura = await esCuentaSoloLectura();
  const [equipo, soy, actividad, integraciones, biblioteca, marcas, invitaciones, clientesUsuarios, tipografiasGoogle] =
    await Promise.all([
      listarEquipo(),
      getSoy(),
      listarActividad(),
      estadoIntegraciones(),
      listarBiblioteca(),
      listarMarcasPorCliente(),
      listarInvitaciones(),
      listarClientesUsuarios(),
      listarTipografiasGoogle(),
    ]);

  return (
    <AdminShell
      equipoInicial={equipo}
      soy={soy}
      marcas={marcas}
      tipografiasGoogle={tipografiasGoogle}
      actividad={actividad}
      integraciones={integraciones}
      biblioteca={biblioteca}
      invitaciones={invitaciones}
      clientesUsuarios={clientesUsuarios}
      esMaster={role === "master"}
      soloLectura={soloLectura}
      initialTab={initialTab}
      filtroCliente={cliente}
    />
  );
}
