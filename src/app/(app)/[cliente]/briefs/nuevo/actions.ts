"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";

import { supabaseAdmin, hasSupabase } from "@/lib/supabase-admin";
import { despacharAvisos } from "@/lib/notif-dispatch";
import { getCurrentUser } from "@/lib/identity";
import { leeCreativoSinCambiar } from "@/lib/diseno";
import { canCreateBrief, puedeSerAsignado, puedeSerLead } from "@/lib/roles";
import type { Track } from "@/lib/vocab";
import { mesToken } from "@/lib/mes-token";
import { hoyMexico } from "@/lib/talentos";
import { sendEmail, hasEmail } from "@/lib/email";
import { htmlFor, textFor } from "@/lib/email-template";
import {
  ajustarPorFormula,
  construirTarea,
  faltantesDraft,
  fold,
  idsIdeaRepetida,
  idsNombreRepetido,
  nombresDeTarjeta,
  vocabDelBrief,
  aCodigoCon,
  type CrearBriefInput,
  type TaskPayload,
} from "@/lib/intake-crear";
import type { SheetColumn } from "@/lib/sheet-sync";
import { leerFormularioCliente } from "@/lib/formulario-cliente-db";
import { codigoBrief, divisionesConBrief, formulaDe } from "@/lib/formulario-cliente";

export type CrearBriefResult = {
  ok: boolean;
  briefId?: string;
  code?: string;
  created: number;
  assets: number;
  /** Tarjetas rechazadas por campos obligatorios o # Idea repetido. */
  blocked: { titulo: string; missing: string[] }[];
  /** Fail-safe: personas nombradas en la asignación que AÚN no están en la
   *  plataforma. Si viene con datos, no se creó nada — el builder pregunta si
   *  agregarlas antes de reintentar. */
  personasFaltantes?: string[];
  errors: string[];
};

/** Una persona a dar de alta desde el fail-safe del brief (con correo opcional). */
export type NuevaPersona = { nombre: string; email: string | null; enviarCorreo: boolean };

const APP_URL = process.env.APP_URL ?? "https://runna-greenlight.vercel.app";

/**
 * Crea un brief nuevo capturado a mano, con todas sus tareas, en UNA transacción
 * (rpc_crear_brief). TS resuelve vocab/members/marcas y valida; el RPC inserta.
 *
 * La puerta de obligatorios es la MISMA que el import (missingRequired): esto es
 * una server action = un POST; la UI también avisa, pero el gate de verdad vive
 * aquí para que nunca entre una tarea incompleta a la base.
 */
export async function crearBrief(
  clienteSlug: string,
  input: CrearBriefInput,
  nuevos?: NuevaPersona[],
): Promise<CrearBriefResult> {
  const res: CrearBriefResult = {
    ok: false, created: 0, assets: 0, blocked: [], errors: [],
  };
  if (!hasSupabase()) {
    res.errors.push("La base de datos no está configurada.");
    return res;
  }

  // Server-side gate: una server action es un POST público — el gate de la página
  // no basta. Sólo lead/admin/master crean briefs (crearBrief además manda emails).
  const u = await getCurrentUser();
  if (!u || !canCreateBrief(u.role) || leeCreativoSinCambiar({ role: u.role, rama: u.member?.rama ?? null })) {
    res.errors.push("Sólo un lead de Creativo o un admin puede crear un brief.");
    return res;
  }

  const { header, tasks: tareasRecibidas } = input;

  if (!header.title.trim()) {
    res.errors.push("El brief necesita un título.");
    return res;
  }
  if (!tareasRecibidas.length) {
    res.errors.push("Agrega al menos una tarea.");
    return res;
  }

  const db = supabaseAdmin();

  const { data: client } = await db
    .from("clients").select("id").eq("slug", clienteSlug).maybeSingle();
  if (!client) {
    res.errors.push(`Cliente "${clienteSlug}" no encontrado.`);
    return res;
  }

  // Los ajustes del cliente, de la MISMA fuente que dibujó el formulario.
  let form;
  try {
    form = await leerFormularioCliente(db, client.id);
  } catch (e) {
    res.errors.push(e instanceof Error ? e.message : "No se pudieron leer los ajustes del cliente.");
    return res;
  }
  // Lo que la fórmula del cliente deja fuera no se pide (# Idea A1, A2…; Versión V1).
  // Se repite aquí: el formulario ya lo hace, pero el servidor no confía en lo que llega.
  const formula = formulaDe(form);
  const tasks = ajustarPorFormula(tareasRecibidas, formula);
  const conBrief = divisionesConBrief(form);
  // Hasta la fase 5 el alcance (quién ve, quién recibe) lee Real/Normal: un cliente con
  // divisiones propias todavía no crea briefs; uno sin divisiones usa Normal (SIN_DIVISION).
  // La página ya lo dice; esto es la puerta de verdad.
  if (!conBrief.length) {
    res.errors.push("Todavía no se pueden capturar briefs de este cliente: falta terminar su configuración.");
    return res;
  }
  const division = conBrief.find((d) => d.id === (header.divisionId ?? ""));
  if (!division) {
    res.errors.push("Elige la división del brief.");
    return res;
  }
  const track = division.track as Track;

  // Un lead es departamental: sólo crea briefs de sus track(s) otorgados (grant
  // multi-track — uno o ambos). `member.tracks` resuelve el alcance efectivo.
  if (u.role === "lead" && u.member && !u.member.tracks.includes(track)) {
    res.errors.push("Un lead sólo crea briefs de su propio equipo.");
    return res;
  }

  // label → code (Género, Formato) con las listas de ESTE cliente: las de la división
  // elegida y las de todas. Mismas filas que dibujó el formulario.
  const V = vocabDelBrief(form.listas, division.id, track);
  const aCodigo = aCodigoCon(V, track);

  // Personas asignables a ESTE track — decidido por `puedeSerAsignado` (lib/roles), la
  // MISMA regla que el picker del builder, el tablero y `asignarTarea`. Antes se filtraba
  // por `track = track` a secas: sin grant multi-track, sin rol (un lead de OTRO track
  // entraba como especialista) y sin admin/master como lead. (reap 2026-09-02, sweep C1)
  const { data: memberRows } = await db
    .from("track_members").select("id, name, track, tracks, role, active, rama").eq("active", true);
  const memberIdPorNombre = new Map<string, string>(
    ((memberRows ?? []) as { id: string; name: string; track: Track | null; tracks: Track[] | null; role: string; active: boolean; rama: string | null }[])
      .filter((m) => puedeSerAsignado(m, track))
      .map((m) => [fold(m.name), m.id]),
  );
  // Quién puede quedar como LEAD de una tarea (la misma regla que el tablero): rol Lead
  // primero, admin/master después. 0116 marca a uno por tarea (elegirLead).
  const rangoLead = new Map<string, number>(
    ((memberRows ?? []) as { id: string; track: Track | null; tracks: Track[] | null; role: string; active: boolean; rama: string | null }[])
      .filter((m) => puedeSerLead(m, track))
      .map((m) => [m.id, m.role === "lead" ? 1 : 2]),
  );

  // ── Fail-safe: personas nombradas en la asignación que NO están en el pool ──
  // Pass 1 (sin `nuevos`): si hay nombres desconocidos, NO se crea nada — se
  // devuelven para que el builder pregunte "¿las agrego?". Pass 2 (con `nuevos`):
  // se dan de alta como Especialista (role 'creative') y se sigue.
  if (!nuevos) {
    // Dedup por fold() (insensible a acento/caso), la MISMA clave del pool — si no,
    // "Juan" y "juan" en dos tarjetas se contarían como dos personas nuevas.
    const faltantes = new Map<string, string>();
    for (const t of tasks) {
      for (const n of t.asignacion) {
        const nombre = n.trim();
        const key = fold(nombre);
        if (nombre && !memberIdPorNombre.has(key) && !faltantes.has(key)) faltantes.set(key, nombre);
      }
    }
    if (faltantes.size) {
      res.personasFaltantes = [...faltantes.values()];
      return res;
    }
  } else if (nuevos.length) {
    // Dedup incremental por fold(): dos variantes de caso del mismo nombre nuevo NO
    // deben insertar dos filas (unique(track,name) es sensible a caso y no las caza).
    const vistos = new Set<string>();
    const aCrear: { nombre: string; email: string | null; enviarCorreo: boolean }[] = [];
    for (const p of nuevos) {
      const nombre = p.nombre.trim();
      const key = fold(nombre);
      if (!nombre || memberIdPorNombre.has(key) || vistos.has(key)) continue;
      vistos.add(key);
      aCrear.push({ nombre, email: p.email?.trim() || null, enviarCorreo: p.enviarCorreo });
    }
    if (aCrear.length) {
      const { data: creados, error: mErr } = await db
        .from("track_members")
        .insert(aCrear.map((p) => ({ track, name: p.nombre, role: "creative", email: p.email })))
        .select("id, name");
      if (mErr) {
        res.errors.push(`No se pudieron agregar las personas: ${mErr.message}`);
        return res;
      }
      for (const c of (creados ?? []) as { id: string; name: string }[]) {
        memberIdPorNombre.set(fold(c.name), c.id);
      }
      const aEmail = aCrear.filter((p) => p.enviarCorreo && p.email);
      if (aEmail.length) after(() => enviarBienvenida(aEmail));
    }
  }

  const { data: marcaRows } = await db
    .from("marcas").select("id, name").eq("client_id", client.id);
  const marcaIdPorNombre = new Map<string, string>(
    (marcaRows ?? []).map((m) => [fold(m.name), m.id as string]),
  );

  const resuelto = { vocab: V, memberIdPorNombre, marcaIdPorNombre, reglas: form.reglas, rangoLead };

  // ── Gate por tarea + validación de identidad, ANTES de crear nada ──
  const repetidas = idsIdeaRepetida(tasks);
  const nombreRepetido = idsNombreRepetido(tasks, header.mes, form.reglas, formula, aCodigo);
  // Sin # Idea en la fórmula, un brief nuevo puede repetir el nombre de un archivo de OTRO
  // brief del cliente (la base no lo impide). Se revisa contra lo ya guardado, Papelera incluida
  // (una tarea restaurada volvería con el mismo nombre). Con # Idea (DiDi) no hace falta.
  let yaUsados = new Set<string>();
  if (!formula.includes("idea")) {
    try {
      yaUsados = await nombresYaUsados(db, client.id, tasks.flatMap((t) => nombresDeTarjeta(t, header.mes, form.reglas, formula, aCodigo)));
    } catch (e) {
      res.errors.push(e instanceof Error ? e.message : "No se pudieron revisar los nombres de archivo.");
      return res;
    }
  }
  const payloadTasks: TaskPayload[] = [];
  for (const t of tasks) {
    const missing: SheetColumn[] = faltantesDraft(t);
    const tarea = construirTarea(t, track, resuelto);

    // Un nombre tecleado que el pool no conoce es tan inválido como el vacío.
    if (!missing.includes("Asignación") && t.asignacion.length > 0 && tarea.member_ids.length === 0) {
      missing.push("Asignación");
    }

    const problemas: string[] = [...missing];
    if (repetidas.has(t.id)) problemas.push("# Idea repetido");
    if (nombreRepetido.has(t.id)) problemas.push("Nombre de archivo repetido");
    if (nombresDeTarjeta(t, header.mes, form.reglas, formula, aCodigo).some((n) => yaUsados.has(n))) {
      problemas.push("Nombre de archivo que ya existe en otro brief (cambia el Naming)");
    }

    if (problemas.length) {
      res.blocked.push({
        titulo: t.numIdea || t.naming || t.concepto.slice(0, 40) || "Tarea sin nombre",
        missing: problemas,
      });
      continue;
    }
    payloadTasks.push(tarea);
  }

  if (res.blocked.length) return res; // nada se crea si algo está bloqueado

  const mesTok = mesToken(header.mes) || null;
  const codeBase = codigoBrief(form.prefijo, clienteSlug, header.mes, division);

  const payload = {
    client_id: client.id,
    code: codeBase,
    title: header.title.trim(),
    brief_name: header.briefName.trim() || null,
    track,
    division_id: division.id || null, // SIN_DIVISION: el cliente no tiene divisiones
    mes_code: mesTok,
    // 0116: el brief lleva fecha (hoy en México) y sus tareas un paquete: el Brief Name
    // (en DiDi es el «Package Name» del sheet) o, si viene vacío, el título.
    brief_date: hoyMexico(),
    paquete_nombre: header.briefName.trim() || header.title.trim(),
    created_by: u.userId,
    tasks: payloadTasks,
  };

  const { data, error } = await db.rpc("rpc_crear_brief", { payload });
  if (error) {
    res.errors.push(error.message);
    return res;
  }

  const out = (data ?? {}) as { brief_id?: string; code?: string; created_tasks?: number; created_assets?: number };
  res.ok = true;
  res.briefId = out.brief_id;
  res.code = out.code;
  res.created = out.created_tasks ?? payloadTasks.length;
  res.assets = out.created_assets ?? 0;

  // Avisar a cada especialista: "nuevo brief, tienes X tareas". No es crítico
  // (el brief ya se creó); si falla, se traga sin romper la creación.
  if (out.brief_id) {
    const { error: notifErr } = await db.rpc("rpc_notificar_brief", { p_brief_id: out.brief_id });
    if (notifErr) res.errors.push(`aviso: ${notifErr.message}`);
    else after(() => despacharAvisos());
  }

  revalidatePath(`/${clienteSlug}/briefs`);
  revalidatePath(`/${clienteSlug}/tablero`);
  return res;
}

/** Correo de bienvenida a las personas recién agregadas desde el brief. */
/** Cuáles de estos nombres ya tiene algún archivo del cliente (de a 100 por consulta). */
async function nombresYaUsados(db: ReturnType<typeof supabaseAdmin>, clientId: string, nombres: string[]): Promise<Set<string>> {
  const unicos = [...new Set(nombres)];
  const usados = new Set<string>();
  for (let i = 0; i < unicos.length; i += 100) {
    const { data, error } = await db
      .from("assets")
      .select("filename, briefs!inner(client_id)")
      .eq("briefs.client_id", clientId)
      .in("filename", unicos.slice(i, i + 100));
    if (error) throw new Error(`No se pudieron revisar los nombres de archivo: ${error.message}`);
    for (const r of (data ?? []) as { filename: string | null }[]) if (r.filename) usados.add(r.filename);
  }
  return usados;
}

async function enviarBienvenida(personas: { nombre: string; email: string | null }[]): Promise<void> {
  if (!hasEmail()) return;
  const title = "Te agregaron a Greenlight";
  const body =
    "Ya eres parte del equipo en Greenlight. Entra con tu correo @runna.com.mx para ver y trabajar tus tareas.";
  const ctaUrl = `${APP_URL}/mi-trabajo`;
  await Promise.allSettled(
    personas
      .filter((p) => p.email)
      .map((p) =>
        sendEmail({
          to: p.email!,
          subject: "Greenlight · Te agregaron al equipo",
          text: textFor(title, body, ctaUrl),
          html: htmlFor({ type: "team_welcome", title, body, ctaUrl }),
        }),
      ),
  );
}
