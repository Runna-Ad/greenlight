import { notFound } from "next/navigation";
import { pildorasDeTareas } from "@/lib/frameio-pildoras";
import type { PildorasTarea } from "@/lib/frameio";
import { AlertTriangle, Lock } from "lucide-react";
import { legalesDelCliente, MSG_SIN_LEGALES_CLIENTE } from "@/lib/cortinilla";
import { leerFormularioCliente, varianteDeTarea } from "@/lib/formulario-cliente-db";
import { opcionesDetalles } from "@/lib/editar-detalles";
import type { EditorDetallesProps } from "@/components/tarea/editor-detalles";

import { supabaseAdmin, hasSupabase } from "@/lib/supabase-admin";
import { getViewAs, esCuentaSoloLectura } from "@/lib/view-as";
import { getSoy } from "@/lib/soy";
import { cargarRefsPorPlano, cargarRefsEstatico } from "@/lib/referencias-data";
import { assertCanViewTask } from "@/lib/auth/task-scope";
import {
  ROLE_LABEL, canSee, canOverrideStatus, canAssign, canDeleteTask, canNotasLeads, puedeSerLead, puedeSerEspecialista,
  tieneHueCreativo, type ViewRole,
} from "@/lib/roles";
import { esDeProduccion, veTableroProduccion } from "@/lib/produccion";
import { esDeDiseno, veTableroDiseno } from "@/lib/diseno";
import { contextoDiseno } from "@/lib/diseno-contexto";
import { contextoProduccion } from "@/lib/produccion-contexto";
import { cargarDatosPlan, type DatosPlan } from "@/lib/plan-rodaje-data";
import { canales } from "@/lib/iconos";
import { BotonReferencia } from "@/components/tarea/boton-referencia";
import { PlanRodaje } from "@/components/tarea/plan-rodaje/plan-rodaje";
import { SegunModo } from "@/components/tarea/plan-rodaje/segun-modo";
import type { Track } from "@/lib/vocab";
import { type AssetStatus } from "@/lib/brand";
import { ESTADOS_SOLO_LECTURA, plantillaPara, requiereCortinilla, notaGlobal, LEGAL_SECONDS, MS_POR_PALABRA } from "@/lib/plantilla";
import { ritmoDeCliente } from "@/lib/lectura-ritmo";
import { posicionEnBundle } from "@/lib/bundle";
import { veTodo } from "@/lib/task-actions";
import { cargarBundle } from "@/lib/bundle-data";
import { etiquetaBrief } from "@/lib/paquetes";
import { cargarPaquetes, flujosDeCliente, paquetesDeTareas } from "@/lib/paquetes-data";
import { puedeFechar } from "@/lib/cuentas-db";
import { BotonFechasPaquete } from "@/components/tarea/boton-fechas-paquete";
import { BannerCuentas } from "@/components/tarea/banner-cuentas";
import { CorreccionesProvider } from "@/components/tarea/correcciones/contexto";
import { WorkspaceProvider } from "@/components/tarea/workspace-provider";
import { PanelCorrecciones } from "@/components/tarea/correcciones/panel";
import { SubHeaderTarea } from "@/components/tarea/sub-header-tarea";
import { BannerCambiosCliente } from "@/components/tarea/banner-cambios-cliente";
import { HeroTarea } from "@/components/tarea/hero-tarea";
import { TabsTarea } from "@/components/tarea/tabs-tarea";
import { BannerPegarGuion } from "@/components/tarea/banner-pegar-guion";
import { DocumentoGuion } from "@/components/tarea/documento-guion";
import { DocumentoCopies, type TemaRow } from "@/components/tarea/documento-copies";
import { BloqueLegal } from "@/components/tarea/bloque-legal";
import { legalSugerido } from "@/lib/legal-sugerido";
import { BottomBarTarea } from "@/components/tarea/bottom-bar-tarea";
import { NotasLeads } from "@/components/tarea/notas-leads";
import { piezaEnPortal } from "@/lib/portal-bucket";
import { equipoPuedeCambiar, faltaRevisor } from "@/lib/revisor-cliente";
import { revisoresDe, usuariosCliente } from "@/lib/revisor-cliente-data";
import { RevisorClientePill } from "@/components/revisor-cliente-pill";
import { estadoDeTimestamps, firmaCuentas, bloqueoEnvioPieza, motivoBloqueoEnvio, type Correccion, type RespuestaCorreccion } from "@/lib/correcciones";
import type { RefVista } from "@/components/tarea/referencias-plano";
import { COLS_PLANO, type EstaticoVista, type PlanoVista } from "@/lib/vista-tipos";
import { equipoPorArea } from "@/lib/equipo-por-area-data";

export const dynamic = "force-dynamic";
// Las acciones de H.Ü.E de esta ruta (crearGuion escribe un guión completo, extraerGuion,
// validarCambios) pueden tardar >10s — sube el techo del serverless para que no corten.
export const maxDuration = 60;

type Idea = {
  id: string; code: string | null; status: AssetStatus; track: string;
  naming_base: string | null; concepto: string | null; tipo_asset: string | null;
  formato_code: string | null; duracion: string[] | null; tamanos: string[] | null;
  plataformas: string[] | null; marca_id: string | null; brief_id: string;
  genero_code: string | null; division_id: string | null;
  entrega_num: string | null; entrega_final: string | null; entrega_url: string | null;
  trend: string | null; notas: string | null; legales_libres: string | null; nota_guion: string | null;
  comentarios_creativo: string | null; selling_points: string[] | null;
  cambios_cliente_en_lead: boolean;
  /** Su paquete (0097); null = sin paquete. */
  paquete_id: string | null;
  deleted_at: string | null;
  published_at: string | null;
  /** Notas Leads (0125): sólo esta página la lee; el portal no. */
  notas_leads: string | null;
  /** Segundos de lectura puestos por el equipo (0125); null = la cuenta de HÜE. */
  lectura_manual_s: number | null;
};

export default async function TareaPage({
  params,
  searchParams,
}: {
  params: Promise<{ cliente: string; id: string }>;
  searchParams: Promise<{ modo?: string }>;
}) {
  const { cliente, id } = await params;
  // `?modo=plan` (0105): el tablero de Producción abre la tarea directo en su plan de rodaje.
  const { modo } = await searchParams;
  const [role, soy, cuentaSoloLectura] = await Promise.all([getViewAs(), getSoy(), esCuentaSoloLectura()]);

  if (!canSee(role, "tablero")) {
    return (
      <Denegado texto={`Un ${ROLE_LABEL[role]} no entra a la plantilla de producción.`} />
    );
  }
  if (!hasSupabase()) return <Denegado texto="La base de datos no está configurada." />;

  const db = supabaseAdmin();
  const { data: idea } = await db
    .from("ideas")
    .select(
      "id, code, status, track, naming_base, concepto, tipo_asset, formato_code, genero_code, division_id, duracion, tamanos, plataformas, marca_id, brief_id, entrega_num, entrega_final, entrega_url, trend, notas, legales_libres, nota_guion, comentarios_creativo, selling_points, cambios_cliente_en_lead, paquete_id, deleted_at, published_at, notas_leads, lectura_manual_s",
    )
    .eq("id", id)
    .is("deleted_at", null) // en la papelera (0057) = 404; se restaura desde /admin
    .maybeSingle<Idea>();

  if (!idea) notFound();

  // Scope de LECTURA: además del gate de rol (canSee), el usuario debe poder
  // actuar sobre ESTA tarea — creative → asignado, lead → su track, admin/master
  // → todo. Sin esto cualquier rol interno abría cualquier tarea de cualquier
  // cliente por URL (la ruta cargaba por `id` e ignoraba el slug) y le firmaba
  // URLs de 1h al bucket PRIVADO de referencias. Espeja el gate del lado de
  // escritura (assertCanActOnTask). notFound() en vez de "denegado" para no
  // revelar que la tarea existe. (reap 2026-08-26)
  // La rama Producción también la abre (sus tareas Real), pero sólo para LEER (0104).
  const scope = await assertCanViewTask(id);
  if (!scope.ok) notFound();
  // Producción ve la tarea como un especialista NO asignado: sin pluma, sin asignar, sin
  // aprobar. El servidor ya lo niega (assertCanActOnTask); esto evita ofrecer botones muertos.
  const esProduccion = esDeProduccion({ role, rama: soy?.rama ?? null });
  // Diseño (0119) igual que Producción: Modo Lectura + Rünna tools + link de Frame.io (Pedro 2026-12-11).
  const esDiseno = esDeDiseno({ role, rama: soy?.rama ?? null });
  // Cuentas (F1) igual: lee la tarea de sus clientes; los cambios a nombre del cliente van por el portal.
  const esCuentas = role === "pm";
  // Admin Jr (0113) igual: ve la tarea entera pero sin pluma, sin asignar, sin aprobar.
  // `rolVista` decide QUÉ ve (Admin Jr = admin); `rolTarea`, qué puede HACER.
  const soloVer = esProduccion || esDiseno || esCuentas || cuentaSoloLectura;
  const rolVista: ViewRole = esProduccion || esDiseno || esCuentas ? "creative" : role;
  const rolTarea: ViewRole = soloVer ? "creative" : role;

  // La tarea tiene que ser DEL cliente de la URL: la ruta cargaba por `id` y usaba el
  // slug sólo para el color de marca, así /{clienteA}/tareas/{idea-de-B} pintaba la
  // tarea de B con los colores de A. El portal ya hace este amarre. (reap 2026-09-02)
  const { data: dueño } = await db
    .from("briefs")
    .select("client_id, clients(slug)")
    .eq("id", idea.brief_id)
    .maybeSingle<{ client_id: string; clients: { slug: string } | { slug: string }[] | null }>();
  const slugDueño = Array.isArray(dueño?.clients) ? dueño?.clients[0]?.slug : dueño?.clients?.slug;
  if (slugDueño !== cliente) notFound();

  const plantilla = plantillaPara(idea.tipo_asset);

  const [{ data: marca }, { data: archivos }, { data: asignaciones }, { data: brief }, { data: clienteRow }, msPorPalabra] =
    await Promise.all([
      idea.marca_id
        ? db.from("marcas").select("name, slug, logo_url").eq("id", idea.marca_id).maybeSingle()
        : Promise.resolve({ data: null }),
      db
        .from("assets")
        .select("filename, tamano_code, plataforma_code")
        .eq("idea_id", idea.id)
        .order("tamano_code")
        .order("plataforma_code")
        .returns<{ filename: string | null }[]>(),
      // Quién la trabaja (con lead/team y nombres) — alimenta la decisión de
      // botones (actionsFor) y el panel Rünna tools.
      db
        .from("idea_assignments")
        .select("member_id, es_lead, track_members(id, name, color)")
        .eq("idea_id", idea.id)
        .returns<{
          member_id: string | null;
          es_lead: boolean;
          track_members: { id: string; name: string; color: string } | null;
        }[]>(),
      // El número de Brief para el pill de la hero ("Brief 24/07").
      db.from("briefs").select("brief_name, code, brief_date").eq("id", idea.brief_id).maybeSingle(),
      // Color de marca del cliente — pinta el badge "Cliente" de sus cambios (Pedro).
      db.from("clients").select("id, brand_color").eq("slug", cliente).maybeSingle<{ id: string; brand_color: string | null }>(),
      // El ritmo de lectura que el equipo le enseñó a HÜE para este cliente (0125). Sólo guion.
      plantilla === "guion" ? ritmoDeCliente(dueño?.client_id) : Promise.resolve(MS_POR_PALABRA),
    ]);
  const marcaColor = clienteRow?.brand_color ?? null;

  // Revisor del cliente (0099): la misma pastilla del tablero. Master la cambia siempre; admin
  // en «Con Cliente» / «En cambios»; los demás la ven si ya hay uno.
  const revisorEditable = equipoPuedeCambiar(rolTarea, idea.status as AssetStatus);
  const [revisores, revisorOpciones] = clienteRow
    ? await Promise.all([
        revisoresDe([idea.id], clienteRow.id, db),
        revisorEditable ? usuariosCliente(clienteRow.id, db) : Promise.resolve([]),
      ])
    : [{} as Record<string, null>, []];
  const revisorCliente = revisores[idea.id] ?? null;
  const revisorSlot =
    revisorCliente || revisorEditable ? (
      <RevisorClientePill
        ideaId={idea.id}
        revisor={revisorCliente}
        opciones={revisorOpciones}
        editable={revisorEditable}
        alerta={faltaRevisor(idea.status as AssetStatus, !!revisorCliente)}
        className="px-3 py-1 text-[11px]"
      />
    ) : null;
  const memberIds = (asignaciones ?? []).map((a) => a.member_id).filter(Boolean) as string[];
  const personas = (asignaciones ?? [])
    .filter((a) => a.track_members)
    .map((a) => ({
      id: a.track_members!.id,
      name: a.track_members!.name,
      color: a.track_members!.color,
      es_lead: a.es_lead,
    }));

  const brf = brief as
    | { brief_name: string | null; code: string | null; brief_date: string | null }
    | null;
  // "Brief 30/10 · Real" (fase 2): Real y Normal del mismo día son dos pestañas con la misma
  // fecha; el track de la TAREA dice cuál es. Sin fecha, el nombre propio del brief o su código.
  const briefLabel = brf ? etiquetaBrief({ ...brf, track: idea.track }) : null;
  // Y su paquete, en su propia pastilla (sólo el nombre; el brief ya va al lado).
  // paquetesDeTareas trae también sus fechas clave (0118), las de su paquete y su flujo.
  const paq = idea.paquete_id ? (await paquetesDeTareas([idea.id])).get(idea.id) ?? null : null;
  const paqueteNombre = paq?.nombre ?? null;
  const fechasTarea = paq?.fechas ?? [];
  // Desde la tarea se editan las fechas de su PAQUETE (F1). Si sus fechas no se pudieron leer, el
  // botón no sale: abriría el pop up vacío y guardar pisaría las de verdad.
  // (Se llama abajo, en el Promise.all: no suma espera.)
  const cargarEditorFechas = async () => {
    if (!paq || !dueño?.client_id || !(await puedeFechar(cliente))) return null;
    const [ps, flujos] = await Promise.all([cargarPaquetes(dueño.client_id, [paq.id]), flujosDeCliente(dueño.client_id)]);
    const p = ps.get(paq.id);
    return p?.fechasOk ? { paquete: { id: p.id, nombre: p.nombre, filas: p.fechasClave }, flujos } : null;
  };

  // El bundle: las tareas hermanas de este brief, con el MISMO filtro y orden
  // que los cards de /briefs (lib/bundle.ts es la única fuente).
  // (bundle + legales + correcciones + feedback del cliente se cargan más abajo en
  // UN Promise.all — sólo necesitan idea.*, no hay que serializarlos.)
  const filenames = (archivos ?? []).map((a) => a.filename).filter(Boolean) as string[];

  // El cuerpo: se crea la primera fila al abrir, para que la persona escriba ya.
  let planos: PlanoVista[] = [];
  let estatico: EstaticoVista | null = null;
  let temas: TemaRow[] = [];

  if (plantilla === "guion") {
    const { data, error: planosErr } = await db
      .from("planos")
      .select(COLS_PLANO)
      .eq("idea_id", idea.id)
      .order("orden")
      .returns<PlanoVista[]>();
    // Fallar honesto: un error (p. ej. la columna `cta` sin la migración 0081) NO puede
    // verse como "sin planos" — el editor ofrecería "Pegar guión → Reemplazar todos"
    // sobre planos que sí existen.
    if (planosErr) throw new Error(`planos: ${planosErr.message}`);
    planos = data ?? [];
    // Producción y Admin Jr sólo leen: abrir la tarea no debe crear filas.
    if (!planos.length && !soloVer) {
      const { data: creado } = await db
        .from("planos").insert({ idea_id: idea.id, orden: 1 })
        .select(COLS_PLANO)
        .single<PlanoVista>();
      if (creado) planos = [creado];
    }
  } else if (plantilla === "estatico") {
    const { data } = await db
      .from("estaticos")
      .select("id, copy_titulo, copy_subtitulo, copy_cta, legales_extra, referencia_url, referencia_nota")
      .eq("idea_id", idea.id)
      .order("orden")
      .maybeSingle<EstaticoVista>();
    estatico = data ?? null;
    if (!estatico && !soloVer) {
      const { data: creado } = await db
        .from("estaticos").insert({ idea_id: idea.id, orden: 1 })
        .select("id, copy_titulo, copy_subtitulo, copy_cta, legales_extra, referencia_url, referencia_nota")
        .single<EstaticoVista>();
      estatico = creado ?? null;
    }
  } else {
    // copies: cargar los temas + sus copies (ordenados). NO se auto-siembra: el lead
    // define los temas. Vacío → empty-state en el documento.
    const { data: temasRaw } = await db
      .from("copies_temas").select("id, tema, cuota, orden").eq("idea_id", idea.id).order("orden")
      .returns<{ id: string; tema: string | null; cuota: number; orden: number }[]>();
    const filasTema = temasRaw ?? [];
    if (filasTema.length) {
      const { data: copiesRaw } = await db
        .from("copies").select("id, tema_id, headline, descripcion, orden")
        .in("tema_id", filasTema.map((t) => t.id)).order("orden")
        .returns<{ id: string; tema_id: string; headline: string | null; descripcion: string | null; orden: number }[]>();
      const porTema = new Map<string, TemaRow["copies"]>();
      for (const c of copiesRaw ?? []) {
        (porTema.get(c.tema_id) ?? porTema.set(c.tema_id, []).get(c.tema_id)!).push({
          id: c.id, headline: c.headline, descripcion: c.descripcion, orden: c.orden,
        });
      }
      temas = filasTema.map((t) => ({ id: t.id, tema: t.tema, cuota: t.cuota, orden: t.orden, copies: porTema.get(t.id) ?? [] }));
    }
  }

  // Referencias por plano (imágenes subidas + links de video). Las imágenes
  // viven en un bucket PRIVADO — cargarRefsPorPlano firma TODAS las URLs en UN
  // solo lote (createSignedUrls) en vez de una llamada de Storage por referencia
  // (reap perf — misma lógica que consume el portal del cliente).
  const refsPorPlano: Record<string, RefVista[]> =
    plantilla === "guion" && planos.length
      ? await cargarRefsPorPlano(db, planos.map((p) => p.id))
      : {};

  // Referencias del ESTÁTICO — sólo imágenes, mismo bucket privado, firmadas en
  // UN solo lote vía cargarRefsEstatico (reap perf).
  const refsEstatico: RefVista[] =
    plantilla === "estatico" && estatico ? await cargarRefsEstatico(db, estatico.id) : [];

  // Correcciones localizadas (0028): comentarios kind='correction_request'. Tipo
  // de fila definido antes del Promise.all para tiparlo dentro.
  type CorrRow = {
    id: string; body: string; ronda: number | null;
    target_tabla: string | null; target_fila_id: string | null;
    target_campo: string | null; target_label: string | null;
    target_quote: string | null; target_start: number | null; target_end: number | null;
    atendido_at: string | null; resolved_at: string | null; author_member_id: string | null;
    categoria: string | null; edited_at: string | null;
  };
  // client_change (0037/0038): el cambio del cliente es una CORRECCIÓN de primera
  // clase — mismo lifecycle (atendido/confirmar/gate/rondas), única diferencia: badge
  // "Cliente" + sin categoría. Enviado = `ronda is not null` (0038). Se fusiona con
  // las correcciones internas; el flag `cliente` sólo cambia la presentación.
  type ClientChangeRow = {
    id: string; ronda: number | null;
    target_tabla: string | null; target_fila_id: string | null; target_campo: string | null;
    target_label: string | null; target_quote: string | null;
    target_start: number | null; target_end: number | null;
    body: string; atendido_at: string | null; resolved_at: string | null; sin_cambio: boolean;
    /** Quién de Cuentas lo puso a nombre del cliente (0130); null = el cliente. */
    author_member_id: string | null;
  };
  // TODO lo que sólo depende de idea.* corre EN PARALELO (antes: bundle, legales,
  // correcciones y feedback del cliente iban en serie, un viaje de red tras otro).
  const [
    editorFechas,
    bundle,
    [{ data: bibliotecaLegal }, { data: idSnippets }],
    { data: corrRows },
    { data: cambiosCliente },
    { data: respuestaRows, error: errRespuestas },
  ] =
    await Promise.all([
      cargarEditorFechas(),
      cargarBundle(idea.brief_id, esCuentas ? "pm" : rolVista, soy?.id ?? null, soy?.tracks ?? null),
      Promise.all([
        db
          .from("snippets")
          .select("id, title, body")
          .eq("kind", "legal")
          .eq("active", true)
          .or(idea.marca_id ? `marca_id.eq.${idea.marca_id},scope.eq.global` : "scope.eq.global")
          .order("title")
          .returns<{ id: string; title: string; body: string }[]>(),
        db
          .from("idea_snippets")
          .select("snippet_id")
          .eq("idea_id", idea.id)
          .returns<{ snippet_id: string }[]>(),
      ]),
      db
        .from("comments")
        .select(
          "id, body, ronda, target_tabla, target_fila_id, target_campo, target_label, target_quote, target_start, target_end, atendido_at, resolved_at, author_member_id, categoria, edited_at",
        )
        .eq("idea_id", idea.id)
        .eq("kind", "correction_request")
        .order("created_at")
        .returns<CorrRow[]>(),
      // Sólo los ENVIADOS (ronda is not null); los borradores del cliente (ronda null)
      // viven en el portal, no en el lado interno.
      db
        .from("comments")
        .select(
          "id, ronda, target_tabla, target_fila_id, target_campo, target_label, target_quote, target_start, target_end, body, atendido_at, resolved_at, sin_cambio, author_member_id",
        )
        .eq("idea_id", idea.id)
        .eq("kind", "client_change")
        .not("ronda", "is", null)
        .order("created_at")
        .returns<ClientChangeRow[]>(),
      // Hilo interno bajo cada cambio (0082). Sólo esta página lo lee; el portal no.
      db
        .from("correccion_respuestas")
        .select("id, comment_id, body, author_member_id, created_at, de_cliente, para_cliente, edited_at")
        .eq("idea_id", idea.id)
        .order("created_at")
        .returns<
          {
            id: string;
            comment_id: string;
            body: string;
            author_member_id: string | null;
            created_at: string;
            de_cliente: boolean;
            para_cliente: boolean;
            edited_at: string | null;
          }[]
        >(),
    ]);
  const posicion = posicionEnBundle(bundle, idea.id);
  const seleccionadosIds = new Set((idSnippets ?? []).map((s) => s.snippet_id));
  const legalesSeleccionados = (bibliotecaLegal ?? []).filter((s) => seleccionadosIds.has(s.id));
  const legalesDisponibles = (bibliotecaLegal ?? []).filter((s) => !seleccionadosIds.has(s.id));
  // La cortinilla legal cuenta 2s FIJOS (regla dura, Pedro) — no el read-time de su
  // texto, que inflaba el total (un legal largo saltaba a +12s en vez de +2s). Suma
  // los 2s SÓLO si la tarea lleva legal (snippet elegido o texto libre); 0 si no.
  const cortinillaTexto = legalesSeleccionados[0]?.body ?? idea.legales_libres ?? "";
  const cortinillaS = cortinillaTexto.trim() ? LEGAL_SECONDS : 0;
  // Falta la cortinilla obligatoria (legales) → bloquea "Mandar a revisión" en la UI
  // (el servidor lo gatea igual). Copies no lleva cortinilla. (Pedro 2026-09-03)
  // Excepción (Pedro 2026-12-10): si el cliente aún no tiene NINGÚN legal en la Biblioteca,
  // no se bloquea; la tarea avisa. Con un legal vuelve a ser obligatoria. Es la misma cuenta
  // que usa el servidor (faltaCortinilla); si no se puede contar, se exige.
  const sinCortinilla = requiereCortinilla(plantilla) && !cortinillaTexto.trim();
  const clienteSinLegales = sinCortinilla && !!dueño?.client_id
    && (await legalesDelCliente(db, dueño.client_id).catch(() => 1)) === 0;
  const faltaLegal = sinCortinilla && !clienteSinLegales;
  // Segunda pastilla de «Tipo de contenido»: el Formato fuera de DiDi (varianteDeTarea).
  const varianteTarea = dueño?.client_id
    ? await varianteDeTarea(db, dueño.client_id, idea.formato_code).catch(() => undefined)
    : undefined;
  // Detalles editables (0123): sólo Admin y Master (Admin Jr no). Si las listas del cliente
  // no se pueden leer, la pestaña sale como siempre, sin editar.
  const editorDetalles: EditorDetallesProps | undefined =
    (role === "master" || role === "admin") && !cuentaSoloLectura && dueño?.client_id
      ? await leerFormularioCliente(db, dueño.client_id)
          .then((form) => ({
            valores: {
              tipo: idea.tipo_asset,
              plataformas: idea.plataformas ?? [],
              tamanos: idea.tamanos ?? [],
              marca: marca?.name ?? null,
              genero: idea.genero_code,
              formato: idea.formato_code,
            },
            opciones: opcionesDetalles(form, idea.division_id),
          }))
          .catch(() => undefined)
      : undefined;

  // Phase B — legal sugerido para este guión (determinista, por marca). Se computa
  // sobre el guión GUARDADO (la fuente legalmente relevante); el humano confirma.
  const guionTexto = [
    idea.concepto,
    ...planos.flatMap((p) => [p.titulo, p.accion, p.copy_in, p.cta, p.sfx, p.gfx, p.edicion, p.dialogo]),
    // El estático no tiene planos: su "guión" es el copy del arte (título/subtítulo/
    // CTA + legal libre). Incluirlo deja que la sugerencia detecte cashback/MSI/etc.
    estatico?.copy_titulo,
    estatico?.copy_subtitulo,
    estatico?.copy_cta,
    estatico?.legales_extra,
    // Copies: el "guión" son los headlines/descripciones de cada copy — así la
    // sugerencia determinista de legal también dispara para una tarea de Copies.
    ...temas.flatMap((t) => t.copies.flatMap((c) => [c.headline, c.descripcion])),
  ]
    .filter(Boolean)
    .join(" ");
  const sugerenciaLegal = legalSugerido(marca?.slug ?? null, guionTexto, [
    ...legalesSeleccionados,
    ...legalesDisponibles,
  ]);

  // Phase 2 — pool ASIGNABLE (fuente viva por rol+track, nunca la lista hardcodeada de
  // vocab.ts). Ya NO se filtra por track NI por rol en SQL: los admins/master son
  // globales (`track = null`) y un `.eq("track", …)` los dejaba fuera. Se traen los
  // activos y decide `puedeSerLead`/`puedeSerEspecialista` — las MISMAS funciones que
  // usa el gate del servidor, así el picker no puede ofrecer a quien el servidor
  // rechazaría. (Admin/master como lead: Pedro 2026-09-01.)
  const { data: poolRows } = hasSupabase()
    ? await db
        .from("track_members")
        .select("id, name, color, role, track, tracks, rama")
        .eq("active", true)
        .in("role", ["lead", "creative", "admin", "master"])
        .order("name")
    : { data: [] };
  const pool = (poolRows ?? []) as {
    id: string; name: string; color: string; role: string;
    track: Track | null; tracks: Track[] | null; rama: string | null;
  }[];
  // Quien YA está asignado se queda en la lista aunque hoy no califique (p. ej. lo pasaron a
  // la rama Producción): así el lead puede quitarlo; el servidor deja guardar sin revalidarlo.
  // El roster sólo viaja a quien asigna (reap 0104).
  const yaLead = new Set((asignaciones ?? []).filter((a) => a.es_lead).map((a) => a.member_id));
  const yaEsp = new Set((asignaciones ?? []).filter((a) => !a.es_lead).map((a) => a.member_id));
  const asigna = canAssign(rolTarea) || canOverrideStatus(rolTarea);
  const leadsPool = asigna
    ? pool
        .filter((m) => puedeSerLead(m, idea.track as Track | null) || yaLead.has(m.id))
        .map(({ id, name, color }) => ({ id, name, color }))
    : [];
  const especialistasPool = asigna
    ? pool
        .filter((m) => puedeSerEspecialista(m, idea.track as Track | null) || yaEsp.has(m.id))
        .map(({ id, name, color }) => ({ id, name, color }))
    : [];

  const autorIds = [
    ...new Set(
      [...(corrRows ?? []), ...(cambiosCliente ?? []), ...(respuestaRows ?? [])].map((r) => r.author_member_id).filter(Boolean) as string[],
    ),
  ];
  const { data: autores } = autorIds.length
    ? await db.from("track_members").select("id, name").in("id", autorIds).returns<{ id: string; name: string }[]>()
    : { data: [] as { id: string; name: string }[] };
  const nombrePorId = new Map((autores ?? []).map((a) => [a.id, a.name]));
  // Lo del cliente dice «Cliente»; si lo puso Cuentas a su nombre (0130), también quién.
  const firmaCliente = (miembro: string | null) =>
    miembro ? firmaCuentas(nombrePorId.get(miembro)) : "Cliente";
  // Si el hilo no carga, la tarea se ve igual (sin respuestas) pero que quede en el log:
  // un fallo silencioso parecería "nadie contestó".
  if (errRespuestas) console.error("correccion_respuestas:", errRespuestas.message);
  const respuestasPorCambio = new Map<string, RespuestaCorreccion[]>();
  for (const r of respuestaRows ?? []) {
    const lista = respuestasPorCambio.get(r.comment_id) ?? [];
    lista.push({
      id: r.id,
      body: r.body,
      autor: r.de_cliente ? firmaCliente(r.author_member_id) : r.author_member_id ? nombrePorId.get(r.author_member_id) ?? null : null,
      createdAt: r.created_at,
      deCliente: r.de_cliente,
      paraCliente: r.para_cliente,
      // 0124: «Editar» sólo en lo propio del equipo; «editado» si su autor lo cambió.
      mia: !!soy && !r.de_cliente && r.author_member_id === soy.id,
      editado: !!r.edited_at,
    });
    respuestasPorCambio.set(r.comment_id, lista);
  }

  // Correcciones = internas (correction_request) + cambios del cliente ENVIADOS
  // (client_change, ronda not null). Ambos son de PRIMERA CLASE: mismo lifecycle
  // (estado por timestamps), mismo panel, mismo gate, mismas rondas. La ÚNICA
  // diferencia del cliente: `cliente:true` (badge "Cliente") + sin categoría.
  const correcciones: Correccion[] = [
    ...(corrRows ?? []).map((r) => ({
      id: r.id,
      targetTabla: r.target_tabla,
      targetFilaId: r.target_fila_id,
      targetCampo: r.target_campo,
      targetLabel: r.target_label,
      targetQuote: r.target_quote,
      targetStart: r.target_start,
      targetEnd: r.target_end,
      body: r.body,
      autor: r.author_member_id ? nombrePorId.get(r.author_member_id) ?? null : null,
      ronda: r.ronda ?? 1,
      estado: estadoDeTimestamps(r),
      categoria: r.categoria,
      respuestas: respuestasPorCambio.get(r.id) ?? [],
      mia: !!soy && r.author_member_id === soy.id,
      editado: !!r.edited_at,
    })),
    ...(cambiosCliente ?? []).map((c) => ({
      id: c.id,
      targetTabla: c.target_tabla,
      targetFilaId: c.target_fila_id,
      targetCampo: c.target_campo,
      targetLabel: c.target_label,
      targetQuote: c.target_quote,
      targetStart: c.target_start,
      targetEnd: c.target_end,
      body: c.body,
      autor: firmaCliente(c.author_member_id),
      ronda: c.ronda ?? 1,
      estado: estadoDeTimestamps(c),
      categoria: null,
      cliente: true,
      sinCambio: c.sin_cambio,
      respuestas: respuestasPorCambio.get(c.id) ?? [],
    })),
  ];
  const abiertasN = correcciones.filter((c) => c.estado === "open").length;

  // Congelada para el especialista: terminales + `under_review` (mientras el lead
  // revisa, no se sigue editando). El lead conserva la pluma. (Pedro 2026-09-01)
  const cerrada = ESTADOS_SOLO_LECTURA.includes(idea.status);
  const soloLectura = soloVer || (cerrada && !canOverrideStatus(role));
  const esEstatico = plantilla === "estatico";
  const esEquipo = role !== "client";
  // Todos los de la tarea por área (Pedro 2026-12-09), en la cabecera. Sólo para el equipo: el
  // cliente no ve nombres del equipo (ni en el payload). Si la lectura falla, la cabecera sale sin ellos.
  const equipoTarea = esEquipo
    ? (await equipoPorArea([idea.id])).get(idea.id) ?? []
    : undefined;
  const puedeEditar = canOverrideStatus(rolTarea);
  // Diseño pega el link de Frame.io (su Lead o quien lleva la tarjeta), con el mismo candado del servidor.
  const frameioDiseno =
    esEquipo && !cuentaSoloLectura && veTableroDiseno({ role, rama: soy?.rama ?? null }) && soloVer
      ? await contextoDiseno(id).then((d) => d.ok && (d.c.manda || d.c.asignado))
      : false;

  // Paso 6: la etiqueta y el estado de Frame.io (lo mismo que la tarjeta de Diseño). Sólo equipo.
  const frameioPildoras = esEquipo && dueño?.client_id
    ? (await pildorasDeTareas(dueño.client_id, [idea.id]).catch(() => new Map<string, PildorasTarea>())).get(idea.id) ?? null
    : null;

  // Plan de rodaje (0105): sólo el guion de una idea Real, y sólo quien manda en Producción o
  // está asignado ahí. Para los demás no se carga nada (ni en el payload).
  const ctxPlan =
    plantilla === "guion" && veTableroProduccion({ role, rama: soy?.rama ?? null }) ? await contextoProduccion(id) : null;
  let datosPlan: DatosPlan | null = null;
  if (ctxPlan?.ok) {
    try {
      datosPlan = await cargarDatosPlan(ctxPlan.c, idea.marca_id);
    } catch (e) {
      // El plan no tumba la tarea: sin datos, el modo no se ofrece.
      console.error("[plan-rodaje] no se pudo cargar", e);
    }
  }

  // ── Ronda en BORRADOR ────────────────────────────────────────────────────────
  // Mientras la tarea está en `under_review`, el lead está ARMANDO la ronda: lo que fija
  // todavía no se ha mandado (mandar = `rpc_task_send_corrections`, under_review →
  // in_corrections, la única puerta). Dos consecuencias:
  //   1) al lead no se le ofrece Confirmar ni "Revisar con H.Ü.E" (no hay nada hecho aún);
  //   2) el ESPECIALISTA no las ve. Antes las veía con sólo recargar, ANTES de que se las
  //      mandaran — el lead pensaba en privado y el otro ya estaba leyendo (Pedro 2026-09-01).
  // Los cambios del CLIENTE no entran aquí: llegan ya enviados (ronda not null).
  // Pre-aprobados (0127) igual: el lead todavía puede marcar en rojo y pedir cambios.
  const borrador = idea.status === "under_review" || idea.status === "pre_approved";
  const correccionesVisibles =
    borrador && !puedeEditar
      ? correcciones.filter((c) => c.cliente) // sólo lo que el cliente ya mandó
      : correcciones;
  // El panel de correcciones + los cambios del cliente viven en una COLUMNA DERECHA
  // fija, junto al documento (antes iban al fondo / arriba). Sólo se arma la rejilla
  // de 2 columnas cuando hay algo que mostrar; si no, el documento va a todo el ancho.
  const mostrarPanel = esEquipo && correccionesVisibles.length > 0;

  const notaG = notaGlobal(idea.tipo_asset);
  const notaPlaceholder = notaG
    ? `Notas de guión: ${notaG}`
    : "Notas de guión (p. ej. # de outfits, tono, continuidad)…";

  // La tarea es cancha del LEAD (él edita y reenvía, o reasigna; el especialista no la
  // retoma) mientras la bandera de 0077 esté prendida: la prende el envío del cliente y la
  // apagan el enrutado (asignar especialista / Reasignar) o salir de in_corrections. NO la
  // apaga confirmar cada cambio: antes, confirmar el ÚLTIMO hacía DESAPARECER la barra
  // "Enviar a cliente" justo cuando el lead iba a enviar. (Pedro 2026-09-03)
  // Antes se derivaba de "hay client_change enviados" de CUALQUIER ronda → la tarea se
  // quedaba escondida al especialista aunque el lead ya se la hubiera asignado. (2026-10-05)
  const clientChangesPending = idea.status === "in_corrections" && idea.cambios_cliente_en_lead;
  // El banner cuenta SÓLO el lote actual (la ronda más alta del cliente), no el historial:
  // "El cliente pidió 5 cambios" sumaba la ronda 1 ya resuelta con la 2.
  const rondaClienteActual = Math.max(0, ...(cambiosCliente ?? []).map((c) => c.ronda ?? 0));
  const cambiosClienteRonda = (cambiosCliente ?? []).filter((c) => c.ronda === rondaClienteActual);
  // El lead responsable ACTUAL (para conservarlo al reasignar).
  const leadActualId = personas.find((p) => p.es_lead)?.id ?? null;

  const ctx = {
    role: rolTarea,
    isAssignee: soy && !soloVer ? memberIds.includes(soy.id) : false,
    hasAssignee: memberIds.length > 0,
    clientChangesPending,
    // ¿Hay ESPECIALISTA (asignado no-lead)? Si un lead trabaja su tarea SOLO, envía directo
    // al cliente desde el workspace (él es el revisor) — ver AccionesTarea/enviarClienteSolo.
    hasSpecialist: personas.some((p) => !p.es_lead),
  };

  return (
    <WorkspaceProvider
      key={idea.id}
      planosIniciales={planos}
      estaticoInicial={estatico}
      verClienteInicial={puedeEditar || soloVer}
      vistaPlanInicial={datosPlan !== null && modo === "plan"}
      msPorPalabra={msPorPalabra}
    >
      {/* key por idea.id en el Workspace (provider EXTERIOR): al pasar de una tarea a
          otra con las flechas del bundle (nav client-side que sólo cambia [id]), React
          conservaría el estado y mostraría/editaría el CUERPO de la tarea anterior. El
          key fuerza un remount con el estado fresco — y como Correcciones vive DENTRO,
          sus veredictos de H.Ü.E también se resetean por tarea.
          Orden Workspace-afuera / Correcciones-adentro (Pedro 2026-08-20): así el
          provider de correcciones puede `useWorkspace()` y aplicar la sugerencia de
          H.Ü.E al campo EN MEMORIA (sin recargar). Antes, con Correcciones afuera, no
          alcanzaba el estado del documento y recargaba — borrando los demás veredictos. */}
      {/* Vista por defecto por rol: los revisores (lead/admin/master) arrancan en
          "Vista cliente" (sobre todo revisan); los especialistas en "Vista
          editor" (producen). Sigue siendo un toggle en la barra inferior. */}
      <CorreccionesProvider
        ideaId={idea.id}
        clienteSlug={cliente}
        marcaColor={marcaColor}
        esRevisor={canOverrideStatus(rolTarea)}
        esEquipo={esEquipo}
        soloLeer={soloVer}
        veTodo={veTodo(rolVista)}
        borrador={borrador}
        correcciones={correccionesVisibles}
        // Bandera CRUDA a propósito: es el mismo dato que lee el server al enviar
        // (responderCorreccion). No sumarle el estado aquí o el letrero y el envío divergen.
        enCanchaDelLead={idea.cambios_cliente_en_lead}
        piezaEnPortal={piezaEnPortal(idea)}
      >
        {/* Un solo flujo. Los DOS menús son PERSISTENTES (Pedro): el de arriba
            (sub-header) se queda pegado arriba TODA la página — como el de abajo
            está en el borde inferior, ya no necesita cederle el turno a mitad de
            camino. El de abajo (read-time + Vista) va al final, pegado abajo.
            Arriba pega a top-16 (debajo del topbar h-16); el fondo sangra a los
            bordes de main (-mx) para que el contenido no se asome al costado. */}
        <div className="space-y-4">
          <div className="sticky top-16 z-20 -mx-4 bg-background/95 px-4 py-2 backdrop-blur md:-mx-6 md:px-6">
            <SubHeaderTarea
              cliente={cliente}
              ideaId={idea.id}
              status={idea.status}
              ctx={ctx}
              puedeBorrarTarea={canDeleteTask(rolTarea, soy?.rama)}
              conCliente={piezaEnPortal(idea)}
              faltaLegal={faltaLegal}
              bloqueoAprobar={motivoBloqueoEnvio(
                bloqueoEnvioPieza(correcciones.filter((c) => c.cliente)),
                idea.status === "under_review" ? "pre-aprobar la pieza" : "aprobar la pieza",
              )}
              abiertas={abiertasN}
              indice={posicion.indice}
              total={posicion.total}
              anterior={posicion.anterior}
              siguiente={posicion.siguiente}
            />
          </div>

          <SegunModo
            plan={
              datosPlan && (
                <PlanRodaje
                  ideaId={idea.id}
                  datos={datosPlan}
                  canales={canales(idea.plataformas ?? [])}
                  duracion={(idea.duracion ?? []).join(" / ")}
                  nombreArchivo={idea.naming_base ?? idea.code ?? "plan"}
                  referencia={<BotonReferencia ideaId={idea.id} valorInicial={idea.trend} soloLectura compacto />}
                  hero={
                    <HeroTarea
                      // Nota nueva en el guion = el campo vuelve a leerla (guarda su propio estado).
                      key={idea.nota_guion ?? ""}
                      ideaId={idea.id}
                      marca={marca?.name ?? null}
                      logoUrl={marca?.logo_url ?? null}
                      briefLabel={briefLabel}
                      paqueteNombre={paqueteNombre}
                      naming={idea.naming_base}
                      status={idea.status}
                      notaGuion={idea.nota_guion}
                      notaPlaceholder="Sin notas de guion"
                      plantilla={plantilla}
                      soloLectura
                      equipo={esEquipo ? equipoTarea : undefined}
                      fechas={esEquipo ? fechasTarea : undefined}
                    />
                  }
                />
              )
            }
          >
          {/* Cambios del cliente: cancha del LEAD. Él edita y reenvía, o reasigna. El
              especialista no ve esta tarea (visibilidad). Sólo para lead/admin/master. */}
          {clientChangesPending && canOverrideStatus(rolTarea) && (
            <BannerCambiosCliente
              ideaId={idea.id}
              nCambios={cambiosClienteRonda.length}
              motivoBloqueo={motivoBloqueoEnvio(bloqueoEnvioPieza(correcciones.filter((c) => c.cliente)))}
              leadActualId={leadActualId}
              especialistasPool={especialistasPool}
              especialistasActuales={personas.filter((p) => !p.es_lead).map((p) => p.id)}
            />
          )}

          {esCuentas && idea.status === "published" && piezaEnPortal(idea) && (
            <BannerCuentas href={`/${cliente}/portal?marca=${idea.marca_id ?? "__none__"}&brief=${idea.brief_id}&tarea=${idea.id}`} />
          )}

          {clienteSinLegales && esEquipo && !soloLectura && (
            <p className="flex items-start gap-1.5 rounded-md border border-[color-mix(in_srgb,var(--status-warning)_40%,transparent)] bg-[color-mix(in_srgb,var(--status-warning)_10%,transparent)] px-2.5 py-1.5 text-xs text-foreground">
              <AlertTriangle className="mt-0.5 size-3.5 shrink-0 text-status-warning" />
              {MSG_SIN_LEGALES_CLIENTE}
            </p>
          )}

          {soloLectura && (
            <p className="flex items-center gap-1.5 rounded-md border border-border bg-secondary/50 px-2.5 py-1.5 text-xs text-muted-foreground">
              <Lock className="size-3.5 shrink-0" />
              {cuentaSoloLectura
                ? "Sólo lectura: Admin Jr ve todo, pero no cambia nada"
                : esProduccion || esDiseno || esCuentas
                  ? "Sólo lectura: el guion es de Creativo"
                  : "Cerrada — sólo un lead puede reabrirla"}
            </p>
          )}

          <HeroTarea
            ideaId={idea.id}
            marca={marca?.name ?? null}
            logoUrl={marca?.logo_url ?? null}
            briefLabel={briefLabel}
            paqueteNombre={paqueteNombre}
            revisorSlot={revisorSlot}
            equipo={esEquipo ? equipoTarea : undefined}
            fechas={esEquipo ? fechasTarea : undefined}
            fechasEditor={editorFechas && <BotonFechasPaquete cliente={cliente} paquete={editorFechas.paquete} flujos={editorFechas.flujos} />}
            naming={idea.naming_base}
            status={idea.status}
            notaGuion={idea.nota_guion}
            notaPlaceholder={notaPlaceholder}
            plantilla={plantilla}
            // Frame.io (Pedro 2026-11-19): el equipo lo pega en la cabecera; el cliente lo abre.
            frameioUrl={idea.entrega_url}
            frameioEditable={esEquipo && (!soloVer || frameioDiseno)}
            frameioPildoras={frameioPildoras}
            soloLectura={soloLectura}
          />

          <TabsTarea
            ideaId={idea.id}
            plantilla={plantilla}
            soloLectura={soloLectura}
            detalles={{
              tipoAsset: idea.tipo_asset,
              formato: idea.formato_code,
              variante: varianteTarea,
              plataformas: idea.plataformas ?? [],
              tamanos: idea.tamanos ?? [],
              duracion: idea.duracion ?? [],
              concepto: idea.concepto,
              trend: idea.trend,
              editor: editorDetalles,
            }}
            // Rünna tools SÓLO para el equipo — no se construye para el cliente
            // (no se filtra en el payload RSC, no sólo se oculta con CSS). Los Selling
            // Points viven aquí (guía interna): el cliente nunca los recibe.
            runna={
              esEquipo
                ? {
                    personas,
                    filenames,
                    comentariosCreativo: idea.comentarios_creativo,
                    sellingPoints: (idea.selling_points ?? []).join("\n"),
                    puedeEditar,
                    puedeAsignar: canAssign(rolTarea),
                    leadsPool,
                    especialistasPool,
                  }
                : undefined
            }
          />

          {/* Documento (izq) + panel FIJO a la derecha. La rejilla sólo se arma
              cuando hay panel; en móvil (<lg) todo se apila (aside debajo). El aside
              es sticky para seguir visible mientras se recorren los planos. */}
          <div
            className={
              mostrarPanel ? "lg:grid lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start lg:gap-5" : ""
            }
          >
            <div className="min-w-0 space-y-4">
              {plantilla === "copies" ? (
                <>
                  <DocumentoCopies ideaId={idea.id} temasIniciales={temas} soloLectura={soloLectura} />
                  {/* Legal para Copies (uno por tarea): antes no había forma de adjuntarlo,
                      y una Copies con CASHBACK/MSI no podía completarse. Mismo bloque
                      idea-level que el guión (editor vs Vista cliente anclable). */}
                  <BloqueLegal
                    ideaId={idea.id}
                    titulo="Legales"
                    legalesLibres={idea.legales_libres}
                    seleccionados={legalesSeleccionados}
                    biblioteca={legalesDisponibles}
                    sugerencia={sugerenciaLegal}
                    soloLectura={soloLectura}
                  />
                </>
              ) : (
                <>
                  <BannerPegarGuion
                    ideaId={idea.id}
                    esEstatico={esEstatico}
                    soloLectura={soloLectura}
                    puedeCrear={!soloVer && tieneHueCreativo(role, soy?.hue_creativo)}
                  />

                  <DocumentoGuion
                    ideaId={idea.id}
                    tipoAsset={idea.tipo_asset}
                    esEstatico={esEstatico}
                    refsPorPlano={refsPorPlano}
                    refsEstatico={refsEstatico}
                    soloLectura={soloLectura}
                    cortinilla={{
                      legalesLibres: idea.legales_libres,
                      seleccionados: legalesSeleccionados,
                      biblioteca: legalesDisponibles,
                      sugerencia: sugerenciaLegal,
                    }}
                  />
                </>
              )}
              {/* Notas Leads (0125, F3): al final, debajo de los legales. Sólo equipo (esta página). */}
              <NotasLeads
                ideaId={idea.id}
                valorInicial={idea.notas_leads}
                puedeEditar={canNotasLeads(role, cuentaSoloLectura)}
              />
            </div>

            {mostrarPanel && (
              <div className="mt-4 lg:mt-0 lg:sticky lg:top-32">
                <PanelCorrecciones />
              </div>
            )}
          </div>
          </SegunModo>

          <div className="sticky bottom-0 z-20 -mx-4 border-t border-border bg-background/95 px-4 py-2 backdrop-blur md:-mx-6 md:px-6">
            <BottomBarTarea
              ideaId={idea.id}
              plantilla={plantilla}
              cortinillaS={cortinillaS}
              lecturaManualS={idea.lectura_manual_s}
              // Los segundos los corrige quien edita el guion (especialista, lead, admin).
              puedeEditarLectura={plantilla === "guion" && !soloLectura}
              conEdicion={!soloVer}
              conPlan={datosPlan !== null}
            />
          </div>
        </div>
      </CorreccionesProvider>
    </WorkspaceProvider>
  );
}


function Denegado({ texto }: { texto: string }) {
  return (
    <div className="mx-auto max-w-lg rounded-xl border border-dashed border-border p-8 text-center">
      <Lock className="mx-auto size-5 text-muted-foreground" />
      <p className="mt-3 text-sm text-foreground">{texto}</p>
    </div>
  );
}
