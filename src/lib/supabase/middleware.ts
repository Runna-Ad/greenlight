import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { HEADER_SOLO_LECTURA } from "@/lib/solo-lectura-reglas";

const DB_SCHEMA = process.env.NEXT_PUBLIC_DB_SCHEMA ?? "produccion";

// Routes reachable without a session — EXACT paths only. Antes era por prefijo, y
// `/login/tablero`, `/auth/tareas/<id>` o `/robots.txt/briefs` contaban como públicas:
// caían en `[cliente]/*` con cliente="login" y se saltaban el muro de login Y el amarre
// del cliente (sólo quedaba el guard de cada página). (security review 2026-09-21)
// /robots.txt tiene que servirse SIN sesión, o el buscador recibe un redirect a /login en
// vez del "Disallow: /" (visto en prod al desplegar el noindex, 2026-09-02).
// /api/avisos/enviar lo llama el reloj de la base (0084), sin sesión: se protege él solo
// con su secreto (CRON_SECRET); el muro de login lo mandaba a /login.
// /api/prisma/vigia igual: el cron del vigía llega sin sesión y exige su propio secreto.
// /api/notion/sync igual: el reloj de Notion (0094) llega sin sesión y exige CRON_SECRET.
// /api/slack/oauth: regreso de «Add to Slack»; lo abre el admin del CLIENTE (sin cuenta en
// Greenlight). Lo protege el state de un solo uso que sólo un admin de Runna puede crear.
// /api/frameio/webhook: lo llama Frame.io (sin sesión); sólo acepta avisos con firma HMAC válida.
// /api/frameio/revisar: el reloj de cada hora (0121), sin sesión, exige CRON_SECRET.
// (El regreso del login de Frame.io, /api/frameio/callback, SÍ pide sesión: lo abre un admin.)
const PUBLIC_PATHS = ["/login", "/portal/login", "/auth/callback", "/auth/confirm", "/robots.txt", "/api/avisos/enviar", "/api/prisma/vigia", "/api/notion/sync", "/api/slack/oauth", "/api/frameio/webhook", "/api/frameio/revisar"];

// Refreshes the Supabase session cookie on every request and gates auth.
export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });

  const authOn = process.env.AUTH_ENABLED === "true";

  // ── El perímetro NO puede apagarse en silencio ────────────────────────────────
  // Todo el muro de login cuelga de UNA variable de entorno. Si en PRODUCCIÓN llegara
  // mal (sin definir, "1", un typo), este bloque se saltaba entero y la app quedaba sin
  // muro — falla CERRADO en la capa de identidad (sin sesión, las páginas/actions niegan),
  // pero en silencio. Preferimos que RUJA: en producción (Vercel) un valor distinto de
  // "true" tumba la request con un error explícito, imposible de no ver. Preview y dev
  // quedan libres a propósito (ahí se prueba con el login apagado). (reap I2)
  if (process.env.VERCEL_ENV === "production" && !authOn) {
    throw new Error(
      "AUTH_ENABLED debe ser exactamente \"true\" en producción. " +
        `Valor recibido: ${JSON.stringify(process.env.AUTH_ENABLED ?? null)}. ` +
        "El muro de login está APAGADO — arregla la variable en Vercel antes de servir tráfico.",
    );
  }

  // Skip auth unless BOTH values exist AND auth is explicitly enabled.
  // Checking only the URL meant a half-configured environment threw on every
  // request and 500'd the app. Login stays off until pre-launch (Pedro's call);
  // flip AUTH_ENABLED=true to turn it on.
  if (
    !process.env.NEXT_PUBLIC_SUPABASE_URL ||
    !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    !authOn
  ) {
    return response;
  }

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      db: { schema: DB_SCHEMA },
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value),
          );
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          );
        },
      },
    },
  );

  // IMPORTANT: getUser() (not getSession) — validates the token with the server.
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const path = request.nextUrl.pathname;
  // /slack/<id>: la liga corta «Add to Slack» que abre el admin de un cliente (sin sesión).
  const isPublic = PUBLIC_PATHS.includes(path) || /^\/slack\/[0-9a-f-]{36}$/i.test(path);

  // El portal de un cliente vive en `/{slug}/portal` — NO empieza con "/portal".
  const esRutaPortal = /^\/[^/]+\/portal(\/|$)/.test(path);

  if (!user && !isPublic) {
    const url = request.nextUrl.clone();
    // El portal del cliente tiene su propia puerta; la app interna usa /login. Antes
    // sólo se miraba `startsWith("/portal")`, así que un cliente con la sesión caducada
    // en /didi/portal caía en el login de Google del EQUIPO, sin forma de volver a
    // entrar. `next` lo regresa a la página que intentaba abrir (validado al enviar).
    if (esRutaPortal || path.startsWith("/portal")) {
      url.pathname = "/portal/login";
      url.search = esRutaPortal ? `?next=${encodeURIComponent(path + request.nextUrl.search)}` : "";
    } else {
      url.pathname = "/login";
    }
    return NextResponse.redirect(url);
  }

  // ── Client tether ──────────────────────────────────────────────────────────
  // Un cliente (Partner) SÓLO puede estar en SU portal (`/{slug}/portal`). Cualquier
  // otra ruta interna lo regresa a su portal — así queda amarrado a su marca aunque
  // una página interna futura olvide su guard `canSee` (defensa por encima de las
  // páginas). El portal en sí valida la MARCA (no puede ver la de otro). No consulta
  // el rol en rutas públicas. SÍ corre en las rutas de portal (antes no): una sesión sin
  // perfil o dada de baja podía mandar server actions a `/{x}/portal` y getViewAs() la
  // dejaba en 'creative'. Ahí sólo aplica "sin perfil / baja = fuera"; el cliente ya
  // está en un portal, así que no se le redirige. (security review 2026-09-21)
  if (user && !isPublic) {
    // La IDENTIDAD se valida con el cliente de SESIÓN (getUser, arriba); los DATOS se
    // leen con SERVICE-ROLE — igual que /auth/callback e identity.ts. Antes estas dos
    // lecturas iban por el cliente de sesión (rol `authenticated`), lo que obligaba a
    // que `produccion` siguiera concedido a `authenticated`; el lockdown de RLS revoca
    // ese acceso (la anon key es pública, va en el bundle del navegador). Sin este
    // cambio, revocar rompería el amarre del cliente a su portal. (RLS lockdown 0056)
    // El amarre corre en CADA request: si esta lectura lanzara (config/BD caída), el
    // proxy tumbaría el sitio entero. Se aísla: ante un fallo se registra y se sigue —
    // el amarre es defensa EN PROFUNDIDAD, cada página interna conserva su propio guard
    // `canSee`/`canAdmin` y las server actions su `assertCanActOnTask`. Preferimos
    // degradar una capa a caer todas.
    let p: { role: string; client_id: string | null; active: boolean } | null = null;
    let leido = false;
    try {
      const admin = supabaseAdmin();
      const { data: prof, error } = await admin
        .from("profiles")
        .select("role, client_id, active")
        .eq("id", user.id)
        .maybeSingle();
      if (error) throw new Error(error.message);
      p = prof as { role: string; client_id: string | null; active: boolean } | null;
      leido = true;
    } catch (e) {
      console.error("[proxy] amarre de cliente: no se pudo leer el perfil —", e);
    }
    // ── Sin perfil o dado de baja = FUERA ─────────────────────────────────────
    // Un token válido de Supabase (la anon key es pública) sin fila en profiles, o con
    // active=false, seguía de largo: identity.ts lo resolvía como "sin identidad" y
    // getViewAs() lo dejaba en 'creative' — bastante para leer el roster del tablero.
    // Sólo cuando la lectura FUNCIONÓ (una caída de la BD sigue degradando, no
    // bloquea a todos). La página de login explica el motivo con `error=access-revoked`.
    // (reap pre-lanzamiento 2026-09-02)
    if (leido && (!p || p.active === false)) {
      const url = request.nextUrl.clone();
      url.pathname =
        p?.role === "client" || esRutaPortal || path.startsWith("/portal") ? "/portal/login" : "/login";
      // Sólo "dado de baja" cuando el perfil lo DICE; sin perfil se pide volver a entrar.
      url.search = p ? "?error=access-revoked" : "?error=sesion";
      return NextResponse.redirect(url);
    }
    if (p?.role === "client" && !esRutaPortal) {
      let dest = "/portal/login";
      if (p.client_id) {
        try {
          const { data: c } = await supabaseAdmin()
            .from("clients")
            .select("slug")
            .eq("id", p.client_id)
            .maybeSingle();
          const slug = (c as { slug: string } | null)?.slug;
          if (slug) dest = `/${slug}/portal`;
        } catch (e) {
          console.error("[proxy] amarre de cliente: no se pudo leer el slug —", e);
        }
      }
      const url = request.nextUrl.clone();
      url.pathname = dest;
      url.search = "";
      return NextResponse.redirect(url);
    }
    // ── Admin Jr: la marca de sólo lectura viaja con la request ─────────────────
    // Es la primera de las dos lecturas que usa el candado (lib/solo-lectura.ts); la otra
    // es la identidad. Las cookies que Supabase acaba de refrescar se copian a la nueva
    // respuesta para no perder la sesión.
    if (p?.role === "admin_jr") {
      const conMarca = new Headers(request.headers);
      conMarca.set(HEADER_SOLO_LECTURA, "1");
      const marcada = NextResponse.next({ request: { headers: conMarca } });
      response.cookies.getAll().forEach((c) => marcada.cookies.set(c));
      response = marcada;
    }
  }

  return response;
}
