// Types for the `produccion` schema.
// HAND-MAINTAINED for now — regenerate from the real DB once linked:
//   supabase gen types typescript --linked --schema produccion > src/lib/database.types.gen.ts
// (Lesson: gen overwrites the whole file & drops manual aliases — keep aliases separate,
//  and run `tsc -b` after any regen.)

export type AppRole =
  | "master"
  | "admin"
  | "lead"
  | "specialist_lead"
  | "admin_jr"
  | "pm"
  | "creative"
  | "delivery"
  | "client";
export type BriefStatus = "draft" | "active" | "delivered" | "archived";
export type AssetStatus =
  | "todo"
  | "in_progress"
  | "under_review"
  | "in_corrections"
  | "pre_approved"
  | "completed"
  | "published"
  | "delivered";
export type AssignmentRole = "creativo" | "produccion" | "diseno" | "copy" | "edicion";
export type CommentKind = "comment" | "correction_request" | "approval" | "client_change";
export type SnippetKind = "instruccion" | "legal" | "consideracion" | "referencia" | "selling_point";
export type NamingKind = "real" | "normal" | "static";
export type NotifyChannel = "email" | "slack" | "in_app";
export type VocabSet =
  | "plataforma"
  | "tipo"
  | "formato"
  | "tamano"
  | "duracion"
  | "genero"
  | "origen_idea"
  | "red";

export type Pod = {
  id: string;
  name: string;
  slug: string;
  color: string;
  active: boolean;
  created_at: string;
};

export type Profile = {
  id: string;
  email: string;
  full_name: string;
  initials: string | null;
  role: AppRole;
  pod_id: string | null;
  specialties: string[];
  slack_user_id: string | null;
  client_id: string | null;
  notify_email: boolean;
  notify_slack: boolean;
  prisma_acceso: boolean;
  hue_creativo: boolean;
  talentos_acceso: boolean;
  active: boolean;
};

export type Client = {
  id: string;
  name: string;
  slug: string;
  tagline: string | null;
  logo_url: string | null;
  brand_color: string;
  active: boolean;
};

export type Marca = {
  id: string;
  client_id: string;
  name: string;
  slug: string;
  active: boolean;
};

export type VocabTerm = {
  id: string;
  set: VocabSet;
  code: string;
  label_es: string;
  sort_order: number;
  active: boolean;
  meta: Record<string, unknown>;
};

export type Brief = {
  id: string;
  client_id: string;
  code: string;
  title: string;
  brief_name: string | null;
  month: string | null;
  status: BriefStatus;
  description: string | null;
  drive_url: string | null;
  created_by: string | null;
};

export type DeliveryWave = {
  id: string;
  brief_id: string;
  name: string;
  due_date: string | null;
  month: string | null;
  status: string;
  notes: string | null;
};

export type IdeaFamily = {
  id: string;
  brief_id: string;
  letter: string;
  name: string | null;
  tema: string | null;
  insight: string | null;
  origen: string[];
};

export type Idea = {
  id: string;
  family_id: string;
  brief_id: string;
  marca_id: string | null;
  variant_number: number;
  code: string | null;
  pod_id: string | null;
  wave_id: string | null;
  naming_base: string | null;
  naming_kind: NamingKind;
  genero_code: string | null;
  formato_code: string | null;
  mes_code: string | null;
  plataformas: string[];
  duracion: string[];
  tipo_code: string | null;
  topico: string | null;
  concepto: string | null;
  comunicacion: string | null;
  selling_points: string[];
  /** El cliente envió cambios y el lead aún no los enruta (0077). */
  cambios_cliente_en_lead: boolean;
  comentarios_creativo: string | null;
  comentarios_produccion: string | null;
  comentarios_diseno: string | null;
  p_tema: string | null;
  p_mensaje: string | null;
  p_insight: string | null;
  p_personaje: string | null;
  p_locacion: string | null;
  p_hook: string | null;
  p_graficos: string | null;
  peloteo_raw: string | null;
  due_date: string | null;
  published_at: string | null;
};

export type Plano = {
  id: string;
  idea_id: string;
  orden: number;
  titulo: string | null;
  hook_narrativo: string | null;
  hook_visual: string | null;
  accion: string | null;
  copy_in: string | null;
  cta: string | null;
  gfx_sfx: string | null;
  edicion: string | null;
  dialogo: string | null;
  read_time_s: number | null;
};

export type Asset = {
  id: string;
  idea_id: string;
  brief_id: string;
  pod_id: string | null;
  wave_id: string | null;
  status: AssetStatus;
  naming_kind: NamingKind;
  naming_base: string;
  tamano_code: string;
  plataforma_code: string;
  duracion_code: string | null;
  genero_code: string | null;
  formato_code: string | null;
  idea_code: string;
  mes_code: string;
  version: number;
  filename: string;
  filename_override: string | null;
  storage_path: string | null;
  entrega_link: string | null;
  due_date: string | null;
  sort_order: number;
  completed_at: string | null;
  published_at: string | null;
  delivered_at: string | null;
};

export type Comment = {
  id: string;
  idea_id: string | null;
  asset_id: string | null;
  brief_id: string | null;
  parent_id: string | null;
  author_id: string | null;
  body: string;
  mentions: string[];
  kind: CommentKind;
  resolved_at: string | null;
  resolved_by: string | null;
  /** Cambio del cliente cerrado "Sin cambio (acordado)" (0085). */
  sin_cambio: boolean;
  created_at: string;
  // Corrección localizada (0028): a qué campo apunta + dos estados de resolución.
  author_member_id: string | null;
  target_tabla: string | null;
  target_fila_id: string | null;
  target_campo: string | null;
  target_label: string | null;
  ronda: number | null;
  atendido_at: string | null;
  atendido_by: string | null;
  resolved_member_id: string | null;
  // Ancla por selección de texto (0029): el substring citado + offsets best-effort.
  target_quote: string | null;
  target_start: number | null;
  target_end: number | null;
  // Evaluación v2 (0040): cuándo el lead aplicó la sugerencia de H.Ü.E sobre esta nota.
  hue_aplicado_at: string | null;
};

// ── H.Ü.E HUB (0045) ────────────────────────────────────────
export type HueSuggestionKind = "correction_verdict" | "ortografia";
export type HueDecision = "applied" | "dismissed" | "ignored";
export type HueScope = "global" | "client" | "marca";
export type HueSource = "human" | "auto" | "auto_edit";

export type HueSuggestion = {
  id: string;
  idea_id: string;
  kind: HueSuggestionKind;
  correccion_id: string | null;
  target_tabla: string | null;
  target_fila_id: string | null;
  target_campo: string | null;
  hecho: "si" | "no" | "parcial" | null;
  tipo: string | null;
  sugerencia: string | null;
  decision: HueDecision | null;
  offered_at: string;
  decided_at: string | null;
  actor_member_id: string | null;
  created_at: string;
};

export type HueInstruction = {
  id: string;
  scope: HueScope;
  client_id: string | null;
  marca_id: string | null;
  title: string;
  body: string;
  version: number;
  active: boolean;
  source: HueSource;
  reason: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
};

export type HueKbDocument = {
  id: string;
  scope: HueScope;
  client_id: string | null;
  marca_id: string | null;
  title: string;
  storage_path: string;
  mime_type: string | null;
  size_bytes: number | null;
  extracted_text: string | null;
  indexed_at: string | null;
  uploaded_by: string | null;
  created_at: string;
};

export type HueTopPerformer = {
  id: string;
  idea_id: string;
  starred_by: string | null;
  reason: string | null;
  starred_at: string;
};

export type HueAdaptation = {
  id: string;
  at: string;
  trigger_summary: string | null;
  changed_instruction_id: string | null;
  from_version: number | null;
  to_version: number | null;
  applied_by: string;
  reverted_at: string | null;
};

// ── HÜE Prisma (0063) ────────────────────────────────────────
export type PrismaVariante = "base" | "segura" | "audaz" | "minima";
export const PRISMA_VARIANTES_PEDIBLES = ["segura", "audaz", "minima"] as const;

/** Lo que el diseñador HIZO con un prompt (0066): la señal con la que H.Ü.E aprende. */
export type PrismaEventoTipo =
  | "copiado" | "abierto" | "variante" | "refinado"
  | "respondido" | "aviso_aplicado" | "resultado_subido" | "resultado_aceptado" | "correccion_generada"
  | "generado" | "adjuntado" | "regenerado"; // los 3 últimos: reservados para v2 (0067)
export type PrismaEventoRow = {
  id: string;
  spec_id: string;
  prompt_id: string | null;
  client_id: string | null;
  job: string;
  tool: string;
  variante: PrismaVariante;
  user_id: string | null;
  tipo: PrismaEventoTipo;
  detalle: string | null;
  created_at: string;
};
export type PrismaJobStatus = "queued" | "running" | "done" | "error";

/** Referencia guardada con el spec: dónde vive la imagen y qué leyó H.Ü.E de ella. */
export type PrismaRefGuardada = {
  role: string;
  storage_path: string;
  caption: string | null;
  dna: Record<string, unknown> | null;
};

export type PrismaSpecRow = {
  id: string;
  client_id: string | null;
  marca_id: string | null;
  job: string;
  tool: string;
  destino: string | null;
  idea: string;
  spec: Record<string, unknown>;
  refs: PrismaRefGuardada[];
  created_by: string | null;
  created_at: string;
  /** 0066: si es una versión pedida (segura/audaz/mínima), el spec del que viene. */
  origen_spec_id?: string | null;
  /** 0067: respuestas de la entrevista (F3). */
  respuestas?: unknown[];
  /** 0070: si es un prompt de corrección (F4), el resultado subido que corrige. */
  correccion_de?: string | null;
};

/** Una fila de prisma_resultados (0070): lo que salió de la herramienta y el veredicto de H.Ü.E. */
export type PrismaResultadoRow = {
  id: string;
  spec_id: string;
  prompt_id: string | null;
  client_id: string | null;
  tool: string;
  modelo: string | null;
  storage_path: string;
  mime: string;
  caption: string | null;
  veredicto: Record<string, unknown>;
  score: number | null;
  aceptado: boolean;
  created_by: string | null;
  created_at: string;
};

/** Una fila de prisma_formatos_lotes (0078): un anuncio subido para llevarlo a N tamaños. */
export type PrismaFormatosLoteRow = {
  id: string;
  client_id: string | null;
  marca_id: string | null;
  resultado_id: string | null;
  nombre: string;
  estado: "subiendo" | "listo";
  fuente_path: string;
  fuente_mime: "image/png" | "image/jpeg" | "image/webp" | null;
  fuente_w: number | null;
  fuente_h: number | null;
  /** numeric: PostgREST lo manda como número. */
  costo_estimado_usd: number;
  created_by: string | null;
  created_at: string;
};

/** Una fila de prisma_formatos_salidas (0078): un tamaño de un lote. */
export type PrismaFormatosSalidaRow = {
  id: string;
  lote_id: string;
  preset: string;
  ancho: number;
  alto: number;
  modo: "extender" | "ia" | "blur" | "color";
  color: string | null;
  estado: "pendiente" | "procesando" | "listo" | "error";
  png_path: string | null;
  jpg_path: string | null;
  proveedor: string | null;
  costo_estimado_usd: number;
  costo_real_usd: number | null;
  pixel_lock_ok: boolean | null;
  deriva: number | null;
  error: string | null;
  intentos: number;
  created_at: string;
  updated_at: string;
};

export type PrismaPromptRow = {
  id: string;
  spec_id: string;
  tool: string;
  variante: PrismaVariante;
  prompt_version: string;
  salida: string;
  formato: "texto" | "json";
  valido: boolean;
  errores: string[];
  explicacion_es: string | null; // 0065: una columna por idioma
  explicacion_en: string | null;
  /** 0067: avisos que se le enseñaron al diseñador (F2) y el modelo/tier sugerido (F1).
   *  Opcionales en el tipo: el preview puede correr antes de la migración. */
  avisos?: unknown[];
  modelo_sug?: string | null;
  model: string | null;
  usage: Record<string, number> | null;
  created_at: string;
};

/** Una fila de prisma_reglas (0067): el conocimiento vivo por herramienta. */
export type PrismaReglaRow = {
  id: string;
  codigo: string;
  clase: "regla" | "nota";
  tool: string | null;
  kind: "imagen" | "video" | "edicion" | null;
  nivel: "bloquea" | "advierte" | "sugiere";
  campo: string | null;
  patron: string | null;
  umbral: number | null;
  que_es: string | null;
  que_en: string | null;
  porque_es: string | null;
  porque_en: string | null;
  arreglo_es: string | null;
  arreglo_en: string | null;
  accion: Record<string, unknown> | null;
  nota_en: string | null;
  fuente_url: string | null;
  fuente_fecha: string | null;
  fuente_tipo: "oficial" | "comunidad";
  activa: boolean;
  orden: number;
  updated_by: string | null;
  updated_at: string;
  created_at: string;
};

/** Una fila de prisma_herramientas (0071, F6a): límites, fortalezas y modelos de UNA herramienta,
 *  editables en Hub › Herramientas. El jsonb se lee con catalogoDesdeFilas (campo raro → constante). */
export type PrismaHerramientaRow = {
  tool: string;
  limites: Record<string, unknown>;
  fortalezas: Record<string, unknown>;
  modelos: unknown[];
  fuente_url: string | null;
  fuente_fecha: string | null;
  updated_by: string | null;
  updated_at: string;
  created_at: string;
};

/** F6b (0074): una fuente que lee el vigía. `ultimo_texto` no viaja al navegador. */
export type PrismaFuenteRow = {
  id: string;
  url: string;
  nombre: string;
  tool: string | null;
  origen: "oficial" | "comunidad";
  activa: boolean;
  ultimo_hash: string | null;
  ultimo_texto: string | null;
  ultima_lectura: string | null;
  ultimo_error: string | null;
  updated_by: string | null;
  updated_at: string;
  created_at: string;
};

/** F6b (0074): un cambio al conocimiento que propone el vigía, con su cita. */
export type PrismaPropuestaRow = {
  id: string;
  huella: string;
  tipo: "nota" | "regla" | "modelo" | "limite" | "fortaleza" | "deprecacion" | "codigo";
  tool: string | null;
  origen: "oficial" | "comunidad";
  fuentes: string[];
  resumen_es: string;
  contenido: Record<string, unknown>;
  cita: string;
  cita_url: string;
  cita_fecha: string;
  estado: "pendiente" | "aprobada" | "descartada";
  motivo: string | null;
  decidido_por: string | null;
  decidido_at: string | null;
  created_at: string;
};

export type PrismaCharacterRow = {
  id: string;
  client_id: string;
  name: string;
  descripcion: string;
  storage_path: string | null;
  active: boolean;
  created_by: string | null;
  created_at: string;
};

export type PrismaRatingRow = {
  id: string;
  prompt_id: string;
  user_id: string;
  score: -1 | 1;
  nota: string | null;
  created_at: string;
};

export type PrismaJobRow = {
  id: string;
  prompt_id: string;
  provider: string;
  status: PrismaJobStatus;
  result_path: string | null;
  error: string | null;
  created_at: string;
  updated_at: string;
};

// ── Plantilla Copies (0046) ──────────────────────────────────
export type CopyTema = {
  id: string;
  idea_id: string;
  tema: string | null;
  cuota: number;
  orden: number;
};
export type Copy = {
  id: string;
  tema_id: string;
  headline: string | null;
  descripcion: string | null;
  orden: number;
};
