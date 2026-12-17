"use server";

import { identidadesClientes } from "@/lib/identidad-cliente-db";
import type { IdentidadCliente } from "@/lib/identidad-cliente";
import { supabaseAdmin, hasSupabase } from "@/lib/supabase-admin";
import { getCurrentUser } from "@/lib/identity";
import { tracksVisibles } from "@/lib/roles";
import { clientesDeCuentas } from "@/lib/cuentas-db";
import { contextoDeTareas } from "@/lib/paquetes-data";
import { ddmm } from "@/lib/paquetes";

export type ResultadoBusqueda = {
  tipo: "tarea" | "paquete" | "brief";
  id: string;
  titulo: string;
  sub: string | null;
  href: string;
  /** Logo, nombre y color del cliente (Pedro 2026-12-10): el buscador junta varios clientes. */
  cliente?: IdentidadCliente | null;
  /** Interno: de qué cliente es, para ponerle su `cliente` al final. */
  slug?: string | null;
};

/**
 * Búsqueda global desde el topbar: tareas (por naming/código/concepto), paquetes (por
 * nombre; fase 3, Pedro 2026-11-13: abre el tablero ya filtrado) y briefs (por título). Acotada por identidad, IGUAL que el tablero/bundle — un cliente no busca
 * (sólo su portal); un especialista sólo ve sus tareas; un lead, sus tracks;
 * un PM, los clientes que lleva; admin/master, todo. Sin esto, el buscador sería una fuga cross-tenant. (reap 2026-09-02)
 */
export async function buscar(qRaw: string): Promise<ResultadoBusqueda[]> {
  if (!hasSupabase()) return [];
  const q = qRaw.trim();
  if (q.length < 2) return [];

  const u = await getCurrentUser();
  if (!u || u.role === "client") return []; // el cliente no usa el buscador interno

  const db = supabaseAdmin();
  // Escapa comodines de PostgREST ilike: %, _ y la coma (separa filtros en .or()).
  const patron = `%${q.replace(/[%_,]/g, (c) => `\\${c}`)}%`;

  // Cuentas se acota por cliente, no por equipo: todos los tracks, sólo los clientes que lleva.
  const cuentas = await clientesDeCuentas(); // null = no es PM
  if (cuentas && !cuentas.length) return [];
  const slugs = cuentas?.map((c) => c.slug) ?? null;
  const tracks = cuentas ? null : tracksVisibles(u.role, u.member?.tracks ?? null); // null = todos
  const soyId = u.member?.id ?? null;

  // ── Tareas (board_tasks ya trae slug, miembros y track) ──
  let tq = db
    .from("board_tasks")
    .select("id, naming_base, code, concepto, client_slug, track, member_ids")
    .or(`naming_base.ilike.${patron},code.ilike.${patron},concepto.ilike.${patron}`)
    .limit(30);
  if (tracks) tq = tq.in("track", tracks); // lead: sus tracks
  if (slugs) tq = tq.in("client_slug", slugs); // PM: sus clientes
  const { data: tareasRaw } = await tq.returns<{
    id: string; naming_base: string | null; code: string | null; concepto: string | null;
    client_slug: string | null; track: string; member_ids: string[];
  }[]>();

  let tareas = tareasRaw ?? [];
  // Especialista (sin visibilidad por track): sólo lo asignado a él.
  if (u.role === "creative") {
    tareas = soyId ? tareas.filter((t) => (t.member_ids ?? []).includes(soyId)) : [];
  }

  // Cada tarea dice de qué paquete y pestaña es (fase 3): "LT AfterBF · Brief 30/10 · Real".
  const primeras = tareas.slice(0, 8);
  const contexto = await contextoDeTareas(primeras.map((t) => t.id));
  const rTareas: ResultadoBusqueda[] = primeras.map((t) => ({
    tipo: "tarea",
    id: t.id,
    titulo: t.naming_base || t.code || "Tarea sin nombre",
    sub: contexto.get(t.id) ?? t.concepto?.slice(0, 60) ?? null,
    href: t.client_slug ? `/${t.client_slug}/tareas/${t.id}` : "#",
    slug: t.client_slug,
  }));

  // ── Paquetes (lead/admin/master/PM, como los briefs): por nombre. Sólo los que tienen tareas
  //    vivas que esta persona ve (un lead, las de su equipo). Abren el tablero de su cliente
  //    ya filtrado a ese paquete. ──
  const rPaquetes: ResultadoBusqueda[] = [];
  if (u.role !== "creative") {
    let pq = db
      .from("paquetes")
      .select("id, nombre, brief_date, clients(slug)")
      .ilike("nombre", patron);
    if (cuentas) pq = pq.in("client_id", cuentas.map((c) => c.id));
    const { data: paqs } = await pq
      // Holgado: los que no tienen tareas que esta persona ve se descartan DESPUÉS.
      .limit(100)
      .returns<{ id: string; nombre: string; brief_date: string | null; clients: { slug: string } | { slug: string }[] | null }[]>();
    const ids = (paqs ?? []).map((p) => p.id);
    let iq = ids.length
      ? db.from("ideas").select("paquete_id, track").in("paquete_id", ids).is("deleted_at", null)
      : null;
    if (iq && tracks) iq = iq.in("track", tracks);
    const { data: vivas } = iq ? await iq.returns<{ paquete_id: string; track: string }[]>() : { data: [] };
    const cuantas = new Map<string, number>();
    for (const v of vivas ?? []) cuantas.set(v.paquete_id, (cuantas.get(v.paquete_id) ?? 0) + 1);
    for (const p of paqs ?? []) {
      const n = cuantas.get(p.id) ?? 0;
      if (!n) continue;
      const slug = (Array.isArray(p.clients) ? p.clients[0] : p.clients)?.slug ?? null;
      rPaquetes.push({
        tipo: "paquete",
        id: p.id,
        titulo: p.nombre,
        sub: [p.brief_date ? `Brief ${ddmm(p.brief_date)}` : null, `${n} tarea${n === 1 ? "" : "s"}`]
          .filter(Boolean).join(" · "),
        href: slug ? `/${slug}/tablero?paquete=${p.id}` : "#",
        slug,
      });
      if (rPaquetes.length >= 5) break;
    }
  }

  // ── Briefs (sólo roles que ven /briefs con panorama; el creative igual entra por
  //    sus tareas). Acotado por los clientes que ya salieron en las tareas + búsqueda
  //    directa por título, y por track del lead vía sus tareas. Para simplificar y no
  //    filtrar de más, los briefs se buscan sólo para lead/admin/master/PM. ──
  const rBriefs: ResultadoBusqueda[] = [];
  if (u.role !== "creative") {
    let bq = db
      .from("board_tasks")
      .select("brief_id, brief_title, client_slug, track")
      .ilike("brief_title", patron);
    if (slugs) bq = bq.in("client_slug", slugs);
    const { data: briefsRaw } = await bq
      .limit(60)
      .returns<{ brief_id: string; brief_title: string | null; client_slug: string | null; track: string }[]>();
    const vistos = new Set<string>();
    for (const b of briefsRaw ?? []) {
      if (!b.brief_id || vistos.has(b.brief_id)) continue;
      if (tracks && !tracks.includes(b.track as "real" | "normal")) continue;
      vistos.add(b.brief_id);
      rBriefs.push({
        tipo: "brief",
        id: b.brief_id,
        titulo: b.brief_title || "Brief sin título",
        sub: null,
        href: b.client_slug ? `/${b.client_slug}/briefs` : "#",
        slug: b.client_slug,
      });
      if (rBriefs.length >= 5) break;
    }
  }

  const todos = [...rPaquetes, ...rTareas, ...rBriefs];
  if (!todos.length) return todos;
  const ids = await identidadesClientes(db, [...new Set(todos.map((r) => r.slug).filter((x): x is string => !!x))]);
  return todos.map(({ slug, ...r }) => ({
    ...r,
    cliente: slug ? ids.get(slug) ?? null : null,
    // Sin identidad (cliente borrado o slug raro), al menos el slug en texto, como antes.
    sub: slug && !ids.has(slug) ? [r.sub, slug].filter(Boolean).join(" · ") : r.sub,
  }));
}
