"use server";

import { revalidatePath } from "next/cache";
import { supabaseAdmin, hasSupabase } from "@/lib/supabase-admin";
import { getCurrentUser } from "@/lib/identity";
import { soloAdmin } from "./gate";
import { canCrearLogins } from "@/lib/roles";
import { motivoClaveInvalida } from "@/lib/auth/clave-marca";
import { sinComodines } from "@/lib/auth/provision";
import { slugify } from "@/lib/slug";
import { hasEmail } from "@/lib/email";
import {
  asegurarCuentaCliente,
  mandarCorreoAccesoListo,
  mandarCorreoCuentaActiva,
  generarCodigo,
  marcarCodigoAdmin,
  leerPerfil,
  tieneSolicitudPendiente,
} from "@/lib/auth/acceso-cliente";
import { isAgencyEmail } from "@/lib/auth/allowlist";

export type InvitacionRow = {
  id: string;
  email: string;
  name: string;
  requested_brand: string | null;
  created_at: string;
};

export type ClienteOpt = { id: string; name: string; slug: string; marcas: { id: string; name: string }[] };

export type ClienteUsuarioRow = {
  id: string;
  email: string;
  name: string;
  active: boolean;
  clientId: string | null;
  clientName: string | null;
};

export type AccionResult = { ok: true } | { ok: false; error: string };
/** `correo: false` = se aprobó pero el correo al cliente no salió (para avisar al admin). */
export type AprobarResult = { ok: true; correo: boolean } | { ok: false; error: string };

// Misma puerta que los ajustes de cada cliente (gate.ts): una sola copia.
const gate = soloAdmin;

// Carpetas de primer nivel de src/app y src/app/(app): un cliente con ese slug quedaría tapado.
const SLUGS_RESERVADOS = new Set([
  "admin", "clientes", "entregas", "mi-perfil", "mi-trabajo", "performance", "prisma",
  "talentos", "workload", "api", "auth", "login", "portal", "slack",
]);

/** Solicitudes pendientes + las opciones de cliente/marca para aprobarlas. */
export async function listarInvitaciones(): Promise<{ pendientes: InvitacionRow[]; clientes: ClienteOpt[] }> {
  if (!hasSupabase() || !(await gate())) return { pendientes: [], clientes: [] };
  const db = supabaseAdmin();

  const [invRes, cliRes, marcaRes] = await Promise.all([
    db
      .from("pending_invites")
      .select("id, email, name, requested_brand, created_at")
      .eq("status", "pending")
      .order("created_at", { ascending: false }),
    db.from("clients").select("id, name, slug").order("name"),
    db.from("marcas").select("id, name, client_id").order("name"),
  ]);

  const marcas = (marcaRes.data ?? []) as { id: string; name: string; client_id: string }[];
  const clientes: ClienteOpt[] = ((cliRes.data ?? []) as { id: string; name: string; slug: string }[]).map((c) => ({
    id: c.id,
    name: c.name,
    slug: c.slug,
    marcas: marcas.filter((m) => m.client_id === c.id).map((m) => ({ id: m.id, name: m.name })),
  }));

  return { pendientes: (invRes.data ?? []) as InvitacionRow[], clientes };
}

/** Clientes (Partners) con cuenta: para la pestaña "Clientes". */
export async function listarClientesUsuarios(): Promise<ClienteUsuarioRow[]> {
  if (!hasSupabase() || !(await gate())) return [];
  const db = supabaseAdmin();
  const { data } = await db
    .from("profiles")
    .select("id, email, full_name, active, client_id, clients(name)")
    .eq("role", "client")
    .order("full_name");
  return ((data ?? []) as unknown as {
    id: string;
    email: string;
    full_name: string;
    active: boolean;
    client_id: string | null;
    clients: { name: string } | null;
  }[]).map((r) => ({
    id: r.id,
    email: r.email,
    name: r.full_name,
    active: r.active,
    clientId: r.client_id,
    clientName: r.clients?.name ?? null,
  }));
}

/**
 * APROBAR: crea (idempotente) la cuenta del cliente + su perfil scopeado al
 * cliente elegido, y AHÍ recién le avisa que ya puede entrar (contraseña o Google).
 */
export async function aprobarInvitacion(input: {
  inviteId: string;
  clientId: string;
  marcaId?: string | null;
}): Promise<AprobarResult> {
  if (!hasSupabase()) return { ok: false, error: "La base de datos no está configurada." };
  const g = await gate();
  if (!g) return { ok: false, error: "Sólo un admin aprueba solicitudes." };
  if (!input.clientId) return { ok: false, error: "Elige a qué cliente pertenece." };

  const db = supabaseAdmin();

  const { data: inv } = await db
    .from("pending_invites")
    .select("id, email, name, status")
    .eq("id", input.inviteId)
    .maybeSingle<{ id: string; email: string; name: string; status: string }>();
  if (!inv) return { ok: false, error: "La solicitud ya no existe." };
  if (inv.status !== "pending") return { ok: false, error: "Esa solicitud ya fue decidida." };

  const { data: cli } = await db
    .from("clients")
    .select("slug")
    .eq("id", input.clientId)
    .maybeSingle<{ slug: string }>();
  if (!cli) return { ok: false, error: "El cliente elegido no existe." };
  const email = inv.email.trim().toLowerCase();

  // 1–2) Asegura la cuenta de auth (idempotente) y su id. Una contraseña que no pasó
  //      por el código de verificación se neutraliza (ver asegurarCuentaCliente).
  const cuenta = await asegurarCuentaCliente(email);
  if (!cuenta) {
    return { ok: false, error: "No se pudo preparar la cuenta del cliente. Intenta de nuevo." };
  }
  const userId = cuenta.userId;

  // 3) Crea/actualiza el perfil del cliente, scopeado a su client_id. El id ES el
  //    de auth.users — nunca inventado.
  const { error: profErr } = await db
    .from("profiles")
    .upsert(
      { id: userId, email, full_name: inv.name, role: "client", client_id: input.clientId, active: true },
      { onConflict: "id" },
    );
  if (profErr) return { ok: false, error: profErr.message };

  // 4) Sella la solicitud como aprobada — compare-and-set sobre status='pending' para
  //    que dos admins aprobando a la vez no manden el aviso dos veces. Si esto falla,
  //    NO se manda el correo: la solicitud sigue pendiente y al reintentar se completa.
  const { data: sellada, error: sealErr } = await db
    .from("pending_invites")
    .update({
      status: "approved",
      client_id: input.clientId,
      marca_id: input.marcaId ?? null,
      decided_by: g.userId,
      decided_at: new Date().toISOString(),
    })
    .eq("id", input.inviteId)
    .eq("status", "pending")
    .select("id");
  if (sealErr) {
    return { ok: false, error: "Se preparó el acceso pero no se pudo cerrar la solicitud. Reintenta." };
  }
  const loSelle = !!(sellada && sellada.length); // sólo quien la selló manda el aviso

  // 5) Avisa al cliente (branded, transaccional). Quien ya tiene contraseña: "ya puedes
  //    entrar". Quien no: el correo trae un CÓDIGO para crearla ("Ya tengo un código").
  //    Sin enlaces de un solo uso — los escáneres de correo los gastan. Si el correo no
  //    llega (filtros de empresa), un admin genera otro código en Clientes.
  let correo = true;
  if (loSelle) {
    if (!hasEmail()) correo = false;
    else {
      // Cuentas del equipo (@runna, pruebas): nunca un código — el proyecto de auth es
      // compartido con S.P.A.M y el código cambiaría su contraseña allá también.
      const gen = cuenta.tieneClave || isAgencyEmail(email) ? null : await generarCodigo(email);
      const r = gen ? await mandarCorreoCuentaActiva(email, gen.codigo) : await mandarCorreoAccesoListo(email);
      correo = r.ok;
    }
  }

  revalidatePath("/admin");
  return { ok: true, correo };
}

/** RECHAZAR una solicitud (no crea nada, no manda nada). */
export async function rechazarInvitacion(inviteId: string): Promise<AccionResult> {
  if (!hasSupabase()) return { ok: false, error: "La base de datos no está configurada." };
  const g = await gate();
  if (!g) return { ok: false, error: "Sólo un admin decide solicitudes." };

  const { error } = await supabaseAdmin()
    .from("pending_invites")
    .update({ status: "rejected", decided_by: g.userId, decided_at: new Date().toISOString() })
    .eq("id", inviteId)
    .eq("status", "pending");
  if (error) return { ok: false, error: error.message };
  revalidatePath("/admin");
  return { ok: true };
}

export type CodigoClienteResult = { ok: true; codigo: string; email: string } | { ok: false; error: string };

/**
 * Plan B cuando el correo no llega (filtros de empresa): genera un código NUEVO para un
 * cliente activo y se lo DEVUELVE al admin para que lo mande por chat. No se guarda en
 * ningún lado; generar otro invalida el anterior. Con él, el cliente crea su contraseña
 * en "Ya tengo un código". Queda en los logs quién lo generó y para quién.
 */
export async function generarCodigoCliente(profileId: string): Promise<CodigoClienteResult> {
  if (!hasSupabase()) return { ok: false, error: "La base de datos no está configurada." };
  const g = await gate();
  if (!g) return { ok: false, error: "Sólo un admin genera códigos." };
  if (typeof profileId !== "string" || !profileId) return { ok: false, error: "Falta el cliente." };

  const { data: perfil } = await supabaseAdmin()
    .from("profiles")
    .select("id, email, role, active")
    .eq("id", profileId)
    .maybeSingle<{ id: string; email: string | null; role: string; active: boolean }>();
  // Sólo clientes ACTIVOS: nunca una cuenta del equipo (el código le cambiaría la
  // contraseña) ni alguien dado de baja.
  if (!perfil || perfil.role !== "client") return { ok: false, error: "Ese cliente no existe." };
  if (!perfil.active) return { ok: false, error: "Ese cliente está dado de baja. Reactívalo primero." };

  // El correo sale de la cuenta de auth DE ESTE perfil (no de profiles.email, que podría
  // haberse desviado): así el código nunca toca otra cuenta ni crea una nueva.
  const { data: au } = await supabaseAdmin().auth.admin.getUserById(perfil.id);
  const email = au?.user?.email?.trim().toLowerCase();
  if (!email) return { ok: false, error: "Ese cliente no tiene cuenta de acceso." };
  if (isAgencyEmail(email)) return { ok: false, error: "Las cuentas del equipo entran con Google." };

  const gen = await generarCodigo(email);
  if (!gen || gen.userId !== perfil.id) {
    return { ok: false, error: "No se pudo generar el código. Intenta de nuevo." };
  }
  await marcarCodigoAdmin(perfil.id);
  console.info("[clientes] código generado por admin", { adminId: g.userId, clienteId: perfil.id });
  return { ok: true, codigo: gen.codigo, email };
}

export type CrearLoginResult =
  | { ok: true; email: string; nuevo: boolean; empresa: string; usuario: ClienteUsuarioRow }
  | { ok: false; error: string };

const esEmailValido = (v: string) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v);

/**
 * PLAN C (Pedro, 2026-11-12): el Master Builder crea el login del cliente completo —
 * correo, contraseña y empresa — y se lo manda por chat. Sin correo, sin código, sin
 * solicitud. Si el correo ya es cliente de ESA empresa, le cambia la contraseña (y se
 * cierran sus sesiones abiertas). Sólo rol Partner: el equipo entra con Google, y el
 * proyecto de auth es compartido con S.P.A.M (una contraseña en un correo del equipo
 * le cambiaría S.P.A.M también).
 */
export async function crearLoginCliente(input: {
  email: string;
  password: string;
  clientId: string;
  name?: string | null;
}): Promise<CrearLoginResult> {
  if (!hasSupabase()) return { ok: false, error: "La base de datos no está configurada." };
  const yo = await getCurrentUser();
  if (!yo || !canCrearLogins(yo.role)) return { ok: false, error: "Sólo el Master Builder crea logins." };
  if (
    typeof input?.email !== "string" ||
    typeof input.password !== "string" ||
    typeof input.clientId !== "string" ||
    (input.name != null && typeof input.name !== "string")
  ) {
    return { ok: false, error: "Faltan datos." };
  }

  const email = input.email.trim().toLowerCase().slice(0, 254);
  const password = input.password;
  const nombre = (input.name ?? "").replace(/[\r\n\t]+/g, " ").trim().slice(0, 120);
  if (!esEmailValido(email) || email.includes("*")) return { ok: false, error: "Escribe un correo válido." };
  const motivo = motivoClaveInvalida(password);
  if (motivo) return { ok: false, error: motivo };
  if (!input.clientId) return { ok: false, error: "Elige la empresa del cliente." };
  if (isAgencyEmail(email)) {
    return { ok: false, error: "Ese es un correo del equipo Rünna: entra con Google, no con contraseña." };
  }

  const db = supabaseAdmin();
  const { data: cli } = await db
    .from("clients")
    .select("id, name")
    .eq("id", input.clientId)
    .maybeSingle<{ id: string; name: string }>();
  if (!cli) return { ok: false, error: "Esa empresa no existe." };

  // Antes de tocar cualquier contraseña: ¿quién es este correo en Greenlight?
  const revisar = (p: Awaited<ReturnType<typeof leerPerfil>>): string | null => {
    if (p === "error") return "No se pudo revisar la cuenta. Intenta de nuevo.";
    if (p && p.role !== "client") return "Ese correo es de alguien del equipo. El equipo entra con Google.";
    if (p && p.clientId && p.clientId !== cli.id) {
      return "Ese correo ya es cliente de otra empresa. Cámbialo de empresa antes de crearle un login aquí.";
    }
    return null;
  };
  const err1 = revisar(await leerPerfil({ email }));
  if (err1) return { ok: false, error: err1 };

  // 1) La cuenta de acceso: nueva con la contraseña, o la existente con la contraseña nueva.
  //    `clave_verificada` es la marca que deja entrar con contraseña (contrasenaPermitida).
  let userId: string;
  let nuevo = false;
  const creada = await db.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    app_metadata: { clave_verificada: true },
  });
  if (creada.data?.user?.id) {
    userId = creada.data.user.id;
    nuevo = true;
  } else {
    const yaExiste =
      creada.error?.code === "email_exists" || /already|registered|exists/i.test(creada.error?.message ?? "");
    if (!yaExiste) {
      const debil = creada.error?.name === "AuthWeakPasswordError";
      console.error("[clientes] crear login: no se pudo crear la cuenta —", creada.error?.message);
      return {
        ok: false,
        error: debil
          ? "Esa contraseña no cumple los requisitos. Prueba una más larga."
          : "No se pudo crear la cuenta. Intenta de nuevo.",
      };
    }
    // Ya hay cuenta de acceso. El proyecto de auth es COMPARTIDO con S.P.A.M: sólo se le
    // pone una contraseña conocida si la cuenta ya es de Greenlight (perfil de cliente) o
    // su dueño ya probó el correo con un código (solicitud pendiente). Si no, ponerle
    // contraseña sería quedarse con su login de S.P.A.M. (security review 2026-11-12)
    const perfilCorreo = await leerPerfil({ email });
    let existente: { id: string; email?: string | null } | null = null;
    if (perfilCorreo && perfilCorreo !== "error") {
      const { data: au } = await db.auth.admin.getUserById(perfilCorreo.profileId);
      if (au?.user) existente = au.user;
    } else if (await tieneSolicitudPendiente(email)) {
      // Sin perfil no hay código de admin vigente que cancelar; generateLink no manda correo.
      const link = await db.auth.admin.generateLink({ type: "magiclink", email });
      if (link.data?.user) existente = link.data.user;
    } else {
      return {
        ok: false,
        error:
          "Ese correo ya tiene cuenta en otra app de Rünna. Por seguridad no se le pone contraseña desde aquí: pídele que solicite acceso con «¿Primera vez aquí?» y apruébalo en Invitaciones.",
      };
    }
    if (!existente?.id || existente.email?.toLowerCase() !== email) {
      console.error("[clientes] crear login: no se pudo leer la cuenta existente");
      return { ok: false, error: "No se pudo preparar la cuenta. Intenta de nuevo." };
    }
    // El perfil se revisa también por id (el correo del perfil podría no coincidir).
    const err2 = revisar(await leerPerfil({ id: existente.id }));
    if (err2) return { ok: false, error: err2 };
    const { error: pwErr } = await db.auth.admin.updateUserById(existente.id, {
      password,
      email_confirm: true,
      app_metadata: { clave_verificada: true, codigo_admin_hasta: null },
    });
    if (pwErr) {
      console.error("[clientes] crear login: no se pudo poner la contraseña —", pwErr.message);
      return {
        ok: false,
        error:
          pwErr.name === "AuthWeakPasswordError"
            ? "Esa contraseña no cumple los requisitos. Prueba una más larga."
            : "No se pudo poner la contraseña. Intenta de nuevo.",
      };
    }
    userId = existente.id;
  }

  // 2) El perfil Partner de esa empresa. El nombre: el escrito, o el que ya tenía, o la
  //    parte del correo antes de la @.
  const { data: previo } = await db
    .from("profiles")
    .select("full_name")
    .eq("id", userId)
    .maybeSingle<{ full_name: string | null }>();
  const fullName = nombre || previo?.full_name?.trim() || email.split("@")[0]!;
  const { error: profErr } = await db
    .from("profiles")
    .upsert(
      { id: userId, email, full_name: fullName, role: "client", client_id: cli.id, active: true },
      { onConflict: "id" },
    );
  if (profErr) {
    console.error("[clientes] crear login: perfil —", profErr.message);
    return { ok: false, error: "La cuenta quedó creada pero falta su perfil. Vuelve a guardar para terminar." };
  }

  // 3) Si tenía una solicitud pendiente, queda aprobada (no se queda esperando en Invitaciones).
  const { error: invErr } = await db
    .from("pending_invites")
    .update({ status: "approved", client_id: cli.id, decided_by: yo.userId, decided_at: new Date().toISOString() })
    .ilike("email", sinComodines(email))
    .eq("status", "pending");
  if (invErr) console.error("[clientes] crear login: no se pudo cerrar la solicitud —", invErr.message);

  // Nunca la contraseña en los registros.
  console.info("[clientes] login creado por master", { masterId: yo.userId, clienteId: userId, nuevo });
  revalidatePath("/admin");
  return {
    ok: true,
    email,
    nuevo,
    empresa: cli.name,
    usuario: { id: userId, email, name: fullName, active: true, clientId: cli.id, clientName: cli.name },
  };
}

/** Revocar / reactivar el acceso de un cliente (soft: active=false). */
export async function cambiarAccesoCliente(profileId: string, active: boolean): Promise<AccionResult> {
  if (!hasSupabase()) return { ok: false, error: "La base de datos no está configurada." };
  const g = await gate();
  if (!g) return { ok: false, error: "Sólo un admin cambia accesos." };

  const { error } = await supabaseAdmin()
    .from("profiles")
    .update({ active })
    .eq("id", profileId)
    .eq("role", "client"); // nunca toca a un miembro del equipo desde aquí
  if (error) return { ok: false, error: error.message };
  revalidatePath("/admin");
  return { ok: true };
}

export type EmpresaCliente = { id: string; name: string; slug: string; brandColor: string };
export type CrearClienteResult = { ok: true; empresa: EmpresaCliente } | { ok: false; error: string };

/**
 * Crea una EMPRESA cliente (el tenant: DiDi). Distinto de "cliente con acceso"
 * (un usuario del portal). El slug se deriva del nombre y es la RAÍZ de sus URLs
 * (/{slug}/tablero…), así que es único. Sólo admin+. Antes no había forma de
 * onboardear un cliente sin tocar la BD a mano. (reap 2026-09-02)
 */
export async function crearCliente(input: {
  name: string;
  tagline?: string | null;
  brandColor?: string | null;
}): Promise<CrearClienteResult> {
  if (!hasSupabase()) return { ok: false, error: "La base de datos no está configurada." };
  if (!(await gate())) return { ok: false, error: "Sólo un admin crea clientes." };

  const name = input.name.trim();
  if (!name) return { ok: false, error: "Escribe el nombre del cliente." };
  const slug = slugify(name);
  if (!slug) return { ok: false, error: "Ese nombre no genera un identificador de URL válido." };
  // El slug es la raíz de sus URLs (/{slug}/…): no puede ser una página de la app.
  if (SLUGS_RESERVADOS.has(slug)) {
    return { ok: false, error: `"${slug}" es una página de Greenlight. Usa otro nombre (por ejemplo, con la ciudad o el país).` };
  }

  const tagline = input.tagline?.trim() || null;
  // brand_color: hex #rgb/#rrggbb; si no viene o no valida, cae al default del esquema.
  const bc = input.brandColor?.trim();
  const brand_color = bc && /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(bc) ? bc : "#775cbf";

  const { data, error } = await supabaseAdmin()
    .from("clients")
    .insert({ name, slug, tagline, brand_color })
    .select("id, name, slug, brand_color")
    .single();
  if (error) {
    if (error.code === "23505") {
      return { ok: false, error: `Ya existe un cliente con el identificador "${slug}". Usa un nombre distinto.` };
    }
    return { ok: false, error: error.message };
  }

  revalidatePath("/admin");
  revalidatePath("/clientes");
  const c = data as { id: string; name: string; slug: string; brand_color: string };
  return { ok: true, empresa: { id: c.id, name: c.name, slug: c.slug, brandColor: c.brand_color } };
}
