import { Lock } from "lucide-react";
import { redirect } from "next/navigation";
import { getViewAs } from "@/lib/view-as";
import { getCurrentUser } from "@/lib/identity";
import { supabaseAdmin, hasSupabase } from "@/lib/supabase-admin";
import { createClient } from "@/lib/supabase/server";
import { leerPerfil, esClienteAprobado } from "@/lib/auth/acceso-cliente";
import { ROLE_LABEL, canSee } from "@/lib/roles";
import { cargarPortal, cargarTareaPortal, cargarArchivoPaquetes } from "./portal-data";
import { PortalShell } from "@/components/portal/portal-shell";
import { PortalTarea } from "@/components/portal/portal-tarea";
import { PortalListaTareas } from "@/components/portal/portal-lista-tareas";
import { PortalHome } from "@/components/portal/portal-home";
import { PortalArchivo } from "@/components/portal/portal-archivo";
import { MarcarArchivoVisto } from "@/components/portal/marcar-archivo-visto";
import { leerArchivoVisto } from "@/lib/avisos-cliente";
import { bucketPortal, estadoBriefPanel, type BucketPortal } from "@/lib/portal-bucket";
import { idDeUnidad, leerUnidad, unidadPedida, unidadesDePaquete } from "@/lib/portal-paquetes";
import type { ReactNode } from "react";
import { cookies } from "next/headers";
import { filtrarMias, COOKIE_MIS_TAREAS } from "@/lib/revisor-cliente";
import { revisoresDe, usuariosCliente } from "@/lib/revisor-cliente-data";
import { puedeVerCliente } from "@/lib/cuentas-db";
import { ClienteAjeno } from "@/components/cliente-ajeno";
import { RevisorPortalProvider, MisTareasToggle, type RevisorPortalValor } from "@/components/portal/revisor-portal";

export const dynamic = "force-dynamic";

/** ¿Por qué hay sesión pero no identidad? Sólo "access-revoked" si el perfil dice active=false. */
async function motivoSinIdentidad(): Promise<"access-revoked" | "sesion"> {
  try {
    const {
      data: { user },
    } = await (await createClient()).auth.getUser();
    const perfil = user ? await leerPerfil({ id: user.id }) : null;
    return perfil && perfil !== "error" && !perfil.active ? "access-revoked" : "sesion";
  } catch {
    return "sesion";
  }
}

function PortalDenegado({ mensaje }: { mensaje: string }) {
  return (
    <div className="mx-auto max-w-lg rounded-xl border border-dashed border-border p-8 text-center">
      <Lock className="mx-auto size-5 text-muted-foreground" />
      <p className="mt-3 text-sm text-foreground">{mensaje}</p>
    </div>
  );
}

export default async function PortalPage({
  params,
  searchParams,
}: {
  params: Promise<{ cliente: string }>;
  searchParams: Promise<{ marca?: string; brief?: string; tarea?: string; vista?: string }>;
}) {
  const { cliente } = await params;
  const sp = await searchParams;
  const [role, user] = await Promise.all([getViewAs(), getCurrentUser()]);

  // Sesión viva pero SIN identidad (cliente revocado a media sesión): sin esto el rol caía
  // a 'creative' y el cliente veía "Un Especialista no entra al portal" + nav interna.
  // El proxy no cubre las rutas del portal (no consulta el rol ahí), así que se cierra
  // aquí. Sólo con el muro de login encendido: con él apagado no hay sesión que revocar.
  // "Sin identidad" también sale de una lectura FALLIDA de la BD: ahí se pide volver a
  // entrar, no se le dice a un cliente activo que su acceso fue dado de baja.
  if (process.env.AUTH_ENABLED === "true" && !user) redirect(`/portal/login?error=${await motivoSinIdentidad()}`);

  if (!canSee(role, "portal")) {
    return <PortalDenegado mensaje={`Un ${ROLE_LABEL[role]} no entra al portal.`} />;
  }

  // Quién puede ACTUAR como cliente en el portal (aprobar / pedir cambios), vs. sólo
  // VERLO. El portal es FUNCIONAL, no una preview (esa vive en la tarea: Vista
  // cliente/editor). Reglas (Pedro 2026-08-21):
  //   · client → sólo SU marca (nunca otra por editar el slug).
  //   · master → puede actuar (reproducir/probar una queja del cliente).
  //   · admin  → VE el portal pero SÓLO-LECTURA (no actúa como cliente).
  //   · pm     → en los clientes que lleva, pide cambios a nombre del cliente; no aprueba (F1).
  //   · lead   → ni entra (lo corta canSee arriba).
  const esCuentas = role === "pm";
  if (!(await puedeVerCliente(cliente))) return <ClienteAjeno />;
  let puedeActuar = role === "master" || esCuentas;
  if (role === "client") {
    let esSuyo = false;
    if (user?.clientId && hasSupabase()) {
      const { data: reqClient } = await supabaseAdmin()
        .from("clients")
        .select("id")
        .eq("slug", cliente)
        .maybeSingle();
      esSuyo = (reqClient as { id: string } | null)?.id === user.clientId;
    }
    if (!esSuyo) {
      // URL vieja o de otra marca → a SU portal (no un callejón sin salida).
      const propio = user?.clientId ? await leerPerfil({ id: user.userId }) : null;
      if (esClienteAprobado(propio)) redirect(`/${propio.slug}/portal`);
      return <PortalDenegado mensaje="Este portal no es de tu marca." />;
    }
    puedeActuar = true;
  }

  // Se pasa el brief que se está viendo (`sp.brief`) para que, si está archivado, cargue SU
  // detalle además de los no-archivados (carga acotada — ver cargarPortal).
  // `?brief=` puede traer "<brief>.<paquete>" (portal por paquete): para cargar sólo cuenta el brief.
  const briefParam = sp.brief ? leerUnidad(sp.brief) : null;
  const cargado = await cargarPortal(cliente, briefParam?.briefId);
  if (!cargado) {
    return (
      <div className="mx-auto max-w-lg rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
        No se encontró el cliente «{cliente}».
      </div>
    );
  }

  // ── Revisor del cliente (0099) ── quién revisa cada pieza, y las opciones del selector.
  // cliente = lo cambia siempre; equipo = la misma regla del tablero (master siempre, admin en
  // «Con Cliente» / «En cambios»); los demás sólo ven.
  const { data: cliRow } = hasSupabase()
    ? await supabaseAdmin().from("clients").select("id").eq("slug", cliente).maybeSingle<{ id: string }>()
    : { data: null };
  const clientIdPortal = cliRow?.id ?? null;
  const modoRevisor: RevisorPortalValor["modo"] =
    role === "client" && puedeActuar
      ? "cliente"
      : (role === "master" || role === "admin") && !user?.soloLectura // Admin Jr (0113) sólo ve
        ? "equipo"
        : "lectura";
  const idsPortal = [...cargado.briefs.flatMap((b) => b.tasks.map((t) => t.id)), ...cargado.produccion.map((p) => p.id)];
  const [revisores, revisorOpciones] = await Promise.all([
    revisoresDe(idsPortal, clientIdPortal),
    modoRevisor !== "lectura" && clientIdPortal ? usuariosCliente(clientIdPortal) : Promise.resolve([]),
  ]);
  // «Mis tareas» (?mias=1, sólo usuarios cliente): se filtra AQUÍ, antes de todo, para que panel,
  // contadores, paquetes y navegación salgan de la misma lista.
  const soyCliente = role === "client" && !!user;
  // Se guarda en una cookie (no en la URL) para que siga puesta al navegar entre piezas.
  const yo = soyCliente ? user!.userId : null;
  const mias = !!yo && (await cookies()).get(COOKIE_MIS_TAREAS)?.value === yo;
  const data = mias
    ? {
        ...cargado,
        briefs: cargado.briefs
          .map((b) => ({ ...b, tasks: filtrarMias(b.tasks, revisores, yo, true) }))
          .filter((b) => b.tasks.length > 0 || cargado.produccion.some((p) => p.briefId === b.id && revisores[p.id]?.id === yo)),
        produccion: filtrarMias(cargado.produccion, revisores, yo, true),
      }
    : cargado;
  const valorRevisor: RevisorPortalValor = { revisores, opciones: revisorOpciones, soyId: yo, modo: modoRevisor, rol: role };
  const herramientas = yo ? <MisTareasToggle activo={mias} soyId={yo} /> : null;
  const conRevisor = (n: ReactNode) => <RevisorPortalProvider valor={valorRevisor}>{n}</RevisorPortalProvider>;

  if (mias && !data.briefs.length && !data.produccion.length) {
    return conRevisor(
      <PortalShell cliente={{ name: data.cliente.name, logoUrl: data.cliente.logoUrl, brandColor: data.cliente.brandColor }}
        briefs={[]} selBriefId={null} selTareaId={null} vistaBucket={null} marcaId={null} backHref={null} backLabel=""
        mostrarNav={false} herramientas={herramientas}
        vista={
          <p className="mx-auto max-w-lg rounded-xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
            No tienes piezas asignadas. Apaga «Mis tareas» para ver todas.
          </p>
        } />,
    );
  }

  // ── Navegación por NIVELES (Fase 2): MARCA → BRIEFS → TAREA. Marca es un FILTRO sobre
  //    tareas (un brief abarca ambas marcas). Se autosaltan los niveles de un solo item. ──
  const marca = data.cliente.brandColor;
  const clienteInfo = { name: data.cliente.name, logoUrl: data.cliente.logoUrl, brandColor: marca };
  const marcas = data.marcas;
  // "Ahora" se fija en el SERVIDOR (hora de la request, en `cargarPortal`): el split panel/archivo
  // por edad del greenlit es determinista en el render y no desajusta la hidratación.
  const ahora = data.ahora;

  // Sin trabajo client-facing → estado vacío (el shell lo pinta con !briefs && !vista).
  if (!marcas.length) {
    return conRevisor(<PortalShell cliente={clienteInfo} briefs={[]} selBriefId={null} selTareaId={null} vistaBucket={null} marcaId={null} backHref={null} backLabel="" mostrarNav={false} vista={null} />);
  }

  // NIVEL 0 — VISTA GENERAL (home): sin ningún parámetro de navegación, el cliente aterriza en el
  // panel (cola de aprobación + contadores por estado + avance por brief). Los enlaces del panel
  // llevan ?marca=&brief=&tarea= → salen del home y toma el relevo la navegación por niveles.
  const enHome = !sp.marca && !sp.brief && !sp.tarea && !sp.vista;
  if (enHome) {
    return conRevisor(
      <PortalShell cliente={clienteInfo} briefs={[]} selBriefId={null} selTareaId={null}
        vistaBucket={null} marcaId={null} backHref={null} backLabel="" mostrarNav={false} herramientas={herramientas}
        vista={<PortalHome cliente={clienteInfo} marcas={marcas} briefs={data.briefs} produccion={data.produccion} ahora={ahora} nArchivadas={data.archivadas.length} esDidi={data.esDidi} />} />,
    );
  }

  // Pestaña ARCHIVO — briefs completados hace >15 días (fuera del panel). Nivel propio, sin marca;
  // el split ≤15d/>15d lo hace `estadoBriefPanel` sobre `greenlitAt` (misma fuente que el panel).
  if (sp.vista === "archivo") {
    // Los paquetes Greenlit (con su carpeta de Drive) + los briefs archivados viejos que no
    // tienen paquetes (de antes de 0097), para que ninguno salga dos veces.
    // Un cliente de verdad: su visita anterior marca «Nuevo», y abrirlo guarda la de hoy (0101).
    const yoCliente = await getCurrentUser();
    const esCliente = yoCliente?.role === "client";
    const [paquetesArchivo, vistoAt] = await Promise.all([
      cargarArchivoPaquetes(cliente, data.grupoDe),
      esCliente ? leerArchivoVisto(yoCliente.userId) : Promise.resolve(undefined),
    ]);
    const conPaquete = new Set(paquetesArchivo.map((p) => p.briefGrupoId).filter(Boolean));
    const briefsSinPaquete = data.archivadas.filter((b) => !conPaquete.has(b.id));
    return (
      <PortalShell cliente={clienteInfo} briefs={[]} selBriefId={null} selTareaId={null}
        vistaBucket={null} marcaId={null} backHref={null} backLabel="" mostrarNav={false}
        vista={<>
          {esCliente && <MarcarArchivoVisto />}
          <PortalArchivo cliente={clienteInfo} paquetes={paquetesArchivo} archivadas={briefsSinPaquete} vistoAt={vistoAt} />
        </>} />
    );
  }

  // El brief pedido, traducido al brief del cliente: un link viejo con el id de una pestaña
  // (Real o Normal) abre el brief que las junta (0097).
  const briefPedido = briefParam
    ? (Object.hasOwn(data.grupoDe, briefParam.briefId) ? data.grupoDe[briefParam.briefId] : briefParam.briefId)
    : undefined;
  // La unidad pedida con el brief ya traducido ("<brief>.<paquete>", o el brief solo si el link es viejo).
  const unidadParam = briefPedido
    ? (briefParam?.paqueteId === undefined ? briefPedido : idDeUnidad(briefPedido, briefParam.paqueteId))
    : undefined;

  // Marca seleccionada (auto-salto si hay UNA sola marca). Los enlaces del panel/archivo SIEMPRE
  // traen ?marca, así que un `!marcaSel` sólo pasa con una URL a mano/rota en un cliente
  // multi-marca → de vuelta al panel. Ya NO hay grid de MARCAS ni de BRIEFS: el panel es el hub
  // (filtra por marca con chips) y el salto entre briefs vive en el nav de la tarea. (Pedro 2026-09-09)
  const marcaValida = sp.marca && marcas.some((m) => m.id === sp.marca) ? sp.marca : null;
  let marcaSel = marcaValida ?? (marcas.length === 1 ? marcas[0].id : null);
  // El Archivo enlaza sin marca (?brief=Y); si falta, se deriva del brief YA cargado (briefPedido).
  if (!marcaSel && briefPedido) {
    marcaSel = data.briefs.find((b) => b.id === briefPedido)?.tasks[0]?.marcaId ?? null;
  }
  if (!marcaSel) redirect(`/${cliente}/portal`);

  // Briefs FILTRADOS a la marca (sólo sus tareas; un brief que abarca dos marcas aparece bajo ambas).
  const briefsMarca = data.briefs
    .map((b) => ({ ...b, tasks: b.tasks.filter((t) => t.marcaId === marcaSel) }))
    .filter((b) => b.tasks.length > 0);

  // NIVEL de TAREA, por PAQUETE (Pedro 2026-11-12): el cliente entra a un paquete y sólo ve sus
  // piezas — pestañas, flechas y listas. El selector de arriba lista paquetes con su brief.
  const unidades = unidadesDePaquete(briefsMarca);
  const briefObj = unidadPedida(unidades, unidadParam, sp.tarea) ?? undefined;
  const briefSel = briefObj?.id ?? null;
  const vistaBucket: BucketPortal | null = sp.vista === "revision" || sp.vista === "aprobado" ? sp.vista : null;
  // Atrás: al ARCHIVO si el brief que ves está archivado (completado hace >15d), si no al INICIO
  // (el panel). Se DERIVA del estado del brief, no de un marcador en la URL → correcto aunque
  // saltes entre briefs por el nav. Nunca vuelve a un grid (ya no existen).
  const backAlArchivo = !!briefObj && estadoBriefPanel(briefObj.greenlitAt, ahora) === "archivado";
  const backHref = backAlArchivo ? "?vista=archivo" : "?";
  const backLabel = backAlArchivo ? "el archivo" : "el inicio";

  if (vistaBucket) {
    const tareasBucket = (briefObj?.tasks ?? []).filter((t) => bucketPortal(t.status) === vistaBucket);
    return conRevisor(
      <PortalShell cliente={clienteInfo} briefs={unidades} selBriefId={briefSel} selTareaId={null}
        vistaBucket={vistaBucket} marcaId={marcaSel} backHref={backHref} backLabel={backLabel} mostrarNav herramientas={herramientas}
        vista={briefSel ? <PortalListaTareas briefId={briefSel} bucket={vistaBucket} tareas={tareasBucket} marca={marca} marcaId={marcaSel} /> : null} />,
    );
  }

  const tareaSel = (sp.tarea && briefObj?.tasks.some((t) => t.id === sp.tarea) ? sp.tarea : briefObj?.tasks[0]?.id) ?? null;
  const tareaData = tareaSel
    ? await cargarTareaPortal(cliente, tareaSel, { equipo: role !== "client" && !!user, pm: esCuentas ? user?.member?.id ?? null : null })
    : null;
  // Una pieza de un brief archivado no venía en la carga del panel: su revisor se lee aparte.
  if (tareaSel && !(tareaSel in revisores)) Object.assign(revisores, await revisoresDe([tareaSel], clientIdPortal));
  return conRevisor(
    <PortalShell cliente={clienteInfo} briefs={unidades} selBriefId={briefSel} selTareaId={tareaSel}
      vistaBucket={null} marcaId={marcaSel} backHref={backHref} backLabel={backLabel} mostrarNav herramientas={herramientas}
      vista={tareaData ? <PortalTarea t={tareaData} puedeActuar={puedeActuar} esCuentas={esCuentas} colorCliente={marca} /> : null} />,
  );
}
