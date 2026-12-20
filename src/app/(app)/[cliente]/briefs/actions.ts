"use server";

import { revalidatePath } from "next/cache";
import { supabaseAdmin, hasSupabase } from "@/lib/supabase-admin";
import { canAdmin } from "@/lib/roles";
import { getViewAs, esCuentaSoloLectura } from "@/lib/view-as";
import { MSG_SOLO_LECTURA } from "@/lib/solo-lectura-reglas";
import { getCurrentUser } from "@/lib/identity";
import { cargarPaquetes } from "@/lib/paquetes-data";
import { limpiarLinkDrive, limpiarLinkBrief } from "@/lib/paquetes";
import { piezaEnPortal } from "@/lib/portal-bucket";
import { avisarAdminsDeBorrado, type AvisoBorrado } from "@/lib/aviso-borrado";
import { MSG_REVISOR, puedeAsignarRevisorPaquete, revisorValido } from "@/lib/revisor-cliente";
import { limpiarFilas } from "@/lib/fechas-clave";
import { puedeFechar } from "@/lib/cuentas-db";

export type EliminarBriefResultado =
  | { ok: true; aviso: AvisoBorrado | null }
  /** `conCliente`: cuántas tareas del brief ya tiene el cliente; no se borró nada. */
  | { ok: false; error: string; conCliente?: number };

/**
 * Manda un BRIEF entero a la PAPELERA, con TODAS sus tareas — sólo master/admin
 * (Pedro 2026-08-21).
 *
 * Ya NO es un DELETE duro (0057): sella `deleted_at`/`deleted_by` en el brief Y en
 * sus tareas. El árbol viaja JUNTO (decisión de Pedro 2026-09-01): restaurar el
 * brief devuelve exactamente las tareas que se fueron con él — por eso se sella
 * sólo lo que aún estaba vivo (`is deleted_at null`), para no resucitar una tarea
 * que ya estaba en la papelera por su cuenta.
 * El Master Builder restaura durante 30 días desde la Papelera.
 *
 * Si alguna de sus tareas ya la tiene el cliente en su portal (piezaEnPortal), sólo se borra con
 * `confirmadas` igual a cuántas son (el segundo aviso de la UI) y avisa a admins y master por la campana
 * y Slack, igual que «Borrar tarea» (Pedro 2026-12-04). Se cuenta aquí: la página no lo decide.
 */
export async function eliminarBrief(
  cliente: string,
  /** Las pestañas del card: Real y Normal del mismo día van juntas (Pedro 2026-11-12). */
  briefIds: string[],
  /** Cuántas tareas con el cliente vio la persona en el aviso (0 = no vio ninguno). Si hoy son
   *  otras, se vuelve a preguntar con el número nuevo. */
  confirmadas = 0,
): Promise<EliminarBriefResultado> {
  if (!hasSupabase()) return { ok: false, error: "La base de datos no está configurada." };
  const role = await getViewAs();
  if (!canAdmin(role)) return { ok: false, error: "Sólo un admin o master puede borrar un brief." };
  const u = await getCurrentUser();
  const actor = u?.userId ?? null;

  const db = supabaseAdmin();
  const sello = { deleted_at: new Date().toISOString(), deleted_by: actor };

  // Sólo briefs de ESTE cliente: un id de otro cliente en la lista no se toca.
  const pedidos = [...new Set(Array.isArray(briefIds) ? briefIds : [])].slice(0, 20);
  if (!pedidos.length) return { ok: false, error: "No llegó ningún brief." };
  const { data: cli } = await db.from("clients").select("id, name").eq("slug", cliente).maybeSingle<{ id: string; name: string }>();
  if (!cli) return { ok: false, error: "Cliente no encontrado." };
  type Brief = { id: string; brief_name: string | null; title: string | null; code: string | null };
  const { data: propios, error: eProp } = await db
    .from("briefs").select("id, brief_name, title, code").eq("client_id", cli.id).in("id", pedidos).returns<Brief[]>();
  if (eProp) return { ok: false, error: eProp.message };
  const ids = (propios ?? []).map((b) => b.id);
  if (ids.length !== pedidos.length) return { ok: false, error: "Ese brief no es de este cliente." };

  // ¿Cuántas de sus tareas vivas ya tiene el cliente? Antes de tocar nada.
  type Tarea = { id: string; code: string | null; naming_base: string | null; status: string; deleted_at: string | null; published_at: string | null };
  const COLS = "id, code, naming_base, status, deleted_at, published_at";
  const { data: vivas, error: eVivas } = await db.from("ideas").select(COLS).in("brief_id", ids).is("deleted_at", null).returns<Tarea[]>();
  if (eVivas) return { ok: false, error: eVivas.message };
  const n = (vivas ?? []).filter(piezaEnPortal).length;
  if (n > 0 && n !== confirmadas) {
    return {
      ok: false,
      conCliente: n,
      error: `El cliente ya tiene ${n === 1 ? "1 tarea" : `${n} tareas`} de este brief. Confirma otra vez para borrarlo.`,
    };
  }

  // Las TAREAS primero: si fallara a media faena, un brief vivo con tareas selladas
  // se ve raro pero es recuperable; un brief sellado con tareas vivas dejaría trabajo
  // huérfano visible en el tablero sin brief detrás.
  const { data: selladas, error: eIdeas } = await db
    .from("ideas").update(sello).in("brief_id", ids).is("deleted_at", null).select(COLS).returns<Tarea[]>();
  if (eIdeas) return { ok: false, error: eIdeas.message };

  // Se avisa por lo que DE VERDAD se fue con este borrado (lo que el cliente tenía en ese momento),
  // aunque alguien la haya mandado al cliente después de contar, y antes de sellar el brief: si ese
  // paso falla, las tareas ya salieron del portal y los admins deben saberlo.
  const avisar = (selladas ?? []).filter((t) => piezaEnPortal({ ...t, deleted_at: null }));
  let aviso: AvisoBorrado | null = null;
  if (avisar.length) {
    const nombres = [...new Set((propios ?? []).map((b) => b.brief_name ?? b.title ?? b.code).filter(Boolean))];
    const titulo = nombres.join(" / ") || "un brief";
    const lista = avisar.slice(0, 8).map((t) => t.naming_base ?? t.code ?? "sin nombre").join(", ");
    const resto = avisar.length > 8 ? ` y ${avisar.length - 8} más` : "";
    const nTareas = avisar.length === 1 ? "1 tarea" : `${avisar.length} tareas`;
    aviso = await avisarAdminsDeBorrado(db, {
      actorMember: u?.member?.id ?? null,
      actorPerfil: actor,
      entityType: "brief",
      entityId: ids[0],
      titulo: `Brief borrado con ${nTareas} que ya tenía ${cli.name}: ${titulo}`,
      cuerpo: `${u?.member?.name ?? "Alguien"} mandó a la Papelera el brief «${titulo}» con todas sus tareas. ${cli.name} ya tenía en su portal: ${lista}${resto}. El Master puede recuperarlo 30 días desde Admin › Papelera.`,
      hecho: "El brief se borró con todas sus tareas",
    });
  }

  const { error } = await db
    .from("briefs").update(sello).in("id", ids).is("deleted_at", null);
  revalidatePath(`/${cliente}/briefs`);
  revalidatePath(`/${cliente}/tablero`);
  revalidatePath(`/${cliente}/portal`); // sus piezas publicadas salen del portal
  revalidatePath("/mi-trabajo");
  revalidatePath("/entregas");
  if (error) return { ok: false, error: `Las tareas se borraron, pero el brief no: ${error.message}. Intenta otra vez.` };
  return { ok: true, aviso };
}

/**
 * Pone (o quita, con `null`) la FECHA DE ENTREGA de un paquete — admin/master
 * (Pedro 2026-11-12: "due dates are set by admins") y el PM de ese cliente (F1, 2026-12-17). La fecha del brief no se guarda:
 * es la más lejana de sus paquetes, así que se mueve sola.
 */
export async function ponerFechaPaquete(
  cliente: string,
  paqueteId: string,
  fecha: string | null,
): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!hasSupabase()) return { ok: false, error: "La base de datos no está configurada." };
  if (await esCuentaSoloLectura()) return { ok: false, error: MSG_SOLO_LECTURA };
  if (!(await puedeFechar(cliente))) return { ok: false, error: "Sólo un admin o el Project Manager de este cliente pone la fecha de un paquete." };
  // Una fecha de calendario real (31/02 no) entre 2020 y 2100: el navegador puede mandar
  // "0002-11-20" mientras se teclea el año.
  if (fecha !== null) {
    const d = new Date(`${fecha}T00:00:00Z`);
    const real = /^\d{4}-\d{2}-\d{2}$/.test(fecha) && !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === fecha;
    const anio = Number(fecha.slice(0, 4));
    if (!real || anio < 2020 || anio > 2100) return { ok: false, error: "Fecha no válida." };
  }
  const actor = (await getCurrentUser())?.userId ?? null;
  const db = supabaseAdmin();

  // El paquete tiene que ser de ESTE cliente: el id viene del navegador.
  const { data: cli } = await db.from("clients").select("id").eq("slug", cliente).maybeSingle<{ id: string }>();
  if (!cli) return { ok: false, error: "Cliente no encontrado." };

  // Con Entrega en Hub (0118), la fecha del paquete es esa: se cambia en el pop up. Misma regla
  // que la base y que la caja de la pantalla (hubDelPaquete).
  const paqActual = (await cargarPaquetes(cli.id, [paqueteId])).get(paqueteId);
  // Sin poder leer sus fechas clave no se sabe si su Hub manda: mejor no dejar cambiarla.
  if (paqActual && !paqActual.fechasOk) return { ok: false, error: "No se pudo revisar si el paquete tiene fechas clave. Intenta de nuevo." };
  if (paqActual?.hubClave) return { ok: false, error: "Este paquete tiene fechas clave: cambia la Entrega en Hub en «Ver fechas clave»." };

  const { data, error } = await db
    .from("paquetes")
    .update({ fecha_entrega: fecha, fecha_por: actor, fecha_at: new Date().toISOString() })
    .eq("id", paqueteId)
    .eq("client_id", cli.id)
    .select("id");
  if (error) {
    console.error("ponerFechaPaquete:", error.message);
    return { ok: false, error: "No se pudo guardar la fecha. Intenta de nuevo." };
  }
  if (!data?.length) return { ok: false, error: "Paquete no encontrado." };

  revalidatePath(`/${cliente}/briefs`);
  revalidatePath(`/${cliente}/portal`);
  return { ok: true };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Pone, cambia o quita (con `null`) el REVISOR DEL CLIENTE de un paquete y, en la misma
 * transacción, de todas sus tareas vivas (0117, rpc_revisor_paquete). Las tareas que entren
 * después al paquete lo toman solas (trigger). Admin y master en cualquier estado (Pedro
 * 2026-12-11). El revisor tiene que ser un usuario activo del portal de ESTE cliente.
 */
export async function asignarRevisorPaquete(
  cliente: string,
  paqueteId: string,
  profileId: string | null,
): Promise<{ ok: true; tareas: number } | { ok: false; error: string }> {
  if (!hasSupabase()) return { ok: false, error: "La base de datos no está configurada." };
  if (!UUID.test(paqueteId) || (profileId !== null && !UUID.test(profileId))) return { ok: false, error: "Paquete no encontrado." };
  const [role, soloLectura] = await Promise.all([getViewAs(), esCuentaSoloLectura()]);
  if (soloLectura) return { ok: false, error: MSG_SOLO_LECTURA };
  if (!puedeAsignarRevisorPaquete(role)) return { ok: false, error: "Sólo un admin o master asigna el revisor de un paquete." };
  const actor = (await getCurrentUser())?.userId ?? null;
  const db = supabaseAdmin();

  const { data: cli } = await db.from("clients").select("id").eq("slug", cliente).maybeSingle<{ id: string }>();
  if (!cli) return { ok: false, error: "Cliente no encontrado." };
  if (profileId !== null) {
    const { data: perfil } = await db
      .from("profiles").select("role, active, client_id").eq("id", profileId)
      .maybeSingle<{ role: string; active: boolean; client_id: string | null }>();
    if (!revisorValido(perfil, cli.id)) return { ok: false, error: MSG_REVISOR.revisorInvalido };
  }

  const { data: tareas, error } = await db.rpc("rpc_revisor_paquete", {
    p_paquete: paqueteId,
    p_client: cli.id,
    p_revisor: profileId,
    p_por: actor,
  });
  if (error) {
    console.error("asignarRevisorPaquete:", error.message);
    return { ok: false, error: "No se pudo guardar el revisor. Intenta de nuevo." };
  }
  if (tareas === null || tareas === undefined) return { ok: false, error: "Paquete no encontrado." };
  if (Number(tareas) < 0) return { ok: false, error: MSG_REVISOR.revisorInvalido };

  // Briefs, tablero, portal y la página de cada tarea del paquete: todo lo de este cliente.
  revalidatePath(`/${cliente}`, "layout");
  revalidatePath("/mi-trabajo");
  return { ok: true, tareas: Number(tareas) };
}

/**
 * Pone o quita la carpeta de Google Drive de un paquete (0100, Pedro 2026-11-19). Sólo
 * admin/master, en cualquier momento (Pedro 2026-11-19: «add it at any point»): desde
 * Briefs, o desde Entregas. El cliente sólo la ve en su Archivo, ya con el paquete Greenlit.
 */
export async function ponerDrivePaquete(
  cliente: string,
  paqueteId: string,
  link: string | null,
): Promise<{ ok: true; aviso: string | null } | { ok: false; error: string }> {
  if (!hasSupabase()) return { ok: false, error: "La base de datos no está configurada." };
  const role = await getViewAs();
  if (!canAdmin(role)) return { ok: false, error: "Sólo un admin o master pone la carpeta de Drive." };
  const limpio = limpiarLinkDrive(link);
  if (!limpio.ok) return limpio;
  const actor = (await getCurrentUser())?.userId ?? null;
  const db = supabaseAdmin();

  // El paquete tiene que ser de ESTE cliente (el id viene del navegador).
  const { data: cli } = await db.from("clients").select("id").eq("slug", cliente).maybeSingle<{ id: string }>();
  if (!cli) return { ok: false, error: "Cliente no encontrado." };
  const paq = (await cargarPaquetes(cli.id, [paqueteId])).get(paqueteId);
  if (!paq) return { ok: false, error: "Paquete no encontrado." };
  // El mismo link otra vez no cambia nada: no lo vuelve a marcar «Nuevo» en el Archivo del cliente.
  if (limpio.url === paq.driveUrl) return { ok: true, aviso: limpio.aviso };

  const { data, error } = await db
    .from("paquetes")
    .update({ drive_url: limpio.url, drive_por: actor, drive_at: new Date().toISOString() })
    .eq("id", paqueteId)
    .eq("client_id", cli.id)
    .select("id");
  if (error) {
    console.error("ponerDrivePaquete:", error.message);
    return { ok: false, error: "No se pudo guardar el link. Intenta de nuevo." };
  }
  if (!data?.length) return { ok: false, error: "Paquete no encontrado." };

  revalidatePath(`/${cliente}/briefs`);
  revalidatePath(`/${cliente}/portal`);
  revalidatePath("/entregas");
  return { ok: true, aviso: limpio.aviso };
}

/**
 * Pone o quita el «Link a Brief» (0102, Pedro 2026-11-20): el Google Sheet del brief, en su
 * card de Briefs. Sólo admin/master; el resto del equipo sólo lo abre. El card junta Real y
 * Normal del mismo día, así que el link se guarda en TODAS sus pestañas (`briefIds`).
 */
export async function ponerLinkBrief(
  cliente: string,
  briefIds: string[],
  link: string | null,
): Promise<{ ok: true; aviso: string | null } | { ok: false; error: string }> {
  if (!hasSupabase()) return { ok: false, error: "La base de datos no está configurada." };
  const role = await getViewAs();
  if (!canAdmin(role)) return { ok: false, error: "Sólo un admin o master pone el link del brief." };
  const ids = [...new Set(briefIds)];
  if (!ids.length || ids.length > 10) return { ok: false, error: "Brief no encontrado." };
  const limpio = limpiarLinkBrief(link);
  if (!limpio.ok) return limpio;
  const db = supabaseAdmin();

  // Las pestañas tienen que ser de ESTE cliente (los ids vienen del navegador).
  const { data: cli } = await db.from("clients").select("id").eq("slug", cliente).maybeSingle<{ id: string }>();
  if (!cli) return { ok: false, error: "Cliente no encontrado." };
  const { data, error } = await db
    .from("briefs")
    .update({ brief_url: limpio.url })
    .in("id", ids)
    .eq("client_id", cli.id)
    .is("deleted_at", null)
    .select("id");
  if (error) {
    console.error("ponerLinkBrief:", error.message);
    return { ok: false, error: "No se pudo guardar el link. Intenta de nuevo." };
  }
  if (!data?.length) return { ok: false, error: "Brief no encontrado." };

  revalidatePath(`/${cliente}/briefs`);
  return { ok: true, aviso: limpio.aviso };
}

/**
 * Guarda las FECHAS CLAVE (0118, Pedro 2026-12-11): las fechas de cada flujo (DiDi: Real y Normal).
 * - Desde el brief («Agregar fechas»): van a TODOS los paquetes de sus tareas vivas y pisan lo que
 *   cada paquete tuviera (el pop up avisa antes si alguno se editó a mano).
 * - Desde un paquete («Ver fechas clave»): sólo ese paquete; queda marcado «editado a mano».
 * La «Fecha» del paquete (Entrega en Hub) la recalcula la base con cada guardado.
 * Admin y master (Admin Jr no) y el PM que lleva ese cliente (F1, 2026-12-17).
 */
export async function guardarFechasClave(
  cliente: string,
  destino: { briefIds: string[] } | { paqueteId: string },
  filasEntrada: unknown,
): Promise<{ ok: true; paquetes: number } | { ok: false; error: string }> {
  if (!hasSupabase()) return { ok: false, error: "La base de datos no está configurada." };
  if (await esCuentaSoloLectura()) return { ok: false, error: MSG_SOLO_LECTURA };
  if (!(await puedeFechar(cliente))) return { ok: false, error: "Sólo un admin o el Project Manager de este cliente pone las fechas clave." };
  const filas = limpiarFilas(filasEntrada);
  if (!filas) return { ok: false, error: "Alguna fecha no es válida." };
  if (!filas.length) return { ok: true, paquetes: 0 };

  if (!destino || typeof destino !== "object") return { ok: false, error: "Paquete no encontrado." };
  const desdeBrief = "briefIds" in destino;
  const pedidos = desdeBrief ? (Array.isArray(destino.briefIds) ? [...new Set(destino.briefIds)] : []) : [destino.paqueteId];
  if (!pedidos.length || pedidos.length > 50 || !pedidos.every((id) => typeof id === "string" && UUID.test(id))) {
    return { ok: false, error: desdeBrief ? "Brief no encontrado." : "Paquete no encontrado." };
  }
  const actor = (await getCurrentUser())?.userId ?? null;
  const db = supabaseAdmin();
  const { data: cli } = await db.from("clients").select("id").eq("slug", cliente).maybeSingle<{ id: string }>();
  if (!cli) return { ok: false, error: "Cliente no encontrado." };

  let paquetes = pedidos;
  if (desdeBrief) {
    // Los briefs tienen que ser de ESTE cliente; sus paquetes = los de sus tareas vivas.
    const { data: propios, error: eB } = await db
      .from("briefs").select("id").eq("client_id", cli.id).in("id", pedidos).returns<{ id: string }[]>();
    if (eB || (propios ?? []).length !== pedidos.length) return { ok: false, error: "Brief no encontrado." };
    const { data: tareas, error: eT } = await db
      .from("ideas").select("paquete_id").in("brief_id", pedidos).is("deleted_at", null)
      .not("paquete_id", "is", null).returns<{ paquete_id: string }[]>();
    if (eT) {
      console.error("guardarFechasClave (tareas):", eT.message);
      return { ok: false, error: "No se pudieron guardar las fechas. Intenta de nuevo." };
    }
    paquetes = [...new Set((tareas ?? []).map((t) => t.paquete_id))];
    if (!paquetes.length) return { ok: false, error: "Este brief aún no tiene paquetes." };
  }

  const { data: n, error } = await db.rpc("rpc_guardar_fechas_clave", {
    p_client: cli.id,
    p_paquetes: paquetes,
    p_filas: filas,
    p_por: actor,
    p_a_mano: !desdeBrief,
  });
  if (error) {
    console.error("guardarFechasClave:", error.message);
    return { ok: false, error: "No se pudieron guardar las fechas. Intenta de nuevo." };
  }
  if (n === null || n === undefined) return { ok: false, error: "Paquete no encontrado." };
  if (Number(n) < 0) return { ok: false, error: "Ese flujo no es de este cliente. Recarga la página." };

  // Briefs, tablero, portal (la fecha del paquete) y cada tarea: todo lo de este cliente.
  revalidatePath(`/${cliente}`, "layout");
  revalidatePath("/mi-trabajo");
  return { ok: true, paquetes: Number(n) };
}
