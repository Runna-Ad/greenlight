import "server-only";
import { cache } from "react";
import { getCurrentUser } from "./identity";
import { canAdmin } from "./roles";
import { hasSupabase, supabaseAdmin } from "./supabase-admin";

// Cuentas (0130, F1 del equipo 2026-12-17): un Project Manager sólo ve y toca los clientes que lleva,
// los que un admin le pone en Admin › Equipo (cliente_equipo con division_id null). FUENTE ÚNICA de
// ese alcance para las pantallas, el buscador y las acciones.

export type ClienteDeCuentas = { id: string; slug: string };

/**
 * Los clientes que lleva quien usa la app. `null` = no es de Cuentas (su alcance lo pone su rol).
 * Un PM sin clientes, o si la lectura falla, es una lista vacía: no ve a ninguno.
 */
export const clientesDeCuentas = cache(async (): Promise<ClienteDeCuentas[] | null> => {
  const u = await getCurrentUser();
  if (u?.role !== "pm") return null;
  if (!u.member || !hasSupabase()) return [];
  const { data, error } = await supabaseAdmin()
    .from("cliente_equipo")
    .select("clients(id, slug, active)")
    .eq("member_id", u.member.id)
    .is("division_id", null);
  if (error) {
    console.error("[cuentas] no se pudieron leer sus clientes:", error.message);
    return [];
  }
  type Cliente = { id: string; slug: string; active: boolean };
  return ((data ?? []) as unknown as { clients: Cliente | Cliente[] | null }[])
    .map((f) => (Array.isArray(f.clients) ? f.clients[0] : f.clients))
    .filter((c): c is Cliente => !!c?.active)
    .map(({ id, slug }) => ({ id, slug }));
});

/** ¿Puede abrir las pantallas de este cliente? Sólo acota a Cuentas; a los demás los acota su rol. */
export async function puedeVerCliente(slug: string): Promise<boolean> {
  const mios = await clientesDeCuentas();
  return mios === null || mios.some((c) => c.slug === slug);
}

/** ¿Pone las fechas clave de este cliente? Admin y Master (Admin Jr no) y el PM que lo lleva. */
export async function puedeFechar(slug: string): Promise<boolean> {
  const u = await getCurrentUser();
  if (!u || u.soloLectura) return false;
  return canAdmin(u.role) || (u.role === "pm" && (await puedeVerCliente(slug)));
}
