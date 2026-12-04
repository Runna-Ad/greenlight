"use server";

import { randomUUID } from "node:crypto";
import { after } from "next/server";
import { revalidatePath } from "next/cache";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { contextoProduccion, type ContextoProduccion } from "@/lib/produccion-contexto";
import { despacharAvisos } from "@/lib/notif-dispatch";
import { elegibleParaPlan } from "@/lib/talentos";
import { accionesPermitidas } from "@/lib/produccion";
import { moverProduccion } from "@/app/(app)/[cliente]/tablero/produccion-actions";
import {
  COLUMNAS_LOCACION,
  cargarLocaciones,
  crearPlanSiFalta,
  diaDeTalentos,
  diferenciasPendientes,
  leerPlan,
  planosDe,
  talentosDelPlan,
  type Locacion,
  type TalentoPlan,
} from "@/lib/plan-rodaje-data";
import {
  aplicarDecisiones,
  completarLocacion,
  copiarGuion,
  detalleDejados,
  direccionEnLink,
  esLinkCorto,
  excesoDePlan,
  limpiarLocacion,
  limpiarPlan,
  type Bloque,
  type Decision,
  type Diferencia,
  type PlanGuardado,
} from "@/lib/plan-rodaje";

// Plan de Rodaje (0105): lo que Producción escribe en su plan. Nada de esto toca los planos de
// Creativo. La puerta es la misma del tablero (contextoProduccion): quien manda o el asignado.

const MSG_AJENO = "Alguien más guardó este plan mientras lo editabas. Recarga para ver lo último.";
const MSG_FALLA = "No se pudo guardar. Intenta de nuevo.";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function refrescar(c: ContextoProduccion) {
  if (!c.clienteSlug) return;
  revalidatePath(`/${c.clienteSlug}/tablero`);
  revalidatePath(`/${c.clienteSlug}/tareas/${c.ideaId}`);
}

/** «Empezar plan»: copia el guion. También antes del Greenlit (P6). Con la idea ya en Ideas Greenlit
 *  hace lo mismo que el botón del tablero: la tarjeta pasa a Planes de Rodaje (antes se quedaba). */
export async function empezarPlan(ideaId: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const r = await contextoProduccion(ideaId);
  if (!r.ok) return r;
  if (accionesPermitidas(r.c.columna, r.c.manda, r.c.asignado).includes("empezar")) {
    const movida = await moverProduccion(ideaId, "empezar");
    if (!movida.ok) return movida;
    // El tablero sólo registra si la copia falla; aquí se dice (la tarjeta ya se movió, reintentar la crea).
  }
  const creado = await crearPlanSiFalta(ideaId, r.c.memberId);
  if (!creado.ok) return creado;
  refrescar(r.c);
  return { ok: true };
}

/**
 * «Copiar el guion otra vez», cuando el plan se quedó sin planos: la copia de hoy, sin guardarla.
 * El editor la pone en el plan y se guarda como cualquier otro cambio (encabezado y talentos se quedan).
 */
export async function copiaDelGuion(ideaId: string): Promise<{ ok: true; bloques: Bloque[] } | { ok: false; error: string }> {
  const r = await contextoProduccion(ideaId);
  if (!r.ok) return r;
  try {
    const bloques = copiarGuion(await planosDe(ideaId), randomUUID);
    if (!bloques.length) return { ok: false, error: "El guion de Creativo no tiene planos que copiar." };
    const exceso = excesoDePlan(bloques);
    return exceso ? { ok: false, error: `No se pudo copiar el guion. ${exceso}` } : { ok: true, bloques };
  } catch (e) {
    console.error("[plan-rodaje] copiar guion:", e instanceof Error ? e.message : e);
    return { ok: false, error: "No se pudo leer el guion. Intenta de nuevo." };
  }
}

export type BorrarPlanResultado = { ok: true } | { ok: false; error: string; ajeno?: boolean };

/**
 * «Borrar plan» (Pedro 2026-12-04): borra el plan entero y la tarjeta vuelve a Ideas Greenlit (como
 * «Regresar», también sin la fecha de filmación), para poder empezarlo de cero. Sólo quien manda en
 * Producción. `version` = la que la persona tiene enfrente: si alguien guardó después, no se borra.
 */
export async function borrarPlan(ideaId: string, version: number): Promise<BorrarPlanResultado> {
  const r = await contextoProduccion(ideaId);
  if (!r.ok) return r;
  const { c } = r;
  if (!c.manda) return { ok: false, error: "Sólo el Lead de Producción borra un plan de rodaje." };
  if (c.columna === "handover" || c.etapa === "handover") {
    return { ok: false, error: "La tarjeta ya se envió a diseño. Regrésala a Planes de Rodaje para borrar el plan." };
  }
  if (!Number.isInteger(version) || version < 1) return { ok: false, error: "No se pudo borrar el plan. Recarga e intenta de nuevo." };
  const db = supabaseAdmin();
  const falla = (m: string): BorrarPlanResultado => {
    console.error("[plan-rodaje] borrar:", m);
    return { ok: false, error: "No se pudo borrar el plan. Intenta de nuevo." };
  };
  // Primero la tarjeta vuelve al paso anterior (Ideas Greenlit, donde está «Empezar plan de rodaje»),
  // sólo si SIGUE en Planes de Rodaje: si alguien la envió a diseño en medio, no se borra nada. Un plan
  // empezado antes del Greenlit no tiene etapa: ahí sólo se borra el plan.
  if (c.etapa === "plan") {
    const { data: movida, error: e1 } = await db
      .from("ideas")
      .update({
        produccion_etapa: null,
        produccion_etapa_at: new Date().toISOString(),
        produccion_etapa_por: c.memberId,
        filmacion_fecha: null,
        filmacion_hora: null,
      })
      .eq("id", ideaId)
      .eq("produccion_etapa", "plan")
      .select("id");
    if (e1) return falla(e1.message);
    if (!movida?.length) return { ok: false, error: "La tarjeta ya cambió de columna. Recarga la página." };
  }
  // Devuelve la tarjeta a como estaba si el plan al final no se borra.
  const devolver = async () => {
    if (c.etapa !== "plan") return;
    const { error: e3 } = await db
      .from("ideas")
      .update({ produccion_etapa: "plan", filmacion_fecha: c.filmacionFecha, filmacion_hora: c.filmacionHora })
      .eq("id", ideaId)
      .is("produccion_etapa", null);
    if (e3) console.error("[plan-rodaje] borrar, devolver tarjeta:", e3.message);
  };
  const { data, error } = await db.from("planes_rodaje").delete().eq("idea_id", ideaId).eq("version", version).select("idea_id");
  if (error) {
    await devolver();
    return falla(error.message);
  }
  if (!data?.length) {
    const { data: sigue } = await db.from("planes_rodaje").select("idea_id").eq("idea_id", ideaId).maybeSingle();
    if (sigue) {
      await devolver();
      return { ok: false, error: "Alguien más guardó este plan hace un momento. Recarga para verlo antes de borrarlo.", ajeno: true };
    }
  }
  refrescar(c);
  revalidatePath("/mi-trabajo");
  return { ok: true };
}

export type GuardarPlanResultado =
  /** `sinLocacion`: la que traía ya la borraron de la lista; el plan quedó sin ella. */
  | { ok: true; version: number; sinLocacion: boolean }
  | { ok: false; error: string; ajeno?: boolean };

/**
 * Guarda el plan entero si nadie lo guardó desde `version`. `token` es de la pestaña: si su guardado
 * anterior sí entró pero la respuesta se perdió, se reconoce como suyo y no como de otra persona.
 */
export async function guardarPlan(ideaId: string, version: number, entrada: unknown, token: string): Promise<GuardarPlanResultado> {
  const r = await contextoProduccion(ideaId);
  if (!r.ok) return r;
  if (!Number.isInteger(version) || version < 1 || typeof token !== "string" || !UUID.test(token)) return { ok: false, error: MSG_FALLA };
  const limpio = limpiarPlan(entrada);
  if (!limpio.ok) return limpio;
  const { plan } = limpio;
  const db = supabaseAdmin();

  // Un talento o una locación borrados mientras tanto no tumban el guardado: salen del plan.
  const [tal, loc, actual] = await Promise.all([
    plan.talento_ids.length
      ? db.from("talentos").select("id, nombres, disponibilidad, no_disponible_hasta").in("id", plan.talento_ids)
      : Promise.resolve({ data: [], error: null }),
    plan.locacion_id ? db.from("locaciones").select("id").eq("id", plan.locacion_id).maybeSingle() : Promise.resolve({ data: null, error: null }),
    db.from("planes_rodaje").select("talento_ids").eq("idea_id", ideaId).maybeSingle<{ talento_ids: string[] }>(),
  ]);
  const falla = tal.error ?? loc.error ?? actual.error;
  if (falla) {
    console.error("[plan-rodaje] guardar:", falla.message);
    return { ok: false, error: MSG_FALLA };
  }
  const vivos = new Map(
    ((tal.data ?? []) as { id: string; nombres: string; disponibilidad: "si" | "no" | "congelado"; no_disponible_hasta: string | null }[]).map((t) => [t.id, t]),
  );
  // La disponibilidad se mira sólo en quien ENTRA: el que ya estaba se queda aunque deje de estarlo.
  const dia = diaDeTalentos(r.c.filmacionFecha);
  for (const id of plan.talento_ids) {
    const t = vivos.get(id);
    if (t && !actual.data?.talento_ids.includes(id) && !elegibleParaPlan(t, dia)) {
      return { ok: false, error: `${t.nombres} ya no está disponible. Quítalo del plan para guardar.` };
    }
  }
  const campos = {
    locacion_id: loc.data ? plan.locacion_id : null,
    horizontal: plan.horizontal,
    vertical: plan.vertical,
    notas: plan.notas.trim() || null,
    props: plan.props.trim() || null,
    vestuario: plan.vestuario.trim() || null,
    llamado_fin: plan.llamado_fin,
    talento_ids: plan.talento_ids.filter((t) => vivos.has(t)),
    bloques: plan.bloques,
    token,
    actualizado_por: r.c.memberId,
    updated_at: new Date().toISOString(),
  };
  const escribir = (desde: number) =>
    db
      .from("planes_rodaje")
      .update({ version: desde + 1, ...campos })
      .eq("idea_id", ideaId)
      .eq("version", desde)
      .select("version");
  let res = await escribir(version);
  let quedo = version + 1;
  if (!res.error && !res.data?.length) {
    const { data: fila, error } = await db.from("planes_rodaje").select("version, token").eq("idea_id", ideaId).maybeSingle<{ version: number; token: string | null }>();
    // Sólo un plan de versión 1 lo quita «Regresar» por no tener cambios; uno más nuevo lo borró alguien
    // a propósito («Borrar plan») y no se revive.
    if (!fila && !error && version === 1) {
      // Regresaron la tarjeta y el plan se quitó por no tener cambios, pero aquí sí los había: vuelve con ellos.
      res = await db
        .from("planes_rodaje")
        .upsert({ idea_id: ideaId, version: version + 1, creado_por: r.c.memberId, ...campos }, { onConflict: "idea_id", ignoreDuplicates: true })
        .select("version");
    } else if (fila?.version === version + 1 && fila.token === token) {
      res = await escribir(version + 1);
      quedo = version + 2;
    }
  }
  if (res.error) {
    console.error("[plan-rodaje] guardar:", res.error.message);
    return { ok: false, error: MSG_FALLA };
  }
  if (!res.data?.length) return { ok: false, error: MSG_AJENO, ajeno: true };
  // El botón Atrás del navegador enseñaría el plan viejo.
  refrescar(r.c);
  return { ok: true, version: quedo, sinLocacion: plan.locacion_id !== null && !loc.data };
}

export type TalentosResultado = { ok: true; talentos: TalentoPlan[] } | { ok: false; error: string };

/** El selector de talentos, al abrirlo: los que se pueden elegir hoy (Congelado y «No» fuera). */
export async function talentosParaElegir(ideaId: string): Promise<TalentosResultado> {
  const r = await contextoProduccion(ideaId);
  if (!r.ok) return r;
  try {
    const { data, error } = await supabaseAdmin().from("ideas").select("marca_id").eq("id", ideaId).maybeSingle<{ marca_id: string | null }>();
    if (error) throw new Error(error.message);
    const todos = await talentosDelPlan(r.c, data?.marca_id ?? null);
    return { ok: true, talentos: todos.filter((t) => t.elegible) };
  } catch (e) {
    console.error("[plan-rodaje] talentos:", e instanceof Error ? e.message : e);
    return { ok: false, error: "No se pudo leer el Pool de Talentos. Intenta de nuevo." };
  }
}

/** `actual` = la fila de hoy, cuando alguien más la cambió antes. */
export type LocacionResultado = { ok: true; locacion: Locacion; yaExistia: boolean } | { ok: false; error: string; actual?: Locacion };

const llaveLocacion = (n: string): string => n.replace(/\s+/g, " ").trim().toLowerCase();

/**
 * La dirección de la calle que trae un link de Google Maps, o null. De un link corto sólo se lee a
 * dónde manda (no se sigue, y no se abre ningún otro sitio); si Google no contesta, se escribe a mano.
 */
export async function direccionDelLink(ideaId: string, mapsUrl: string): Promise<string | null> {
  const r = await contextoProduccion(ideaId);
  if (!r.ok) return null;
  const limpio = limpiarLocacion("x", mapsUrl, "");
  if (!limpio.ok || !limpio.maps_url) return null;
  if (!esLinkCorto(limpio.maps_url)) return direccionEnLink(limpio.maps_url);
  try {
    const res = await fetch(limpio.maps_url, { redirect: "manual", cache: "no-store", signal: AbortSignal.timeout(3000) });
    await res.body?.cancel();
    return direccionEnLink(res.headers.get("location") ?? "");
  } catch (e) {
    console.error("[plan-rodaje] dirección del link:", e instanceof Error ? e.message : e);
    return null;
  }
}

/**
 * `id` null = una nueva para la lista compartida; si el nombre ya existe se usa esa (y sólo se le
 * completa el link o la dirección que no tenía). Con `id` = cambiar o quitar los de esa locación;
 * `antes` = los que la persona tenía enfrente: si ya son otros, no se pisan.
 */
export async function guardarLocacion(
  ideaId: string,
  id: string | null,
  nombre: string,
  mapsUrl: string,
  direccion: string,
  antes: { maps_url: string | null; direccion: string | null } | null,
): Promise<LocacionResultado> {
  const r = await contextoProduccion(ideaId);
  if (!r.ok) return r;
  if (id !== null && (typeof id !== "string" || !UUID.test(id))) return { ok: false, error: "Locación no válida." };
  const limpio = limpiarLocacion(nombre, mapsUrl, direccion);
  if (!limpio.ok) return limpio;
  const db = supabaseAdmin();
  const falla = (m: string | undefined): LocacionResultado => {
    console.error("[plan-rodaje] locación:", m);
    return { ok: false, error: "No se pudo guardar la locación. Intenta de nuevo." };
  };
  const poner = async (ya: Locacion, cambio: Pick<Locacion, "maps_url" | "direccion">, yaExistia: boolean): Promise<LocacionResultado> => {
    // Sólo sobre lo que leímos: si alguien la cambió en medio, no se pisa.
    let q = db
      .from("locaciones")
      .update({ ...cambio, actualizado_por: r.c.memberId, updated_at: new Date().toISOString() })
      .eq("id", ya.id);
    q = ya.maps_url === null ? q.is("maps_url", null) : q.eq("maps_url", ya.maps_url);
    q = ya.direccion === null ? q.is("direccion", null) : q.eq("direccion", ya.direccion);
    const { data, error } = await q.select("id");
    if (error) return falla(error.message);
    if (!data?.length) return { ok: false, error: "Alguien más cambió esta locación. Recarga la página." };
    return { ok: true, locacion: { ...ya, ...cambio }, yaExistia };
  };

  if (id !== null) {
    const { data: ya, error } = await db.from("locaciones").select(COLUMNAS_LOCACION).eq("id", id).maybeSingle<Locacion>();
    if (error) return falla(error.message);
    if (!ya) return { ok: false, error: "Esa locación ya no existe. Recarga la página." };
    if (antes && (antes.maps_url !== ya.maps_url || antes.direccion !== ya.direccion)) {
      return { ok: false, error: "Alguien más cambió esta locación. Ya se muestra lo último.", actual: ya };
    }
    const cambio = { maps_url: limpio.maps_url, direccion: limpio.direccion };
    const distinto = (k: "maps_url" | "direccion") => ya[k] !== cambio[k];
    if (!distinto("maps_url") && !distinto("direccion")) return { ok: true, locacion: ya, yaExistia: false };
    // La lista es de todos los clientes: lo ya puesto sólo lo cambia quien manda.
    if (!r.c.manda && ((ya.maps_url && distinto("maps_url")) || (ya.direccion && distinto("direccion")))) {
      return { ok: false, error: "Sólo el Lead de Producción cambia el link o la dirección de una locación." };
    }
    return poner(ya, cambio, false);
  }

  const nueva = await db
    .from("locaciones")
    .insert({ nombre: limpio.nombre, maps_url: limpio.maps_url, direccion: limpio.direccion, creado_por: r.c.memberId })
    .select(COLUMNAS_LOCACION)
    .maybeSingle<Locacion>();
  if (nueva.data) return { ok: true, locacion: nueva.data, yaExistia: false };
  // 23505 = ya existe con ese nombre (sin importar mayúsculas): se usa esa.
  if (nueva.error?.code !== "23505") return falla(nueva.error?.message);
  try {
    // Se busca en código: en `ilike` el * del nombre sería comodín.
    const ya = (await cargarLocaciones()).find((l) => llaveLocacion(l.nombre) === llaveLocacion(limpio.nombre));
    if (!ya) return { ok: false, error: "Ya existe una locación con ese nombre. Elígela de la lista." };
    const cambio = completarLocacion(ya, limpio);
    if (cambio.maps_url !== ya.maps_url || cambio.direccion !== ya.direccion) return poner(ya, cambio, true);
    return { ok: true, locacion: ya, yaExistia: true };
  } catch (e) {
    return falla(e instanceof Error ? e.message : String(e));
  }
}

const MSG_BORRAR_LOC = "No se pudo borrar la locación. Intenta de nuevo.";

/** En cuántos OTROS planes está una locación: se dice antes de borrarla. */
async function otrosPlanesCon(locacionId: string, ideaId: string): Promise<number> {
  const { count, error } = await supabaseAdmin()
    .from("planes_rodaje")
    .select("idea_id", { count: "exact", head: true })
    .eq("locacion_id", locacionId)
    .neq("idea_id", ideaId);
  if (error || count === null) throw new Error(error?.message ?? "sin conteo");
  return count;
}

/** La lista es de todos los clientes: sólo quien manda borra de ella. */
async function puertaBorrarLocacion(ideaId: string, id: string): Promise<{ ok: true; c: ContextoProduccion } | { ok: false; error: string }> {
  const r = await contextoProduccion(ideaId);
  if (!r.ok) return r;
  if (!r.c.manda) return { ok: false, error: "Sólo el Lead de Producción borra una locación." };
  if (typeof id !== "string" || !UUID.test(id)) return { ok: false, error: "Locación no válida." };
  return r;
}

export async function usoLocacion(ideaId: string, id: string): Promise<{ ok: true; otros: number } | { ok: false; error: string }> {
  const r = await puertaBorrarLocacion(ideaId, id);
  if (!r.ok) return r;
  try {
    return { ok: true, otros: await otrosPlanesCon(id, ideaId) };
  } catch (e) {
    console.error("[plan-rodaje] uso locación:", e instanceof Error ? e.message : e);
    return { ok: false, error: MSG_BORRAR_LOC };
  }
}

/** Borra una locación de la lista; los planes que la tenían quedan sin locación (llave «set null»).
 *  `otros` = lo que la persona leyó antes de confirmar: si ya son más, no se borra. */
export async function borrarLocacion(ideaId: string, id: string, otros: number): Promise<{ ok: true } | { ok: false; error: string }> {
  const r = await puertaBorrarLocacion(ideaId, id);
  if (!r.ok) return r;
  if (!Number.isInteger(otros) || otros < 0) return { ok: false, error: MSG_BORRAR_LOC };
  try {
    if ((await otrosPlanesCon(id, ideaId)) > otros) return { ok: false, error: "Otro plan empezó a usar esa locación. Vuelve a intentarlo." };
    const { error } = await supabaseAdmin().from("locaciones").delete().eq("id", id);
    if (error) throw new Error(error.message);
  } catch (e) {
    console.error("[plan-rodaje] borrar locación:", e instanceof Error ? e.message : e);
    return { ok: false, error: MSG_BORRAR_LOC };
  }
  refrescar(r.c);
  return { ok: true };
}

export type RevisionResultado =
  | { ok: true; version: number; diferencias: Diferencia[]; aprobada: boolean }
  | { ok: false; error: string };

/** La revisión de diálogos: lo que falta por decidir. No cambia nada. */
export async function revisarDialogos(ideaId: string): Promise<RevisionResultado> {
  const r = await contextoProduccion(ideaId);
  if (!r.ok) return r;
  try {
    const plan = await leerPlan(ideaId);
    if (!plan) return { ok: false, error: "El plan de rodaje todavía no empieza." };
    return { ok: true, version: plan.version, diferencias: await diferenciasPendientes(ideaId, plan), aprobada: r.c.aprobada };
  } catch (e) {
    console.error("[plan-rodaje] revisar:", e instanceof Error ? e.message : e);
    return { ok: false, error: "No se pudieron revisar los diálogos. Intenta de nuevo." };
  }
}

export type DecidirResultado =
  | { ok: true; plan: PlanGuardado; pendientes: number; aviso: string | null }
  | { ok: false; error: string; ajeno?: boolean };

const esDecision = (d: unknown): d is Decision => {
  const x = d as Decision;
  return !!x && typeof x.clave === "string" && (x.accion === "usar" || x.accion === "dejar") && typeof x.mio === "string" && typeof x.aprobado === "string";
};

/**
 * Guarda lo que la persona decidió (P7). «Usar» copia lo aprobado; «dejar» conserva lo del plan y
 * avisa al Lead de Producción. Lo aprobado se vuelve a leer aquí: el navegador no lo decide.
 */
export async function decidirDialogos(ideaId: string, version: number, decisiones: Decision[]): Promise<DecidirResultado> {
  const r = await contextoProduccion(ideaId);
  if (!r.ok) return r;
  if (!Array.isArray(decisiones) || !decisiones.length || decisiones.length > 200 || !decisiones.every(esDecision)) {
    return { ok: false, error: MSG_FALLA };
  }
  try {
    const [plan, planos] = await Promise.all([leerPlan(ideaId), planosDe(ideaId)]);
    if (!plan) return { ok: false, error: "El plan de rodaje todavía no empieza." };
    if (plan.version !== version) return { ok: false, error: MSG_AJENO, ajeno: true };
    const res = aplicarDecisiones(plan.bloques, planos, plan.dejados, decisiones, randomUUID);
    if (!res.ok) return res;
    const db = supabaseAdmin();
    const { data, error } = await db
      .from("planes_rodaje")
      .update({
        version: version + 1,
        bloques: res.bloques,
        dejados: res.dejados,
        token: null,
        actualizado_por: r.c.memberId,
        updated_at: new Date().toISOString(),
      })
      .eq("idea_id", ideaId)
      .eq("version", version)
      .select("version");
    if (error) {
      console.error("[plan-rodaje] decidir:", error.message);
      return { ok: false, error: MSG_FALLA };
    }
    if (!data?.length) return { ok: false, error: MSG_AJENO, ajeno: true };

    // El aviso sale DESPUÉS de guardar; si falla, se dice (lo decidido ya quedó).
    let aviso: string | null = null;
    if (res.recienDejados.length) {
      const { data: n, error: e2 } = await db.rpc("rpc_avisar_cambio_guion", {
        p_idea_id: ideaId,
        p_actor_member: r.c.memberId,
        p_detalle: detalleDejados(res.recienDejados, r.c.aprobada),
      });
      if (e2) {
        console.error("[plan-rodaje] aviso:", e2.message);
        aviso = "Tu versión quedó, pero no se pudo avisar por Slack. Avisa tú al Lead de Producción.";
      } else if (Number(n) > 0) {
        after(() => despacharAvisos());
        aviso = "Tu versión quedó y se avisó por Slack.";
      } else {
        aviso = "Tu versión quedó. No hay nadie más a quien avisar.";
      }
    }
    const nuevo: PlanGuardado = { ...plan, version: version + 1, bloques: res.bloques, dejados: res.dejados };
    const faltan = await diferenciasPendientes(ideaId, nuevo);
    refrescar(r.c);
    return { ok: true, plan: nuevo, pendientes: faltan.length, aviso };
  } catch (e) {
    console.error("[plan-rodaje] decidir:", e instanceof Error ? e.message : e);
    return { ok: false, error: MSG_FALLA };
  }
}
