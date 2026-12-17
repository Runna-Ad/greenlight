"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { supabaseAdmin, hasSupabase } from "@/lib/supabase-admin";
import { canDeleteTask, canMoveStatus, canNotasLeads, canOverrideStatus } from "@/lib/roles";
import { getViewAs } from "@/lib/view-as";
import { getSoy } from "@/lib/soy";
import { getCurrentUser } from "@/lib/identity";
import { contextoDiseno } from "@/lib/diseno-contexto";
import { leeCreativoSinCambiar } from "@/lib/diseno";
import { assertCanActOnTask, assertCanActOnRow, assertCanViewTask } from "@/lib/auth/task-scope";
import {
  ESTADOS_CERRADOS, ESTADOS_SOLO_LECTURA, LEGAL_SECONDS, motivoSoloLectura, palabrasHabladas, plantillaPara, readTimeS,
  type Plantilla,
} from "@/lib/plantilla";
import { ritmoDeCliente } from "@/lib/lectura-ritmo";
import { urlSegura } from "@/lib/url-segura";
import { programarLecturas } from "@/lib/referencia-lectura";
import { STATUS_LABEL, type AssetStatus } from "@/lib/brand";
import { piezaEnPortal } from "@/lib/portal-bucket";
import { avisarAdminsDeBorrado, type AvisoBorrado } from "@/lib/aviso-borrado";
import { sinInventar, limpiarPegado, normalizarCta, limpiarPlano, limpiarEstatico, type PlanoParsed, type EstaticoParsed } from "@/lib/guion";
import { sinNegrita } from "@/lib/negrita";
import { CAMPOS, MAX_NOTAS_LEADS, type TablaGuardable } from "@/lib/campos";
import { namingKindForTipo } from "@/lib/filename";
import { leerFormularioCliente } from "@/lib/formulario-cliente-db";
import {
  archivosDeDetalles, cambiaPlantilla, cambiaRealPerson, canalesPorTamano, errorDetalles, NOMBRE_PLANTILLA, opcionesDetalles,
  type Detalles,
} from "@/lib/editar-detalles";
import { COLS_PLANO, type PlanoVista, type EstaticoVista } from "@/lib/vista-tipos";

// Columnas que alimentan a EstaticoVista (para devolver la fila creada al cliente y que
// actualice su estado sin recargar la página). Las de PlanoVista: COLS_PLANO, en vista-tipos.
const COLS_ESTATICO =
  "id, copy_titulo, copy_subtitulo, copy_cta, legales_extra, referencia_url, referencia_nota";
const COLS_TEMA = "id, idea_id, tema, cuota, orden";
const COLS_COPY = "id, tema_id, headline, descripcion, orden";
import Anthropic from "@anthropic-ai/sdk";
import { clienteAnthropic } from "@/lib/ia";
import type { CopyTema, Copy } from "@/lib/database.types";

/** Tope de caracteres que se mandan a H.Ü.E en una llamada (≈ 10k palabras). */
const MAX_TEXTO_HUE = 40_000;

// La whitelist y sus tipos viven en `@/lib/campos` (módulo puro): este archivo es
// "use server" y exportar una CONSTANTE desde aquí revienta en runtime. Se re-exportan
// los TIPOS (se borran al compilar) para no romper a quien ya los importa de aquí.
export type { Tabla, TablaGuardable } from "@/lib/campos";

export type GuardarResultado =
  | { ok: true }
  | { ok: false; conflicto: true; valorActual: string | null }
  | { ok: false; conflicto?: false; error: string };

/**
 * Los campos de la CABECERA que se editan (no del cuerpo). Whitelist aparte
 * porque viven en `ideas`, no en la tabla de la plantilla. Todos son texto
 * suelto: `tamanos`/`plataformas`/`duracion` NO están porque cambiarlos crea o
 * borra archivos (operación estructural). `duracion` se edita con las pastillas
 * de `guardarDuraciones`, que reconcilia los assets.
 *
 * `url: true` valida el esquema http/https en el servidor: entrega_url se pinta
 * como href, así que un `javascript:…` guardado se volvería clicable.
 */
const CAMPOS_INTAKE: Record<string, { url?: boolean }> = {
  trend: {},
  notas: {},
  entrega_url: { url: true },
  entrega_num: {},
  legales_libres: {},
  nota_guion: {},
  // Vienen llenas del sheet y son editables: Resumen ← Concepto, Comentarios ←
  // Comentarios Leads, Trend ← Referencias (esta última ya estaba arriba).
  concepto: {},
  comentarios_creativo: {},
};

export type IntakeResultado =
  | { ok: true; filenames?: string[] }
  | { ok: false; conflicto: true; valorActual: string | null }
  | { ok: false; conflicto?: false; error: string };

/**
 * Guarda un campo de la cabecera, con el mismo compare-and-set del cuerpo.
 * (La duración ya no pasa por aquí: son pastillas y las reconcilia
 * `guardarDuraciones`, que devuelve los nombres recalculados por la base.)
 */
export async function guardarIntake(
  ideaId: string,
  campo: string,
  valorAnterior: string | null,
  valorNuevo: string | null,
): Promise<IntakeResultado> {
  if (!hasSupabase()) return { ok: false, error: "La base de datos no está configurada." };
  const regla = CAMPOS_INTAKE[campo];
  if (!regla) return { ok: false, error: `Campo no permitido: ${campo}` };

  const role = await getViewAs();
  if (!canMoveStatus(role)) return { ok: false, error: "Este rol no edita la plantilla." };
  let scope = await assertCanActOnTask(ideaId);
  // El link de Frame.io también lo pone Diseño (Pedro 2026-12-11: «design adds the Frame.io link»):
  // su Lead o quien lleva la tarjeta en Diseño, aunque el guion sea de sólo lectura para ellos.
  if (!scope.ok && campo === "entrega_url") {
    const d = await contextoDiseno(ideaId);
    if (d.ok && !d.c.soloLectura && (d.c.manda || d.c.asignado)) scope = { ok: true };
  }
  if (!scope.ok) return { ok: false, error: scope.error };

  // La liga de entrega se pinta como href — un javascript:/data: sería clicable.
  if (regla.url && valorNuevo?.trim() && !urlSegura(valorNuevo.trim())) {
    return { ok: false, error: "La liga debe empezar con http:// o https://" };
  }

  const db = supabaseAdmin();
  const { data: idea } = await db
    .from("ideas").select("status").eq("id", ideaId).maybeSingle();
  if (!idea) return { ok: false, error: "La tarea ya no existe." };

  const status = idea.status as AssetStatus;
  // El link de Frame.io se pega en cualquier estado (Pedro 2026-11-20): es sólo una liga.
  if (ESTADOS_SOLO_LECTURA.includes(status) && !canOverrideStatus(role) && campo !== "entrega_url") {
    return { ok: false, error: motivoSoloLectura(status) };
  }

  // Se guarda SIN recortar (como guardarCampo): el valor que el cliente recuerda
  // debe coincidir con el guardado, o el siguiente compare-and-set marca un
  // conflicto espurio y no escribe (pasa con un salto de línea final en textareas).
  const limpio = valorNuevo?.trim() ? valorNuevo : null;
  const res = await escribirTextoIdea(db, ideaId, campo, valorAnterior, limpio);
  if (!res.ok) return res;

  // Referencias (0064): al guardar el Trend, H.Ü.E lee sus ligas en background para que
  // al generar ya estén en caché (y el badge de la tarea diga si pudo leerlas).
  if (campo === "trend") after(() => programarLecturas(limpio));

  // Invalida el caché de la ruta: sin esto el write SÍ persiste en la BD, pero al
  // recargar/navegar Next sirve la copia cacheada (valor viejo) y parece "no guardó".
  revalidatePath("/[cliente]/tareas/[id]", "page");
  return { ok: true };
}

/**
 * Escribe un campo de texto de `ideas` con compare-and-set: sólo si sigue valiendo lo que la
 * pantalla tenía. Si alguien más lo cambió, regresa el conflicto con su valor (PanelConflicto).
 * Lo comparten guardarIntake y guardarNotasLeads; la puerta de quién puede va antes, en cada una.
 */
async function escribirTextoIdea(
  db: ReturnType<typeof supabaseAdmin>,
  ideaId: string,
  campo: string,
  valorAnterior: string | null,
  limpio: string | null,
): Promise<IntakeResultado> {
  // Sólo espacios se guarda como null (arriba), pero la pantalla recuerda «   » como lo último
  // guardado: compararlo contra «   » daba un conflicto falso al seguir escribiendo.
  const anterior = valorAnterior?.trim() ? valorAnterior : null;
  const base = db.from("ideas").update({ [campo]: limpio }).eq("id", ideaId);
  const { data, error } =
    anterior === null
      ? await base.is(campo, null).select("id")
      : await base.eq(campo, anterior).select("id");

  if (error) return { ok: false, error: error.message };

  if (!data?.length) {
    const { data: actual } = await db
      .from("ideas").select(campo).eq("id", ideaId).maybeSingle();
    const v = (actual as Record<string, string | null> | null)?.[campo] ?? null;
    if (v !== limpio) return { ok: false, conflicto: true, valorActual: v };
  }
  return { ok: true };
}

/**
 * «NOTAS LEADS» (0125, F3): caja libre al final del documento de la tarea. Escriben los leads de
 * las tres áreas y admin/master (canNotasLeads), en cualquier estado de la tarea; un lead de
 * Producción o Diseño, en las tareas que su tablero le deja abrir (assertCanViewTask). El
 * especialista y Admin Jr sólo la leen. NO está en CAMPOS_INTAKE a propósito: guardarIntake deja
 * escribir al especialista.
 */
export async function guardarNotasLeads(
  ideaId: string,
  valorAnterior: string | null,
  valorNuevo: string | null,
): Promise<IntakeResultado> {
  if (!hasSupabase()) return { ok: false, error: "La base de datos no está configurada." };
  const u = await getCurrentUser();
  if (!u || !canNotasLeads(u.role, u.soloLectura)) {
    return { ok: false, error: "Sólo los leads y los admins escriben en Notas Leads." };
  }
  const scope = await assertCanViewTask(ideaId);
  if (!scope.ok) return { ok: false, error: scope.error };

  const limpio = valorNuevo?.trim() ? valorNuevo : null;
  if (limpio && limpio.length > MAX_NOTAS_LEADS) {
    return { ok: false, error: `Las notas pasan de ${MAX_NOTAS_LEADS} caracteres.` };
  }
  const db = supabaseAdmin();
  // En la Papelera la tarea no se abre (404): tampoco se le escribe.
  const { data: viva } = await db.from("ideas").select("id").eq("id", ideaId).is("deleted_at", null).maybeSingle();
  if (!viva) return { ok: false, error: "La tarea ya no existe." };
  const res = await escribirTextoIdea(db, ideaId, "notas_leads", valorAnterior, limpio);
  if (!res.ok) return res;
  revalidatePath("/[cliente]/tareas/[id]", "page");
  return { ok: true };
}

export type LecturaResultado =
  /** `aviso`: el número quedó, pero el ejemplo para aprender no se pudo guardar. */
  | { ok: true; segundos: number | null; aprendido: boolean; aviso?: string }
  | { ok: false; error: string };

/**
 * «N s de lectura total» a mano (0125, C1). `segundos` = el total que pone el equipo; null =
 * «Calcular con HÜE» (vuelve a la cuenta automática). Misma puerta que editar el guion: quien
 * puede actuar sobre la tarea (especialista asignado, lead de su equipo, admin) y, cerrada, sólo
 * lead/admin; Producción, Diseño y Admin Jr no. Sólo en guiones (video).
 *
 * Cada número puesto a mano deja el EJEMPLO de esa tarea en `lectura_ajustes` (uno por tarea: la
 * corrección nueva pisa la anterior, así nadie llena la ventana del cliente guardando 200 veces la
 * misma; revisión de seguridad 2026-12-17) (palabras habladas que el
 * servidor cuenta del guion guardado, lo que decía HÜE, lo que puso el equipo, legal): con eso
 * HÜE ajusta el contador y el writer de ese cliente (ritmoDeMuestras). Si el ejemplo no se
 * puede guardar, el número sí queda y se avisa (`aprendido: false`). «Calcular con HÜE» borra
 * los ejemplos de ESA tarea (deshacer el número deshace lo aprendido de él).
 *
 * El guion se lee de la base: el clic en los segundos saca el foco del diálogo, eso guarda lo
 * pendiente al instante (useAutoguardado), y Next corre las server actions de una en una, así
 * que el guion ya está guardado cuando llega este número.
 */
export async function guardarLecturaManual(ideaId: string, segundos: number | null): Promise<LecturaResultado> {
  if (!hasSupabase()) return { ok: false, error: "La base de datos no está configurada." };
  if (segundos !== null && !(Number.isInteger(segundos) && segundos >= 1 && segundos <= 600)) {
    return { ok: false, error: "Escribe un número entero de segundos, de 1 a 600." };
  }
  const [role, u] = await Promise.all([getViewAs(), getCurrentUser()]);
  if (!canMoveStatus(role)) return { ok: false, error: "Este rol no edita la plantilla." };
  // Admin Jr ve como admin pero no cambia nada (aquí explícito, no sólo por el candado global).
  if (!u || u.soloLectura) return { ok: false, error: "Esta cuenta sólo puede ver." };
  const scope = await assertCanActOnTask(ideaId);
  if (!scope.ok) return { ok: false, error: scope.error };

  const db = supabaseAdmin();
  const { data: idea } = await db
    .from("ideas")
    .select("status, tipo_asset, legales_libres, briefs!inner(client_id)")
    .eq("id", ideaId)
    .is("deleted_at", null)
    .maybeSingle<{
      status: AssetStatus;
      tipo_asset: string | null;
      legales_libres: string | null;
      briefs: { client_id: string } | { client_id: string }[];
    }>();
  if (!idea) return { ok: false, error: "La tarea ya no existe." };
  if (ESTADOS_SOLO_LECTURA.includes(idea.status) && !canOverrideStatus(role)) {
    return { ok: false, error: motivoSoloLectura(idea.status) };
  }
  if (plantillaPara(idea.tipo_asset) !== "guion") {
    return { ok: false, error: "Sólo los guiones de video tienen tiempo de lectura." };
  }

  const { error } = await db
    .from("ideas")
    .update(
      segundos === null
        ? { lectura_manual_s: null, lectura_manual_por: null, lectura_manual_at: null }
        : { lectura_manual_s: segundos, lectura_manual_por: u.userId, lectura_manual_at: new Date().toISOString() },
    )
    .eq("id", ideaId);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/[cliente]/tareas/[id]", "page");
  if (segundos === null) {
    // «Calcular con HÜE» deshace también lo que esta tarea le enseñó: si el número era un
    // error de dedo, no debe seguir moviendo el ritmo del cliente.
    const { error: eBorrar } = await db.from("lectura_ajustes").delete().eq("idea_id", ideaId);
    if (eBorrar) {
      console.error("[guardarLecturaManual] no se borraron los ejemplos:", eBorrar.message);
      return { ok: true, segundos: null, aprendido: false, aviso: "Volvió la cuenta de HÜE, pero no se pudo olvidar el tiempo anterior." };
    }
    return { ok: true, segundos: null, aprendido: false };
  }

  // El ejemplo para aprender. Se cuenta del guion GUARDADO, nunca de lo que manda el navegador.
  const clientId = (Array.isArray(idea.briefs) ? idea.briefs[0] : idea.briefs)?.client_id ?? null;
  const [{ data: planos }, { count: snippets }, ritmo] = await Promise.all([
    db.from("planos").select("dialogo").eq("idea_id", ideaId).order("orden").returns<{ dialogo: string | null }[]>(),
    db.from("idea_snippets").select("snippet_id", { count: "exact", head: true }).eq("idea_id", ideaId),
    ritmoDeCliente(clientId),
  ]);
  // Palabras por plano, en el orden del guion: el contador redondea plano por plano y el
  // ritmo se aprende con esa misma cuenta (ritmoDeEjemplo).
  const palabrasPlano = (planos ?? []).map((p) => palabrasHabladas(p.dialogo)).slice(0, 300);
  const palabras = palabrasPlano.reduce((n, w) => n + w, 0);
  const legalS = idea.legales_libres?.trim() || (snippets ?? 0) > 0 ? LEGAL_SECONDS : 0;
  // Sin cliente o sin palabras no hay nada que aprender (un guion vacío no dice nada del ritmo);
  // si la tarea ya había enseñado algo con otro guion, eso se olvida: su ejemplo es su ÚLTIMA corrección.
  if (!clientId || palabras < 1) {
    await db.from("lectura_ajustes").delete().eq("idea_id", ideaId);
    return { ok: true, segundos, aprendido: false };
  }
  const segundosHue = (planos ?? []).reduce((n, p) => n + readTimeS(p.dialogo, ritmo), 0) + legalS;
  // UNA fila por tarea (índice único): la corrección nueva pisa la anterior.
  const { error: eMuestra } = await db.from("lectura_ajustes").upsert(
    {
      client_id: clientId,
      idea_id: ideaId,
      palabras: Math.min(palabras, 5000),
      palabras_plano: palabrasPlano,
      segundos_hue: Math.min(segundosHue, 5000),
      segundos_equipo: segundos,
      legal_s: legalS,
      por: u.userId,
      corregido_at: new Date().toISOString(),
    },
    { onConflict: "idea_id" },
  );
  if (eMuestra) {
    console.error("[guardarLecturaManual] no se guardó el ejemplo:", eMuestra.message);
    return { ok: true, segundos, aprendido: false, aviso: "Se guardó el tiempo, pero HÜE no pudo aprenderlo esta vez." };
  }
  return { ok: true, segundos, aprendido: true };
}

/**
 * Guarda las DURACIONES (pastillas) de una tarea. La reconciliación de los
 * entregables (agregar filas por duración nueva, quitar las de las duraciones
 * borradas) ocurre ATÓMICAMENTE en `rpc_set_duraciones` — una sola transacción,
 * con una guarda dura que ABORTA si se intenta quitar una duración cuya entrega
 * ya se subió o está en revisión (nunca destruye trabajo producido ni su
 * historial). Aquí sólo va la puerta de rol/estado; el resto lo hace la base.
 * Devuelve los nombres YA recalculados para que la pantalla no muestre un nombre
 * que la base no tiene.
 */
export async function guardarDuraciones(
  ideaId: string,
  duraciones: string[],
): Promise<{ ok: true; filenames: string[] } | { ok: false; error: string }> {
  if (!hasSupabase()) return { ok: false, error: "La base de datos no está configurada." };
  const role = await getViewAs();
  if (!canMoveStatus(role)) return { ok: false, error: "Este rol no edita la plantilla." };
  const scope = await assertCanActOnTask(ideaId);
  if (!scope.ok) return { ok: false, error: scope.error };

  const db = supabaseAdmin();
  const { data: idea } = await db
    .from("ideas").select("status").eq("id", ideaId).maybeSingle();
  if (!idea) return { ok: false, error: "La tarea ya no existe." };
  const status = (idea as { status: AssetStatus }).status;
  if (ESTADOS_SOLO_LECTURA.includes(status) && !canOverrideStatus(role)) {
    return { ok: false, error: motivoSoloLectura(status) };
  }

  const { error } = await db.rpc("rpc_set_duraciones", {
    p_idea_id: ideaId,
    p_duraciones: duraciones,
  });
  if (error) return { ok: false, error: error.message };

  revalidatePath("/[cliente]/tareas/[id]", "page");
  const { data: archivos } = await db
    .from("assets")
    .select("filename")
    .eq("idea_id", ideaId)
    .order("tamano_code")
    .order("plataforma_code")
    .order("duracion_code")
    .returns<{ filename: string | null }[]>();
  return { ok: true, filenames: (archivos ?? []).map((a) => a.filename).filter(Boolean) as string[] };
}

/** Campos de texto que cuentan como «el guion / el arte / los copies ya tienen algo». */
const CON_TEXTO_PLANO = ["hook_narrativo", "hook_visual", "accion", "copy_in", "gfx", "edicion", "dialogo", "sfx", "cta"] as const;
const CON_TEXTO_ESTATICO = ["copy_titulo", "copy_subtitulo", "copy_cta", "legales_extra", "referencia_url", "referencia_nota", "notas"] as const;
const lleno = (fila: Record<string, unknown>, campos: readonly string[]) =>
  campos.some((c) => typeof fila[c] === "string" && (fila[c] as string).trim() !== "");

/** ¿La pantalla de trabajo actual ya tiene contenido? (Las filas vacías que crea abrir la página no cuentan.) */
async function plantillaConContenido(
  db: ReturnType<typeof supabaseAdmin>, ideaId: string, plantilla: Plantilla,
): Promise<boolean> {
  if (plantilla === "guion") {
    const [{ data: planos, error: e1 }, { count, error: e2 }] = await Promise.all([
      db.from("planos").select(CON_TEXTO_PLANO.join(", ")).eq("idea_id", ideaId),
      db.from("planes_rodaje").select("idea_id", { count: "exact", head: true }).eq("idea_id", ideaId),
    ]);
    if (e1 || e2) throw new Error("No se pudo revisar el guion.");
    return (count ?? 0) > 0 || ((planos ?? []) as unknown as Record<string, unknown>[]).some((p) => lleno(p, CON_TEXTO_PLANO));
  }
  if (plantilla === "estatico") {
    const { data, error } = await db.from("estaticos").select(CON_TEXTO_ESTATICO.join(", ")).eq("idea_id", ideaId);
    if (error) throw new Error("No se pudo revisar el arte.");
    return ((data ?? []) as unknown as Record<string, unknown>[]).some((e) => lleno(e, CON_TEXTO_ESTATICO));
  }
  const { data: temas, error } = await db.from("copies_temas").select("id, tema").eq("idea_id", ideaId);
  if (error) throw new Error("No se pudieron revisar los copies.");
  const ids = (temas ?? []).map((t) => t.id as string);
  if ((temas ?? []).some((t) => lleno(t as Record<string, unknown>, ["tema"]))) return true;
  if (!ids.length) return false;
  const { data: copies, error: e3 } = await db.from("copies").select("headline, descripcion").in("tema_id", ids);
  if (e3) throw new Error("No se pudieron revisar los copies.");
  return ((copies ?? []) as Record<string, unknown>[]).some((c) => lleno(c, ["headline", "descripcion"]));
}

export type EditarDetallesResultado =
  | { ok: true; filenames: string[]; avisos: string[] }
  /** `confirmar`: la tarea ya está cerrada y el cambio quita estos archivos; se vuelve a
   *  llamar con `confirmado` si la persona dice que sí (Pedro, opción 2). */
  | { ok: false; error: string; confirmar?: string[] };

/**
 * Admin y Master cambian Tipo de contenido, Canales, Tamaños, Marca, Género y Formato de
 * una tarea ya creada (Pedro, 2026-12-15). Valida contra las listas del cliente, no deja
 * cambiar de Video ↔ Imagen ↔ Copies si la pantalla actual ya tiene contenido, calcula
 * los archivos con la regla del Nuevo brief y los reconcilia en UNA transacción
 * (rpc_editar_detalles, 0123): nunca borra un archivo con entrega.
 */
export async function editarDetalles(
  ideaId: string, nuevo: Detalles, confirmado = false,
): Promise<EditarDetallesResultado> {
  if (!hasSupabase()) return { ok: false, error: "La base de datos no está configurada." };
  const u = await getCurrentUser();
  if (!u || (u.role !== "master" && u.role !== "admin") || u.soloLectura) {
    return { ok: false, error: "Sólo Admin y Master cambian los detalles de una tarea." };
  }
  const scope = await assertCanActOnTask(ideaId);
  if (!scope.ok) return { ok: false, error: scope.error };

  const db = supabaseAdmin();
  const { data: idea } = await db
    .from("ideas")
    .select("status, tipo_asset, plataformas, tamanos, duracion, marca_id, genero_code, formato_code, division_id, brief_id, deleted_at, briefs(client_id)")
    .eq("id", ideaId)
    .maybeSingle<{
      status: AssetStatus; tipo_asset: string | null; plataformas: string[] | null; tamanos: string[] | null; duracion: string[] | null;
      marca_id: string | null; genero_code: string | null; formato_code: string | null; division_id: string | null;
      brief_id: string; deleted_at: string | null; briefs: { client_id: string } | { client_id: string }[] | null;
    }>();
  if (!idea || idea.deleted_at) return { ok: false, error: "La tarea ya no existe." };
  const brief = Array.isArray(idea.briefs) ? idea.briefs[0] : idea.briefs;
  if (!brief?.client_id) return { ok: false, error: "No se encontró el cliente de la tarea." };

  let form;
  try {
    form = await leerFormularioCliente(db, brief.client_id);
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "No se pudieron leer los ajustes del cliente." };
  }
  const { data: marcas } = await db.from("marcas").select("id, name").eq("client_id", brief.client_id);
  const marcaPorNombre = new Map((marcas ?? []).map((m) => [m.name as string, m.id as string]));
  const nombreMarca = (marcas ?? []).find((m) => m.id === idea.marca_id)?.name as string | undefined;

  const antes: Detalles = {
    tipo: idea.tipo_asset,
    plataformas: idea.plataformas ?? [],
    tamanos: idea.tamanos ?? [],
    marca: nombreMarca ?? null,
    genero: idea.genero_code,
    formato: idea.formato_code,
  };
  const limpio: Detalles = {
    tipo: nuevo.tipo?.trim() || null,
    plataformas: nuevo.plataformas.map((p) => p.trim()).filter(Boolean),
    tamanos: nuevo.tamanos.map((t) => t.trim()).filter(Boolean),
    marca: nuevo.marca?.trim() || null,
    genero: nuevo.genero?.trim() || null,
    formato: nuevo.formato?.trim() || null,
  };
  const op = opcionesDetalles(form, idea.division_id);
  const mal = errorDetalles(limpio, antes, op);
  if (mal) return { ok: false, error: mal };
  if (limpio.marca && !marcaPorNombre.has(limpio.marca)) return { ok: false, error: `«${limpio.marca}» no es una marca de este cliente.` };

  // Video ↔ Imagen ↔ Copies: sólo si la pantalla actual sigue vacía (Pedro).
  const cambio = cambiaPlantilla(antes.tipo, limpio.tipo);
  if (cambio) {
    try {
      if (await plantillaConContenido(db, ideaId, cambio.de)) {
        return {
          ok: false,
          error: `No se puede pasar de ${NOMBRE_PLANTILLA[cambio.de]} a ${NOMBRE_PLANTILLA[cambio.a]}: la tarea ya tiene contenido escrito. Bórralo primero o crea una tarea nueva.`,
        };
      }
    } catch (e) {
      return { ok: false, error: e instanceof Error ? e.message : "No se pudo revisar el contenido." };
    }
  }

  // Las llaves de archivo se arman con «|»: un valor que lo traiga no entra.
  if ([...limpio.plataformas, ...limpio.tamanos, ...(idea.duracion ?? [])].some((v) => v.includes("|"))) {
    return { ok: false, error: "Un canal, tamaño o duración trae «|»; quítalo primero." };
  }

  // Sólo Tipo, Canales, Tamaños y Marca cambian QUÉ archivos hay. Un cambio de Género o
  // Formato deja los mismos archivos (con su nombre nuevo): así una tarea hecha con reglas
  // viejas no se reacomoda sola por cambiar el género.
  const cambianArchivos =
    limpio.tipo !== antes.tipo || limpio.marca !== antes.marca ||
    limpio.plataformas.join("\u0000") !== antes.plataformas.join("\u0000") ||
    limpio.tamanos.join("\u0000") !== antes.tamanos.join("\u0000");
  let archivos: { tamano_code: string; plataforma_code: string; duracion_code: string }[];
  if (cambianArchivos) {
    archivos = archivosDeDetalles(limpio, idea.duracion ?? [], form.reglas);
    if (plantillaPara(limpio.tipo) !== "copies" && archivos.length === 0) {
      return {
        ok: false,
        error: `Así la tarea se queda sin archivos. Con «${limpio.tipo}» cada tamaño lleva: ${canalesPorTamano(limpio, form.reglas, op.plataformas)}.`,
      };
    }
    // Tarea Completada, Publicada o Entregada: antes de quitar archivos, se pregunta
    // nombrando cuáles se van (Pedro 2026-12-15, opción 2).
    if (ESTADOS_CERRADOS.includes(idea.status) && !confirmado) {
      const { data: actuales, error: eA } = await db
        .from("assets").select("filename, tamano_code, plataforma_code, duracion_code").eq("idea_id", ideaId)
        .returns<{ filename: string | null; tamano_code: string; plataforma_code: string; duracion_code: string | null }[]>();
      if (eA) return { ok: false, error: "No se pudieron leer los archivos de la tarea." };
      const llave = (t: string, p: string, d: string | null) => `${t}|${p}|${d ?? ""}`;
      // combosDeTarjeta ya deja la duración vacía en un estático.
      const quedan = new Set(archivos.map((a) => llave(a.tamano_code, a.plataforma_code, a.duracion_code)));
      const seVan = (actuales ?? [])
        .filter((a) => !quedan.has(llave(a.tamano_code, a.plataforma_code, a.duracion_code)))
        .map((a) => a.filename ?? `${a.tamano_code} ${a.plataforma_code}`);
      if (seVan.length) {
        return {
          ok: false,
          error: `La tarea está en «${STATUS_LABEL[idea.status]}» y este cambio quita ${seVan.length === 1 ? "un archivo" : `${seVan.length} archivos`}.`,
          confirmar: seVan,
        };
      }
    }
  } else {
    const { data: actuales, error: eA } = await db
      .from("assets").select("tamano_code, plataforma_code, duracion_code").eq("idea_id", ideaId)
      .returns<{ tamano_code: string; plataforma_code: string; duracion_code: string | null }[]>();
    if (eA) return { ok: false, error: "No se pudieron leer los archivos de la tarea." };
    archivos = (actuales ?? []).map((a) => ({ ...a, duracion_code: a.duracion_code ?? "" }));
  }

  const { error } = await db.rpc("rpc_editar_detalles", {
    p_idea_id: ideaId,
    p_campos: {
      tipo_asset: limpio.tipo,
      naming_kind: namingKindForTipo(limpio.tipo ?? ""),
      formato_code: limpio.formato,
      genero_code: limpio.genero,
      marca_id: limpio.marca ? marcaPorNombre.get(limpio.marca) : null,
      plataformas: limpio.plataformas,
      tamanos: limpio.tamanos,
      // Las duraciones con que se calcularon los archivos: el RPC aborta si cambiaron.
      duracion: idea.duracion ?? [],
    },
    p_assets: archivos,
  });
  if (error) return { ok: false, error: error.message };

  revalidatePath("/[cliente]/tareas/[id]", "page");
  const { data: filas } = await db
    .from("assets").select("filename").eq("idea_id", ideaId)
    .order("tamano_code").order("plataforma_code").order("duracion_code")
    .returns<{ filename: string | null }[]>();
  const avisos = cambiaRealPerson(antes.tipo, limpio.tipo)
    ? ["La tarea entró o salió de Real Person: cambia el lead si hace falta."]
    : [];
  return { ok: true, filenames: (filas ?? []).map((a) => a.filename).filter(Boolean) as string[], avisos };
}

/**
 * Guarda los SELLING POINTS de una tarea (columna `text[]` en `ideas`). El equipo
 * los escribe como texto libre en el "Resumen de brief"; se persisten como un
 * arreglo de UN elemento — igual que el import del sheet y la creación a mano
 * (construirTarea). Antes NO existía forma de verlos ni editarlos después de crear
 * el brief, así que lo que el equipo escribía se "perdía" a la vista (Pedro).
 *
 * Compare-and-set a nivel de APLICACIÓN: se lee el arreglo, se compara contra lo
 * que la persona tenía (unido por saltos de línea) y sólo entonces se escribe,
 * con guard por `id`. NO se guarda por el arreglo en el WHERE: PostgREST no
 * compara arreglos con la fiabilidad del texto (por eso el otro campo de arreglo,
 * `duracion`, va por RPC — `guardarDuraciones`), y un guard de arreglo que fallara
 * daría un CONFLICTO ESPURIO — justo el fallo "no se guardó" que estamos quitando.
 * Los selling points son contexto de brief de un solo autor (el lead los pone), no
 * un campo de carrera entre asignados como Comentarios, así que la verificación
 * previa cubre el caso real y la ventana TOCTOU es de milisegundos.
 */
export async function guardarSellingPoints(
  ideaId: string,
  valorAnterior: string | null,
  valorNuevo: string | null,
): Promise<IntakeResultado> {
  if (!hasSupabase()) return { ok: false, error: "La base de datos no está configurada." };

  const role = await getViewAs();
  if (!canMoveStatus(role)) return { ok: false, error: "Este rol no edita la plantilla." };
  const scope = await assertCanActOnTask(ideaId);
  if (!scope.ok) return { ok: false, error: scope.error };

  const db = supabaseAdmin();
  const { data: idea } = await db
    .from("ideas").select("status, selling_points").eq("id", ideaId).maybeSingle();
  if (!idea) return { ok: false, error: "La tarea ya no existe." };

  const status = idea.status as AssetStatus;
  if (ESTADOS_SOLO_LECTURA.includes(status) && !canOverrideStatus(role)) {
    return { ok: false, error: motivoSoloLectura(status) };
  }

  // La columna puede ser NULL (creada a mano sin selling points), [] (import sin
  // valor) o ["texto"]. El texto que vio la persona es el arreglo unido.
  const arrActual = (idea as { selling_points: string[] | null }).selling_points ?? [];
  const actual = arrActual.join("\n") || null;
  const limpio = valorNuevo?.trim() ? valorNuevo.trim() : null;

  if ((actual ?? null) === (limpio ?? null)) return { ok: true }; // idempotente
  if ((valorAnterior ?? null) !== (actual ?? null)) {
    return { ok: false, conflicto: true, valorActual: actual };
  }

  const nuevoArr = limpio ? [limpio] : [];
  const { error } = await db.from("ideas").update({ selling_points: nuevoArr }).eq("id", ideaId);
  if (error) return { ok: false, error: error.message };

  // Invalida el caché de la ruta para que el valor guardado se vea al recargar/navegar
  // (sin esto el write persiste pero Next sirve la copia vieja → parece que "no guardó").
  revalidatePath("/[cliente]/tareas/[id]", "page");
  return { ok: true };
}

/** Campos editables del BRIEF (viven en `briefs`, no en `ideas`). */
const CAMPOS_BRIEF = new Set(["description"]);

/**
 * Guarda un campo del BRIEF (el "Resumen del brief" de la banda de marca), con
 * el mismo compare-and-set. Aparte de guardarIntake porque escribe otra tabla
 * y su permiso es de lead (el resumen lo pone quien arma el brief).
 */
export async function guardarBrief(
  briefId: string,
  campo: string,
  valorAnterior: string | null,
  valorNuevo: string | null,
): Promise<IntakeResultado> {
  if (!hasSupabase()) return { ok: false, error: "La base de datos no está configurada." };
  if (!CAMPOS_BRIEF.has(campo)) return { ok: false, error: `Campo no permitido: ${campo}` };

  const role = await getViewAs();
  if (!canOverrideStatus(role)) {
    return { ok: false, error: "Sólo un lead edita el resumen del brief." };
  }
  const yo = await getCurrentUser();
  if (yo && leeCreativoSinCambiar({ role: yo.role, rama: yo.member?.rama ?? null })) {
    return { ok: false, error: "Tu área ve lo de Creativo pero no lo cambia." };
  }

  const db = supabaseAdmin();

  // Un lead es departamental: sólo edita briefs que tocan SU(S) equipo(s). Los briefs no
  // llevan track propio, así que se mira si tienen alguna idea de sus track(s) OTORGADOS
  // (grant multi-track — antes usaba el track HOME y bloqueaba a un lead multi-track de un
  // brief legítimo de su otro track). (reap I1)
  if (role === "lead") {
    const u = await getCurrentUser();
    const tracks = u?.member?.tracks ?? [];
    const { data: suyo } = tracks.length
      ? await db.from("ideas").select("id").eq("brief_id", briefId).in("track", tracks).limit(1).maybeSingle()
      : { data: null };
    if (!suyo) return { ok: false, error: "Este brief es de otro equipo." };
  }

  const limpio = valorNuevo?.trim() ? valorNuevo.trim() : null;

  const base = db.from("briefs").update({ [campo]: limpio }).eq("id", briefId);
  const { data, error } =
    valorAnterior === null
      ? await base.is(campo, null).select("id")
      : await base.eq(campo, valorAnterior).select("id");

  if (error) return { ok: false, error: error.message };

  if (!data?.length) {
    const { data: actual } = await db
      .from("briefs").select(campo).eq("id", briefId).maybeSingle();
    const v = (actual as Record<string, string | null> | null)?.[campo] ?? null;
    if (v !== limpio) return { ok: false, conflicto: true, valorActual: v };
  }
  return { ok: true };
}

/**
 * Guarda UN campo, con compare-and-set.
 *
 * Nunca se manda el objeto entero: eso es read-modify-write, y con varias
 * personas asignadas a la misma tarea (52 asignaciones sobre 30 tareas) el
 * último en guardar borraría lo que el otro acaba de escribir, sin error y sin
 * rastro — la misma familia que el `row_hash: "imported"`.
 *
 * El `where <campo> is not distinct from $anterior` hace que 0 filas signifique
 * "alguien más tocó justo este campo". Se devuelve el valor real para que la
 * persona decida, en vez de descartar algo en silencio.
 *
 * Se compara por CAMPO y no por updated_at: el trigger de updated_at es por
 * fila, así que editar el campo A haría conflictar el campo B sin razón.
 */
// Campos de contenido de un plano que pueden recibir correcciones (para atribuir
// autoría al importar un guión). Excluye id/orden/es_cierre.
const PLANO_CONTENT = ["titulo", "accion", "copy_in", "cta", "sfx", "gfx", "edicion", "dialogo"];

// ¿El trabajo de esta persona cuenta como AUTORÍA? Sólo el equipo creativo, y por
// su IDENTIDAD REAL (soy.role), NO por el view-as: un especialista puede estar
// viendo la app como admin/lead y seguir siendo el autor de lo que escribe. Antes
// se filtraba por el view-as, así que trabajar bajo el rol admin por defecto no
// dejaba autoría — y la Evaluación salía en cero. null = default 'creative'.
const dejaAutoria = (soyRole: string | null | undefined): boolean =>
  !["lead", "admin", "master"].includes(soyRole ?? "creative");

/**
 * Registra la AUTORÍA (field_edits, 0035) de las secciones que una persona del
 * equipo CREATIVO escribió — para la Evaluación por autor. NO se llama para
 * revisores (su retoque no es autoría) ni sin identidad; el gate vive en cada
 * caller. Best-effort, fuera del path de respuesta (after): si falla, el contenido
 * ya está guardado.
 */
function registrarAutoria(
  db: ReturnType<typeof supabaseAdmin>,
  ideaId: string,
  tabla: "planos" | "estaticos",
  filas: { filaId: string | null; campo: string }[],
  memberId: string,
): void {
  if (!filas.length) return;
  const rows = filas.map((f) => ({
    idea_id: ideaId,
    tabla,
    fila_id: f.filaId,
    campo: f.campo,
    member_id: memberId,
  }));
  after(() => {
    void db.from("field_edits").insert(rows);
  });
}

export async function guardarCampo(
  tabla: TablaGuardable,
  filaId: string,
  campo: string,
  valorAnterior: string | null,
  valorNuevo: string | null,
): Promise<GuardarResultado> {
  if (!hasSupabase()) return { ok: false, error: "La base de datos no está configurada." };
  if (!CAMPOS[tabla]?.has(campo)) return { ok: false, error: `Campo no permitido: ${campo}` };

  const [role, soy] = await Promise.all([getViewAs(), getSoy()]);
  if (!canMoveStatus(role)) return { ok: false, error: "Este rol no edita la plantilla." };

  const db = supabaseAdmin();

  // ¿La tarea está cerrada? Un guión aprobado no debe cambiar después de
  // aprobado sin que nadie se entere.
  // idea_id de la fila. `copies` NO tiene idea_id (llega por tema_id) → 2 saltos.
  let ideaId: string | null;
  if (tabla === "copies") {
    const { data: c } = await db.from("copies").select("tema_id").eq("id", filaId).maybeSingle();
    const temaId = (c as { tema_id: string } | null)?.tema_id ?? null;
    if (!temaId) return { ok: false, error: "La fila ya no existe." };
    const { data: t } = await db.from("copies_temas").select("idea_id").eq("id", temaId).maybeSingle();
    ideaId = (t as { idea_id: string } | null)?.idea_id ?? null;
  } else {
    const { data: fila } = await db.from(tabla).select("idea_id").eq("id", filaId).maybeSingle();
    ideaId = (fila as { idea_id: string } | null)?.idea_id ?? null;
  }
  if (!ideaId) return { ok: false, error: "La fila ya no existe." };
  const scope = await assertCanActOnTask(ideaId);
  if (!scope.ok) return { ok: false, error: scope.error };

  const { data: idea } = await db
    .from("ideas").select("status").eq("id", ideaId).maybeSingle();
  const status = idea?.status as AssetStatus | undefined;
  if (status && ESTADOS_SOLO_LECTURA.includes(status) && !canOverrideStatus(role)) {
    return { ok: false, error: motivoSoloLectura(status) };
  }

  const limpio = valorNuevo?.trim() ? valorNuevo : null;

  // El compare-and-set: la fila sólo se actualiza si el campo sigue teniendo el
  // valor que la persona vio. supabase-js no expresa "is not distinct from", así
  // que el caso null va con .is() y el resto con .eq().
  const base = db.from(tabla).update({ [campo]: limpio }).eq("id", filaId);
  const { data, error } =
    valorAnterior === null
      ? await base.is(campo, null).select("id")
      : await base.eq(campo, valorAnterior).select("id");

  if (error) return { ok: false, error: error.message };

  // 0 filas y la fila existe (ya se comprobó arriba) = alguien más la tocó.
  if (!data?.length) {
    const { data: actual } = await db
      .from(tabla).select(campo).eq("id", filaId).maybeSingle();
    const v = (actual as Record<string, string | null> | null)?.[campo] ?? null;
    // Si ya vale lo que queríamos escribir, no hay nada que resolver.
    if (v === limpio) return { ok: true };
    return { ok: false, conflicto: true, valorActual: v };
  }

  // Autoría (0035): sólo el equipo CREATIVO (el retoque de un revisor NO es
  // autoría — si no, un lead que arregla un campo se robaría la corrección del
  // especialista) y sólo en planos/estáticos (donde caen las correcciones).
  if (soy?.id && dejaAutoria(soy.role) && (tabla === "planos" || tabla === "estaticos")) {
    registrarAutoria(db, ideaId, tabla, [{ filaId, campo }], soy.id);
  }

  // Empezar a escribir ES empezar a trabajar. Si la tarea seguía en "Por hacer",
  // se mueve sola — es lo que pidió Pedro: "una vez que el asignado le da click
  // y empieza a trabajar en ella se mueve en automático a en progreso".
  // Pasa por rpc_task_start (la única puerta), así que queda en el historial con
  // quién fue. Si falla, NO se tira el guardado: el texto ya está a salvo.
  if (status === "todo" && limpio) {
    const { error: movErr } = await db.rpc("rpc_task_start", {
      p_idea_id: ideaId,
      p_actor_member: soy?.id ?? null,
    });
    // Best-effort: si falla, el guardado del texto ya quedó a salvo — pero NO lo
    // tragamos en silencio (regla "no silent failures"). Al arrancar, refrescamos
    // también el tablero: el status pasó de "Por hacer" a "En progreso".
    if (movErr) console.error("[guardarCampo] rpc_task_start (auto-start) falló:", movErr.message);
    else {
      revalidatePath("/mi-trabajo");
      revalidatePath("/[cliente]/tablero", "page");
    }
  }

  // La ruta lleva el id de la IDEA, no el de la fila (plano/estático). Antes
  // se revalidaba con filaId → una ruta inexistente, un no-op silencioso.
  // Se revalida el patrón de la ruta para no depender del slug del cliente.
  revalidatePath("/[cliente]/tareas/[id]", "page");
  return { ok: true };
}

/** Añadir un plano al final del guión. Operación estructural: explícita. */
export async function agregarPlano(
  ideaId: string,
): Promise<{ ok: true; plano: PlanoVista } | { ok: false; error: string }> {
  if (!hasSupabase()) return { ok: false, error: "La base de datos no está configurada." };
  const role = await getViewAs();
  if (!canMoveStatus(role)) return { ok: false, error: "Este rol no edita la plantilla." };
  const scope = await assertCanActOnTask(ideaId);
  if (!scope.ok) return { ok: false, error: scope.error };

  const db = supabaseAdmin();
  const { data: ultimo } = await db
    .from("planos").select("orden").eq("idea_id", ideaId)
    .order("orden", { ascending: false }).limit(1).maybeSingle();

  // Devuelve la fila creada para insertarla en el estado del editor sin recargar.
  const { data, error } = await db
    .from("planos").insert({ idea_id: ideaId, orden: (ultimo?.orden ?? 0) + 1 })
    .select(COLS_PLANO).single();
  if (error || !data) return { ok: false, error: error?.message ?? "No se pudo agregar el plano." };
  // Sin revalidar, un soft-nav ida-y-vuelta servía el RSC cacheado PRE-mutación → el
  // plano recién agregado "desaparecía" hasta un reload duro. (reap 2026-08-26)
  revalidatePath("/[cliente]/tareas/[id]", "page");
  return { ok: true, plano: data as PlanoVista };
}

/** La lista completa de planos de la tarea de un plano, en orden (para reemplazar el estado). */
async function planosDeLaTarea(db: ReturnType<typeof supabaseAdmin>, ideaId: string): Promise<PlanoVista[]> {
  const { data } = await db.from("planos").select(COLS_PLANO).eq("idea_id", ideaId).order("orden");
  return (data ?? []) as PlanoVista[];
}

/**
 * Sube (-1) o baja (1) un plano un lugar (0093). Todo pasa en una función de la base:
 * renumera 1..n y cambia el lugar con su vecino sin chocar con el `unique (idea_id, orden)`.
 * Devuelve la lista completa para que el editor la reemplace sin recargar.
 */
export async function moverPlano(
  planoId: string,
  dir: -1 | 1,
): Promise<{ ok: true; planos: PlanoVista[] } | { ok: false; error: string }> {
  if (!hasSupabase()) return { ok: false, error: "La base de datos no está configurada." };
  if (dir !== -1 && dir !== 1) return { ok: false, error: "Dirección inválida." };
  if (!canMoveStatus(await getViewAs())) return { ok: false, error: "Este rol no edita la plantilla." };
  const scope = await assertCanActOnRow("planos", planoId);
  if (!scope.ok) return { ok: false, error: scope.error };

  const db = supabaseAdmin();
  const { data: ideaId, error } = await db.rpc("rpc_plano_mover", { p_plano_id: planoId, p_dir: dir });
  if (error || !ideaId) return { ok: false, error: error?.message ?? "No se pudo mover el plano." };
  revalidatePath("/[cliente]/tareas/[id]", "page");
  return { ok: true, planos: await planosDeLaTarea(db, ideaId as string) };
}

/** Agrega un plano vacío justo debajo de otro (0093); los de abajo bajan un lugar. */
export async function agregarPlanoDebajo(
  planoId: string,
): Promise<{ ok: true; planos: PlanoVista[]; nuevoId: string } | { ok: false; error: string }> {
  if (!hasSupabase()) return { ok: false, error: "La base de datos no está configurada." };
  if (!canMoveStatus(await getViewAs())) return { ok: false, error: "Este rol no edita la plantilla." };
  const scope = await assertCanActOnRow("planos", planoId);
  if (!scope.ok) return { ok: false, error: scope.error };

  const db = supabaseAdmin();
  const { data: nuevoId, error } = await db.rpc("rpc_plano_insertar_debajo", { p_plano_id: planoId });
  if (error || !nuevoId) return { ok: false, error: error?.message ?? "No se pudo agregar el plano." };
  const { data: fila } = await db.from("planos").select("idea_id").eq("id", nuevoId as string).single();
  revalidatePath("/[cliente]/tareas/[id]", "page");
  return { ok: true, nuevoId: nuevoId as string, planos: fila ? await planosDeLaTarea(db, fila.idea_id as string) : [] };
}

// ── Plantilla Copies (0046): temas con cuota + copies ──────────
// El tema (topic + cuota) lo define el lead; el copy llena headline + descripción.
// Mismo gate que editar (canMoveStatus + assertCanActOnTask/Row). El nombre del tema
// y los campos del copy autoguardan por `guardarCampo` (tablas en el whitelist arriba).

/** Añade un tema a un Copies task. Devuelve la fila para el estado del editor. */
export async function agregarTema(
  ideaId: string,
): Promise<{ ok: true; tema: CopyTema } | { ok: false; error: string }> {
  if (!hasSupabase()) return { ok: false, error: "La base de datos no está configurada." };
  if (!canMoveStatus(await getViewAs())) return { ok: false, error: "Este rol no edita la plantilla." };
  const scope = await assertCanActOnTask(ideaId);
  if (!scope.ok) return { ok: false, error: scope.error };
  const db = supabaseAdmin();
  const { data: ultimo } = await db
    .from("copies_temas").select("orden").eq("idea_id", ideaId)
    .order("orden", { ascending: false }).limit(1).maybeSingle();
  const { data, error } = await db
    .from("copies_temas")
    .insert({ idea_id: ideaId, orden: ((ultimo as { orden: number } | null)?.orden ?? 0) + 1 })
    .select(COLS_TEMA).single();
  if (error || !data) return { ok: false, error: error?.message ?? "No se pudo agregar el tema." };
  revalidatePath("/[cliente]/tareas/[id]", "page");
  return { ok: true, tema: data as CopyTema };
}

/** Cambia la cuota (nº objetivo de copies) de un tema. */
export async function guardarCuota(
  temaId: string,
  cuota: number,
): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!hasSupabase()) return { ok: false, error: "La base de datos no está configurada." };
  if (!canMoveStatus(await getViewAs())) return { ok: false, error: "Este rol no edita la plantilla." };
  const scope = await assertCanActOnRow("copies_temas", temaId);
  if (!scope.ok) return { ok: false, error: scope.error };
  const n = Math.max(0, Math.min(999, Math.round(Number.isFinite(cuota) ? cuota : 1)));
  const { error } = await supabaseAdmin().from("copies_temas").update({ cuota: n }).eq("id", temaId);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/[cliente]/tareas/[id]", "page");
  return { ok: true };
}

/** Borra un tema (cascada a sus copies). */
export async function borrarTema(temaId: string): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!hasSupabase()) return { ok: false, error: "La base de datos no está configurada." };
  if (!canMoveStatus(await getViewAs())) return { ok: false, error: "Este rol no edita la plantilla." };
  const scope = await assertCanActOnRow("copies_temas", temaId);
  if (!scope.ok) return { ok: false, error: scope.error };
  const { error } = await supabaseAdmin().from("copies_temas").delete().eq("id", temaId);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/[cliente]/tareas/[id]", "page");
  return { ok: true };
}

/** Añade un copy vacío a un tema. Devuelve la fila creada. */
export async function agregarCopy(
  temaId: string,
): Promise<{ ok: true; copy: Copy } | { ok: false; error: string }> {
  if (!hasSupabase()) return { ok: false, error: "La base de datos no está configurada." };
  if (!canMoveStatus(await getViewAs())) return { ok: false, error: "Este rol no edita la plantilla." };
  const scope = await assertCanActOnRow("copies_temas", temaId);
  if (!scope.ok) return { ok: false, error: scope.error };
  const db = supabaseAdmin();
  const { data: ultimo } = await db
    .from("copies").select("orden").eq("tema_id", temaId)
    .order("orden", { ascending: false }).limit(1).maybeSingle();
  const { data, error } = await db
    .from("copies")
    .insert({ tema_id: temaId, orden: ((ultimo as { orden: number } | null)?.orden ?? 0) + 1 })
    .select(COLS_COPY).single();
  if (error || !data) return { ok: false, error: error?.message ?? "No se pudo agregar el copy." };
  revalidatePath("/[cliente]/tareas/[id]", "page");
  return { ok: true, copy: data as Copy };
}

/** Borra un copy. */
export async function borrarCopy(copyId: string): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!hasSupabase()) return { ok: false, error: "La base de datos no está configurada." };
  if (!canMoveStatus(await getViewAs())) return { ok: false, error: "Este rol no edita la plantilla." };
  const scope = await assertCanActOnRow("copies", copyId);
  if (!scope.ok) return { ok: false, error: scope.error };
  const { error } = await supabaseAdmin().from("copies").delete().eq("id", copyId);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/[cliente]/tareas/[id]", "page");
  return { ok: true };
}

/**
 * Borra un plano y renumera los que quedan a 1..n (0093 `_planos_renumerar`): sin eso
 * quedaba un hueco (1, 2, 4) y el encabezado seguía diciendo "Plano 4" en el tercero.
 * Devuelve la lista completa para que el editor la reemplace sin recargar.
 */
export async function borrarPlano(
  planoId: string,
): Promise<{ ok: true; planos: PlanoVista[] } | { ok: false; error: string }> {
  if (!hasSupabase()) return { ok: false, error: "La base de datos no está configurada." };
  const role = await getViewAs();
  if (!canMoveStatus(role)) return { ok: false, error: "Este rol no edita la plantilla." };
  const scope = await assertCanActOnRow("planos", planoId);
  if (!scope.ok) return { ok: false, error: scope.error };

  const db = supabaseAdmin();
  const { data: fila } = await db.from("planos").select("idea_id").eq("id", planoId).maybeSingle();
  const { error } = await db.from("planos").delete().eq("id", planoId);
  if (error) return { ok: false, error: error.message };
  if (!fila) {
    revalidatePath("/[cliente]/tareas/[id]", "page");
    return { ok: true, planos: [] };
  }
  const ideaId = fila.idea_id as string;
  // Si renumerar falla, el plano ya se borró: no es error para la persona, sólo
  // queda el hueco en `orden` (la pantalla numera por lugar de todos modos).
  const { error: errRenum } = await db.rpc("_planos_renumerar", { p_idea_id: ideaId });
  if (errRenum) console.error("borrarPlano: no se pudo renumerar", errRenum.message);
  revalidatePath("/[cliente]/tareas/[id]", "page");
  return { ok: true, planos: await planosDeLaTarea(db, ideaId) };
}

/**
 * Vacía el guión: borra TODOS los planos de la tarea de un golpe ("Descartar guión" /
 * empezar de cero — p. ej. tras un "Crear guión" que no gustó). El trigger BEFORE DELETE
 * (0039) limpia las correcciones ancladas de cada plano. La confirmación (2 pasos) vive
 * en la UI. Mismo gate que editar: rol que edita + poder actuar sobre ESTA tarea.
 */
export async function vaciarGuion(ideaId: string): Promise<GuardarResultado> {
  if (!hasSupabase()) return { ok: false, error: "La base de datos no está configurada." };
  const role = await getViewAs();
  if (!canMoveStatus(role)) return { ok: false, error: "Este rol no edita la plantilla." };
  const scope = await assertCanActOnTask(ideaId);
  if (!scope.ok) return { ok: false, error: scope.error };

  const { error } = await supabaseAdmin().from("planos").delete().eq("idea_id", ideaId);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/[cliente]/tareas/[id]", "page");
  return { ok: true };
}

/**
 * Manda una TAREA (idea) a la PAPELERA — Lead y arriba (Pedro 2026-12-04; antes sólo
 * master/admin). Un lead sólo borra tareas de su equipo, y la rama Producción no borra
 * tareas de Creativo (assertCanActOnTask); lo suyo es «Borrar plan» en el plan de rodaje.
 *
 * Ya NO es un DELETE duro (0057): sella `deleted_at`/`deleted_by` y la tarea
 * desaparece de todas las superficies (la vista `board_tasks` y los loaders la
 * filtran). Sus hijos —planos, estáticos, assets, comentarios— NO se tocan: sólo
 * se llega a ellos a través de la tarea, así que quedan intactos esperando una
 * posible restauración. El Master Builder puede restaurarla 30 días desde la
 * Papelera; después el borrado duro (con sus cascadas) ocurre al vaciarla.
 */
export type EliminarTareaResultado =
  /** `aviso`: qué pasó con el aviso a admins y master cuando el cliente ya la tenía (null = no aplicaba). */
  | { ok: true; aviso: AvisoBorrado | null }
  /** `conCliente`: el cliente ya la tiene y no se confirmó sabiéndolo; no se borró nada. */
  | { ok: false; error: string; conCliente?: boolean };

/**
 * Si el cliente ya la tiene en su portal (piezaEnPortal), sólo se borra con `sabeQueLaTieneElCliente`
 * (el segundo aviso de la UI) y avisa a admins y master por la campana y Slack (Pedro 2026-12-04).
 * Se vuelve a mirar aquí: una página vieja no lo decide.
 */
export async function eliminarTarea(
  cliente: string,
  ideaId: string,
  sabeQueLaTieneElCliente = false,
): Promise<EliminarTareaResultado> {
  if (!hasSupabase()) return { ok: false, error: "La base de datos no está configurada." };
  const [role, u] = await Promise.all([getViewAs(), getCurrentUser()]);
  if (!canDeleteTask(role, u?.member?.rama)) return { ok: false, error: "Sólo un Lead de Creativo, admin o master puede borrar una tarea." };
  const scope = await assertCanActOnTask(ideaId);
  if (!scope.ok) return { ok: false, error: scope.error };
  const actor = u?.userId ?? null;
  const db = supabaseAdmin();

  const { data: idea, error: e0 } = await db
    .from("ideas")
    .select("code, naming_base, status, deleted_at, published_at, briefs(clients(name))")
    .eq("id", ideaId)
    .maybeSingle<{
      code: string | null;
      naming_base: string | null;
      status: AssetStatus;
      deleted_at: string | null;
      published_at: string | null;
      briefs: { clients: { name: string } | null } | null;
    }>();
  if (e0) return { ok: false, error: e0.message };
  if (!idea || idea.deleted_at) return { ok: true, aviso: null }; // ya estaba en la Papelera
  const conCliente = piezaEnPortal(idea);
  if (conCliente && sabeQueLaTieneElCliente !== true) {
    return { ok: false, conCliente: true, error: "El cliente ya tiene esta tarea. Confirma otra vez para borrarla." };
  }

  const { data: sellada, error } = await db
    .from("ideas")
    .update({ deleted_at: new Date().toISOString(), deleted_by: actor })
    .eq("id", ideaId)
    .is("deleted_at", null) // idempotente: no re-sella (ni pisa quién la borró)
    .select("id");
  if (error) return { ok: false, error: error.message };
  revalidatePath(`/${cliente}/tablero`);
  revalidatePath(`/${cliente}/briefs`);
  revalidatePath(`/${cliente}/portal`);
  revalidatePath("/mi-trabajo");
  revalidatePath("/entregas");
  // Si otra persona la borró en ese instante, el aviso ya salió (o no aplicaba) con su borrado.
  if (!conCliente || !sellada?.length) return { ok: true, aviso: null };
  const nombre = idea.naming_base ?? idea.code ?? "una tarea";
  const empresa = idea.briefs?.clients?.name ?? "el cliente";
  const aviso = await avisarAdminsDeBorrado(db, {
    actorMember: u?.member?.id ?? null,
    actorPerfil: u?.userId ?? null,
    entityType: "idea",
    entityId: ideaId,
    titulo: `Tarea borrada que ya tenía ${empresa}: ${nombre}`,
    cuerpo: `${u?.member?.name ?? "Alguien"} mandó a la Papelera «${nombre}» cuando ${empresa} ya la tenía en su portal (${STATUS_LABEL[idea.status] ?? idea.status}). El Master puede recuperarla 30 días desde Admin › Papelera.`,
    hecho: "La tarea se borró",
  });
  return { ok: true, aviso };
}

/**
 * Si la tarea está en "todo", la arranca (todo→in_progress) al importar contenido
 * — igual que guardarCampo con el primer texto. Sin esto, pegar un guión llenaba
 * los planos pero el botón seguía en "Empezar" en vez de "Mandar a revisión"
 * (Pedro). Revalida la página para que el nuevo status llegue a AccionesTarea.
 */
async function iniciarTareaSiTodo(db: ReturnType<typeof supabaseAdmin>, ideaId: string): Promise<void> {
  const { data: idea } = await db.from("ideas").select("status").eq("id", ideaId).maybeSingle();
  if ((idea?.status as AssetStatus | undefined) !== "todo") return;
  const soy = await getSoy();
  const { error } = await db.rpc("rpc_task_start", { p_idea_id: ideaId, p_actor_member: soy?.id ?? null });
  if (error) { console.error("[iniciarTareaSiTodo] rpc_task_start falló:", error.message); return; }
  revalidatePath("/mi-trabajo");
  revalidatePath("/[cliente]/tablero", "page");
}

/**
 * Importa varios planos de un guión pegado (ya parseado en el cliente con
 * src/lib/guion.ts). Atómico vía rpc_import_planos: "replace" reemplaza todos,
 * "append" los agrega al final. El humano YA revisó/editó la vista previa antes
 * de confirmar; aquí sólo se escribe.
 */
export async function importarGuion(
  ideaId: string,
  planos: PlanoParsed[],
  modo: "append" | "replace",
): Promise<{ ok: true; planos: PlanoVista[] } | { ok: false; error: string }> {
  if (!hasSupabase()) return { ok: false, error: "La base de datos no está configurada." };
  const role = await getViewAs();
  if (!canMoveStatus(role)) return { ok: false, error: "Este rol no edita la plantilla." };
  const scope = await assertCanActOnTask(ideaId);
  if (!scope.ok) return { ok: false, error: scope.error };
  if (!planos.length) return { ok: false, error: "No hay planos que importar." };

  const db = supabaseAdmin();
  const { error } = await db.rpc("rpc_import_planos", {
    p_idea_id: ideaId,
    // Última limpieza en el servidor (rótulo repetido, CASHBACK*): la vista previa es
    // editable y H.Ü.E también llega por aquí.
    p_planos: planos.map(limpiarPlano),
    p_modo: modo,
  });
  if (error) return { ok: false, error: error.message };
  await iniciarTareaSiTodo(db, ideaId); // pegar contenido = empezar a trabajar
  // Enlaza el borrador de H.Ü.E que se está importando (si lo hubo) con esta tarea:
  // el loop "aprender de ediciones" sólo mina generaciones IMPORTADAS. Si el guión se
  // pegó a mano (sin generación), 0 filas → inocuo.
  const { error: linkErr } = await db.from("hue_generations").update({ imported_at: new Date().toISOString() }).eq("idea_id", ideaId).is("imported_at", null);
  if (linkErr) console.error("[importarGuion] enlazar hue_generations.imported_at falló:", linkErr.message);
  revalidatePath("/[cliente]/tareas/[id]", "page");
  // Devuelve la lista COMPLETA resultante (replace o append) para que el editor
  // reemplace su estado sin recargar; los planos nuevos entran con animación.
  const { data } = await db.from("planos").select(COLS_PLANO).eq("idea_id", ideaId).order("orden");
  // Autoría (0035): pegar un guión ES escribirlo. Se atribuye cada sección con
  // contenido al que pegó (si es del equipo creativo). Sin esto, quien pega todo su
  // guión y no edita inline no autoraría nada y quedaría invisible en la Evaluación.
  const soy = await getSoy();
  if (soy?.id && dejaAutoria(soy.role)) {
    const filas: { filaId: string; campo: string }[] = [];
    for (const p of (data ?? []) as Record<string, unknown>[]) {
      for (const campo of PLANO_CONTENT) {
        const v = p[campo];
        if (typeof v === "string" && v.trim()) filas.push({ filaId: p.id as string, campo });
      }
    }
    registrarAutoria(db, ideaId, "planos", filas, soy.id);
  }
  return { ok: true, planos: (data ?? []) as PlanoVista[] };
}

/**
 * Importa el copy de un estático pegado (parseado con src/lib/guion.ts). Escribe
 * SÓLO los campos que el parser encontró — nunca pisa con vacío un campo que ya
 * tenía contenido (lección never-let-empty-overwrite-good-data).
 */
export async function importarEstatico(
  ideaId: string,
  campos: EstaticoParsed,
): Promise<{ ok: true; estatico: EstaticoVista | null } | { ok: false; error: string }> {
  if (!hasSupabase()) return { ok: false, error: "La base de datos no está configurada." };
  const role = await getViewAs();
  if (!canMoveStatus(role)) return { ok: false, error: "Este rol no edita la plantilla." };
  const scope = await assertCanActOnTask(ideaId);
  if (!scope.ok) return { ok: false, error: scope.error };

  const CAMPOS_ESTATICO = ["copy_titulo", "copy_subtitulo", "copy_cta", "legales_extra"] as const;
  const patch: Record<string, string> = {};
  const limpios = limpiarEstatico(campos);
  for (const k of CAMPOS_ESTATICO) {
    const v = limpios[k]?.trim();
    if (v) patch[k] = v;
  }
  if (!Object.keys(patch).length) return { ok: false, error: "No se encontró copy que importar." };

  const db = supabaseAdmin();
  const { error } = await db.from("estaticos").update(patch).eq("idea_id", ideaId);
  if (error) return { ok: false, error: error.message };
  await iniciarTareaSiTodo(db, ideaId); // pegar copy = empezar a trabajar
  revalidatePath("/[cliente]/tareas/[id]", "page");
  // El update YA fue exitoso; si el refetch no trae fila (transitorio), NO es un
  // fallo de escritura — devolvemos null y el cliente recarga para reconciliar.
  const { data } = await db.from("estaticos").select(COLS_ESTATICO).eq("idea_id", ideaId).single();
  // Autoría (0035): pegar el copy ES escribirlo — cada campo escrito se atribuye al
  // que pegó (si es del equipo creativo).
  const soy = await getSoy();
  const estId = (data as { id?: string } | null)?.id;
  if (soy?.id && dejaAutoria(soy.role) && estId) {
    registrarAutoria(
      db,
      ideaId,
      "estaticos",
      Object.keys(patch).map((campo) => ({ filaId: estId, campo })),
      soy.id,
    );
  }
  return { ok: true, estatico: (data ?? null) as EstaticoVista | null };
}

/**
 * H.Ü.E — extractor format-agnostic. El parser determinista (parseGuion) maneja el
 * formato del deck sin IA; esto es el FALLBACK para cuando el pegado viene en
 * CUALQUIER otro formato (tabla, bullets, screenplay, etiquetas distintas, o el deck
 * con los saltos de línea perdidos). H.Ü.E lee el texto crudo y lo MAPEA a los campos
 * de plano de Greenlight, devolviendo planos estructurados (no texto con saltos).
 *
 * GUARDARRAÍL DURO (`sinInventar`): se acepta SÓLO si cada letra, dígito y signo de
 * legal/oferta (* % $) de lo extraído aparece en la entrada — H.Ü.E puede seleccionar
 * y reordenar el texto en campos, pero JAMÁS inventar, cambiar, traducir ni expandir
 * una palabra/número/legal. Si mete algo que no estaba, se rechaza. OMITIR contenido
 * lo caza la vista previa humana obligatoria (nunca escribe sin que el humano confirme).
 */
export async function extraerGuion(
  texto: string,
): Promise<{ ok: true; planos: PlanoParsed[] } | { ok: false; error: string }> {
  if (!process.env.ANTHROPIC_API_KEY) {
    return { ok: false, error: "H.Ü.E no está configurado (falta la clave)." };
  }
  // Esta acción no recibe ideaId (lee texto pegado, no una tarea), así que no pasa por
  // assertCanActOnTask como sus hermanas — pero SÍ exige identidad real: sin sesión,
  // getViewAs() cae a 'creative' y este era un endpoint de Anthropic abierto a cualquier
  // token. Tope de tamaño: un guión real no pasa de unos miles de caracteres; el body
  // de las server actions admite 10 MB. (reap pre-lanzamiento 2026-09-02)
  const u = await getCurrentUser();
  if (!u) return { ok: false, error: "Inicia sesión para usar H.Ü.E." };
  if (!canMoveStatus(u.role) || leeCreativoSinCambiar({ role: u.role, rama: u.member?.rama ?? null })) return { ok: false, error: "Este rol no edita la plantilla." };
  if (!texto.trim()) return { ok: false, error: "No hay texto que leer." };
  if (texto.length > MAX_TEXTO_HUE) {
    return { ok: false, error: "El texto es demasiado largo para leerlo de una vez. Pega sólo el guión." };
  }

  // Limpia markdown/tabla (`**`, `|`, `<br>`) ANTES de mandarlo — así H.Ü.E recibe el
  // texto crudo del guión sin ruido de formato. El guard compara contra ESTE limpio.
  const limpio = limpiarPegado(texto);

  const CAMPO = { type: "string" as const };
  const schema = {
    type: "object" as const,
    properties: {
      planos: {
        type: "array" as const,
        items: {
          type: "object" as const,
          properties: {
            titulo: CAMPO, accion: CAMPO, copy_in: CAMPO, cta: CAMPO,
            sfx: CAMPO, gfx: CAMPO, edicion: CAMPO, dialogo: CAMPO,
          },
          required: ["titulo", "accion", "copy_in", "cta", "sfx", "gfx", "edicion", "dialogo"],
          additionalProperties: false,
        },
      },
    },
    required: ["planos"],
    additionalProperties: false,
  };

  const prompt =
    "Te doy el texto crudo de un guión de anuncio, en el formato en que lo pegó el " +
    "usuario (puede ser una tabla, bullets, un screenplay, columnas, o el deck con los " +
    "saltos de línea perdidos). Tu tarea es LEERLO y mapearlo a los campos de un plano " +
    "de Greenlight, un objeto por cada plano/toma, con la herramienta emitir_planos.\n\n" +
    "Campos de cada plano:\n" +
    "- titulo: el encabezado del plano (ej. \"Plano 1 - int Sala - MCU\").\n" +
    "- accion: la descripción de lo que pasa en pantalla.\n" +
    "- copy_in: el texto que aparece SOBRE la pantalla, SIN el CTA.\n" +
    "- cta: el texto del CTA / botón. Viene con rótulos como \"CTA:\", \"Botón CTA:\", \"Call to action:\" " +
    "o \"Llamado a la acción:\", en su renglón, a mitad de otro, antes o después del diálogo, o en una " +
    "columna CTA. Va SÓLO aquí: nunca en copy_in ni como locutor del diálogo. Sin rótulo, cadena vacía. " +
    "\"señala el CTA\" sin dos puntos es una acción, no un CTA.\n" +
    "- sfx: efectos de sonido.\n" +
    "- gfx: gráficos / lettering.\n" +
    "- edicion: notas de edición o transición SÓLO si hay una etiqueta explícita; si no, cadena vacía.\n" +
    "- dialogo: lo que se habla, en el formato \"(Locutor) texto\" — envuelve el nombre/rol del " +
    "locutor en paréntesis y déjalo antes de su línea. Junta varios locutores con saltos de línea.\n\n" +
    "REGLAS ABSOLUTAS — el copy va tal cual al cliente:\n" +
    "- Copia las PALABRAS VERBATIM. NO inventes, NO reescribas, NO traduzcas, NO corrijas ortografía, " +
    "NO expandas abreviaturas (deja \"V.O\" como \"V.O\", nunca \"Voz en Off\"), NO cambies ningún número, " +
    "porcentaje, precio ni signo de legal (* % $).\n" +
    "- NO agregues palabras que no estén en el texto. Si un campo no aparece, déjalo como cadena vacía.\n" +
    "- Conserva los emoji (🧡 🤝 ✨ ⭐ 👀) EXACTAMENTE como están; nunca los traduzcas a palabras " +
    "ni los describas (no escribas \"orange heart\" ni \"clapping hands\"). Si ves un `:shortcode:`, déjalo igual.\n" +
    "- Conserva los marcadores de negrita markdown `**así**` EXACTAMENTE donde aparezcan (envuelven texto " +
    "en negrita); no los quites ni agregues.\n" +
    "- Sólo puedes MOVER el texto a su campo y agregar los paréntesis del formato de diálogo.\n\n" +
    "Texto:\n<<<\n" + limpio + "\n>>>";

  try {
    const client = await clienteAnthropic();
    const res = await client.messages.create({
      model: "claude-sonnet-5",
      max_tokens: 16000,
      thinking: { type: "disabled" },
      tools: [{
        name: "emitir_planos",
        description: "Emite los planos extraídos del guión, un objeto por plano.",
        input_schema: schema,
      }],
      tool_choice: { type: "tool", name: "emitir_planos" },
      messages: [{ role: "user", content: prompt }],
    });

    const bloque = res.content.find((b): b is Anthropic.ToolUseBlock => b.type === "tool_use");
    const crudos = (bloque?.input as { planos?: unknown[] } | undefined)?.planos;
    if (!Array.isArray(crudos) || crudos.length === 0) {
      return { ok: false, error: "H.Ü.E no pudo leer ningún plano. Revisá el texto." };
    }

    const s = (v: unknown): string | null =>
      typeof v === "string" && v.trim() ? v.trim() : null;
    const planos: PlanoParsed[] = crudos.map((p) => {
      const o = (p ?? {}) as Record<string, unknown>;
      // normalizarCta: si H.Ü.E dejó un "CTA: …" en otro campo o "(CTA) …" como
      // locutor, lo pasa a su campo con las mismas etiquetas que el parser.
      return normalizarCta({
        titulo: s(o.titulo), accion: s(o.accion), copy_in: s(o.copy_in), cta: s(o.cta),
        sfx: s(o.sfx), gfx: s(o.gfx), edicion: s(o.edicion), dialogo: s(o.dialogo),
      });
    });

    // Guardarraíl: junta TODO lo extraído y verifica que no inventó nada. Se quitan
    // los marcadores de negrita `**` de AMBOS lados antes de comparar: si no, cada par
    // `**` infla el presupuesto de `*` del guard y dejaría colar un `*` legal inventado.
    // La negrita es formato (como la puntuación/emoji), no contenido — no se cuenta.
    const extraido = planos
      .flatMap((p) => Object.values(p).filter((x): x is string => !!x))
      .join(" ");
    if (!sinInventar(sinNegrita(limpio), sinNegrita(extraido))) {
      return {
        ok: false,
        error: "H.Ü.E cambió o agregó texto, así que no se aplicó. Pegá el guión o edítalo a mano.",
      };
    }

    // Después del guardarraíl: quitar el rótulo repetido y poner el "*" de CASHBACK no es
    // inventar (es regla de la casa), pero el guard lo contaría como un "*" nuevo.
    return { ok: true, planos: planos.map(limpiarPlano) };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Error al llamar a H.Ü.E." };
  }
}

/** Asocia un snippet de la biblioteca (legal o selling point) a la tarea. */
export async function alternarSnippet(
  ideaId: string,
  snippetId: string,
  activar: boolean,
): Promise<GuardarResultado> {
  if (!hasSupabase()) return { ok: false, error: "La base de datos no está configurada." };
  const role = await getViewAs();
  if (!canMoveStatus(role)) return { ok: false, error: "Este rol no edita la plantilla." };
  const scope = await assertCanActOnTask(ideaId);
  if (!scope.ok) return { ok: false, error: scope.error };

  const db = supabaseAdmin();
  let error;
  if (activar) {
    // UN SOLO legal por guión (Pedro): al elegir uno de la biblioteca se QUITAN los
    // demás y se borra el texto libre — nunca dos legales, nunca pick + texto libre.
    // (idea_snippets sólo guarda legales; alternarSnippet es su único escritor.)
    await db.from("idea_snippets").delete().eq("idea_id", ideaId).neq("snippet_id", snippetId);
    await db.from("ideas").update({ legales_libres: null }).eq("id", ideaId);
    ({ error } = await db.from("idea_snippets").upsert({ idea_id: ideaId, snippet_id: snippetId }));
  } else {
    ({ error } = await db.from("idea_snippets").delete().eq("idea_id", ideaId).eq("snippet_id", snippetId));
  }

  if (error) return { ok: false, error: error.message };
  revalidatePath("/[cliente]/tareas/[id]", "page");
  return { ok: true };
}
