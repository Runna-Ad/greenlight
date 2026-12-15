"use server";

import Anthropic from "@anthropic-ai/sdk";
import { clienteAnthropic } from "@/lib/ia";
import { after } from "next/server";
import { agregaTildeASolo, cambiaTerminoDeMarca } from "@/lib/ortografia-reglas";
import { clienteHueDeTarea } from "@/lib/formulario-cliente-db";
import { textosOrtografia } from "@/lib/hue-cliente";
import { revisarMarca, marcaConReglas, seccionReglas, cifrasDe, cifrasNoVigentes, type MarcaSlug, type CifrasOtraMarca } from "@/lib/reglas-marca";
import { supabaseAdmin, hasSupabase } from "@/lib/supabase-admin";
import { canMoveStatus } from "@/lib/roles";
import { getViewAs } from "@/lib/view-as";
import { getCurrentUser } from "@/lib/identity";
import { leeCreativoSinCambiar } from "@/lib/diseno";
import { getSoyId } from "@/lib/soy";
import { assertCanActOnTask, assertCanActOnRow } from "@/lib/auth/task-scope";
import { fixSeguro } from "@/lib/ortografia";
import { sinNegrita } from "@/lib/negrita";
import { COLS_PLANO } from "@/lib/vista-tipos";
import { registrarOrtografia, marcarOrtografiaAplicada, ignorarOrtografia } from "@/lib/hue-log";
import { guardarCampo, type GuardarResultado } from "./actions";
import { CAMPOS, type Tabla } from "@/lib/campos";

/** Un error de ortografía/gramática que H.Ü.E encontró, con su fix propuesto. */
export type ErrorOrtografia = {
  id: string;
  tabla: Tabla;
  filaId: string;
  campo: string;
  campoLabel: string;
  original: string;
  sugerencia: string;
  tipo: string;
};

/**
 * Un AVISO (no un fix auto-aplicable): matemática o legal. A diferencia de un error
 * de ortografía, NO trae un {original→sugerencia} que se pueda aplicar de un clic
 * —cambiar un número/legal jamás es automático—: describe el problema para que el
 * humano lo verifique y corrija a mano.
 */
export type FlagRevision = {
  id: string;
  campoLabel: string;
  problema: string;
  tipo: "matemática" | "legal" | "marca";
};

// Campos que SÍ se revisan (con su etiqueta visible). Se EXCLUYEN los legales
// (legales_extra, cortinilla) — el texto legal es exacto, no lo toca un corrector.
const LABEL_PLANO: Record<string, string> = {
  titulo: "Plano",
  accion: "Acción",
  copy_in: "Copy in",
  cta: "CTA",
  sfx: "SFX",
  gfx: "GFX",
  edicion: "Edición",
  dialogo: "Diálogos",
};
const LABEL_ESTATICO: Record<string, string> = {
  copy_titulo: "Título",
  copy_subtitulo: "Subtítulo",
  copy_cta: "Botón CTA",
  referencia_nota: "Nota de diseño",
};

const TIPOS = new Set(["ortografía", "acento", "concordancia", "puntuación"]);
const MAX_ERRORES = 50;

type Campo = { campoId: string; tabla: Tabla; filaId: string; campo: string; label: string; texto: string };

/** Arma la lista de campos a revisar desde planos/estático (de la BD o del cliente). */
function reunirCampos(
  planos: Record<string, unknown>[],
  estatico: Record<string, unknown> | null,
): Campo[] {
  const campos: Campo[] = [];
  if (planos.length > 0) {
    for (const p of planos) {
      const filaId = typeof p.id === "string" ? p.id : "";
      if (!filaId) continue;
      const orden = typeof p.orden === "number" ? p.orden : 0;
      for (const campo of Object.keys(LABEL_PLANO)) {
        const texto = typeof p[campo] === "string" ? (p[campo] as string).trim() : "";
        if (!texto) continue;
        campos.push({ campoId: `${filaId}:${campo}`, tabla: "planos", filaId, campo, label: `Plano ${orden} · ${LABEL_PLANO[campo]}`, texto });
      }
    }
  } else if (estatico) {
    const filaId = typeof estatico.id === "string" ? estatico.id : "";
    if (filaId) {
      for (const campo of Object.keys(LABEL_ESTATICO)) {
        const texto = typeof estatico[campo] === "string" ? (estatico[campo] as string).trim() : "";
        if (!texto) continue;
        campos.push({ campoId: `${filaId}:${campo}`, tabla: "estaticos", filaId, campo, label: LABEL_ESTATICO[campo], texto });
      }
    }
  }
  return campos;
}

/**
 * Revisa ortografía + gramática (es-MX) de los campos de la tarea con H.Ü.E y
 * devuelve una lista de errores con su fix propuesto. NO escribe nada — el
 * especialista decide cuáles aplicar (y siempre puede mandar a revisión igual).
 *
 * Guardarraíl: cada fix se acepta SÓLO si (a) el `original` sigue presente en el
 * campo y (b) `fixSeguro` (números y legales * % $ intactos, es un arreglo no una
 * reescritura). Lo que no cumple, se descarta en silencio — nunca se muestra un
 * "fix" que podría cambiar un precio o un legal.
 */
export async function revisarOrtografia(
  ideaId: string,
  // El editor pasa su BORRADOR vivo (lo que hay en pantalla) para revisar el texto
  // ACTUAL, incl. lo recién tecleado que aún no se autoguardó (evita la carrera con
  // el autosave). Si no viene, cae a leer la BD.
  datos?: { planos?: unknown[]; estatico?: unknown } | null,
): Promise<{ ok: true; errores: ErrorOrtografia[]; flags: FlagRevision[] } | { ok: false; error: string }> {
  if (!hasSupabase()) return { ok: false, error: "La base de datos no está configurada." };
  if (!process.env.ANTHROPIC_API_KEY) {
    return { ok: false, error: "H.Ü.E no está configurado (falta la clave)." };
  }
  const role = await getViewAs();
  if (!canMoveStatus(role)) return { ok: false, error: "Este rol no edita la plantilla." };
  // Scope: sin esto se leía el texto de planos/estáticos de una tarea de otro
  // track/cliente por ideaId (cuando `datos` no viene). (reap 2026-08-26)
  const scope = await assertCanActOnTask(ideaId);
  if (!scope.ok) return { ok: false, error: scope.error };

  let campos: Campo[];
  if (datos && ((Array.isArray(datos.planos) && datos.planos.length > 0) || datos.estatico)) {
    campos = reunirCampos(
      (Array.isArray(datos.planos) ? datos.planos : []) as Record<string, unknown>[],
      (datos.estatico ?? null) as Record<string, unknown> | null,
    );
  } else {
    const db = supabaseAdmin();
    const { data: planos } = await db
      .from("planos")
      .select(COLS_PLANO)
      .eq("idea_id", ideaId)
      .order("orden");
    const planosArr = (planos ?? []) as Record<string, unknown>[];
    let estatico: Record<string, unknown> | null = null;
    if (planosArr.length === 0) {
      const { data: est } = await db
        .from("estaticos")
        .select("id, copy_titulo, copy_subtitulo, copy_cta, referencia_nota")
        .eq("idea_id", ideaId)
        .order("orden")
        .maybeSingle();
      estatico = (est ?? null) as Record<string, unknown> | null;
    }
    campos = reunirCampos(planosArr, estatico);
  }

  if (campos.length === 0) return { ok: true, errores: [], flags: [] };

  // Reglas de MARCA (Pedro, 2026-11-06). Dos capas: (1) las exactas (m.n., INE vigente,
  // "préstamo", CASHBACK*…) las revisa el código y nunca se escapan; (2) la sección
  // "Lineamientos" del documento de la marca (H.Ü.E HUB), tal cual, para lo que es criterio.
  const [{ marca, reglasDoc, plataformas, duracion, vigente, otraMarca }, cliente] = await Promise.all([
    reglasDeLaTarea(ideaId),
    clienteHueDeTarea(supabaseAdmin(), ideaId).catch(() => ({ esDidi: true, cliente: null, marca: null })),
  ]);
  const t = textosOrtografia(cliente);
  const camposMarca = campos.map((c) => ({ label: c.label, campo: c.campo, texto: c.texto }));
  const avisosMarca: FlagRevision[] = [
    // Las reglas exactas son de DiDi («ambas» = sus dos marcas): otro cliente no las hereda.
    ...(cliente.esDidi ? revisarMarca(camposMarca, marca) : []),
    // Cifras que ya no están vigentes (Notion de hoy + legales + brief). Sin Notion sincronizado, nada.
    ...(cliente.esDidi ? cifrasNoVigentes(camposMarca, vigente, otraMarca) : []),
  ].map((a, i) => ({ id: `m${i}`, campoLabel: a.campoLabel, problema: a.problema, tipo: "marca" as const }));

  const porId = new Map(campos.map((c) => [c.campoId, c]));

  const schema = {
    type: "object" as const,
    properties: {
      errores: {
        type: "array" as const,
        items: {
          type: "object" as const,
          properties: {
            campo_id: { type: "string" as const },
            original: { type: "string" as const },
            sugerencia: { type: "string" as const },
            tipo: { type: "string" as const, enum: ["ortografía", "acento", "concordancia", "puntuación"] },
          },
          required: ["campo_id", "original", "sugerencia", "tipo"],
          additionalProperties: false,
        },
      },
      // AVISOS (no auto-aplicables): matemática y legal.
      flags: {
        type: "array" as const,
        items: {
          type: "object" as const,
          properties: {
            campo_id: { type: "string" as const },
            problema: { type: "string" as const },
            tipo: { type: "string" as const, enum: ["matemática", "legal", "marca"] },
          },
          required: ["campo_id", "problema", "tipo"],
          additionalProperties: false,
        },
      },
    },
    required: ["errores", "flags"],
    additionalProperties: false,
  };

  // Se quitan los marcadores de negrita `**` ANTES de mandarlos: la IA revisa el
  // copy limpio (los `**` no son errores) y el guard `fixSeguro` —que cuenta `*`—
  // no se descuadra. El `original` volverá sin `**`; el guard `includes` sobre el
  // texto crudo lo reencuentra (la negrita envuelve la frase, no la parte por dentro).
  const bloques = campos
    .map((c) => `[id=${c.campoId}] ${c.label}:\n${sinNegrita(c.texto)}`)
    .join("\n\n");

  const prompt =
    "Eres un corrector de ortografía y gramática en ESPAÑOL DE MÉXICO (es-MX) para " +
    "copy publicitario. Te doy los campos de una tarea. Encuentra SÓLO errores CLAROS y " +
    "objetivos de: ortografía (palabras mal escritas), acentuación (tildes faltantes o " +
    "sobrantes), concordancia (género/número/conjugación) y puntuación evidente. " +
    "Repórtalos con la herramienta emitir_errores.\n\n" +
    "REGLAS ABSOLUTAS:\n" +
    "- NO cambies el estilo, el tono ni reescribas frases; sólo corrige errores objetivos.\n" +
    "- NO marques como error el uso informal (tú), la jerga, ni las mayúsculas/nombres de " +
    t.marcas +
    "- NO cambies NINGÚN número, porcentaje, precio, fecha ni signo de legal/oferta (* % $).\n" +
    "- 'solo' se escribe SIEMPRE sin tilde (regla de la RAE desde 2010, también como adverbio). " +
    "NUNCA sugieras 'sólo'. Si el texto trae 'sólo', sí puedes sugerir 'solo'.\n" +
    "- 'original' debe ser el fragmento EXACTO y MÍNIMO que contiene el error (una palabra o " +
    "una frase corta), copiado TAL CUAL del campo (mismos acentos/mayúsculas que el texto). " +
    "'sugerencia' es ese MISMO fragmento ya corregido.\n" +
    "- 'campo_id' es el id entre corchetes del campo donde está el error.\n" +
    "- Si un campo no tiene errores, no lo incluyas. Si no hay ninguno, devuelve la lista vacía.\n\n" +
    "ADEMÁS, en 'flags' emite AVISOS (no correcciones automáticas — son para que un humano " +
    "verifique y corrija a mano). Tres tipos:\n" +
    "- 'matemática': una cifra o cuenta que NO cuadra. Ej.: " + t.ejemploCuenta + "un total mal sumado; un " +
    "porcentaje o rango inconsistente; una cifra que se contradice con otra del guión. En 'problema' " +
    "DESCRIBE la inconsistencia concreta (qué cifras y por qué no cuadran). NO propongas el número " +
    "correcto (no lo sabes con certeza) — sólo señálalo para revisión humana. Si las cuentas cuadran, no marques nada.\n" +
    t.legal +
    (reglasDoc
      ? "- 'marca': algo que rompe una regla de las REGLAS DE LA MARCA de abajo (palabras prohibidas, " +
        "superlativos, selling points mal usados, reglas por plataforma, situaciones que no son de necesidad, " +
        "cómo se integran los selling points en los diálogos…). En 'problema' di QUÉ regla, cita el fragmento " +
        "y cómo debería quedar. Marca sólo lo CLARO; nada de gustos.\n" +
        (cliente.esDidi
          ? "  NO marques (ya los revisa el sistema, no los repitas): cifras sin m.n., 'INE' sin 'vigente', " +
            "cómo se escribe DiDi o CASHBACK*, 'préstamo' en lugar de 'crédito', 'línea de crédito', y cuántas " +
            "veces aparecen 'crédito' o 'DiDi Préstamos'.\n"
          : "")
      : "") +
    "  Tampoco marques cifras que no coinciden con los selling points vigentes: también las revisa el sistema.\n" +
    "- 'campo_id' del flag = el id entre corchetes del campo. Si no hay avisos, devuelve 'flags' vacío.\n\n" +
    (reglasDoc
      ? `REGLAS DE LA MARCA (del documento de la marca, tal cual):\n<<<\n${reglasDoc}\n>>>\n` +
        `Datos de la tarea para esas reglas: plataformas ${plataformas || "—"} (GG = Google, FB = Facebook, TT = TikTok); duración ${duracion || "—"}.\n\n`
      : "") +
    "Campos:\n" + bloques;

  try {
    const client = await clienteAnthropic();
    const res = await client.messages.create({
      model: "claude-sonnet-5",
      max_tokens: 8000,
      thinking: { type: "disabled" },
      tools: [{
        name: "emitir_errores",
        description: "Emite la lista de errores de ortografía/gramática encontrados.",
        input_schema: schema,
      }],
      tool_choice: { type: "tool", name: "emitir_errores" },
      messages: [{ role: "user", content: prompt }],
    });

    const bloque = res.content.find((b): b is Anthropic.ToolUseBlock => b.type === "tool_use");
    // La IA a veces llena `errores` como ARRAY (lo normal) y a veces como STRING
    // JSON (observado en vivo, intermitente). Normalizamos ambos → si no queda un
    // array, no hay errores que mostrar (falla segura, nunca revienta el envío).
    let crudos: unknown = (bloque?.input as { errores?: unknown } | undefined)?.errores;
    if (typeof crudos === "string") {
      try {
        const p: unknown = JSON.parse(crudos);
        crudos = Array.isArray(p) ? p : (p as { errores?: unknown } | null)?.errores;
      } catch {
        crudos = undefined;
      }
    }
    const erroresCrudos = Array.isArray(crudos) ? crudos : [];

    const errores: ErrorOrtografia[] = [];
    for (const raw of erroresCrudos) {
      const o = (raw ?? {}) as Record<string, unknown>;
      const campoId = typeof o.campo_id === "string" ? o.campo_id : "";
      const original = typeof o.original === "string" ? o.original : "";
      const sugerencia = typeof o.sugerencia === "string" ? o.sugerencia : "";
      const tipo = typeof o.tipo === "string" && TIPOS.has(o.tipo) ? o.tipo : "ortografía";
      const c = porId.get(campoId);
      // El fix se acepta SÓLO si el original sigue en el campo y no toca datos duros.
      if (!c || !c.texto.includes(original) || !fixSeguro(original, sugerencia)) continue;
      // Regla de la casa (equipo, 2026-11-05): "solo" va sin tilde. Si la sugerencia sólo
      // le PONE la tilde a "solo", se descarta aunque el modelo la mande.
      if (agregaTildeASolo(original, sugerencia)) continue;
      // Términos de marca tal como los escribe el cliente («Meses Sin Intereses»): no se tocan.
      if (cambiaTerminoDeMarca(original, sugerencia, t.terminos)) continue;
      errores.push({
        id: String(errores.length),
        tabla: c.tabla,
        filaId: c.filaId,
        campo: c.campo,
        campoLabel: c.label,
        original,
        sugerencia,
        tipo,
      });
      if (errores.length >= MAX_ERRORES) break;
    }

    // Avisos (matemática/legal): NO pasan por fixSeguro (no se auto-aplican); sólo se
    // validan la forma (campo conocido, problema no vacío, tipo válido).
    let flagsCrudos: unknown = (bloque?.input as { flags?: unknown } | undefined)?.flags;
    if (typeof flagsCrudos === "string") {
      try {
        const p: unknown = JSON.parse(flagsCrudos);
        flagsCrudos = Array.isArray(p) ? p : (p as { flags?: unknown } | null)?.flags;
      } catch { flagsCrudos = undefined; }
    }
    const flags: FlagRevision[] = [];
    for (const raw of Array.isArray(flagsCrudos) ? flagsCrudos : []) {
      const o = (raw ?? {}) as Record<string, unknown>;
      const c = porId.get(typeof o.campo_id === "string" ? o.campo_id : "");
      const problema = typeof o.problema === "string" ? o.problema.trim() : "";
      const tipo = o.tipo === "matemática" || o.tipo === "legal" || (o.tipo === "marca" && reglasDoc) ? o.tipo : null;
      if (!c || !problema || !tipo) continue;
      flags.push({ id: `f${flags.length}`, campoLabel: c.label, problema, tipo });
      if (flags.length >= MAX_ERRORES) break;
    }

    // Bitácora de adopción (best-effort): registra las sugerencias ofrecidas. Diferida
    // con after() para no acoplar la latencia de la respuesta al write.
    const soyId = await getSoyId();
    const filasLog = errores.map((e) => ({ tabla: e.tabla, filaId: e.filaId, campo: e.campo, sugerencia: e.sugerencia, tipo: e.tipo }));
    after(() => registrarOrtografia(ideaId, soyId, filasLog));

    return { ok: true, errores, flags: [...avisosMarca, ...flags] };
  } catch (e) {
    // Si H.Ü.E falla, las reglas exactas de marca igual se muestran (no dependen de la IA).
    if (avisosMarca.length) return { ok: true, errores: [], flags: avisosMarca };
    return { ok: false, error: e instanceof Error ? e.message : "Error al llamar a H.Ü.E." };
  }
}

/**
 * Aplica un fix de ortografía: reemplaza la PRIMERA aparición de `original` por
 * `sugerencia` en el campo, y guarda por el camino normal (compare-and-set +
 * permisos + revalidate). Best-effort: si el texto ya cambió y `original` no está,
 * no se aplica (se lo decimos al usuario). Re-valida `fixSeguro` en el servidor.
 */
export async function aplicarOrtografia(
  tabla: Tabla,
  filaId: string,
  campo: string,
  original: string,
  sugerencia: string,
): Promise<GuardarResultado> {
  if (!hasSupabase()) return { ok: false, error: "La base de datos no está configurada." };
  // Auth + whitelist ANTES de la lectura directa (el write ya lo re-valida
  // guardarCampo, pero la lectura usa `tabla`/`campo` del cliente — no dejamos
  // que un `tabla` arbitrario se lea, ni un rol sin permiso).
  const role = await getViewAs();
  if (!canMoveStatus(role)) return { ok: false, error: "Este rol no edita la plantilla." };
  if (tabla !== "planos" && tabla !== "estaticos") {
    return { ok: false, error: "Tabla no permitida." };
  }
  // Whitelist del CAMPO antes de la lectura directa (misma fuente que guardarCampo).
  // El write ya re-valida, pero no dejamos que un `campo` arbitrario del cliente llegue
  // al select(campo) — validar-antes-de-usar, con UN solo whitelist compartido.
  if (!CAMPOS[tabla].has(campo)) {
    return { ok: false, error: "Campo no permitido." };
  }
  if (!fixSeguro(original, sugerencia)) {
    return { ok: false, error: "Ese cambio no es seguro de aplicar automáticamente." };
  }
  // Scope de la FILA antes de leerla: el write ya lo hace guardarCampo, pero el mensaje
  // "ese fragmento ya no está" revelaba si un texto existe en cualquier plano de la BD.
  // Misma puerta que revisarOrtografia. (reap pre-lanzamiento 2026-09-02, sweep I1)
  const scope = await assertCanActOnRow(tabla, filaId);
  if (!scope.ok) return { ok: false, error: scope.error };

  const db = supabaseAdmin();
  const { data: fila } = await db.from(tabla).select(campo).eq("id", filaId).maybeSingle();
  const actual = (fila as Record<string, string | null> | null)?.[campo] ?? null;
  if (actual === null || !actual.includes(original)) {
    return { ok: false, error: "El texto cambió; ese fragmento ya no está. Revisa el campo." };
  }

  // Función replacer para que un `$` en la sugerencia (p. ej. "$60,000 pesos") no
  // se interprete como patrón de reemplazo — se inserta literal.
  const nuevo = actual.replace(original, () => sugerencia);
  const r = await guardarCampo(tabla, filaId, campo, actual, nuevo);
  // Bitácora de adopción: sella la sugerencia de ortografía como aplicada (best-effort, diferido).
  if (r.ok) after(() => marcarOrtografiaAplicada(filaId, campo, sugerencia));
  return r;
}

/**
 * Marca como IGNORADAS las sugerencias de ortografía que quedaron sin aplicar al
 * cerrar el diálogo o mandar de todos modos. Señal de adopción; best-effort.
 */
export async function marcarOrtografiaIgnorada(
  filas: { filaId: string; campo: string; sugerencia: string }[],
): Promise<{ ok: boolean }> {
  if (!hasSupabase()) return { ok: false };
  // Sin sesión getViewAs() cae a 'creative' (que SÍ pasa canMoveStatus): con el muro
  // encendido se exige identidad real. Y se acota el lote — era un bucle sin tope sobre
  // hue_suggestions con un body de hasta 10 MB. (security review 2026-09-21)
  const u = await getCurrentUser();
  if (process.env.AUTH_ENABLED === "true" && !u) return { ok: false };
  if (u && leeCreativoSinCambiar({ role: u.role, rama: u.member?.rama ?? null })) return { ok: false };
  if (!Array.isArray(filas) || filas.length > 200) return { ok: false };
  const role = await getViewAs();
  if (!canMoveStatus(role)) return { ok: false };
  await ignorarOrtografia(filas);
  return { ok: true };
}


/** La marca de la tarea (si tiene reglas), su texto de REGLAS y las cifras VIGENTES.
 *  Reglas: la página "Lineamientos" sincronizada de Notion; si no hay, la sección
 *  "Lineamientos" del documento de marca más reciente. Cifras vigentes: las que aparecen
 *  hoy en las páginas de Notion de la marca, en sus legales activos y en el brief de la
 *  tarea. Si algo falla, sin reglas ni cifras (nunca bloquea la revisión). */
async function reglasDeLaTarea(ideaId: string): Promise<{
  marca: MarcaSlug | null;
  reglasDoc: string | null;
  plataformas: string;
  duracion: string;
  vigente: Set<string>;
  otraMarca: CifrasOtraMarca | null;
}> {
  const vacio = { marca: null, reglasDoc: null, plataformas: "", duracion: "", vigente: new Set<string>(), otraMarca: null };
  try {
    const db = supabaseAdmin();
    const { data: idea } = await db
      .from("ideas").select("marca_id, plataformas, duracion, selling_points, concepto").eq("id", ideaId).maybeSingle();
    const fila = idea as {
      marca_id: string | null; plataformas: string[] | null; duracion: string[] | null;
      selling_points: string[] | null; concepto: string | null;
    } | null;
    const marcaId = fila?.marca_id ?? null;
    if (!marcaId) return vacio;
    const plataformas = (fila?.plataformas ?? []).join(", ");
    const duracion = (fila?.duracion ?? []).join(", ");
    const [{ data: m }, { data: docs }, { data: legales }] = await Promise.all([
      db.from("marcas").select("slug").eq("id", marcaId).maybeSingle(),
      db.from("hue_kb_documents").select("storage_path, extracted_text").eq("marca_id", marcaId)
        .not("extracted_text", "is", null).order("created_at", { ascending: false }).limit(12),
      db.from("snippets").select("body").eq("kind", "legal").eq("active", true).eq("marca_id", marcaId),
    ]);
    const marca = marcaConReglas((m as { slug: string } | null)?.slug);
    const lista = (docs ?? []) as { storage_path: string; extracted_text: string }[];
    const deNotion = lista.filter((d) => d.storage_path.startsWith("notion:"));

    const lineamientos = deNotion.find((d) => d.storage_path.startsWith("notion:lineamientos:"));
    let reglasDoc: string | null = lineamientos?.extracted_text ?? null;
    if (!reglasDoc) {
      for (const d of lista) {
        reglasDoc = seccionReglas(d.extracted_text);
        if (reglasDoc) break;
      }
    }

    // Sin páginas de Notion no hay "lo vigente": el aviso de cifras no corre.
    const vigente = new Set<string>();
    if (deNotion.length) {
      const fuentes = [
        ...deNotion.map((d) => d.extracted_text),
        ...((legales ?? []) as { body: string | null }[]).map((l) => l.body ?? ""),
        ...(fila?.selling_points ?? []),
        fila?.concepto ?? "",
      ];
      for (const f of fuentes) for (const c of cifrasDe(f)) vigente.add(c);
    }

    // Cifras de la OTRA marca (Card ↔ Préstamos), para nombrarla si el guión se pegó en la
    // tarea equivocada. Sólo sus páginas de Notion: es lo que se sabe vigente de esa marca.
    let otraMarca: CifrasOtraMarca | null = null;
    if (marca && deNotion.length) {
      const otraSlug: MarcaSlug = marca === "card" ? "prestamos" : "card";
      const { data: om } = await db.from("marcas").select("id").eq("slug", otraSlug).maybeSingle();
      const omId = (om as { id: string } | null)?.id;
      if (omId) {
        const { data: od } = await db.from("hue_kb_documents").select("extracted_text").eq("marca_id", omId).like("storage_path", "notion:%");
        const cifras = new Set<string>();
        for (const d of (od ?? []) as { extracted_text: string | null }[]) for (const c of cifrasDe(d.extracted_text ?? "")) cifras.add(c);
        if (cifras.size) otraMarca = { tarea: marca, otra: otraSlug, cifras };
      }
    }
    return { marca, reglasDoc: reglasDoc ? reglasDoc.slice(0, 16000) : null, plataformas, duracion, vigente, otraMarca };
  } catch {
    return vacio;
  }
}
