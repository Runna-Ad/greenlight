import { supabaseAdmin, hasSupabase } from "@/lib/supabase-admin";
import { logoDeCliente } from "@/lib/identidad-cliente";
import { plantillaPara, type Plantilla } from "@/lib/plantilla";
import { cargarRefsPorPlano, cargarRefsEstatico } from "@/lib/referencias-data";
import type { AssetStatus } from "@/lib/brand";
import { COLS_PLANO, type PlanoVista, type EstaticoVista } from "@/lib/vista-tipos";
import type { RefVista } from "@/components/tarea/referencias-plano";
import type { TemaRow } from "@/components/tarea/documento-copies";
import { estadoDeTimestamps, equipoEscribioUltimo, firmaCuentas, type Correccion } from "@/lib/correcciones";
import { ESTADOS_PORTAL, ESTADOS_EN_PRODUCCION, estadoBriefPanel } from "@/lib/portal-bucket";
import { compararCodigoIdea, compararPaquetes, type PaqueteEquipo } from "@/lib/bundle";
import { cargarPaquetes, limitesDeRevision } from "@/lib/paquetes-data";
import { limiteVisible, type LimiteRevision } from "@/lib/fechas-clave";
import { agruparBriefsPortal } from "@/lib/portal-grupos";
import { esClienteDidi, varianteDeTarea } from "@/lib/formulario-cliente-db";
import { novedadDe } from "@/lib/archivo-novedad";
import { fechaDelBrief, paqueteParaCliente, entregaDePaquete, conteoPaquete, piezasDeFila, ddmm, type PaquetePortal } from "@/lib/paquetes";
import { idDeUnidad } from "@/lib/portal-paquetes";
import { sinResaltado } from "@/lib/negrita";

// El resaltado `==…==` es sólo del equipo (C5): el texto sale al portal ya sin él (la negrita sí va).
const paraCliente = <T extends Record<string, unknown>>(fila: T): T =>
  Object.fromEntries(
    Object.entries(fila).map(([k, v]) => [k, typeof v === "string" && !k.endsWith("_url") && !k.endsWith("_id") && k !== "id" ? sinResaltado(v) : v]),
  ) as T;

// El portal muestra SÓLO lo que ya se envió al cliente: published_at != null (el
// mismo criterio que Entregas). Su estado ACTUAL puede ser published (en su
// cancha), in_corrections (pidió cambios) o delivered (aprobado/cerrado).

export type PortalTarea = {
  id: string;
  code: string | null;
  naming: string | null;
  status: AssetStatus;
  /** Marca de la tarea (id) — el portal drilla por MARCA (Card/Préstamos). "__none__" si no
   *  tiene marca asignada, para no perderla. */
  marcaId: string;
  marcaName: string | null;
  marcaLogo: string | null;
  /** La tarea volvió al cliente DESPUÉS de una ronda de cambios (published + tiene
   *  client_change enviados). Distingue "vuelve a revisión, ya aplicamos lo que
   *  pediste" de una idea nueva por revisar. */
  reReview: boolean;
  /** En cambios y el equipo le contestó en el hilo de uno de sus cambios: le toca a él
   *  ("Te respondieron"). Se apaga cuando el cliente contesta. */
  teRespondieron: boolean;
  /** Su paquete (0097) y su equipo: el cliente ve "2 real · 1 normal" por paquete (Pedro 2026-11-12). */
  paqueteId: string | null;
  track: string | null;
  /** «Tipo de Asset» del sheet (Images, RP Video…): el ícono de imagen/video en la lista. */
  tipoAsset: string | null;
  /** Sus nombres de archivo (filas de `assets`): cada uno es una pieza (Pedro 2026-11-20). */
  piezas: number;
  /** Hasta cuándo tiene para revisarla (F4). Sólo mientras es su turno (published); si no, null. */
  limite: LimiteRevision | null;
};

export type PortalBrief = {
  /** Id del brief en el portal. Las pestañas Real y Normal del mismo día son UN brief para el
   *  cliente (0097): este id es el de una de ellas, y `memberIds` trae todas. */
  id: string;
  memberIds: string[];
  label: string;
  /** Fecha del brief (ISO) — para agrupar por mes en el selector del portal. null si no tiene. */
  date: string | null;
  tasks: PortalTarea[];
  /** Fecha en que el brief quedó COMPLETO (todas sus piezas aprobadas) = `brief_estado.greenlit_at`
   *  (MAX delivered_at cuando no queda pendiente). null = sigue activo. Gobierna el split
   *  panel/Completados/Archivo (ver `estadoBriefPanel`). */
  greenlitAt: string | null;
  /** Sus paquetes (0097), por nombre, en versión para el cliente. Vacío si el brief no tiene. */
  paquetes: PaquetePortal[];
  /** La fecha del brief = la más lejana de sus paquetes. null si ninguno tiene fecha. */
  fechaEntrega: string | null;
  /** En el portal por paquete, la unidad es un PAQUETE y esto es el nombre de su brief
   *  ("Brief 30/10"), que el selector enseña como etiqueta. null/ausente = es un brief. */
  etiqueta?: string | null;
};

/** Una marca del cliente con trabajo client-facing, para el grid de marcas del portal. */
export type PortalMarca = {
  id: string;
  name: string;
  logoUrl: string | null;
  /** Cuántos briefs tienen ≥1 tarea de esta marca (lo que muestra la card de marca). */
  briefs: number;
  /** Cuántas tareas client-facing de esta marca (total). */
  tareas: number;
};

/** Un brief ARCHIVADO en la lista del Archivo — SÓLO metadata (sin tareas). El detalle se
 *  carga al abrir el brief. */
export type ArchivoBrief = { id: string; label: string; greenlitAt: string | null; nTareas: number };

export type PortalData = {
  cliente: { name: string; slug: string; logoUrl: string | null; brandColor: string };
  /** DiDi ve «Video animado» / «persona real»; los demás clientes «Video» (contentType). */
  esDidi: boolean;
  /** Briefs con detalle de tareas: los NO archivados (activos + completados ≤15d), más el brief
   *  que se esté viendo (`briefPedido`) aunque esté archivado. NUNCA el histórico completo. */
  briefs: PortalBrief[];
  /** Los briefs ARCHIVADOS (completados hace >15d) — SÓLO metadata para la lista del Archivo. */
  archivadas: ArchivoBrief[];
  /** Las marcas con trabajo (para el nivel superior de navegación). */
  marcas: PortalMarca[];
  /** "En producción" (pre-envío) — SÓLO el par {brief, marca} de cada pieza que el equipo
   *  está armando y aún NO manda. Es la ÚNICA data pre-publicación que ve el cliente, y sólo
   *  como CONTEO (panel de inicio): nunca el nombre ni el detalle (no se filtra WIP). Acotado a
   *  los briefs YA client-facing para que el número reconcilie con las tarjetas de brief. */
  produccion: { id: string; code: string | null; naming: string | null; tipoAsset: string | null; briefId: string; marcaId: string; paqueteId: string | null; track: string | null; piezas: number }[];
  /** Hora del SERVIDOR al cargar (ms). El split panel(≤15d)/archivo(>15d) se corta contra esta
   *  marca — determinista en el render (no Date.now() en el componente). */
  ahora: number;
  /** Id de pestaña → id del brief en el portal. Un link viejo `?brief=<id de la pestaña Normal>`
   *  sigue abriendo el brief junto. */
  grupoDe: Record<string, string>;
};

/** La etiqueta de un brief: "Brief DD/MM" (por fecha), o su nombre, o su código. */
function briefLabel(b: { brief_name: string | null; code: string | null; brief_date: string | null }): string {
  if (b.brief_date) {
    const d = new Date(b.brief_date);
    return `Brief ${String(d.getUTCDate()).padStart(2, "0")}/${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
  }
  return b.brief_name || b.code || "Brief";
}

/** Los briefs de un cliente con sus tareas YA enviadas (para revisar). Carga ACOTADA: sólo los
 *  briefs NO archivados (+ `briefPedido`, el que se esté viendo) traen detalle de tareas; los
 *  archivados salen como metadata (`archivadas`) para la lista del Archivo. */
export async function cargarPortal(clienteSlug: string, briefPedido?: string): Promise<PortalData | null> {
  if (!hasSupabase()) return null;
  const db = supabaseAdmin();
  const ahora = Date.now();

  const { data: cli } = await db
    .from("clients")
    .select("id, name, slug, logo_url, brand_color")
    .eq("slug", clienteSlug)
    .maybeSingle<{ id: string; name: string; slug: string; logo_url: string | null; brand_color: string | null }>();
  if (!cli) return null;

  const [{ data: briefs }, { data: marcas }, { data: estados }] = await Promise.all([
    // `.is("deleted_at", null)`: lo mandado a la papelera (0057) desaparece del portal
    // del cliente de inmediato — no espera a la purga de 30 días.
    db.from("briefs").select("id, brief_name, code, brief_date, created_at").eq("client_id", cli.id).is("deleted_at", null),
    db.from("marcas").select("id, name, logo_url").eq("client_id", cli.id),
    // greenlit_at por brief (vista brief_estado 0060): completo ⇔ greenlit_at != null; su fecha
    // gobierna panel(≤15d)/archivo(>15d). Se cuenta en SQL (la vista), no en JS — evita traer y
    // agregar todo el histórico de tareas para saber "¿ya se entregó?" (misma razón que la 0060).
    db.from("brief_estado").select("brief_id, greenlit_at, n_tareas").eq("client_slug", clienteSlug)
      .returns<{ brief_id: string; greenlit_at: string | null; n_tareas: number }[]>(),
  ]);
  // El brief del CLIENTE junta las pestañas Real y Normal del mismo día (0097). De aquí en
  // adelante "brief" = ese grupo; `grupoDe` traduce el id de cada pestaña al del grupo.
  const grupos = agruparBriefsPortal(
    (briefs ?? []) as { id: string; brief_name: string | null; code: string | null; brief_date: string | null; created_at: string | null }[],
    estados ?? [],
  );
  const grupoDe: Record<string, string> = {};
  for (const g of grupos) for (const m of g.memberIds) grupoDe[m] = g.id;
  const greenlitByBrief = new Map(grupos.map((g) => [g.id, g.greenlitAt]));
  const nTareasByBrief = new Map(grupos.map((g) => [g.id, g.nTareas]));
  const briefRows = grupos;
  const marcaById = new Map(
    ((marcas ?? []) as { id: string; name: string; logo_url: string | null }[]).map((m) => [m.id, m]),
  );
  // Sin logo de la empresa, el de su marca si sólo hay UNA con logo (Quiksilver: la empresa
  // no tiene logo y su marca sí; antes el portal enseñaba «QU»). Con varias no se adivina.
  const conLogo = [...marcaById.values()].filter((m) => m.logo_url);
  const esDidi = await esClienteDidi(db, cli.id);
  const logoCliente = logoDeCliente(cli.logo_url, conLogo.map((m) => m.logo_url));
  const briefIds = briefRows.map((b) => b.id);
  if (!briefIds.length) {
    return {
      cliente: { name: cli.name, slug: cli.slug, logoUrl: logoCliente, brandColor: cli.brand_color ?? "#775cbf" },
      esDidi,
      briefs: [],
      archivadas: [],
      marcas: [],
      produccion: [],
      ahora,
      grupoDe,
    };
  }
  // Object.hasOwn: el id viene de la URL; "constructor" o "__proto__" no deben resolver a nada.
  const pedido = briefPedido ? (Object.hasOwn(grupoDe, briefPedido) ? grupoDe[briefPedido] : briefPedido) : undefined;

  // Fase 1 (índice, ya en SQL vía brief_estado): quién está archivado. Fase 2 (aquí): traemos
  // detalle de tareas SÓLO de los NO archivados (+ el brief que se está viendo, `briefPedido`,
  // aunque esté archivado). Así el panel/nav nunca cargan el histórico COMPLETO — evita el corte
  // SILENCIOSO a ~1000 filas de PostgREST cuando un cliente acumula cientos de briefs entregados
  // (misma familia que la 0060). El Archivo se arma desde el índice (metadata), sin tareas.
  const archivado = (id: string) => estadoBriefPanel(greenlitByBrief.get(id) ?? null, ahora) === "archivado";
  const cargarIds = briefRows
    .filter((g) => !archivado(g.id) || g.id === pedido)
    .flatMap((g) => g.memberIds); // las pestañas de cada brief a cargar

  let ideaRows: {
    id: string;
    code: string | null;
    naming_base: string | null;
    status: AssetStatus;
    marca_id: string | null;
    brief_id: string;
    paquete_id: string | null;
    division_id: string | null;
    track: string | null;
    tipo_asset: string | null;
    assets: { count: number }[] | null;
  }[] = [];
  if (cargarIds.length) {
    const { data: ideas } = await db
      .from("ideas")
      .select("id, code, naming_base, status, marca_id, brief_id, paquete_id, division_id, track, tipo_asset, assets(count)")
      .in("brief_id", cargarIds)
      .not("published_at", "is", null)
      // El ESTADO ACTUAL manda: una tarea sacada de Greenlit de vuelta a producción interna
      // (in_progress/under_review/completed/todo) deja de ser client-facing y sale del portal,
      // aunque conserve su `published_at` viejo. Sin esto reaparecía como "activa" sin que los
      // cambios se hubieran hecho ni reenviado. (Pedro 2026-09-03)
      .in("status", ESTADOS_PORTAL)
      .is("deleted_at", null) // papelera (0057): fuera del portal al instante
      .order("code", { ascending: true });
    ideaRows = (ideas ?? []) as typeof ideaRows;
  }

  // ¿Qué tareas tienen un cambio del cliente YA APLICADO que el portal puede mostrar?
  // El badge "Cambios listos" debe encender SÓLO cuando la vista de la tarea tendrá algo
  // que enseñar — así que este filtro debe ser IDÉNTICO al de `revisiones` en
  // cargarTareaPortal: enviado (ronda!=null) + aplicado (resolved_at!=null) + anclado
  // (target_campo!=null). Si divergen, el badge miente: promete cambios listos y la
  // tarea abre vacía (los client_change legacy sin target de 0036 caían justo ahí).
  const conRonda = new Set<string>();
  if (ideaRows.length) {
    const { data: sent } = await db
      .from("comments")
      .select("idea_id")
      .in("idea_id", ideaRows.map((i) => i.id))
      .eq("kind", "client_change")
      .not("ronda", "is", null)
      .not("resolved_at", "is", null)
      // Lo cerrado "sin cambio" (0085) no es algo que el cliente tenga que revisar.
      .eq("sin_cambio", false)
      .not("target_campo", "is", null);
    for (const r of (sent ?? []) as { idea_id: string }[]) conRonda.add(r.idea_id);
  }

  // "Te respondieron": tareas EN CAMBIOS donde lo último visible para el cliente en algún
  // hilo lo escribió el equipo. Sólo cambios que el portal enseña (client_change enviado y
  // anclado a un campo: el mismo filtro que `enProceso`/`revisiones` de la tarea), así la
  // etiqueta nunca promete un hilo que la tarea no muestra.
  const teRespondieron = new Set<string>();
  const enCambios = ideaRows.filter((i) => i.status === "in_corrections").map((i) => i.id);
  if (enCambios.length) {
    // Por páginas: PostgREST corta en silencio a 1000 filas, y una página cortada podía
    // perder justo la respuesta más nueva (y prender o apagar la etiqueta mal).
    type Resp = { idea_id: string; comment_id: string; created_at: string; de_cliente: boolean; para_cliente: boolean };
    const PAGINA = 1000;
    const leerRespuestas = async (): Promise<Resp[]> => {
      const todas: Resp[] = [];
      for (let desde = 0; ; desde += PAGINA) {
        const { data, error } = await db.from("correccion_respuestas")
          .select("idea_id, comment_id, created_at, de_cliente, para_cliente")
          .in("idea_id", enCambios)
          .or("de_cliente.eq.true,para_cliente.eq.true")
          .order("id")
          .range(desde, desde + PAGINA - 1);
        if (error) {
          console.error("portal te-respondieron (respuestas):", error.message);
          break;
        }
        todas.push(...((data ?? []) as Resp[]));
        if ((data ?? []).length < PAGINA) break;
      }
      return todas;
    };
    const [{ data: cambiosVisibles, error: errCambios }, resps] = await Promise.all([
      db.from("comments").select("id")
        .in("idea_id", enCambios)
        .eq("kind", "client_change")
        .not("ronda", "is", null)
        .not("target_campo", "is", null)
        // Sólo abiertos: un cambio ya cerrado no deja "te respondieron" pendiente.
        .is("resolved_at", null),
      leerRespuestas(),
    ]);
    if (errCambios) console.error("portal te-respondieron (cambios):", errCambios.message);
    const visibles = new Set(((cambiosVisibles ?? []) as { id: string }[]).map((c) => c.id));
    const porIdea = new Map<string, { commentId: string; createdAt: string; deCliente: boolean; paraCliente: boolean }[]>();
    for (const r of resps) {
      if (!visibles.has(r.comment_id)) continue;
      (porIdea.get(r.idea_id) ?? porIdea.set(r.idea_id, []).get(r.idea_id)!).push({
        commentId: r.comment_id, createdAt: r.created_at, deCliente: r.de_cliente, paraCliente: r.para_cliente,
      });
    }
    for (const [ideaId, rs] of porIdea) if (equipoEscribioUltimo(rs)) teRespondieron.add(ideaId);
  }

  // Sólo de las que esperan su revisión: las demás no llevan fecha límite.
  const limites = await limitesDeRevision(cli.id, ideaRows.filter((i) => i.status === "published"));

  const porBrief = new Map<string, PortalTarea[]>();
  for (const i of ideaRows) {
    const m = i.marca_id ? marcaById.get(i.marca_id) : undefined;
    const g = grupoDe[i.brief_id] ?? i.brief_id;
    (porBrief.get(g) ?? porBrief.set(g, []).get(g)!).push({
      id: i.id,
      code: i.code,
      naming: i.naming_base,
      status: i.status,
      marcaId: i.marca_id ?? "__none__",
      marcaName: m?.name ?? null,
      marcaLogo: m?.logo_url ?? null,
      reReview: i.status === "published" && conRonda.has(i.id),
      teRespondieron: teRespondieron.has(i.id),
      paqueteId: i.paquete_id,
      track: i.track,
      tipoAsset: i.tipo_asset,
      piezas: piezasDeFila(i),
      limite: limiteVisible(limites.get(i.id) ?? null, conRonda.has(i.id)),
    });
  }
  // Juntar dos pestañas mezcla dos listas ordenadas por código: se reordena dentro del brief.
  // Real y Normal numeran igual (A1, A2…): a mismo código va primero Real, luego por nombre.
  for (const ts of porBrief.values()) ts.sort((a, b) =>
    compararCodigoIdea(a.code ?? null, b.code ?? null) || (a.track ?? "").localeCompare(b.track ?? "") * -1 ||
    (a.naming ?? "").localeCompare(b.naming ?? "") || a.id.localeCompare(b.id));

  // Sólo briefs CON tareas enviadas; los de más tareas primero.
  const conTareas: PortalBrief[] = briefRows
    .filter((b) => porBrief.has(b.id))
    .map((b) => ({
      id: b.id, memberIds: b.memberIds, label: briefLabel(b), date: b.brief_date, tasks: porBrief.get(b.id)!,
      greenlitAt: greenlitByBrief.get(b.id) ?? null,
      paquetes: [], fechaEntrega: null,
    }))
    .sort((a, b) => b.tasks.length - a.tasks.length || a.label.localeCompare(b.label));

  // Resumen por MARCA: cuántos briefs y tareas client-facing tiene cada una. Un brief puede
  // abarcar VARIAS marcas (marca es por-tarea), así que marca = FILTRO, no dueño: un brief
  // cuenta para cada marca que toca. (Pedro 2026-09-03, Fase 2)
  const briefsPorMarca = new Map<string, Set<string>>();
  const tareasPorMarca = new Map<string, number>();
  for (const b of conTareas) {
    for (const t of b.tasks) {
      (briefsPorMarca.get(t.marcaId) ?? briefsPorMarca.set(t.marcaId, new Set()).get(t.marcaId)!).add(b.id);
      tareasPorMarca.set(t.marcaId, (tareasPorMarca.get(t.marcaId) ?? 0) + 1);
    }
  }
  const marcasResumen: PortalMarca[] = [...tareasPorMarca.keys()]
    .map((id) => {
      const m = id === "__none__" ? null : marcaById.get(id);
      return {
        id,
        name: m?.name ?? "Sin marca",
        logoUrl: m?.logo_url ?? null,
        briefs: briefsPorMarca.get(id)?.size ?? 0,
        tareas: tareasPorMarca.get(id) ?? 0,
      };
    })
    .sort((a, b) => b.tareas - a.tareas || a.name.localeCompare(b.name));

  // "En producción" (pre-envío): cada pieza en un estado de producción interno
  // (todo/in_progress/under_review/completed) con su código y su nombre, para el conteo del panel
  // y la lista de piezas de cada paquete (Pedro 2026-11-12: el cliente ve TODAS sus piezas, las
  // que aún no le tocan sin poder abrirlas). Nunca su estado interno ni su contenido. Acotado a los briefs YA
  // client-facing (conTareas) para que el número del panel RECONCILIE con las tarjetas de brief
  // (un brief sin NADA enviado sigue invisible, como hoy). Sin briefs client-facing → [].
  const conTareasIds = conTareas.flatMap((b) => b.memberIds);
  let produccion: PortalData["produccion"] = [];
  if (conTareasIds.length) {
    const { data: prod } = await db
      .from("ideas")
      .select("id, code, naming_base, tipo_asset, marca_id, brief_id, paquete_id, track, assets(count)")
      .in("brief_id", conTareasIds)
      .in("status", ESTADOS_EN_PRODUCCION)
      .is("deleted_at", null)
      .returns<{ id: string; code: string | null; naming_base: string | null; tipo_asset: string | null; marca_id: string | null; brief_id: string; paquete_id: string | null; track: string | null; assets: { count: number }[] | null }[]>();
    produccion = (prod ?? []).map((p) => ({
      id: p.id, code: p.code, naming: p.naming_base, tipoAsset: p.tipo_asset,
      briefId: grupoDe[p.brief_id] ?? p.brief_id, marcaId: p.marca_id ?? "__none__",
      paqueteId: p.paquete_id, track: p.track, piezas: piezasDeFila(p),
    }));
  }

  // Paquetes (0097) de cada brief, con su fecha y su entrega (calculada con TODAS sus tareas).
  // Al navegador del cliente sólo llega la versión para el cliente (paqueteParaCliente): el
  // texto de la nota y la fecha si puede verla. Nunca los días de retraso (Pedro, opción A).
  // El NOMBRE del paquete sí aparece aunque todas sus piezas sigan en producción: es el texto
  // que el propio cliente escribió en su sheet («Package Name»), no trabajo del equipo.
  const paquetes = await cargarPaquetes(cli.id, [
    ...conTareas.flatMap((b) => b.tasks.map((t) => t.paqueteId)),
    ...produccion.map((p) => p.paqueteId),
  ]);
  for (const b of conTareas) {
    const ids = new Set([
      ...b.tasks.map((t) => t.paqueteId),
      ...produccion.filter((p) => p.briefId === b.id).map((p) => p.paqueteId),
    ].filter((x): x is string => !!x));
    b.paquetes = [...ids].map((id) => paquetes.get(id)).filter((p): p is PaqueteEquipo => !!p)
      .sort(compararPaquetes)
      .map(paqueteParaCliente);
    // La fecha del brief sale sólo de las fechas que el cliente puede ver: si el paquete con
    // la fecha más lejana se entregó tarde, su fecha no se cuela por el encabezado del brief.
    b.fechaEntrega = fechaDelBrief(b.paquetes.map((p) => p.fechaVisible));
  }

  // Los ARCHIVADOS: metadata desde el índice (label + fecha de completado + nº de piezas), SIN
  // tareas. La lista del Archivo los enlaza por `?brief=<id>` (la marca se resuelve del brief al
  // abrirlo — briefPedido). Más recientes primero.
  const archivadas: ArchivoBrief[] = briefRows
    .filter((b) => archivado(b.id))
    .map((b) => ({
      id: b.id,
      label: briefLabel(b),
      greenlitAt: greenlitByBrief.get(b.id) ?? null,
      nTareas: nTareasByBrief.get(b.id) ?? 0,
    }))
    .sort((a, b) => (b.greenlitAt ?? "").localeCompare(a.greenlitAt ?? ""));

  return {
    cliente: { name: cli.name, slug: cli.slug, logoUrl: logoCliente, brandColor: cli.brand_color ?? "#775cbf" },
      esDidi,
    briefs: conTareas,
    archivadas,
    marcas: marcasResumen,
    produccion,
    ahora,
    grupoDe,
  };
}

export type TareaPortal = {
  ideaId: string;
  clienteSlug: string;
  naming: string | null;
  status: AssetStatus;
  /** Hasta cuándo tiene el cliente para revisarla (F4); null si no es su turno o no hay fecha. */
  limite: LimiteRevision | null;
  tipoAsset: string | null;
  /** Segunda pastilla de «Tipo de contenido» (varianteDeTarea); undefined = regla de DiDi. */
  variante?: string | null;
  /** Qué plantilla es la tarea — el portal ramifica el documento (guion/estatico usan
   *  DocumentoTarea; copies usa DocumentoCopies en modo lectura). */
  plantilla: Plantilla;
  esEstatico: boolean;
  /** El legal ÚNICO de la tarea (snippet de biblioteca elegido o texto libre); el
   *  portal lo muestra al cliente como cortinilla de cierre. null si no hay. */
  legal: string | null;
  /** Temas + copies de la tarea (sólo si plantilla === "copies"; vacío si no). */
  temas: TemaRow[];
  marcaName: string | null;
  marcaLogo: string | null;
  briefLabel: string | null;
  notaGuion: string | null;
  entregaUrl: string | null;
  concepto: string | null;
  trend: string | null;
  plataformas: string[];
  tamanos: string[];
  duracion: string[];
  planos: PlanoVista[];
  estatico: EstaticoVista | null;
  /** Referencias visuales (imágenes firmadas + videos) — el cliente las ve igual que el equipo. */
  refsPorPlano: Record<string, RefVista[]>;
  refsEstatico: RefVista[];
  /** Cambios que el cliente ya fijó y todavía no envía (pins pendientes). */
  cambios: Correccion[];
  /** Cambios que el cliente pidió en rondas PASADAS y el equipo YA aplicó (ronda!=null,
   *  confirmados). Se muestran read-only ("aplicado") para que el cliente vea dónde y
   *  qué se cambió al re-revisar — no lo dejan adivinando. */
  revisiones: Correccion[];
  /** Cambios YA ENVIADOS que el equipo AÚN NO resuelve (ronda!=null, resolved_at null):
   *  la ronda en curso mientras la tarea está en in_corrections. Read-only ("en proceso").
   *  Sin esto el cliente, tras "Pedir cambios", no veía NADA de lo que pidió hasta que el
   *  equipo cerrara la ronda — caían fuera de `cambios` (ya no son borrador) y de
   *  `revisiones` (aún no resueltos). (reap 2026-09-02) */
  enProceso: Correccion[];
};

type PinRow = {
  id: string;
  body: string;
  target_tabla: string | null;
  target_fila_id: string | null;
  target_campo: string | null;
  target_label: string | null;
  target_quote: string | null;
  target_start: number | null;
  target_end: number | null;
  ronda: number | null;
  atendido_at: string | null;
  resolved_at: string | null;
  sin_cambio: boolean;
  /** Quién de Cuentas lo puso a nombre del cliente (0130); null = el cliente. */
  author_member_id: string | null;
};

/** Quién mira la pieza, para decir quién puso cada cambio. Por omisión, el cliente. */
export type VisorPortal = {
  /** Es del equipo: puede ver nombres. Al cliente nunca le viajan (Pedro 2026-12-09). */
  equipo: boolean;
  /** Su id de miembro si es de Cuentas: sólo ve, quita y envía las notas sin enviar que puso él. */
  pm: string | null;
};

/**
 * Los datos de UNA tarea para la vista de sólo lectura del portal. Guarda que la
 * tarea sea de ESTE cliente y esté enviada (published_at != null); si no, null.
 */
export async function cargarTareaPortal(
  clienteSlug: string,
  ideaId: string,
  visor: VisorPortal = { equipo: false, pm: null },
): Promise<TareaPortal | null> {
  if (!hasSupabase()) return null;
  const db = supabaseAdmin();

  const { data: idea } = await db
    .from("ideas")
    .select(
      "id, naming_base, status, tipo_asset, formato_code, concepto, trend, plataformas, tamanos, duracion, nota_guion, legales_libres, entrega_url, marca_id, brief_id, paquete_id, division_id, published_at, deleted_at",
    )
    .eq("id", ideaId)
    .maybeSingle<{
      id: string;
      naming_base: string | null;
      status: AssetStatus;
      tipo_asset: string | null;
      formato_code: string | null;
      concepto: string | null;
      trend: string | null;
      plataformas: string[] | null;
      tamanos: string[] | null;
      duracion: string[] | null;
      nota_guion: string | null;
      legales_libres: string | null;
      entrega_url: string | null;
      marca_id: string | null;
      brief_id: string;
      paquete_id: string | null;
      division_id: string | null;
      published_at: string | null;
      deleted_at: string | null;
    }>();
  // En la papelera (0057) = inexistente para el cliente, aunque tenga el link directo.
  // Y el ESTADO ACTUAL manda: una tarea sacada de Greenlit a producción interna no se abre
  // por link directo tampoco (misma regla que la lista del portal). (Pedro 2026-09-03)
  if (!idea || !idea.published_at || idea.deleted_at || !ESTADOS_PORTAL.includes(idea.status)) return null;

  // La tarea debe pertenecer a ESTE cliente (por su brief).
  const { data: brief } = await db
    .from("briefs")
    .select("brief_name, code, brief_date, client_id, clients(slug)")
    .eq("id", idea.brief_id)
    .maybeSingle<{
      brief_name: string | null;
      code: string | null;
      brief_date: string | null;
      client_id: string;
      clients: { slug: string } | null;
    }>();
  if (!brief || brief.clients?.slug !== clienteSlug) return null;

  const [{ data: marca }, planosRes, estaticoRes, pinsRes, revsRes, enProcRes, limites] = await Promise.all([
    idea.marca_id
      ? db.from("marcas").select("name, logo_url").eq("id", idea.marca_id).maybeSingle<{ name: string; logo_url: string | null }>()
      : Promise.resolve({ data: null }),
    db
      .from("planos")
      .select(COLS_PLANO)
      .eq("idea_id", idea.id)
      .order("orden")
      .returns<PlanoVista[]>(),
    db
      .from("estaticos")
      .select("id, copy_titulo, copy_subtitulo, copy_cta, legales_extra, referencia_url, referencia_nota")
      .eq("idea_id", idea.id)
      .order("orden")
      .limit(1)
      .maybeSingle<EstaticoVista>(),
    // Cada quien ve y envía SUS borradores (0130): un PM los suyos; el cliente (y quien ve su portal)
    // los del cliente. Así una nota a medias de Cuentas no le quita al cliente su «Aprobar».
    // Los pins del cliente aún SIN ENVIAR (ronda null = borrador) — se pintan como
    // resaltados y se pueden quitar antes de "Pedir cambios". Al enviar se les asigna
    // ronda (0038); enviado ya no es borrador y entra al lifecycle interno.
    db
      .from("comments")
      .select(
        "id, body, target_tabla, target_fila_id, target_campo, target_label, target_quote, target_start, target_end, ronda, atendido_at, resolved_at, sin_cambio, author_member_id",
      )
      .eq("idea_id", idea.id)
      .eq("kind", "client_change")
      .is("ronda", null)
      .filter("author_member_id", visor.pm ? "eq" : "is", visor.pm)
      // Sólo pins ANCLADOS (0037): los client_change de texto libre legacy (0036, sin
      // target) no son pins que el cliente pueda ver/quitar — no inflan el conteo.
      .not("target_campo", "is", null)
      .order("created_at")
      .returns<PinRow[]>(),
    // Los cambios YA ENVIADOS (ronda!=null) — las rondas pasadas que el equipo atendió.
    // Anclados (con target) para poder ubicarlos en un campo. Read-only: son el registro
    // de "qué pediste y ya se aplicó". Se agrupan por ronda en el panel/campo.
    db
      .from("comments")
      .select(
        "id, body, target_tabla, target_fila_id, target_campo, target_label, target_quote, target_start, target_end, ronda, atendido_at, resolved_at, sin_cambio, author_member_id",
      )
      .eq("idea_id", idea.id)
      .eq("kind", "client_change")
      .not("ronda", "is", null)
      // Sólo los YA APLICADOS (confirmados por el equipo). Un sent aún sin resolver
      // (la ronda en curso durante in_corrections) NO es "aplicado" — no se muestra
      // como tal. En published (re-revisión) el gate garantiza que todos estén resueltos.
      .not("resolved_at", "is", null)
      .not("target_campo", "is", null)
      .order("created_at")
      .returns<PinRow[]>(),
    // Los cambios ENVIADOS que el equipo aún NO resuelve (ronda!=null, resolved_at null):
    // la ronda en curso durante in_corrections. Read-only ("en proceso") — el cliente ve
    // lo que pidió mientras el equipo trabaja, sin poder editarlo. (reap 2026-09-02)
    db
      .from("comments")
      .select(
        "id, body, target_tabla, target_fila_id, target_campo, target_label, target_quote, target_start, target_end, ronda, atendido_at, resolved_at, sin_cambio, author_member_id",
      )
      .eq("idea_id", idea.id)
      .eq("kind", "client_change")
      .not("ronda", "is", null)
      .is("resolved_at", null)
      .not("target_campo", "is", null)
      .order("created_at")
      .returns<PinRow[]>(),
    limitesDeRevision(brief.client_id, idea.status === "published" ? [idea] : []),
  ]);

  // Un error de lectura no puede verse como "sin contenido" en el portal del cliente.
  if (planosRes.error) throw new Error(`planos: ${planosRes.error.message}`);
  const planos = ((planosRes.data ?? []) as PlanoVista[]).map(paraCliente);
  const estatico = estaticoRes.data ? paraCliente(estaticoRes.data as EstaticoVista) : null;
  const plantilla = plantillaPara(idea.tipo_asset);
  const esEstatico = plantilla === "estatico";

  // Copies: cargar los temas + sus copies (ordenados), anidados igual que el editor
  // interno. Sólo para plantilla "copies"; el resto lo deja vacío.
  let temas: TemaRow[] = [];
  if (plantilla === "copies") {
    const { data: temasRaw } = await db
      .from("copies_temas")
      .select("id, tema, cuota, orden")
      .eq("idea_id", idea.id)
      .order("orden")
      .returns<{ id: string; tema: string | null; cuota: number; orden: number }[]>();
    const filasTema = temasRaw ?? [];
    if (filasTema.length) {
      const { data: copiesRaw } = await db
        .from("copies")
        .select("id, tema_id, headline, descripcion, orden")
        .in("tema_id", filasTema.map((t) => t.id))
        .order("orden")
        .returns<{ id: string; tema_id: string; headline: string | null; descripcion: string | null; orden: number }[]>();
      const porTema = new Map<string, TemaRow["copies"]>();
      for (const c of copiesRaw ?? []) {
        (porTema.get(c.tema_id) ?? porTema.set(c.tema_id, []).get(c.tema_id)!).push({
          id: c.id, headline: c.headline && sinResaltado(c.headline), descripcion: c.descripcion && sinResaltado(c.descripcion), orden: c.orden,
        });
      }
      temas = filasTema.map((t) => ({ id: t.id, tema: t.tema && sinResaltado(t.tema), cuota: t.cuota, orden: t.orden, copies: porTema.get(t.id) ?? [] }));
    }
  }
  // Referencias visuales, firmadas por render (bucket privado). El cliente ve la
  // misma dirección visual que el equipo — antes el portal las ocultaba.
  const refsPorPlano = !esEstatico ? await cargarRefsPorPlano(db, planos.map((p) => p.id)) : {};
  const refsEstatico = esEstatico && estatico ? await cargarRefsEstatico(db, estatico.id) : [];

  // El LEGAL de la tarea para el portal: el cliente también debe ver la cortinilla
  // (Pedro). Un solo legal por guión: el snippet de biblioteca elegido, o el texto
  // libre. (idea_snippets sólo guarda legales.)
  const { data: legalSnip } = await db
    .from("idea_snippets")
    .select("snippets(body)")
    .eq("idea_id", idea.id)
    .limit(1)
    .maybeSingle<{ snippets: { body: string | null } | null }>();
  const legal = sinResaltado(legalSnip?.snippets?.body?.trim() || idea.legales_libres?.trim() || "") || null;

  // Los nombres de quienes pusieron cambios a nombre del cliente (0130), sólo si mira el equipo.
  const nombreDe = new Map<string, string>();
  const guardarNombres = async (ids: (string | null)[]) => {
    const faltan = [...new Set(ids.filter((x): x is string => !!x && !nombreDe.has(x)))];
    if (!visor.equipo || !faltan.length) return;
    const { data } = await db.from("track_members").select("id, name").in("id", faltan).returns<{ id: string; name: string }[]>();
    for (const m of data ?? []) nombreDe.set(m.id, m.name);
  };
  await guardarNombres([pinsRes, revsRes, enProcRes].flatMap((x) => (x.data ?? []).map((r) => r.author_member_id)));

  // Sin firma = lo escribió el cliente.
  const firmaPortal = (miembro: string | null): string | null =>
    !miembro ? null : visor.equipo ? firmaCuentas(nombreDe.get(miembro)) : "Rünna, a tu nombre";

  const aCorreccion = (r: PinRow): Correccion => ({
    id: r.id,
    targetTabla: r.target_tabla,
    targetFilaId: r.target_fila_id,
    targetCampo: r.target_campo,
    targetLabel: r.target_label,
    targetQuote: r.target_quote,
    targetStart: r.target_start,
    targetEnd: r.target_end,
    body: r.body,
    autor: firmaPortal(r.author_member_id),
    ronda: r.ronda ?? 1,
    estado: estadoDeTimestamps(r),
    categoria: null,
    cliente: true,
    sinCambio: r.sin_cambio,
  });
  const cambios: Correccion[] = (pinsRes.data ?? []).map(aCorreccion);
  const revisiones: Correccion[] = (revsRes.data ?? []).map(aCorreccion);
  const enProceso: Correccion[] = (enProcRes.data ?? []).map(aCorreccion);

  // El hilo con el equipo (0083) de cada cambio ENVIADO. SÓLO lo que escribió el cliente o
  // lo que el equipo le escribió A ÉL: el filtro va en la consulta, así lo interno (lead ↔
  // especialista) nunca sale de la base hacia el portal. Sin autor: el cliente ve "Tú" /
  // "Equipo Rünna", no los nombres internos.
  const enviados = [...revisiones, ...enProceso];
  if (enviados.length) {
    const { data: resp, error: errResp } = await db
      .from("correccion_respuestas")
      .select("id, comment_id, body, created_at, de_cliente, para_cliente, edited_at, author_member_id")
      .eq("idea_id", idea.id)
      .in("comment_id", enviados.map((c) => c.id))
      .or("de_cliente.eq.true,para_cliente.eq.true")
      .order("created_at")
      .returns<
        { id: string; comment_id: string; body: string; created_at: string; de_cliente: boolean; para_cliente: boolean; edited_at: string | null; author_member_id: string | null }[]
      >();
    await guardarNombres((resp ?? []).map((r) => (r.de_cliente ? r.author_member_id : null)));
    // En el portal: «Tú» lo del cliente y «Equipo Rünna» lo demás (autor null). Con autor, cuando lo
    // del cliente lo escribió Cuentas, o cuando quien mira es de Cuentas («Tú» sería él).
    const autorDe = (r: { de_cliente: boolean; author_member_id: string | null }): string | null =>
      r.de_cliente ? firmaPortal(r.author_member_id) ?? (visor.pm ? "Cliente" : null) : null;
    if (errResp) console.error("portal correccion_respuestas:", errResp.message);
    const porCambio = new Map<string, Correccion["respuestas"]>();
    for (const r of resp ?? []) {
      // Cinturón y tirantes: aunque la consulta ya filtra, nada interno pasa de aquí.
      if (!r.de_cliente && !r.para_cliente) continue;
      const lista = porCambio.get(r.comment_id) ?? [];
      lista!.push({ id: r.id, body: sinResaltado(r.body), autor: autorDe(r), createdAt: r.created_at, deCliente: r.de_cliente, paraCliente: r.para_cliente, editado: !!r.edited_at });
      porCambio.set(r.comment_id, lista);
    }
    for (const c of enviados) c.respuestas = porCambio.get(c.id) ?? [];
  }

  return {
    ideaId: idea.id,
    clienteSlug,
    naming: idea.naming_base,
    status: idea.status,
    limite: limiteVisible(limites.get(idea.id) ?? null, revisiones.some((c) => !c.sinCambio)),
    tipoAsset: idea.tipo_asset,
    // Fuera de DiDi, el Formato en lugar de «Animado» (mismo cálculo que la página de tarea).
    variante: await varianteDeTarea(db, brief.client_id, idea.formato_code).catch(() => undefined),
    plantilla,
    esEstatico,
    legal,
    temas,
    marcaName: marca?.name ?? null,
    marcaLogo: marca?.logo_url ?? null,
    briefLabel: briefLabel(brief),
    notaGuion: idea.nota_guion && sinResaltado(idea.nota_guion),
    entregaUrl: idea.entrega_url,
    concepto: idea.concepto && sinResaltado(idea.concepto),
    trend: idea.trend && sinResaltado(idea.trend),
    plataformas: idea.plataformas ?? [],
    tamanos: idea.tamanos ?? [],
    duracion: idea.duracion ?? [],
    planos,
    estatico,
    refsPorPlano,
    refsEstatico,
    cambios,
    revisiones,
    enProceso,
  };
}

/** Un paquete GREENLIT en el Archivo del cliente (Pedro 2026-11-19): aparece en cuanto todas
 *  sus piezas están aprobadas; la carpeta de Drive llega después, cuando el equipo la pega. */
export type ArchivoPaquete = {
  id: string;
  nombre: string;
  /** "Brief 30/10". */
  briefLabel: string;
  /** El grupo del brief (para no repetirlo en la lista vieja de briefs archivados). */
  briefGrupoId: string | null;
  /** `?brief=` para abrir sus piezas (ya aprobadas). */
  unidad: string;
  /** Día (México) en que quedó Greenlit, YYYY-MM-DD. */
  entregadoEl: string;
  /** La nota que el cliente puede ver ("Entregado 18/11 · fecha 20/11 (2 días antes)"). */
  nota: string | null;
  /** "3 ideas: 2 videos real · 1 video normal" y "6 piezas: …" (conteoPaquete). */
  lineaIdeas: string;
  lineaPiezas: string;
  driveUrl: string | null;
  /** Lo último que le pasó al paquete para el cliente (ISO): la última aprobación o la
   *  carpeta de Drive. Contra `profiles.archivo_visto_at` decide si es «nuevo» (0101). */
  novedadAt: string | null;
};

/**
 * Los paquetes Greenlit de un cliente, para su Archivo. Sólo corre al abrir el Archivo.
 * Las tareas se leen por lotes de 20 paquetes; un lote que llega al tope de ~1000 filas de
 * PostgREST (que corta EN SILENCIO) cuenta como error.
 */
export async function cargarArchivoPaquetes(clienteSlug: string, grupoDe: Record<string, string>): Promise<ArchivoPaquete[]> {
  if (!hasSupabase()) return [];
  const db = supabaseAdmin();
  const { data: cli } = await db.from("clients").select("id").eq("slug", clienteSlug).maybeSingle<{ id: string }>();
  if (!cli) return [];

  type Paq = { id: string; nombre: string; brief_date: string; fecha_entrega: string | null; drive_url: string | null; drive_at: string | null };
  const { data: paqs, error: e1 } = await db
    .from("paquetes").select("id, nombre, brief_date, fecha_entrega, drive_url, drive_at").eq("client_id", cli.id)
    .returns<Paq[]>();
  if (e1) { console.error("cargarArchivoPaquetes (paquetes):", e1.message); return []; }
  if (!paqs?.length) return [];

  type T = { paquete_id: string; brief_id: string; status: string; delivered_at: string | null; track: string | null; tipo_asset: string | null; assets: { count: number }[] | null };
  const ids = paqs.map((p) => p.id);
  const lotes = Array.from({ length: Math.ceil(ids.length / 20) }, (_, i) => ids.slice(i * 20, i * 20 + 20));
  const res = await Promise.all(lotes.map((l) =>
    db.from("ideas").select("paquete_id, brief_id, status, delivered_at, track, tipo_asset, assets(count)")
      .in("paquete_id", l).is("deleted_at", null).limit(1000).returns<T[]>()));
  // Un lote que llega al tope pudo perder filas: se trata como error.
  const err = res.find((r) => r.error)?.error
    ?? (res.some((r) => (r.data?.length ?? 0) >= 1000) ? { message: "un lote llegó al tope de filas" } : null);
  // Mejor un Archivo vacío que uno con paquetes a medias marcados como entregados.
  if (err) { console.error("cargarArchivoPaquetes (ideas):", err.message); return []; }
  const porPaquete = new Map<string, T[]>();
  for (const t of res.flatMap((r) => r.data ?? [])) (porPaquete.get(t.paquete_id) ?? porPaquete.set(t.paquete_id, []).get(t.paquete_id)!).push(t);

  const out: ArchivoPaquete[] = [];
  for (const p of paqs) {
    const ts = porPaquete.get(p.id) ?? [];
    const e = entregaDePaquete(ts, p.fecha_entrega);
    if (!e.entregadoEl || !ts.length) continue;
    const vista = paqueteParaCliente({ id: p.id, nombre: p.nombre, fechaEntrega: p.fecha_entrega, entregadoEl: e.entregadoEl, diasAntes: e.diasAntes });
    const tab = ts[0].brief_id;
    const conteo = conteoPaquete(ts.map((t) => ({ track: t.track, tipoAsset: t.tipo_asset, piezas: piezasDeFila(t) })));
    const grupo = Object.hasOwn(grupoDe, tab) ? grupoDe[tab] : null;
    out.push({
      id: p.id,
      nombre: p.nombre,
      briefLabel: `Brief ${ddmm(p.brief_date)}`,
      briefGrupoId: grupo,
      unidad: idDeUnidad(grupo ?? tab, p.id),
      entregadoEl: e.entregadoEl,
      nota: vista.nota?.texto ?? null,
      lineaIdeas: conteo.lineaIdeas,
      lineaPiezas: conteo.lineaPiezas,
      driveUrl: p.drive_url,
      novedadAt: novedadDe(ts.map((t) => t.delivered_at), p.drive_url ? p.drive_at : null),
    });
  }
  // Lo más reciente primero; dentro del mismo día, por brief y nombre.
  return out.sort((a, b) =>
    b.entregadoEl.localeCompare(a.entregadoEl) || a.briefLabel.localeCompare(b.briefLabel) || a.nombre.localeCompare(b.nombre));
}

