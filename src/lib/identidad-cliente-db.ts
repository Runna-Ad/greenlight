import "server-only";

import type { supabaseAdmin } from "@/lib/supabase-admin";
import { logoDeCliente, COLOR_CLIENTE_DEFAULT, type IdentidadCliente } from "@/lib/identidad-cliente";

/** Logo, nombre y color de cada cliente, por slug. `slugs` acota a los que la pantalla va a pintar
 *  (el buscador y la campana corren seguido: no leen toda la tabla). */
export async function identidadesClientes(
  db: ReturnType<typeof supabaseAdmin>,
  slugs?: string[],
): Promise<Map<string, IdentidadCliente>> {
  if (slugs && !slugs.length) return new Map();
  let qc = db.from("clients").select("id, slug, name, brand_color, logo_url");
  if (slugs) qc = qc.in("slug", slugs);
  const { data: clients } = await qc;
  const sinLogo = ((clients ?? []) as { id: string; logo_url: string | null }[]).filter((c) => !c.logo_url?.trim()).map((c) => c.id);
  const { data: marcas } = sinLogo.length
    ? await db.from("marcas").select("client_id, logo_url").in("client_id", sinLogo).not("logo_url", "is", null)
    : { data: [] };
  const logos = new Map<string, string[]>();
  for (const m of (marcas ?? []) as { client_id: string | null; logo_url: string | null }[]) {
    if (!m.client_id || !m.logo_url) continue;
    (logos.get(m.client_id) ?? logos.set(m.client_id, []).get(m.client_id)!).push(m.logo_url);
  }
  const out = new Map<string, IdentidadCliente>();
  for (const c of (clients ?? []) as { id: string; slug: string; name: string; brand_color: string | null; logo_url: string | null }[]) {
    out.set(c.slug, {
      slug: c.slug,
      name: c.name,
      color: c.brand_color || COLOR_CLIENTE_DEFAULT,
      logoUrl: logoDeCliente(c.logo_url, logos.get(c.id) ?? []),
    });
  }
  return out;
}
