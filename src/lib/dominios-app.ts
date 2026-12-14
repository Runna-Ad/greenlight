import "server-only";
import { headers } from "next/headers";

// Los dominios de Greenlight (en vivo y la preview de la rama) desde los que se puede empezar
// un login de otro servicio (Slack, Frame.io): su regreso tiene que caer en el MISMO dominio y
// estar dado de alta en la app de ese servicio. Una sola lista para todos.

export function dominiosPermitidos(): Set<string> {
  const s = new Set<string>();
  for (const v of [process.env.APP_URL, process.env.VERCEL_PROJECT_PRODUCTION_URL, process.env.VERCEL_BRANCH_URL, process.env.VERCEL_URL]) {
    if (!v?.trim()) continue;
    try { s.add(new URL(v.includes("://") ? v : `https://${v}`).host); } catch { /* valor raro: se ignora */ }
  }
  return s;
}

/** El dominio de esta petición si es uno de Greenlight; si no, null. */
export async function dominioDeEstaPeticion(): Promise<string | null> {
  const h = await headers();
  const host = (h.get("x-forwarded-host") ?? h.get("host") ?? "").split(",")[0].trim();
  return dominiosPermitidos().has(host) ? host : null;
}
