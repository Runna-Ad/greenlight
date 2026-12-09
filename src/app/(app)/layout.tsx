import { Eye } from "lucide-react";
import { Sidebar } from "@/components/shell/sidebar";
import { tieneAccesoPrisma, tieneAccesoTalentos } from "@/lib/roles";
import { Topbar } from "@/components/shell/topbar";
import { getViewAs } from "@/lib/view-as";
import { getSoy } from "@/lib/soy";
import { countSinLeer } from "./notification-actions";
import { getCurrentUser } from "@/lib/identity";
import { liveTopic } from "@/lib/live";
import { LiveRefresh } from "@/components/shell/live-refresh";
import { cargarAvisosCliente } from "@/lib/avisos-cliente";
import { cargarFotosEquipo } from "@/lib/fotos-equipo";
import { FotosEquipoProvider } from "@/components/ui/persona-avatar";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Resolved on the server from the authenticated session, so the menu comes out
  // already filtered by role and the avatar already named — no flash of a fuller
  // menu before it narrows.
  const [role, soy, avisos, user] = await Promise.all([getViewAs(), getSoy(), countSinLeer(), getCurrentUser()]);
  // Los números rojos del menú del cliente (0101): sólo para un cliente de verdad.
  // Las fotos del equipo para los círculos (0115); el cliente no ve círculos del equipo.
  const [avisosCliente, fotos] = await Promise.all([
    cargarAvisosCliente(user),
    role === "client" || !user ? Promise.resolve({}) : cargarFotosEquipo(),
  ]);

  return (
    <FotosEquipoProvider fotos={fotos}>
    <div className="flex min-h-screen w-full bg-background">
      {/* Live refresh (0062): la página se re-lee sola cuando cambia un estado o una
          asignación. Sin sesión (login apagado en local) no se suscribe a nada. */}
      <LiveRefresh topic={user ? liveTopic(user.userId) : null} />
      {/* Skip link: primer elemento enfocable — evita que el teclado tenga que
          recorrer todo el nav de la Sidebar en cada página para llegar al main. */}
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:border focus:border-ring focus:bg-background focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-foreground focus:shadow-md focus:ring-1 focus:ring-ring/50 focus:outline-none"
      >
        Saltar al contenido principal
      </a>
      <Sidebar
        role={role}
        prismaAcceso={tieneAccesoPrisma(role, soy?.prisma_acceso)}
        talentosAcceso={tieneAccesoTalentos(role, soy?.talentos_acceso)}
        rama={soy?.rama ?? null}
        avisosCliente={avisosCliente}
      />
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar role={role} soy={soy} avisos={avisos} avisosCliente={avisosCliente} />
        {/* Admin Jr (0113): que nunca dude por qué no hay botones de cambiar. */}
        {user?.soloLectura && (
          <div role="status" className="flex items-center gap-2 border-b border-border bg-secondary/60 px-4 py-1.5 text-xs text-muted-foreground md:px-6">
            <Eye className="size-3.5 shrink-0" aria-hidden />
            <span>
              <span className="font-semibold text-foreground">Admin Jr · sólo lectura.</span> Puedes ver todo, pero no cambiar nada.
            </span>
          </div>
        )}
        {/* Sin overflow-y-auto: con la altura sin tope, main no hace scroll (lo
            hace la ventana), y un overflow≠visible aquí ROMPERÍA position:sticky
            de los menús internos. */}
        <main id="main" className="flex-1 p-4 md:p-6">{children}</main>
      </div>
    </div>
    </FotosEquipoProvider>
  );
}
