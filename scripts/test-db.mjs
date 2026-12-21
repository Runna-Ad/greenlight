// Local DB test harness — runs migrations + assertions in PGlite (WASM Postgres, no Docker).
// Run: node scripts/test-db.mjs
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { buildFilename, buildFilenameFormula, ORDEN_DIDI } from "../src/lib/filename.ts";
import { canMove, KANBAN_STATUSES, SIZE_PLATFORMS, SIZE_PLATFORMS_POR_MARCA } from "../src/lib/brand.ts";
import { puedeSerLead, puedeSerEspecialista } from "../src/lib/roles.ts";
import { MARCA, PLATAFORMA, PLATAFORMA_LABEL, GENERO, TAMANO, DURACION, TIPO_ASSET, FORMATO, TRACK_HINT, PLACEHOLDER } from "../src/lib/vocab.ts";
import { missingRequired } from "../src/lib/required.ts";
import { readTimeS } from "../src/lib/plantilla.ts";
import { reglasQueAplican } from "../src/lib/reglas.ts";
import { actionsFor } from "../src/lib/task-actions.ts";
import { greenlitDeBundle } from "../src/lib/bundle.ts";
import { CATALOGO_BASE, catalogoDesdeFilas } from "../src/lib/prisma/catalogo.ts";

const __dirname = dirname(fileURLToPath(import.meta.url));
const migDir = join(__dirname, "..", "supabase", "migrations");

let pass = 0,
  fail = 0;
function ok(name, cond, extra = "") {
  if (cond) {
    pass++;
    console.log(`  ✓ ${name}`);
  } else {
    fail++;
    console.error(`  ✗ ${name} ${extra}`);
  }
}
function eq(name, got, want) {
  ok(name, got === want, `\n      got:  ${got}\n      want: ${want}`);
}

const db = await PGlite.create();

// ── Run every migration in order ──
console.log("\n▶ Applying migrations");
const migFiles = readdirSync(migDir).filter((f) => f.endsWith(".sql")).sort();
for (const f of migFiles) {
  try {
    await db.exec(readFileSync(join(migDir, f), "utf8"));
    console.log(`  ✓ ${f}`);
    pass++;
  } catch (e) {
    console.error(`  ✗ ${f}\n    ${e.message}`);
    fail++;
    // A broken migration invalidates everything downstream — stop here.
    console.error(`\n${fail} failure(s), ${pass} pass. Aborting.`);
    process.exit(1);
  }
}

// ── seed.sql aplica contra el esquema vigente ──
// En una instancia APARTE: el objetivo es probar que el archivo no se desfasó,
// no sembrar la base de pruebas (sus fixtures usan los mismos slugs).
// Sin este guard, un desfase vive meses invisible: pasó con
// `on conflict (set, code)` (constraint cambiada por la 0003) y con
// `on conflict (idea_id, role)` (eliminada por la 0008).
console.log("\n▶ seed.sql — ¿sigue al día con el esquema?");
{
  const seedDb = await PGlite.create();
  try {
    for (const f of migFiles) await seedDb.exec(readFileSync(join(migDir, f), "utf8"));
    await seedDb.exec(readFileSync(join(__dirname, "..", "supabase", "seed.sql"), "utf8"));
    ok("seed.sql aplica sin errores sobre las migraciones", true);
  } catch (e) {
    ok("seed.sql aplica sin errores sobre las migraciones", false, `\n      ${e.message}`);
  } finally {
    await seedDb.close();
  }
}

const q = async (sql, params) => (await db.query(sql, params)).rows;
const scalar = async (sql, params) => Object.values((await q(sql, params))[0])[0];

// ── Filename builder: the highest-value contract test ──
console.log("\n▶ build_filename() — real / normal / static + rules");

eq(
  "real person, full tokens",
  await scalar(
    `select produccion.build_filename('real','RECOMMENDRUMORS','9:16','25s','WOMAN',null,'G2','FB',1,'MAR26')`,
  ),
  "RECOMMENDRUMORS_9X16_25S_WOMAN_REAL_VIDEO_IDEAG2_FB_V1_MAR26_RN",
);

eq(
  "normal video (formato replaces REAL)",
  await scalar(
    `select produccion.build_filename('normal','SPAPFISHFILTER','9:16','30s','WOMAN','STOCK','B','TT',1,'AUG26')`,
  ),
  "SPAPFISHFILTER_9X16_30S_WOMAN_STOCK_VIDEO_IDEAB_TT_V1_AUG26_RN",
);

eq(
  "static drops duration, uses STATIC",
  await scalar(
    `select produccion.build_filename('static','NAMING','1:1',null,'WOMANMAN','STOCK','1','GG',1,'AUG26')`,
  ),
  "NAMING_1X1_WOMANMAN_STOCK_STATIC_IDEA1_GG_V1_AUG26_RN",
);

eq(
  "genero NA is omitted",
  await scalar(
    `select produccion.build_filename('static','NAMING','1:1',null,'NA','STOCK','1','GG',1,'AUG26')`,
  ),
  "NAMING_1X1_STOCK_STATIC_IDEA1_GG_V1_AUG26_RN",
);

eq(
  "size colon→x + space stripped in idea",
  await scalar(
    `select produccion.build_filename('real','TOURISM','9:16','30s','WOMAN',null,'IDEA 4','TT',2,'MAR24')`,
  ),
  // note: idea 'IDEA 4' → norm strips space → IDEA4; token becomes IDEAIDEA4? No — prefix + norm('IDEA 4')
  "TOURISM_9X16_30S_WOMAN_REAL_VIDEO_IDEAIDEA4_TT_V2_MAR24_RN",
);

// ── Seed the validity matrix + insert chain, then assets via filename trigger ──
console.log("\n▶ Insert chain + asset filename trigger");
await db.exec(`
  insert into produccion.clients (id, name, slug) values
    ('00000000-0000-0000-0000-000000000001','DiDi','didi');
  -- Las DOS marcas, como en producción: sin Préstamos, las reglas de esa marca
  -- nunca se pueden probar y el contrato TS↔SQL da un falso desacuerdo.
  insert into produccion.marcas (id, client_id, name, slug) values
    ('00000000-0000-0000-0000-0000000000a1','00000000-0000-0000-0000-000000000001','Card','card'),
    ('00000000-0000-0000-0000-0000000000a2','00000000-0000-0000-0000-000000000001','Préstamos','prestamos');
  insert into produccion.briefs (id, client_id, code, title) values
    ('00000000-0000-0000-0000-0000000000b1','00000000-0000-0000-0000-000000000001','DIDI-AGO26-01','Agosto');
  insert into produccion.idea_families (id, brief_id, letter) values
    ('00000000-0000-0000-0000-0000000000c1','00000000-0000-0000-0000-0000000000b1','A');
  insert into produccion.ideas (id, family_id, brief_id, variant_number, naming_kind, naming_base, genero_code, mes_code)
    values ('00000000-0000-0000-0000-0000000000d1','00000000-0000-0000-0000-0000000000c1','00000000-0000-0000-0000-0000000000b1',
            1,'real','RECOMMENDRUMORS','WOMAN','MAR26');
`);

eq(
  "idea.code trigger → A1",
  await scalar(`select code from produccion.ideas where id='00000000-0000-0000-0000-0000000000d1'`),
  "A1",
);

await db.exec(`
  insert into produccion.assets
    (idea_id, brief_id, naming_kind, naming_base, tamano_code, plataforma_code, duracion_code, genero_code, idea_code, mes_code, version)
  values
    ('00000000-0000-0000-0000-0000000000d1','00000000-0000-0000-0000-0000000000b1',
     'real','RECOMMENDRUMORS','9:16','FB','25s','WOMAN','A1','MAR26',1);
`);

eq(
  "asset filename computed by trigger",
  await scalar(`select filename from produccion.assets limit 1`),
  "RECOMMENDRUMORS_9X16_25S_WOMAN_REAL_VIDEO_IDEAA1_FB_V1_MAR26_RN",
);

// version bump reflects in filename
await db.exec(`update produccion.assets set version = 2`);
eq(
  "version bump → filename V2",
  await scalar(`select filename from produccion.assets limit 1`),
  "RECOMMENDRUMORS_9X16_25S_WOMAN_REAL_VIDEO_IDEAA1_FB_V2_MAR26_RN",
);

// valid override wins
await db.exec(`update produccion.assets set filename_override = 'CUSTOM_9X16_THING_RN'`);
eq(
  "valid override wins",
  await scalar(`select filename from produccion.assets limit 1`),
  "CUSTOM_9X16_THING_RN",
);

// invalid override rejected
let rejected = false;
try {
  await db.exec(`update produccion.assets set filename_override = 'bad name with spaces'`);
} catch {
  rejected = true;
}
ok("invalid override rejected", rejected);

// clearing override falls back to computed
await db.exec(`update produccion.assets set filename_override = null`);
eq(
  "cleared override → back to computed",
  await scalar(`select filename from produccion.assets limit 1`),
  "RECOMMENDRUMORS_9X16_25S_WOMAN_REAL_VIDEO_IDEAA1_FB_V2_MAR26_RN",
);

// unique render guard — la clave ahora incluye la duración (0031): misma
// (idea, tamaño, plataforma, DURACIÓN, versión) choca.
let dupBlocked = false;
try {
  await db.exec(`
    insert into produccion.assets
      (idea_id, brief_id, naming_kind, naming_base, tamano_code, plataforma_code, duracion_code, idea_code, mes_code, version)
    values ('00000000-0000-0000-0000-0000000000d1','00000000-0000-0000-0000-0000000000b1',
            'real','RECOMMENDRUMORS','9:16','FB','25s','A1','MAR26',2);`);
} catch {
  dupBlocked = true;
}
ok("duplicate render (idea+size+platform+duración+version) blocked", dupBlocked);

// vocab code shape guard
let vocabBlocked = false;
try {
  await db.exec(`insert into produccion.vocab_terms (set, code, label_es) values ('tamano','9:16','9:16')`);
} catch {
  vocabBlocked = true;
}
ok("vocab code with ':' rejected (must be [A-Z0-9]+)", vocabBlocked);

// ── read-time trigger on planos ──
console.log("\n▶ planos read-time + workflow RPCs");
await db.exec(`
  insert into produccion.planos (idea_id, orden, dialogo)
  values ('00000000-0000-0000-0000-0000000000d1', 1,
          'Te ofrecemos un crédito de hasta cuarenta y cinco mil pesos en minutos');
`); // 13 palabras habladas × 3/10 = 3.9 → ceil 4 (200 pal/min)
eq(
  "read-time from dialogo (13 words → 4s)",
  Number(await scalar(`select read_time_s from produccion.planos limit 1`)),
  4,
);

// Simulate a signed-in user by setting the JWT 'sub' claim.
const asUser = async (uuid) =>
  db.exec(`select set_config('request.jwt.claims', '{"sub":"${uuid}"}', false);`);
const LEAD = "00000000-0000-0000-0000-00000000ea01";
const CREA = "00000000-0000-0000-0000-00000000ea02";
await db.exec(`
  insert into produccion.profiles (id, email, full_name, role) values
   ('${LEAD}','lead@runna.mx','Lead',   'lead'),
   ('${CREA}','crea@runna.mx','Creativo','creative');
  -- La matriz base ya la siembra la migración 0012 (antes sólo vivía en
  -- seed.sql, que nunca se aplicaba a producción).
  insert into produccion.size_platform_validity (media,tamano,plataforma) values
   ('video','9:16','FB'),('video','9:16','TT'),('video','1:1','GG'),('video','4:5','FB')
  on conflict do nothing;
  insert into produccion.idea_assignments (idea_id, profile_id, role)
   values ('00000000-0000-0000-0000-0000000000d1','${CREA}','creativo');
  -- El lead de prueba es un perfil "pelón" (sin track_member); en prod TODO lead ES
  -- track_member de su track. Para las pruebas generales de notificación lo dejamos
  -- notify_scope='all' (ve todo) — el scope por-track de 0050 se prueba aparte, abajo,
  -- con leads ligados a un track real.
  update produccion.profiles set notify_scope='all' where id='${LEAD}';
`);

// clear the manual filename-test asset so the workflow section starts clean
await db.exec(`delete from produccion.assets;`);

// generate_assets as lead: 9:16 × [FB,TT] valid, 4:5×TT invalid (matrix)
await asUser(LEAD);
// jsonb comes back already parsed as a JS object.
const gen = await scalar(
  `select produccion.rpc_generate_assets('00000000-0000-0000-0000-0000000000d1',
    array['9:16','4:5'], array['FB','TT'], '25s')`,
);
eq("generate_assets created valid combos", gen.created, 3); // 9:16FB,9:16TT,4:5FB
eq("generate_assets skipped invalid (4:5×TT)", gen.skipped_invalid, 1);

// generate_assets denied for creative
await asUser(CREA);
let genDenied = false;
try {
  await scalar(
    `select produccion.rpc_generate_assets('00000000-0000-0000-0000-0000000000d1', array['9:16'], array['FB'])`,
  );
} catch {
  genDenied = true;
}
ok("generate_assets denied for creative", genDenied);

// transition guard: creative can todo→in_progress, cannot →completed
const anAsset = await scalar(
  `select id from produccion.assets where idea_code='A1' and tamano_code='9:16' and plataforma_code='FB' limit 1`,
);
await db.exec(`update produccion.assets set status='in_progress' where id='${anAsset}'`);
eq(
  "todo→in_progress allowed",
  await scalar(`select status from produccion.assets where id='${anAsset}'`),
  "in_progress",
);
let illegalBlocked = false;
try {
  // in_progress→completed is not in the map, and creative is not lead
  await db.exec(`update produccion.assets set status='completed' where id='${anAsset}'`);
} catch {
  illegalBlocked = true;
}
ok("illegal transition blocked for non-lead", illegalBlocked);

// status_events logged
eq(
  "status_events logged the move",
  Number(await scalar(`select count(*) from produccion.status_events where asset_id='${anAsset}'`)),
  1,
);

// submit_version: creative (assigned) bumps to V2, status→under_review
await asUser(CREA);
const newV = Number(
  await scalar(`select produccion.rpc_submit_version('${anAsset}','path/v2.mp4','listo')`),
);
eq("submit_version → V2", newV, 2);
eq(
  "submit_version set status under_review",
  await scalar(`select status from produccion.assets where id='${anAsset}'`),
  "under_review",
);
eq(
  "asset_versions row created",
  Number(await scalar(`select count(*) from produccion.asset_versions where asset_id='${anAsset}'`)),
  1,
);

// request_correction: lead only
await asUser(LEAD);
await scalar(`select produccion.rpc_request_correction('${anAsset}','Ajustar el hook', '{}')`);
eq(
  "request_correction → in_corrections",
  await scalar(`select status from produccion.assets where id='${anAsset}'`),
  "in_corrections",
);
eq(
  "correction comment created",
  Number(
    await scalar(
      `select count(*) from produccion.comments where asset_id='${anAsset}' and kind='correction_request'`,
    ),
  ),
  1,
);

// ── Candado RLS 0056: la llave PÚBLICA no toca `produccion` ──
// Corre ANTES del bloque de abajo (que re-concede a `authenticated` a propósito para
// probar las políticas). Esto vigila el ESTADO POST-MIGRACIONES: si una migración futura
// vuelve a conceder el esquema a anon/authenticated, el candado se abriría en silencio y
// la anon key (pública, va en el bundle del navegador) podría volver a pegarle a la API
// REST saltándose los gates del código. Aquí truena en CI en vez de en producción.
console.log("\n▶ Candado RLS 0056 (anon/authenticated fuera de produccion)");
{
  const priv = async (sql) => Number((await db.query(sql)).rows[0].n);

  for (const rol of ["anon", "authenticated"]) {
    ok(
      `${rol} NO tiene usage sobre el esquema produccion`,
      !(await db.query(`select has_schema_privilege('${rol}','produccion','usage') as n`)).rows[0].n,
    );
    eq(
      `${rol} no conserva privilegios en ninguna tabla de produccion`,
      await priv(`select count(*)::int as n from pg_class c
                    join pg_namespace ns on ns.oid = c.relnamespace
                   where ns.nspname='produccion' and c.relkind in ('r','v')
                     and c.relacl::text like '%${rol}=%'`),
      0,
    );
    // Las RUTINAS también: 0056 se las quitó y una migración que copia un `grant ... to
    // anon, authenticated` viejo (como 0030) se las devolvería sin que nada lo note. Es
    // el segundo candado por si algún día vuelve el `usage` del esquema. (reap 0081)
    eq(
      `${rol} no puede ejecutar ninguna rutina de produccion`,
      await priv(`select count(*)::int as n from pg_proc p
                    join pg_namespace ns on ns.oid = p.pronamespace
                   where ns.nspname='produccion' and has_function_privilege('${rol}', p.oid, 'execute')`),
      0,
    );
  }

  // El otro lado de la moneda: si esto se rompiera, la APP dejaría de funcionar.
  ok(
    "service_role conserva usage sobre produccion",
    (await db.query(`select has_schema_privilege('service_role','produccion','usage') as n`)).rows[0].n,
  );
  eq(
    "toda tabla de produccion tiene RLS habilitada",
    await priv(`select count(*)::int as n from pg_class c
                  join pg_namespace ns on ns.oid = c.relnamespace
                 where ns.nspname='produccion' and c.relkind='r' and not c.relrowsecurity`),
    0,
  );
}

// 0084: un usuario con sesión NO reclama la cola de correos (0088: tampoco lee el gasto de Gemini).
// Va aquí: el bloque de abajo le re-concede todas las rutinas a `authenticated` a propósito.
console.log("\n▶ 0084 — candado de la cola de correos (authenticated)");
for (const fn of ["produccion.cuentas_lleva_idea(uuid,uuid)", "produccion.avisar_paquete_listo()", "produccion.rpc_client_add_change(uuid,text,uuid,text,text,text,text,int,int,uuid)", "produccion.rpc_client_submit_changes(uuid,uuid)", "produccion.rpc_reclamar_emails(int)", "produccion.rpc_reservar_envio(text,uuid[])", "produccion.prisma_gemini_resumen()", "produccion.prisma_actividad_eventos(date,date)", "produccion.prisma_actividad_personas(date,date)", "produccion.prisma_actividad_proyectos(date,date)", "produccion.prisma_actividad_linea(date,date,int)", "produccion.rpc_plano_mover(uuid,int)", "produccion.rpc_plano_insertar_debajo(uuid)", "produccion._planos_renumerar(uuid)", "produccion.rpc_reclamar_slack(int)", "produccion.rpc_set_asignados_produccion(uuid,uuid,uuid[],uuid)", "produccion.rpc_avisar_cambio_guion(uuid,uuid,text)", "produccion._rellenar_cliente_didi()", "produccion._sincronizar_equipo_didi(uuid)", "produccion._rellenar_didi_0110()", "produccion.rpc_crear_brief(jsonb)", "produccion._rellenar_didi_0111()", "produccion.rpc_ordenar_vocab(uuid,produccion.vocab_set,uuid[])", "produccion.rpc_ordenar_divisiones(uuid,uuid[])", "produccion.rpc_guardar_tabla(uuid,uuid,jsonb,text[])", "produccion.terminos_en_uso(uuid)", "produccion.rpc_borrar_termino(uuid,uuid)", "produccion.rpc_revisor_paquete(uuid,uuid,uuid,uuid)", "produccion.ideas_revisor_de_paquete()", "produccion.rpc_guardar_fechas_clave(uuid,uuid[],jsonb,uuid,boolean)", "produccion._hub_de_paquete(uuid)", "produccion.ideas_hub_de_paquete()", "produccion.rpc_set_asignados_diseno(uuid,uuid,uuid[],uuid)", "produccion.rpc_editar_detalles(uuid,jsonb,jsonb)", "produccion.rpc_task_pre_approve(uuid,uuid,uuid,text)", "produccion.avisar_cliente_paquete()"]) {
  ok(`authenticated NO puede ejecutar ${fn}`,
     !(await scalar(`select has_function_privilege('authenticated', $1, 'execute')`, [fn])));
}
// 0098: los tokens de Slack (cifrados), las ligas de instalación y los interruptores sólo los
// toca el servidor: ni anon ni alguien con sesión los lee ni los escribe.
// 0103: el Pool de Talentos (teléfonos, fechas de nacimiento) igual: sólo el servidor.
// 0104: quién lleva cada tarjeta en Producción, igual. 0105: los planes de rodaje y sus locaciones.
// 0109: divisiones, ajustes, equipo y tamaños de cada cliente.
// 0121: la conexión con Frame.io (login cifrado, secretos de webhooks), sus archivos y su bitácora.
// 0125: los ejemplos de lectura con los que HÜE aprende el ritmo de cada cliente.
for (const t of ["produccion.slack_conexiones", "produccion.slack_instalaciones", "produccion.notif_canales", "produccion.talentos", "produccion.asignaciones_produccion", "produccion.locaciones", "produccion.planes_rodaje", "produccion.divisiones", "produccion.cliente_ajustes", "produccion.cliente_equipo", "produccion.cliente_tamanos", "produccion.fechas_clave", "produccion.frameio_conexiones", "produccion.frameio_estados", "produccion.frameio_webhooks", "produccion.frameio_archivos", "produccion.frameio_eventos", "produccion.frameio_pendientes", "produccion.lectura_ajustes"]) {
  for (const rol of ["anon", "authenticated"]) {
    ok(`${rol} NO puede leer ${t}`, !(await scalar(`select has_table_privilege($1, $2, 'select')`, [rol, t])));
    ok(`${rol} NO puede escribir ${t}`, !(await scalar(`select has_table_privilege($1, $2, 'update')`, [rol, t])));
  }
}

// ── RLS enforcement (run queries as the authenticated role) ──
console.log("\n▶ RLS enforcement");
await db.exec(`create role authenticated;`).catch(() => {});
// Simulación del mundo PRE-0056 (rol authenticated con acceso): el candado real se
// prueba aparte ("Candado RLS 0056" + "Avisos 0061"). Desde 0061 las rutinas ya no son
// ejecutables por PUBLIC, así que la simulación también tiene que conceder EXECUTE.
await db.exec(`grant usage on schema produccion to authenticated;
  grant all on all tables in schema produccion to authenticated;
  grant execute on all routines in schema produccion to authenticated;`);

const asRole = async (uuid) => {
  // session-level (false) so the claim survives across PGlite statement boundaries
  await db.exec(`select set_config('request.jwt.claims','{"sub":"${uuid}"}', false);`);
  await db.exec(`set role authenticated;`);
};
const resetRole = async () => db.exec(`reset role;`);

// creative cannot force an asset to 'completed' (not lead, illegal transition)
await asRole(CREA);
let rlsCreativeBlocked = false;
try {
  await db.query(`update produccion.assets set status='completed' where id=$1`, [anAsset]);
} catch {
  rlsCreativeBlocked = true;
}
ok("creative cannot complete an asset", rlsCreativeBlocked);
await resetRole();

// lead CAN move backward (override) — currently in_corrections → in_progress is allowed anyway;
// test a true backward override: in_corrections → todo (not in map, lead allowed)
await asRole(LEAD);
let leadOverride = true;
try {
  await db.query(`update produccion.assets set status='todo' where id=$1`, [anAsset]);
} catch {
  leadOverride = false;
}
ok("lead can override to a non-mapped status", leadOverride);
await resetRole();

// ── Assignment model (0008) ──
// The sheet's "Asignación" is MULTI-PERSON and carries no role ("Galie, Mony").
console.log("\n▶ Asignación — personas en una tarea");

const anIdea = await scalar(`select id from produccion.ideas limit 1`);
const galie = await scalar(`select id from produccion.track_members where track='real' and name='Galie'`);
const mony = await scalar(`select id from produccion.track_members where track='real' and name='Mony'`);
const viri = await scalar(`select id from produccion.track_members where track='normal' and name='Viri'`);

await db.query(
  `insert into produccion.idea_assignments (idea_id, member_id) values ($1,$2),($1,$3)`,
  [anIdea, galie, mony],
);
eq(
  "dos personas en la misma tarea (el unique(idea_id,role) viejo lo bloqueaba)",
  Number(
    await scalar(`select count(*) from produccion.idea_assignments where idea_id=$1 and member_id is not null`, [
      anIdea,
    ]),
  ),
  2,
);

// Sin profile_id: las 14 personas no tienen cuenta todavía.
eq(
  "asignación por member_id no necesita profile_id (nadie tiene cuenta aún)",
  Number(
    await scalar(
      `select count(*) from produccion.idea_assignments where idea_id=$1 and member_id is not null and profile_id is null`,
      [anIdea],
    ),
  ),
  2,
);

let dupMemberBlocked = false;
try {
  await db.query(`insert into produccion.idea_assignments (idea_id, member_id) values ($1,$2)`, [anIdea, galie]);
} catch {
  dupMemberBlocked = true;
}
ok("la misma persona dos veces en una tarea se rechaza", dupMemberBlocked);

let emptyBlocked = false;
try {
  await db.query(`insert into produccion.idea_assignments (idea_id) values ($1)`, [anIdea]);
} catch {
  emptyBlocked = true;
}
ok("asignación sin persona se rechaza (check has_person)", emptyBlocked);

// "Clau J" (real) y "Clau T" (normal) no se deben cruzar entre tracks.
eq(
  "el pool está separado por track (10 real / 4 normal)",
  `${await scalar(`select count(*) from produccion.track_members where track='real'`)}/${await scalar(
    `select count(*) from produccion.track_members where track='normal'`,
  )}`,
  "10/4",
);

// El match del backfill es insensible a acentos, mayúsculas y espacios.
eq(
  "match real del backfill: ' Galie ' del sheet → Galie del pool",
  await scalar(
    `select tm.name from produccion.track_members tm
      where tm.track = 'real'
        and lower(translate(tm.name,'áéíóúÁÉÍÓÚñÑ','aeiouAEIOUnN'))
          = lower(translate(btrim(' galie '),'áéíóúÁÉÍÓÚñÑ','aeiouAEIOUnN'))`,
  ),
  "Galie",
);
eq(
  "'Galie, Mony' del sheet se parte en 2 personas",
  Number(
    await scalar(
      `select count(*) from unnest(string_to_array('Galie, Mony', ',')) nombre
        join produccion.track_members tm
          on tm.track='real'
         and lower(translate(tm.name,'áéíóúÁÉÍÓÚñÑ','aeiouAEIOUnN'))
           = lower(translate(btrim(nombre),'áéíóúÁÉÍÓÚñÑ','aeiouAEIOUnN'))`,
    ),
  ),
  2,
);
ok(
  "'Viri' (normal) no hace match dentro del track real",
  Number(
    await scalar(
      `select count(*) from produccion.track_members where track='real' and name='Viri'`,
    ),
  ) === 0 && viri !== null,
);

// La vista del tablero trae personas y conteo de archivos pegados a la tarea.
const boardRow = (
  await q(`select file_count, jsonb_array_length(members) as n from produccion.board_tasks where id=$1`, [anIdea])
)[0];
eq("board_tasks lista las 2 personas", Number(boardRow.n), 2);
ok("board_tasks trae el conteo de archivos", Number(boardRow.file_count) >= 0);
eq(
  "board_tasks devuelve una fila por TAREA, no por archivo",
  Number(await scalar(`select count(*) from produccion.board_tasks`)),
  Number(await scalar(`select count(*) from produccion.ideas`)),
);

// ── Override de lead + historial de la TAREA (0009) ──
console.log("\n▶ Override de lead — auditado, no una puerta abierta");

const ovIdea = await scalar(`select id from produccion.ideas limit 1`);
await db.query(`update produccion.ideas set status='todo' where id=$1`, [ovIdea]);
await db.query(`delete from produccion.status_events where idea_id=$1`, [ovIdea]);

// El camino normal sigue funcionando y NO cuenta como override.
eq(
  "rpc_move_task hace la transición legal todo→in_progress",
  await scalar(`select produccion.rpc_move_task($1,'in_progress')`, [ovIdea]),
  "in_progress",
);
eq(
  "el movimiento legal queda registrado",
  Number(await scalar(`select count(*) from produccion.status_events where idea_id=$1`, [ovIdea])),
  1,
);
eq(
  "un movimiento legal NO se marca como override",
  await scalar(`select override from produccion.status_events where idea_id=$1`, [ovIdea]),
  false,
);

// Sin pedir override, un salto ilegal se rechaza igual que antes.
let ilegalBlocked = false;
try {
  await db.query(`select produccion.rpc_move_task($1,'todo')`, [ovIdea]);
} catch {
  ilegalBlocked = true;
}
ok("sin p_as_lead, revertir sigue bloqueado", ilegalBlocked);

// Pedirlo sin tener derecho tampoco basta: un creativo no puede revertir.
await asUser(CREA);
let creaBlocked = false;
try {
  await db.query(`select produccion.rpc_move_task($1,'todo',true,$2)`, [ovIdea, CREA]);
} catch {
  creaBlocked = true;
}
ok("un creativo NO puede revertir aunque pida override", creaBlocked);

// Claims vacías no deben reventar nada (current_profile_id endurecido en 0009).
await db.exec(`select set_config('request.jwt.claims','', false);`);
eq(
  "claims vacías → current_profile_id() devuelve null, no revienta",
  await scalar(`select produccion.current_profile_id() is null`),
  true,
);

// Un lead sí, y queda marcado como override con su motivo.
eq(
  "un lead revierte in_progress→todo",
  await scalar(`select produccion.rpc_move_task($1,'todo',true,$2,'me equivoqué de tarjeta')`, [
    ovIdea,
    LEAD,
  ]),
  "todo",
);
const ovRow = (
  await q(
    `select override, reason, actor_id, from_status, to_status from produccion.status_events
      where idea_id=$1 order by created_at desc limit 1`,
    [ovIdea],
  )
)[0];
ok("la reversión queda marcada como override", ovRow.override === true);
eq("guarda el motivo", ovRow.reason, "me equivoqué de tarjeta");
eq("guarda quién lo hizo", ovRow.actor_id, LEAD);
eq("guarda de dónde a dónde", `${ovRow.from_status}→${ovRow.to_status}`, "in_progress→todo");

// El permiso NO se queda encendido: el siguiente salto ilegal vuelve a fallar.
let despuesBlocked = false;
try {
  await db.query(`select produccion.rpc_move_task($1,'completed')`, [ovIdea]);
} catch {
  despuesBlocked = true;
}
ok("el override no queda encendido para el resto de la transacción", despuesBlocked);

// Un UPDATE directo también se registra — el registro no es opcional.
await db.query(`update produccion.ideas set status='in_progress' where id=$1`, [ovIdea]);
eq(
  "un UPDATE directo también deja historial",
  Number(await scalar(`select count(*) from produccion.status_events where idea_id=$1`, [ovIdea])),
  3,
);


// ── Flujo por botones + notificaciones (0010) ──
console.log("\n▶ Flujo por botones — verbos, avisos y quién se entera");

const flIdea = await scalar(`select id from produccion.ideas limit 1`);
// Volver a 'todo' es una reversión: se pasa por la puerta de lead, como lo
// haría una persona. Un UPDATE directo choca con el guard — y está bien.
await db.query(`select produccion.rpc_move_task($1,'todo',true,$2,'reset de prueba')`, [flIdea, LEAD]);
await db.query(`delete from produccion.notifications where entity_id=$1`, [flIdea]);
// dos personas trabajando la tarea
await db.query(
  `insert into produccion.idea_assignments (idea_id, member_id)
   select $1, id from produccion.track_members where track='real' and name in ('Galie','Mony')
   on conflict do nothing`, [flIdea]);
const mGalie = await scalar(`select id from produccion.track_members where track='real' and name='Galie'`);

const notifs = async () => (await q(
  `select n.type, n.title, tm.name as para, n.body
     from produccion.notifications n
     left join produccion.track_members tm on tm.id = n.recipient_member_id
    where n.entity_id=$1 order by n.created_at`, [flIdea]));

// Empezar: nadie tiene por qué enterarse.
eq("rpc_task_start → in_progress", await scalar(`select produccion.rpc_task_start($1,$2)`, [flIdea, mGalie]), "in_progress");
eq("empezar no notifica a nadie", (await notifs()).length, 0);

// Mandar a revisión: se entera el lead.
eq("rpc_task_submit_review → under_review",
   await scalar(`select produccion.rpc_task_submit_review($1,$2)`, [flIdea, mGalie]), "under_review");
const nRev = await notifs();
eq("mandar a revisión avisa al lead", nRev.length, 1);
eq("y el aviso dice de qué tarea", nRev[0].type, "task_submitted");

eq("se registró la entrega in_app",
  await scalar(`select channel::text from produccion.notification_deliveries d
                 join produccion.notifications n on n.id=d.notification_id
                where n.entity_id=$1 limit 1`, [flIdea]),
  "in_app");
eq("y como enviada (no pendiente)",
  await scalar(`select status from produccion.notification_deliveries d
                 join produccion.notifications n on n.id=d.notification_id
                where n.entity_id=$1 limit 1`, [flIdea]),
  "sent");

// Pedir cambios: se enteran los que trabajan la tarea, menos quien lo pidió.
let sinTexto = false;
try { await db.query(`select produccion.rpc_task_request_changes($1,'')`, [flIdea]); } catch { sinTexto = true; }
ok("pedir cambios sin decir cuáles se rechaza", sinTexto);

await db.query(`delete from produccion.notifications where entity_id=$1`, [flIdea]);
eq("rpc_task_request_changes → in_corrections",
   await scalar(`select produccion.rpc_task_request_changes($1,$2,$3)`,
                [flIdea, "Cambia el hook de los primeros 3 segundos", mGalie]), "in_corrections");
const nCorr = await notifs();
eq("avisa a los asignados", nCorr.length, 1);
eq("pero NO a quien pidió los cambios", nCorr.map(n => n.para).join(), "Mony");
eq("y el aviso lleva el texto de qué corregir", nCorr[0].body, "Cambia el hook de los primeros 3 segundos");
eq("los cambios quedan como comentario",
   await scalar(`select body from produccion.comments where idea_id=$1 and kind='correction_request'`, [flIdea]),
   "Cambia el hook de los primeros 3 segundos");

// El historial guarda a la persona del pool, no sólo al perfil admin.
eq("el historial guarda quién del equipo lo movió",
   await scalar(`select tm.name from produccion.status_events se
                  join produccion.track_members tm on tm.id = se.actor_member_id
                 where se.idea_id=$1 order by se.created_at desc limit 1`, [flIdea]),
   "Galie");

// Un UPDATE directo también notifica: el trigger no se puede evadir.
await db.query(`delete from produccion.notifications where entity_id=$1`, [flIdea]);
await db.query(`update produccion.ideas set status='in_progress' where id=$1`, [flIdea]);
await db.query(`update produccion.ideas set status='under_review' where id=$1`, [flIdea]);
ok("un UPDATE directo también avisa (el trigger no se evade)", (await notifs()).length > 0);
// 0127: Aprobar sólo sale de Pre-aprobados; se pre-aprueba antes de romper el canal.
await db.query(`select produccion.rpc_task_pre_approve($1,$2)`, [flIdea, mGalie]);

// Un fallo notificando NO puede tumbar el movimiento de la tarea.
await db.exec(`
  create or replace function produccion.active_notify_channels()
  returns produccion.notify_channel[] language plpgsql immutable as $$
  begin
    raise exception 'canal roto a propósito';
  end $$;`);
let movioIgual = false;
try {
  await db.query(`select produccion.rpc_task_approve($1,$2)`, [flIdea, mGalie]);
  movioIgual = (await scalar(`select status from produccion.ideas where id=$1`, [flIdea])) === "completed";
} catch { movioIgual = false; }
ok("si la notificación revienta, la tarea se mueve igual", movioIgual);
ok("y el fallo queda registrado, no invisible",
   Number(await scalar(`select count(*) from produccion.activity_log where verb='notify_failed'`)) > 0);
await db.exec(`
  create or replace function produccion.active_notify_channels()
  returns produccion.notify_channel[] language sql immutable as $$
    select array['in_app','email','slack']::produccion.notify_channel[];  -- restaurar al valor de la 0096
  $$;`);

// ── Correcciones localizadas (0028) ──
console.log("\n▶ Correcciones localizadas");
// reset: flIdea a revisión, sin comentarios ni avisos previos. Viene 'completed'
// del test de aprobar; completed→under_review es ilegal, así que se baja con el
// override de lead (mismo mecanismo que usan los otros setups del harness).
await db.query(`delete from produccion.comments where idea_id=$1`, [flIdea]);
await db.query(`delete from produccion.notifications where entity_id=$1`, [flIdea]);
await db.exec(`select set_config('produccion.lead_override','on',false)`);
await db.query(`update produccion.ideas set status='under_review' where id=$1`, [flIdea]);
await db.exec(`select set_config('produccion.lead_override','',false)`);
const flPlano = await scalar(
  `insert into produccion.planos (idea_id, orden, accion) values ($1, 1, 'x')
     on conflict (idea_id, orden) do update set accion=excluded.accion returning id`, [flIdea]);

// fijar una corrección a un campo concreto — no mueve el estado
const c1 = await scalar(
  `select produccion.rpc_add_correction($1,'planos',$2,'accion','Plano 1 · Acción','Que sonría',$3,null)`,
  [flIdea, flPlano, mGalie]);
eq("add_correction fija al campo (target_campo)",
   await scalar(`select target_campo from produccion.comments where id=$1`, [c1]), "accion");
eq("y guarda la etiqueta humana del destino",
   await scalar(`select target_label from produccion.comments where id=$1`, [c1]), "Plano 1 · Acción");
eq("arranca en ronda 1", Number(await scalar(`select ronda from produccion.comments where id=$1`, [c1])), 1);
eq("y NO mueve el estado (sigue en revisión)",
   await scalar(`select status::text from produccion.ideas where id=$1`, [flIdea]), "under_review");

// 0034: la categoría del cambio (tipo de la rúbrica) se guarda; sin ella queda null
const cCat = await scalar(
  `select produccion.rpc_add_correction(p_idea_id=>$1, p_target_tabla=>'planos', p_target_fila=>$2,
     p_target_campo=>'accion', p_target_label=>'Plano 1 · Acción', p_body=>'Falta acento',
     p_actor_member=>$3, p_categoria=>'ortografia')`,
  [flIdea, flPlano, mGalie]);
eq("0034 · guarda la categoría del cambio",
   await scalar(`select categoria from produccion.comments where id=$1`, [cCat]), "ortografia");
eq("0034 · sin categoría queda null (cambio de campo entero / legacy)",
   await scalar(`select categoria from produccion.comments where id=$1`, [c1]), null);

// segunda corrección abierta → misma ronda
const c2 = await scalar(
  `select produccion.rpc_add_correction($1,'planos',$2,'copy_in','Plano 1 · Copy in','Sube el copy',$3,null)`,
  [flIdea, flPlano, mGalie]);
eq("otra corrección con la ronda abierta = misma ronda",
   Number(await scalar(`select ronda from produccion.comments where id=$1`, [c2])), 1);

// resueltas todas → la siguiente empieza ronda 2
await db.query(`update produccion.comments set resolved_at=now() where idea_id=$1 and kind='correction_request'`, [flIdea]);
const c3 = await scalar(
  `select produccion.rpc_add_correction($1,'planos',$2,'dialogo','Plano 1 · Diálogo','Otro tono',$3,null)`,
  [flIdea, flPlano, mGalie]);
eq("con la ronda anterior cerrada, la nueva es ronda 2",
   Number(await scalar(`select ronda from produccion.comments where id=$1`, [c3])), 2);

// mandar a correcciones: exige pendientes, mueve a in_corrections, avisa
await db.query(`delete from produccion.notifications where entity_id=$1`, [flIdea]);
eq("send_corrections → in_corrections",
   await scalar(`select produccion.rpc_task_send_corrections($1,$2)::text`, [flIdea, mGalie]), "in_corrections");
ok("y avisa a los asignados", (await notifs()).length > 0);

// sin correcciones pendientes, se rechaza
await db.query(`update produccion.comments set resolved_at=now() where idea_id=$1`, [flIdea]);
await db.query(`update produccion.ideas set status='under_review' where id=$1`, [flIdea]);
let sinPend = false;
try { await db.query(`select produccion.rpc_task_send_corrections($1,$2)`, [flIdea, mGalie]); } catch { sinPend = true; }
ok("mandar sin correcciones pendientes se rechaza", sinPend);

// devolver a revisión: in_corrections → under_review (transición nueva) + avisa al lead
await db.query(`update produccion.ideas set status='in_corrections' where id=$1`, [flIdea]);
await db.query(`delete from produccion.notifications where entity_id=$1`, [flIdea]);
eq("return_review → under_review (transición nueva)",
   await scalar(`select produccion.rpc_task_return_review($1,$2)::text`, [flIdea, mGalie]), "under_review");
ok("devolver avisa (al lead)", (await notifs()).length > 0);

// dos lados: atendido (especialista) → confirmado (revisor)
const c4 = await scalar(
  `select produccion.rpc_add_correction($1,'planos',$2,'accion','Plano 1 · Acción','y',$3,null)`,
  [flIdea, flPlano, mGalie]);
await db.query(`update produccion.comments set atendido_at=now(), atendido_by=$2 where id=$1`, [c4, mGalie]);
eq("marcado atendido por el especialista (amber)",
   await scalar(`select case when atendido_at is not null and resolved_at is null then 'done' end from produccion.comments where id=$1`, [c4]), "done");
await db.query(`update produccion.comments set resolved_at=now(), resolved_member_id=$2 where id=$1`, [c4, mGalie]);
eq("confirmado por el revisor (green)",
   await scalar(`select case when resolved_at is not null then 'closed' end from produccion.comments where id=$1`, [c4]), "closed");

// regresión (reap #1): una corrección SIN ronda (camino legacy del tablero) no
// debe contaminar el cálculo — la ronda nueva nunca puede ser NULL.
await db.exec(`select set_config('produccion.lead_override','on',false)`);
await db.query(`update produccion.ideas set status='under_review' where id=$1`, [flIdea]);
await db.exec(`select set_config('produccion.lead_override','',false)`);
await db.query(`update produccion.comments set resolved_at=now() where idea_id=$1 and kind='correction_request'`, [flIdea]);
await db.query(`insert into produccion.comments (idea_id, body, kind) values ($1,'cambio legacy sin ronda','correction_request')`, [flIdea]);
const cN = await scalar(
  `select produccion.rpc_add_correction($1,'planos',$2,'copy_in','Plano 1 · Copy in','x',$3,null)`,
  [flIdea, flPlano, mGalie]);
ok("con una corrección sin ronda presente, la nueva NO es NULL",
   (await scalar(`select ronda from produccion.comments where id=$1`, [cN])) != null);

// regresión (reap #1): el botón legacy (rpc_task_request_changes) ahora estampa ronda
await db.exec(`select set_config('produccion.lead_override','on',false)`);
await db.query(`update produccion.ideas set status='under_review' where id=$1`, [flIdea]);
await db.exec(`select set_config('produccion.lead_override','',false)`);
await scalar(`select produccion.rpc_task_request_changes($1,$2,$3)`, [flIdea, "cambio via boton legacy", mGalie]);
ok("request_changes (legacy) ahora estampa una ronda",
   (await scalar(`select ronda from produccion.comments where idea_id=$1 and body='cambio via boton legacy'`, [flIdea])) != null);

// regresión (reap #2): aprobar CIERRA la ronda — no quedan correcciones sin resolver
await db.exec(`select set_config('produccion.lead_override','on',false)`);
await db.query(`update produccion.ideas set status='under_review' where id=$1`, [flIdea]);
await db.exec(`select set_config('produccion.lead_override','',false)`);
ok("antes de aprobar sí quedan correcciones sin resolver",
   Number(await scalar(`select count(*) from produccion.comments where idea_id=$1 and kind='correction_request' and resolved_at is null`, [flIdea])) > 0);
// 0127: la revisión del lead la cierra «Pre-aprobar»; «Aprobar» viene después.
await scalar(`select produccion.rpc_task_pre_approve($1,$2,$3,$4)`, [flIdea, mGalie, null, null]);
eq("pre-aprobar deja 0 correcciones sin resolver (la ronda queda cerrada)",
   Number(await scalar(`select count(*) from produccion.comments where idea_id=$1 and kind='correction_request' and resolved_at is null`, [flIdea])), 0);
await scalar(`select produccion.rpc_task_approve($1,$2,$3,$4)`, [flIdea, mGalie, null, null]);
eq("y aprobar después sigue con 0 correcciones sin resolver",
   Number(await scalar(`select count(*) from produccion.comments where idea_id=$1 and kind='correction_request' and resolved_at is null`, [flIdea])), 0);

// corrección anclada a una SELECCIÓN (0029): guarda quote + offsets
const cQuote = await scalar(
  `select produccion.rpc_add_correction($1,'planos',$2,'copy_in','Plano 1 · Copy in','sube a 8%',$3,null,'correction_request','6% de CASHBACK*',6,20)`,
  [flIdea, flPlano, mGalie]);
eq("selección: guarda el texto citado (ancla)",
   await scalar(`select target_quote from produccion.comments where id=$1`, [cQuote]), "6% de CASHBACK*");
eq("selección: guarda el offset inicial", Number(await scalar(`select target_start from produccion.comments where id=$1`, [cQuote])), 6);
eq("selección: guarda el offset final", Number(await scalar(`select target_end from produccion.comments where id=$1`, [cQuote])), 20);
const cWhole = await scalar(
  `select produccion.rpc_add_correction($1,'planos',$2,'accion','Plano 1 · Acción','cambia el hook',$3,null)`,
  [flIdea, flPlano, mGalie]);
ok("corrección de campo entero → quote null", (await scalar(`select target_quote from produccion.comments where id=$1`, [cWhole])) === null);

// descartar (borrado duro): el revisor borra una corrección que fijó porque
// cambió de opinión. Espeja el DELETE del server action (scope id+idea_id+kind).
// Se cura solo: correction_next_round mira "¿queda alguna sin resolver?" y el
// botón de acción mira el conteo vivo. cQuote + cWhole están abiertas en la ronda
// actual → fixture limpio de "dos abiertas, borro una".
const rondaViva = Number(await scalar(`select ronda from produccion.comments where id=$1`, [cQuote]));
const abiertasAntes = Number(await scalar(
  `select count(*) from produccion.comments where idea_id=$1 and kind='correction_request' and resolved_at is null`, [flIdea]));
await db.query(`delete from produccion.comments where id=$1 and idea_id=$2 and kind='correction_request'`, [cWhole, flIdea]);
eq("descartar borra la fila", Number(await scalar(`select count(*) from produccion.comments where id=$1`, [cWhole])), 0);
eq("descartar baja el conteo de abiertas en 1",
   Number(await scalar(`select count(*) from produccion.comments where idea_id=$1 and kind='correction_request' and resolved_at is null`, [flIdea])), abiertasAntes - 1);
eq("con otra abierta viva, la ronda NO se bumpea (misma ronda)",
   Number(await scalar(`select produccion.correction_next_round($1)`, [flIdea])), rondaViva);
// borrar la última abierta → 0 sin resolver: el botón revierte a Aprobar, no cuelga la tarea.
await db.query(`delete from produccion.comments where id=$1 and idea_id=$2 and kind='correction_request'`, [cQuote, flIdea]);
eq("borrar la última abierta deja 0 sin resolver (no cuelga la tarea)",
   Number(await scalar(`select count(*) from produccion.comments where idea_id=$1 and kind='correction_request' and resolved_at is null`, [flIdea])), 0);

// specialist_lead: es equipo (ve la plantilla) pero NO revisa
eq("'specialist_lead' existe en el enum app_role",
   await scalar(`select 'specialist_lead' = any(enum_range(null::produccion.app_role)::text[])`), true);
const anyP = (await q(`select id, role::text as role from produccion.profiles limit 1`))[0];
if (anyP) {
  await db.query(`update produccion.profiles set role='specialist_lead' where id=$1`, [anyP.id]);
  await db.exec(`select set_config('request.jwt.claims', json_build_object('sub','${anyP.id}')::text, false);`);
  eq("specialist_lead ve la plantilla (is_team)", await scalar(`select produccion.is_team()`), true);
  eq("pero specialist_lead NO revisa (is_lead false)", await scalar(`select produccion.is_lead()`), false);
  await db.exec(`select set_config('request.jwt.claims','', false);`);
  await db.query(`update produccion.profiles set role=$2 where id=$1`, [anyP.id, anyP.role]);
} else {
  ok("(sin profiles en el harness — is_team specialist_lead se verifica en vivo)", true);
}

// ── CONTRACT: missingRequired() TS === missing_required() SQL ──
console.log("\n▶ Obligatorios — contrato TS vs DB");
const TIPOS = ["RP Video", "Normal Video", "AIGC video", "GIF", "Images", "Copies", "Podcast"];
const CAMPOS = ["Asignación","Marca","# Entrega","Tipo de Asset","Concepto","Plataforma","Naming","# Idea","Tamaño","Duración"];
const LLENA = { "Asignación":"Flor","Marca":"Card","# Entrega":"1ra","Concepto":"c",
                "Plataforma":"FB","Naming":"N","# Idea":"A1","Tamaño":"9:16","Duración":"10s" };
let reqMismatch = 0, reqChecked = 0;
for (const tipo of TIPOS) {
  // fila completa, y luego una variante por cada campo vaciado
  for (const vaciar of [null, ...CAMPOS]) {
    const row = { ...LLENA, "Tipo de Asset": tipo };
    if (vaciar) row[vaciar] = "";
    const ts = missingRequired(row).join("|");
    const sql = (await scalar(`select produccion.missing_required($1::jsonb)`, [JSON.stringify(row)]) ?? []).join("|");
    reqChecked++;
    if (ts !== sql) {
      reqMismatch++;
      if (reqMismatch <= 3) console.error(`      ${tipo} sin "${vaciar}": ts=[${ts}] sql=[${sql}]`);
    }
  }
}
ok(`TS missingRequired() === SQL missing_required() en ${reqChecked} casos`, reqMismatch === 0);
// 0080: el sheet de oct-2026 ya no trae "# Entrega"; una fila sin ella se crea igual.
{
  const sinEntrega = { ...LLENA, "Tipo de Asset": "RP Video" };
  delete sinEntrega["# Entrega"];
  eq("sin # Entrega no falta nada (TS)", missingRequired(sinEntrega).join("|"), "");
  eq("sin # Entrega no falta nada (SQL)",
     ((await scalar(`select produccion.missing_required($1::jsonb)`, [JSON.stringify(sinEntrega)])) ?? []).join("|"), "");
}


// ── Plantilla de trabajo: reglas, estáticos, planos (0012) ──
console.log("\n▶ Plantilla de trabajo — reglas contextuales");

// El harness crea clients/marcas después de migrar, así que la biblioteca se
// siembra ahora — la función es idempotente a propósito.
await db.query(`select produccion.sembrar_biblioteca()`);

eq("se sembraron las 7 reglas",
   Number(await scalar(`select count(*) from produccion.reglas where activo`)), 7);
eq("las reglas de marca emparejan por slug, no por uuid",
   Number(await scalar(`select count(*) from produccion.reglas where scope='marca' and cond_marca_slug is not null`)), 2);

// Una tarea de VIDEO de 10-40s en FB (duracion ahora es text[]: una pastilla).
await db.query(
  `update produccion.ideas set tipo_asset='RP Video', plataformas='{FB,TT}', duracion='{10-40s}',
          marca_id=(select id from produccion.marcas where slug='card')
    where id='00000000-0000-0000-0000-0000000000d1'`);
const reglasDe = async (texto = null) =>
  (await q(`select codigo from produccion.reglas_para_tarea('00000000-0000-0000-0000-0000000000d1', $1) order by sort_order`, [texto]))
    .map((r) => r.codigo);

const rVideo = await reglasDe();
ok("video en FB trae safe zones", rVideo.includes("FB_SAFE_ZONES"));
ok("video NO trae las reglas de estático", !rVideo.some((c) => c.includes("STATIC")));
ok("40s dispara el mínimo de beneficios", rVideo.includes("DUR30_MIN5_BENEF"));
ok("Card pide timeframes", rVideo.includes("CARD_TIMEFRAMES"));
ok("y NO trae la de Préstamos", !rVideo.includes("PREST_SIN_TIMEFRAMES"));

// La regla que depende del TEXTO que se está escribiendo
ok("sin mencionar cashback, la regla del asterisco NO aparece",
   !(await reglasDe("Un guión cualquiera")).includes("CASHBACK_ASTERISCO"));
ok("al escribir CASHBACK, aparece",
   (await reglasDe("Hasta 6% de CASHBACK en tus compras")).includes("CASHBACK_ASTERISCO"));
ok("y también con MSI",
   (await reglasDe("12 MSI en comercios")).includes("CASHBACK_ASTERISCO"));

// EL CASO QUE IMPORTA: un estático multiplataforma recibe las DOS reglas
// contradictorias. El diseño tiene que enseñarlas agrupadas, no elegir una.
await db.query(
  `update produccion.ideas set tipo_asset='Images', plataformas='{FB,GG,TT}', duracion='{}'
    where id='00000000-0000-0000-0000-0000000000d1'`);
const rEstatico = await reglasDe();
ok("estático multiplataforma trae la de GG (sin CTA)", rEstatico.includes("GG_STATIC_SIN_CTA"));
ok("y también la de FB (con CTA) — contradictorias a propósito",
   rEstatico.includes("FB_STATIC_CON_CTA"));
ok("un estático sin duración NO dispara el mínimo de beneficios",
   !rEstatico.includes("DUR30_MIN5_BENEF"));

// Estáticos: la tabla y sus sub-campos
console.log("\n▶ Plantilla de trabajo — estáticos y planos");
await db.query(
  `insert into produccion.estaticos (idea_id, orden, copy_titulo, copy_cta)
   values ('00000000-0000-0000-0000-0000000000d1', 1, 'Hasta 6% de CASHBACK*', 'Pídela ya')`);
eq("estático guarda los sub-campos de COPY IN",
   await scalar(`select copy_titulo from produccion.estaticos limit 1`), "Hasta 6% de CASHBACK*");
let dupEst = false;
try {
  await db.query(`insert into produccion.estaticos (idea_id, orden) values ('00000000-0000-0000-0000-0000000000d1', 1)`);
} catch { dupEst = true; }
ok("dos estáticos con el mismo orden se rechazan", dupEst);

// planos: SFX y GFX ya son campos separados, como en el deck
await db.query(
  `insert into produccion.planos (idea_id, orden, sfx, gfx, dialogo, es_cierre)
   values ('00000000-0000-0000-0000-0000000000d1', 9, 'Música alegre', 'Emoji de confeti',
           'Hasta seis por ciento de cashback en todas tus compras diarias', false)`);
const pl = (await q(`select sfx, gfx, read_time_s from produccion.planos where orden=9`))[0];
eq("SFX y GFX son campos distintos", `${pl.sfx} | ${pl.gfx}`, "Música alegre | Emoji de confeti");
eq("el read-time se calcula solo (11 palabras habladas × 3/10 → 4s)", Number(pl.read_time_s), 4);
ok("existe la marca de Cortinilla de Cierre",
   (await scalar(`select count(*) from information_schema.columns
                   where table_schema='produccion' and table_name='planos' and column_name='es_cierre'`)) > 0);

// Lo que el seed nunca llevó a producción
console.log("\n▶ Lo que faltaba del seed");
ok("la matriz base de tamaño×plataforma ya está (17 combos base)",
   Number(await scalar(`select count(*) from produccion.size_platform_validity
                         where plataforma in ('GG','FB','TT') and tamano <> '2736 x 1260'`)) >= 17);
eq("1.91:1 ya está en el vocabulario",
   await scalar(`select label_es from produccion.vocab_terms where set='tamano' and code='1.91X1' limit 1`),
   "1.91:1");
ok("el set duracion dejó de estar vacío",
   Number(await scalar(`select count(*) from produccion.vocab_terms where set='duracion'`)) >= 4);
ok("la biblioteca de selling points tiene claims",
   Number(await scalar(`select count(*) from produccion.snippets where kind='selling_point'`)) >= 30);
// Idempotente: volver a llamarla no duplica nada.
await db.query(`select produccion.sembrar_biblioteca()`);
eq("sembrar_biblioteca() es idempotente",
   Number(await scalar(`select count(*) from produccion.snippets where kind='selling_point'`)),
   Number(await scalar(`select count(distinct body) from produccion.snippets where kind='selling_point'`)));
eq("el legal está scopeado a MARCA, no a cliente",
   await scalar(`select scope from produccion.snippets where kind='legal' limit 1`), "marca");

// is_assigned() veía sólo profile_id desde la 0008
eq("is_assigned() ahora ve las asignaciones por member_id",
   await scalar(`
     select produccion.is_assigned('00000000-0000-0000-0000-0000000000d1')
       from (select set_config('request.jwt.claims', json_build_object('sub', tm.profile_id)::text, true)
               from produccion.track_members tm limit 1) _`),
   false); // sin profile_id ligado todavía: false, pero YA NO revienta


// ── CONTRACT: readTimeS() TS === trigger de planos ──
console.log("\n▶ Read-time — contrato TS vs DB");
const DIALOGOS = [
  "", "   ", "Hola", "Hola mundo",
  "Hasta seis por ciento de cashback en todas tus compras diarias",
  "Uno  dos   tres", "Con\nsaltos\nde línea", "Acentuación en español mexicano",
  "a b c d e f g h i j k l m n o p q r s t",
  // No hablado: etiquetas de locutor "(...)" y negrita "**" (deben coincidir TS vs DB).
  "(Actriz 1) Hola mundo",
  "(Actriz 1) ¿Y sin historial crediticio? (Actriz 2) Así es, con **tasa del 4%**",
  "(Ambas) Pídelo ya en **DiDi Finanzas**.",
  "**sólo negrita sin locutor**",
  "(Ambos actores)",
  "(sólo una etiqueta larga sin nada hablado afuera)",
];
let rtMismatch = 0;
for (const d of DIALOGOS) {
  await db.query(`update produccion.planos set dialogo=$1 where orden=9`, [d]);
  const sql = Number(await scalar(`select read_time_s from produccion.planos where orden=9`));
  if (sql !== readTimeS(d)) {
    rtMismatch++;
    console.error(`      "${d.slice(0,30)}": db=${sql} ts=${readTimeS(d)}`);
  }
}
ok(`TS readTimeS() === trigger en ${DIALOGOS.length} diálogos`, rtMismatch === 0);

// ── CONTRACT: reglasQueAplican() TS === reglas_para_tarea() SQL ──
console.log("\n▶ Reglas — contrato TS vs DB");
const todasLasReglas = await q(`select codigo, titulo, mensaje, severidad, scope,
  cond_media, cond_tipo_group, cond_plataformas, cond_marca_slug,
  cond_duracion_min_s, cond_texto_contiene, sort_order from produccion.reglas where activo`);

// duracion ahora es text[]: cada escenario trae un arreglo de pastillas ([] = sin).
const ESCENARIOS = [
  { tipo: "RP Video",     plats: ["FB","TT"],      dur: ["10-40s"], marca: "card",      texto: "" },
  { tipo: "RP Video",     plats: ["GG"],           dur: ["15-30s"], marca: "prestamos", texto: "" },
  { tipo: "Images",       plats: ["FB","GG","TT"], dur: [],         marca: "card",      texto: "" },
  { tipo: "Images",       plats: ["GG"],           dur: [],         marca: "card",      texto: "6% de CASHBACK" },
  { tipo: "Normal Video", plats: ["TT"],           dur: ["50-60s"], marca: "card",      texto: "12 MSI" },
  // Dos pastillas: la regla mira la MÁS larga (10-15s ignora el mínimo, 30-40s lo dispara).
  { tipo: "Normal Video", plats: ["TT"],           dur: ["10-15s","30-40s"], marca: "card", texto: "" },
  { tipo: "Copies",       plats: ["GG"],           dur: [],         marca: "prestamos", texto: "" },
  { tipo: "Podcast",      plats: [],               dur: [],         marca: null,        texto: "" },
];
let regMismatch = 0;
for (const e of ESCENARIOS) {
  await db.query(
    `update produccion.ideas set tipo_asset=$1, plataformas=$2, duracion=$3,
            marca_id=(select id from produccion.marcas where slug=$4)
      where id='00000000-0000-0000-0000-0000000000d1'`,
    [e.tipo, e.plats, e.dur, e.marca]);
  const sql = (await q(
    `select codigo from produccion.reglas_para_tarea('00000000-0000-0000-0000-0000000000d1',$1) order by sort_order`,
    [e.texto])).map((r) => r.codigo).join("|");
  const ts = reglasQueAplican(todasLasReglas, {
    tipoAsset: e.tipo, plataformas: e.plats, duracion: e.dur,
    marcaSlug: e.marca, texto: e.texto,
  }).map((r) => r.codigo).join("|");
  if (sql !== ts) {
    regMismatch++;
    console.error(`      ${e.tipo}/${e.plats.join("+")}/${e.dur}: sql=[${sql}] ts=[${ts}]`);
  }
}
ok(`TS reglasQueAplican() === SQL reglas_para_tarea() en ${ESCENARIOS.length} escenarios`, regMismatch === 0);

// ── 0031: la Duración es un arreglo (pastillas); cada una es su propio archivo ──
// Ya NO hay trigger que copie una duración única a los assets: el fan-out lo hacen
// las rutas de creación (rpc_crear_brief / import) y, al editar, la acción de
// servidor guardarDuraciones (que reconcilia los assets, no probable desde aquí).
// Cada asset guarda SU duración; build_filename la mete en el nombre por-asset.
console.log("\n▶ Duración multi (0031) — arreglo + índice por duración");
await resetRole();

eq("ideas.duracion es un arreglo (text[])",
   await scalar(`select data_type from information_schema.columns
                  where table_schema='produccion' and table_name='ideas' and column_name='duracion'`),
   "ARRAY");
ok("el trigger propagar_duracion ya no existe",
   Number(await scalar(`select count(*)::int from pg_trigger where tgname='ideas_duracion_propaga'`)) === 0);

// El índice único ahora incluye la duración: dos videos del mismo tamaño×plataforma
// pero distinta duración conviven; repetir la misma choca.
await db.exec(`delete from produccion.assets where idea_id='00000000-0000-0000-0000-0000000000d1'`);
await db.exec(`insert into produccion.assets
    (idea_id, brief_id, naming_kind, naming_base, tamano_code, plataforma_code,
     duracion_code, genero_code, idea_code, mes_code)
  values ('00000000-0000-0000-0000-0000000000d1','00000000-0000-0000-0000-0000000000b1',
          'real','DURTEST','9:16','FB','15-30s','WOMAN','A1','AUG26'),
         ('00000000-0000-0000-0000-0000000000d1','00000000-0000-0000-0000-0000000000b1',
          'real','DURTEST','9:16','FB','40-50s','WOMAN','A1','AUG26');`);
eq("dos duraciones del mismo tamaño×plataforma conviven",
   Number(await scalar(`select count(*)::int from produccion.assets
                         where idea_id='00000000-0000-0000-0000-0000000000d1'`)), 2);

let duraDupChoco = false;
try {
  await db.exec(`insert into produccion.assets
      (idea_id, brief_id, naming_kind, naming_base, tamano_code, plataforma_code,
       duracion_code, genero_code, idea_code, mes_code)
    values ('00000000-0000-0000-0000-0000000000d1','00000000-0000-0000-0000-0000000000b1',
            'real','DURTEST','9:16','FB','40-50s','WOMAN','A1','AUG26');`);
} catch { duraDupChoco = true; }
ok("repetir (tamaño,plataforma,duración,versión) choca con el índice único", duraDupChoco);

// Cada asset lleva SU duración en el nombre (build_filename por-asset).
const nombrePorDur = (d) =>
  scalar(`select filename from produccion.assets
           where idea_id='00000000-0000-0000-0000-0000000000d1' and duracion_code=$1`, [d]);
ok("el archivo de 15-30s lleva su token", (await nombrePorDur("15-30s")).includes("_15-30S_"));
ok("el archivo de 40-50s lleva su token", (await nombrePorDur("40-50s")).includes("_40-50S_"));

// Un asset sin duración (null) no gana token — igual que un estático.
await db.exec(`delete from produccion.assets where idea_id='00000000-0000-0000-0000-0000000000d1'`);
await db.exec(`insert into produccion.assets
    (idea_id, brief_id, naming_kind, naming_base, tamano_code, plataforma_code,
     duracion_code, genero_code, idea_code, mes_code)
  values ('00000000-0000-0000-0000-0000000000d1','00000000-0000-0000-0000-0000000000b1',
          'real','DURTEST','9:16','FB',null,'WOMAN','A1','AUG26');`);
eq("sin duracion_code el nombre queda sin token",
   await scalar(`select filename from produccion.assets
                  where idea_id='00000000-0000-0000-0000-0000000000d1'`),
   "DURTEST_9X16_WOMAN_REAL_VIDEO_IDEAA1_FB_V1_AUG26_RN");

// ── rpc_set_duraciones: editar pastillas reconciliando entregables (atómico) ──
console.log("\n▶ rpc_set_duraciones — reconciliar por duración");
const IDEA_D = "00000000-0000-0000-0000-0000000000d1";
await db.exec(`delete from produccion.assets where idea_id='${IDEA_D}';
  insert into produccion.assets
    (idea_id, brief_id, naming_kind, naming_base, tamano_code, plataforma_code, duracion_code, genero_code, idea_code, mes_code)
  values ('${IDEA_D}','00000000-0000-0000-0000-0000000000b1','real','DURTEST','9:16','FB',null,'WOMAN','A1','AUG26'),
         ('${IDEA_D}','00000000-0000-0000-0000-0000000000b1','real','DURTEST','1:1','FB',null,'WOMAN','A1','AUG26');`);

// Agregar dos pastillas: cada par (2) se despliega en 2 duraciones → 4 filas.
await db.exec(`select produccion.rpc_set_duraciones('${IDEA_D}', array['15-30s','40s'])`);
eq("agregar 2 duraciones → 2 pares × 2 = 4 assets",
   Number(await scalar(`select count(*)::int from produccion.assets where idea_id='${IDEA_D}'`)), 4);
eq("ideas.duracion guarda ambas pastillas en orden",
   await scalar(`select array_to_string(duracion,',') from produccion.ideas where id='${IDEA_D}'`), "15-30s,40s");
ok("las 4 filas nacen en 'todo'/versión 1 (no heredan estado del hermano)",
   Number(await scalar(`select count(*)::int from produccion.assets where idea_id='${IDEA_D}' and status='todo' and version=1`)) === 4);
eq("ya no queda la fila sin duración (null dejó de ser objetivo)",
   Number(await scalar(`select count(*)::int from produccion.assets where idea_id='${IDEA_D}' and duracion_code is null`)), 0);

// Quitar una pastilla VIRGEN → se borran sus filas.
await db.exec(`select produccion.rpc_set_duraciones('${IDEA_D}', array['15-30s'])`);
eq("quitar '40s' (virgen) → 2 assets",
   Number(await scalar(`select count(*)::int from produccion.assets where idea_id='${IDEA_D}'`)), 2);

// GUARDA: subir una entrega a 15-30s/9:16 (storage_path = archivo subido), luego
// intentar quitar 15-30s → RECHAZO. (Se deja status='todo' para no chocar con el
// trigger de transiciones; storage_path ya es señal de trabajo producido.)
await db.exec(`update produccion.assets set storage_path='x/y.mp4', version=2
                where idea_id='${IDEA_D}' and duracion_code='15-30s' and tamano_code='9:16'`);
let duraGuard = false;
try {
  await db.exec(`select produccion.rpc_set_duraciones('${IDEA_D}', array['40s'])`);
} catch { duraGuard = true; }
ok("quitar una duración con entrega subida/en revisión se RECHAZA", duraGuard);
eq("tras el rechazo NO se borró nada (siguen 2 assets)",
   Number(await scalar(`select count(*)::int from produccion.assets where idea_id='${IDEA_D}'`)), 2);
eq("tras el rechazo ideas.duracion no cambió (atómico)",
   await scalar(`select array_to_string(duracion,',') from produccion.ideas where id='${IDEA_D}'`), "15-30s");

// Estático: no se despliega por duración — sólo se guarda el arreglo.
await db.exec(`delete from produccion.assets where idea_id='${IDEA_D}';
  insert into produccion.assets
    (idea_id, brief_id, naming_kind, naming_base, tamano_code, plataforma_code, duracion_code, genero_code, idea_code, mes_code)
  values ('${IDEA_D}','00000000-0000-0000-0000-0000000000b1','static','DURTEST','1:1','GG',null,'WOMAN','A1','AUG26');`);
await db.exec(`select produccion.rpc_set_duraciones('${IDEA_D}', array['15-30s','40s'])`);
eq("estático: guarda el arreglo de pastillas",
   await scalar(`select array_to_string(duracion,',') from produccion.ideas where id='${IDEA_D}'`), "15-30s,40s");
eq("estático: NO se despliega por duración (sigue 1 asset)",
   Number(await scalar(`select count(*)::int from produccion.assets where idea_id='${IDEA_D}'`)), 1);

eq("TREND y NOTAS ya tienen dónde guardarse",
   Number(await scalar(`select count(*) from information_schema.columns
                         where table_schema='produccion' and table_name='ideas'
                           and column_name in ('trend','notas')`)), 2);

await db.exec(`delete from produccion.assets where idea_id='00000000-0000-0000-0000-0000000000d1'`);

// ── 0014/0015: Enviar a cliente + leads en las asignaciones ──
console.log("\n▶ Enviar a cliente — 5º verbo");
await resetRole();
{
  const IDEA = "00000000-0000-0000-0000-0000000000d1";
  // Estado conocido: aprobada y con un asignado que NO es quien publica.
  await db.exec(`update produccion.ideas set status='completed' where id='${IDEA}'`);
  await db.exec(`delete from produccion.notifications`);

  const quienPublica = await scalar(
    `select id from produccion.track_members
      where id not in (select member_id from produccion.idea_assignments
                        where idea_id='${IDEA}' and member_id is not null)
      limit 1`);
  await db.query(`select produccion.rpc_task_send_client($1::uuid, $2::uuid)`, [IDEA, quienPublica]);

  eq("send_client mueve a published",
     await scalar(`select status from produccion.ideas where id='${IDEA}'`), "published");
  ok("published_at quedó sellado",
     (await scalar(`select published_at from produccion.ideas where id='${IDEA}'`)) !== null);
  ok("los asignados recibieron task_published",
     Number(await scalar(`select count(*) from produccion.notifications
                           where type='task_published' and entity_id='${IDEA}'`)) >= 1);
  eq("el movimiento quedó en el historial",
     await scalar(`select to_status::text from produccion.status_events
                    where idea_id='${IDEA}' order by created_at desc limit 1`),
     "published");

  // El trigger no se evade: un update directo también notifica.
  // (El reset published→completed no es una transición legal — se pasa con el
  // override de lead, que es exactamente para eso.)
  await db.exec(`select set_config('produccion.lead_override','on',false);
                 update produccion.ideas set status='completed' where id='${IDEA}';
                 select set_config('produccion.lead_override','',false);
                 delete from produccion.notifications;
                 update produccion.ideas set status='published' where id='${IDEA}'`);
  ok("un update directo a published también notifica (trigger, no verbo)",
     Number(await scalar(`select count(*) from produccion.notifications
                           where type='task_published'`)) >= 1);

  // ── 0037 — cambios LOCALIZADOS del cliente (portal) ──
  // El cliente selecciona texto → escribe el cambio (sin categoría). Cada uno es
  // un pin client_change anclado al campo, pendiente hasta que "Pedir cambios".
  await db.exec(`delete from produccion.comments where idea_id='${IDEA}' and kind='client_change'`);
  const cPin = "00000000-0000-0000-0000-0000000000e1";
  const pin1 = await scalar(
    `select produccion.rpc_client_add_change('${IDEA}'::uuid,'planos','${cPin}'::uuid,'copy_in',
      'Plano 1 · Copy in','Cámbialo a algo más corto','texto viejo',0,10)`);
  ok("client_add_change crea un pin", typeof pin1 === "string" && pin1.length === 36);
  eq("el pin se ancla al campo (localizado)",
     await scalar(`select target_campo from produccion.comments where id='${pin1}'`), "copy_in");
  ok("el pin no lleva categoría (el cliente no puntúa)",
     (await scalar(`select categoria from produccion.comments where id='${pin1}'`)) === null);
  ok("el pin queda pendiente (resolved_at null)",
     (await scalar(`select resolved_at from produccion.comments where id='${pin1}'`)) === null);
  await db.query(
    `select produccion.rpc_client_add_change($1::uuid,'planos',$2::uuid,'dialogo',
      'Plano 1 · Diálogos','Otro ajuste',null,null,null)`, [IDEA, cPin]);
  ok("dos pins pendientes (borrador = ronda null)",
     Number(await scalar(`select count(*) from produccion.comments
       where idea_id='${IDEA}' and kind='client_change' and ronda is null`)) === 2);

  await db.exec(`delete from produccion.notifications`);
  const stSubmit = await scalar(`select produccion.rpc_client_submit_changes('${IDEA}'::uuid)`);
  eq("submit mueve published→in_corrections", stSubmit, "in_corrections");
  // 0038: submit ASIGNA ronda (marca enviado) pero NO resuelve — el client_change
  // entra OPEN al lifecycle (rojo), como una corrección interna; lo confirma el lead.
  ok("submit asigna ronda a los pins (enviado)",
     Number(await scalar(`select count(*) from produccion.comments
       where idea_id='${IDEA}' and kind='client_change' and ronda is not null`)) === 2);
  ok("submit NO resuelve los pins (siguen OPEN para el lifecycle)",
     Number(await scalar(`select count(*) from produccion.comments
       where idea_id='${IDEA}' and kind='client_change' and resolved_at is null`)) === 2);
  // 0085: "Sin cambio (acordado)" sólo existe sobre un cambio del cliente YA resuelto.
  {
    let sinResolver = false;
    try { await db.query(`update produccion.comments set sin_cambio=true where id=$1`, [pin1]); } catch { sinResolver = true; }
    ok("0085: sin_cambio exige el cambio resuelto", sinResolver);
    await db.query(`update produccion.comments set sin_cambio=true, resolved_at=now() where id=$1`, [pin1]);
    ok("0085: un cambio del cliente resuelto puede cerrarse sin cambio",
       await scalar(`select sin_cambio from produccion.comments where id=$1`, [pin1]));
    let reabrirSolo = false;
    try { await db.query(`update produccion.comments set resolved_at=null where id=$1`, [pin1]); } catch { reabrirSolo = true; }
    ok("0085: reabrir sin limpiar sin_cambio se rechaza", reabrirSolo);
    await db.query(`update produccion.comments set sin_cambio=false, resolved_at=null where id=$1`, [pin1]);
    let interna = false;
    try {
      await db.query(`update produccion.comments set sin_cambio=true, resolved_at=now()
                       where idea_id=$1 and kind='correction_request'`, [IDEA]);
      interna = Number(await scalar(`select count(*) from produccion.comments where idea_id=$1 and kind='correction_request'`, [IDEA])) === 0;
    } catch { interna = true; }
    ok("0085: una corrección interna no puede ser sin cambio", interna);
  }
  // El client_change enviado cuenta en la ronda: correction_next_round lo ve OPEN →
  // devuelve la ronda actual (no abre una nueva), como con una corrección interna viva.
  const rondaCC = Number(await scalar(`select ronda from produccion.comments
     where idea_id='${IDEA}' and kind='client_change' and ronda is not null limit 1`));
  eq("correction_next_round cuenta el client_change enviado (misma ronda)",
     Number(await scalar(`select produccion.correction_next_round('${IDEA}'::uuid)`)), rondaCC);
  // 0038 fix: "Pedir cambios" (send_corrections) cuenta los client_change enviados —
  // antes reventaba ("no hay correcciones") cuando lo pendiente era del cliente.
  await db.exec(`select set_config('produccion.lead_override','on',false);
                 update produccion.ideas set status='under_review' where id='${IDEA}';
                 select set_config('produccion.lead_override','',false)`);
  eq("send_corrections con SÓLO client_change enviados → in_corrections",
     await scalar(`select produccion.rpc_task_send_corrections('${IDEA}'::uuid,null,null)`), "in_corrections");
  // Pre-aprobar (0127; antes «Aprobar») CIERRA la ronda incluyendo los client_change enviados.
  await db.exec(`select set_config('produccion.lead_override','on',false);
                 update produccion.ideas set status='under_review' where id='${IDEA}';
                 select set_config('produccion.lead_override','',false)`);
  await scalar(`select produccion.rpc_task_pre_approve('${IDEA}'::uuid,null,null,null)`);
  await scalar(`select produccion.rpc_task_approve('${IDEA}'::uuid,null,null,null)`);
  ok("pre-aprobar resuelve también los client_change enviados",
     Number(await scalar(`select count(*) from produccion.comments
       where idea_id='${IDEA}' and kind='client_change' and ronda is not null and resolved_at is null`)) === 0);
  // Tras el submit la idea está in_corrections (no publicada) → añadir un pin se rechaza.
  let addRechazado = false;
  try {
    await scalar(`select produccion.rpc_client_add_change('${IDEA}'::uuid,'planos','${cPin}'::uuid,
      'copy_in','x','y',null,null,null)`);
  } catch { addRechazado = true; }
  ok("un pin sobre idea NO publicada se rechaza", addRechazado);

  // Dejar la idea publicada para el bloque siguiente (revisión del lead).
  await db.exec(`select set_config('produccion.lead_override','on',false);
                 update produccion.ideas set status='published' where id='${IDEA}';
                 select set_config('produccion.lead_override','',false);
                 delete from produccion.notifications`);

  // ── 0054 — el LEAD aplica los cambios del cliente y REENVÍA directo al cliente ──
  // (in_corrections→published, sin ronda de revisión). Resuelve los client_change.
  await db.exec(`delete from produccion.comments where idea_id='${IDEA}' and kind='client_change'`);
  await db.query(
    `select produccion.rpc_client_add_change($1::uuid,'planos',$2::uuid,'copy_in',
      'Plano 1 · Copy in','Acórtalo','viejo',0,5)`, [IDEA, cPin]);
  await scalar(`select produccion.rpc_client_submit_changes('${IDEA}'::uuid)`);
  eq("reenvia: precondición in_corrections con cambios sin resolver",
     await scalar(`select status from produccion.ideas where id='${IDEA}'`), "in_corrections");
  await db.exec(`delete from produccion.notifications`);
  // La server action corre con service-role → rpc_move_task permite el override de lead
  // (in_corrections→published no es transición normal). Se simula con el claim service_role.
  await db.exec(`select set_config('request.jwt.claims','{"role":"service_role"}',false)`);
  const stReenvio = await scalar(
    `select produccion.rpc_lead_reenvia_cliente($1::uuid,null,$2::uuid)::text`, [IDEA, LEAD]);
  eq("reenvia mueve in_corrections→published", stReenvio, "published");
  ok("reenvia RESUELVE los client_change enviados sin resolver",
     Number(await scalar(`select count(*) from produccion.comments
       where idea_id='${IDEA}' and kind='client_change' and ronda is not null and resolved_at is null`)) === 0);
  ok("reenvia notifica el published (asignados + cliente ready_for_review)",
     Number(await scalar(`select count(*) from produccion.notifications where entity_id='${IDEA}'`)) >= 1);
  let reenvioRechazado = false;
  try { await scalar(`select produccion.rpc_lead_reenvia_cliente($1::uuid,null,null)`, [IDEA]); }
  catch { reenvioRechazado = true; }
  ok("reenvia se rechaza si la idea NO está en correcciones", reenvioRechazado);
  await db.exec(`select set_config('request.jwt.claims','',false)`);

  // Un lead miembro asignado recibe el aviso de revisión.
  const LEAD_M = await scalar(
    `select member_id from produccion.idea_assignments
      where idea_id='${IDEA}' and member_id is not null limit 1`);
  await db.query(`update produccion.track_members set es_lead=true where id=$1`, [LEAD_M]);
  await db.query(`update produccion.idea_assignments set es_lead=true
                   where idea_id='${IDEA}' and member_id=$1`, [LEAD_M]);
  await db.exec(`select set_config('produccion.lead_override','on',false);
                 update produccion.ideas set status='in_progress' where id='${IDEA}';
                 select set_config('produccion.lead_override','',false);
                 delete from produccion.notifications;
                 update produccion.ideas set status='under_review' where id='${IDEA}'`);
  ok("a revisión: el miembro lead asignado recibe aviso",
     Number(await scalar(`select count(*) from produccion.notifications
                           where recipient_member_id=$1 and type='task_submitted'`, [LEAD_M])) === 1,
  );

  // board_tasks separa leads de team sin tocar members.
  const fila = (await q(`select member_ids, lead_ids, team_ids from produccion.board_tasks
                          where id='${IDEA}'`))[0];
  const union = [...(fila.lead_ids ?? []), ...(fila.team_ids ?? [])].sort();
  eq("lead_ids ∪ team_ids = member_ids",
     JSON.stringify(union), JSON.stringify([...(fila.member_ids ?? [])].sort()));
  ok("lead_ids y team_ids son disjuntos",
     (fila.lead_ids ?? []).every((x) => !(fila.team_ids ?? []).includes(x)));

  // Volver al estado que esperan los tests de abajo.
  await db.query(`update produccion.track_members set es_lead=false where id=$1`, [LEAD_M]);
  await db.query(`update produccion.idea_assignments set es_lead=false
                   where idea_id='${IDEA}' and member_id=$1`, [LEAD_M]);
  await db.exec(`select set_config('produccion.lead_override','on',false);
                 update produccion.ideas set status='todo' where id='${IDEA}';
                 select set_config('produccion.lead_override','',false);
                 delete from produccion.notifications`);
}

// ── 0014: marcar leads entre los asignados (lo que hace setLeads) ──
console.log("\n▶ Lead vs Team en las asignaciones");
{
  const IDEA = "00000000-0000-0000-0000-0000000000d1";
  await resetRole();
  // Dos asignados; marcar uno como lead.
  const dos = await q(`select id from produccion.track_members order by sort_order limit 2`);
  await db.query(`delete from produccion.idea_assignments where idea_id=$1`, [IDEA]);
  await db.query(
    `insert into produccion.idea_assignments (idea_id, member_id) values ($1,$2),($1,$3)`,
    [IDEA, dos[0].id, dos[1].id]);

  // setLeads: todos a false, el elegido a true.
  await db.query(`update produccion.idea_assignments set es_lead=false where idea_id=$1`, [IDEA]);
  await db.query(`update produccion.idea_assignments set es_lead=true
                   where idea_id=$1 and member_id=$2`, [IDEA, dos[0].id]);

  const fila = (await q(`select leads, team, lead_ids, team_ids from produccion.board_tasks
                          where id='${IDEA}'`))[0];
  eq("board_tasks: un lead marcado", (fila.lead_ids ?? []).length, 1);
  eq("board_tasks: el otro queda en team", (fila.team_ids ?? []).length, 1);
  ok("el lead es el que marcamos", (fila.lead_ids ?? [])[0] === dos[0].id);
  ok("leads trae nombre y color para el chip",
     Array.isArray(fila.leads) && fila.leads[0]?.name != null && fila.leads[0]?.color != null);

  await db.query(`delete from produccion.idea_assignments where idea_id=$1`, [IDEA]);
}

// ── 0016: la misma referencia puede colgar de DOS planos ──
// Es la razón de existir de plano_references (idea_references no puede: su PK
// es (idea_id, reference_id)).
console.log("\n▶ Referencias por plano");
{
  const IDEA = "00000000-0000-0000-0000-0000000000d1";
  await resetRole();
  await db.exec(`delete from produccion.planos where idea_id='${IDEA}';
    insert into produccion.planos (idea_id, orden) values ('${IDEA}',1),('${IDEA}',2);`);
  const planos = await q(`select id from produccion.planos where idea_id='${IDEA}' order by orden`);
  const ref = (await q(`insert into produccion.references (url, kind, platform)
    values ('https://tiktok.com/@x/video/999','video','tiktok') returning id`))[0];

  await db.query(`insert into produccion.plano_references (plano_id, reference_id)
                   values ($1,$3),($2,$3)`, [planos[0].id, planos[1].id, ref.id]);
  eq("la misma referencia cuelga de 2 planos",
     Number(await scalar(`select count(*) from produccion.plano_references where reference_id=$1`, [ref.id])),
     2);

  // El CHECK: una imagen SIEMPRE tiene storage_path.
  let bloqueado = false;
  try {
    await db.exec(`insert into produccion.references (url, kind) values ('x://y','imagen')`);
  } catch { bloqueado = true; }
  ok("una imagen sin storage_path se rechaza", bloqueado);

  await db.exec(`delete from produccion.plano_references where reference_id='${ref.id}';
                 delete from produccion.references where id='${ref.id}';
                 delete from produccion.planos where idea_id='${IDEA}'`);
}

// ── CONTRACT: toda acción que ofrece actionsFor() es legal en SQL ──
// El botón vive en TS; el candado en transition_allowed. Si divergen, la UI
// ofrece un movimiento que la BD rechaza — o peor, deja de ofrecer uno legal.
console.log("\n▶ Botones — contrato actionsFor() vs transition_allowed()");
{
  const ROLES = ["admin", "lead", "creative", "client"];
  const CTXS = [
    { isAssignee: true, hasAssignee: true },
    { isAssignee: false, hasAssignee: true },
    { isAssignee: false, hasAssignee: false },
  ];
  // Del enum de la base, no a mano: un estado nuevo (0126 pre_approved) entra solo.
  const ESTADOS = (await db.query(`select unnest(enum_range(null::produccion.asset_status))::text as s`)).rows.map((r) => r.s);
  eq("el enum de la base tiene los mismos estados, en el mismo orden, que el tablero",
     ESTADOS.join(","), KANBAN_STATUSES.join(","));
  let ofrecidas = 0, ilegales = 0;
  for (const status of ESTADOS)
    for (const role of ROLES)
      for (const c of CTXS)
        for (const a of actionsFor(status, { ...c, role })) {
          ofrecidas++;
          const legal = await scalar(
            `select produccion.transition_allowed($1::produccion.asset_status,$2::produccion.asset_status)`,
            [status, a.to]);
          if (!legal) {
            ilegales++;
            console.error(`      ${status} → ${a.to} (${a.verb}, ${role}) no es legal en SQL`);
          }
        }
  ok(`las ${ofrecidas} acciones ofrecidas por actionsFor() son legales en SQL`, ilegales === 0);
}

// ── CONTRACT: TS canMove() === DB transition_allowed() over ALL pairs ──
// The board dims illegal columns using the TS map; the trigger enforces the SQL
// one. If they ever drift, the UI would offer a drop the DB then rejects.
console.log("\n▶ Transiciones — contrato TS vs DB");
const STATUSES = (await db.query(`select unnest(enum_range(null::produccion.asset_status))::text as s`)).rows.map((r) => r.s);
let tMismatch = 0;
for (const from of STATUSES) {
  for (const to of STATUSES) {
    if (from === to) continue; // canMove() treats a no-op move as fine; SQL has no such pair
    const dbAllows = await scalar(
      `select produccion.transition_allowed($1::produccion.asset_status,$2::produccion.asset_status)`,
      [from, to],
    );
    const tsAllows = canMove(from, to);
    if (dbAllows !== tsAllows) {
      tMismatch++;
      if (tMismatch <= 3) console.error(`      ${from}→${to}: db=${dbAllows} ts=${tsAllows}`);
    }
  }
}
ok(`TS canMove() === DB transition_allowed() en ${STATUSES.length * (STATUSES.length - 1)} pares`, tMismatch === 0);

// ── CONTRACT: TS buildFilename() === DB build_filename() over a matrix ──
console.log("\n▶ Filename contract — TS vs DB (many combos)");
await resetRole();
const kinds = ["real", "normal", "static"];
const sizes = ["9:16", "1:1", "4:5", "16:9", "1.91:1"];
const durs = ["6s", "25s", "30-40s"];
const gens = ["WOMAN", "MAN", "WOMANMAN", "NA", null];
const fmts = ["STOCK", "ILLUS", "AI"];
const plats = ["FB", "TT", "GG", "GGFBTT"];
let contractChecked = 0,
  contractMismatch = 0;
let ci = 0;
for (const kind of kinds)
  for (const size of sizes)
    for (const gen of gens) {
      ci++;
      const dur = durs[ci % durs.length];
      const fmt = fmts[ci % fmts.length];
      const plat = plats[ci % plats.length];
      const ver = (ci % 3) + 1;
      const dbName = await scalar(
        `select produccion.build_filename($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
        [kind, "MYTOPIC", size, dur, gen, fmt, "A1", plat, ver, "AUG26"],
      );
      const tsName = buildFilename({
        kind,
        base: "MYTOPIC",
        tamano: size,
        duracion: dur,
        genero: gen,
        formato: fmt,
        idea: "A1",
        plataforma: plat,
        version: ver,
        mes: "AUG26",
      });
      contractChecked++;
      if (dbName !== tsName) {
        contractMismatch++;
        if (contractMismatch <= 3)
          console.error(`      mismatch:\n        db: ${dbName}\n        ts: ${tsName}`);
      }
    }
ok(`TS===DB across ${contractChecked} combos`, contractMismatch === 0);

// ── rpc_crear_brief: crear un brief nuevo, atómico ──
console.log("\n▶ rpc_crear_brief — captura de brief (atómica)");

const callCrear = async (payload) => {
  const r = (await db.query(`select produccion.rpc_crear_brief($1::jsonb) as out`, [JSON.stringify(payload)])).rows[0].out;
  return typeof r === "string" ? JSON.parse(r) : r;
};

const CLIENT = "00000000-0000-0000-0000-000000000001";
const MARCA_CARD = "00000000-0000-0000-0000-0000000000a1";
// Un miembro real ya sembrado por la migración (unique (track, name)).
const MEM_VERO = await scalar(`select id from produccion.track_members where track='real' order by sort_order limit 1`);

const okPayload = {
  client_id: CLIENT,
  code: "DIDI-CREARTEST-REAL",
  title: "Brief de prueba",
  track: "real",
  mes_code: "AUG26",
  created_by: null,
  tasks: [
    {
      family_letter: "A", variant_number: 1, marca_id: MARCA_CARD,
      naming_base: "SPAPX", naming_kind: "real", tipo_asset: "RP Video",
      plataformas: ["GG", "FB"], tamanos: ["9:16"], duracion: ["25s"],
      concepto: "Concepto A", member_ids: [MEM_VERO],
      // duracion ahora es text[] y cada combo trae su duracion_code (lo despliega TS).
      assets: [
        { tamano_code: "9:16", plataforma_code: "GG", duracion_code: "25s" },
        { tamano_code: "9:16", plataforma_code: "FB", duracion_code: "25s" },
      ],
    },
    {
      family_letter: "A", variant_number: 2, marca_id: MARCA_CARD,
      naming_base: "SPAPX", naming_kind: "real", tipo_asset: "RP Video",
      plataformas: ["GG"], tamanos: ["9:16"], duracion: ["25s"],
      concepto: "Concepto A2", member_ids: [],
      assets: [{ tamano_code: "9:16", plataforma_code: "GG", duracion_code: "25s" }],
    },
    {
      family_letter: "B", variant_number: 1, marca_id: MARCA_CARD,
      naming_kind: "static", tipo_asset: "Copies",
      plataformas: [], tamanos: [], concepto: "Un copy", member_ids: [],
      assets: [], // un copy es texto: 0 archivos
    },
  ],
};

const out = await callCrear(okPayload);
eq("crea 3 tareas", out.created_tasks, 3);
eq("crea 3 assets (copies → 0)", out.created_assets, 3);

const BRIEF = out.brief_id;
eq("2 familias (A, B)", await scalar(`select count(*)::int from produccion.idea_families where brief_id=$1`, [BRIEF]), 2);
eq("códigos de idea A1/A2/B1", await scalar(`select string_agg(code, ',' order by code) from produccion.ideas where brief_id=$1`, [BRIEF]), "A1,A2,B1");
eq("3 assets bajo el brief", await scalar(`select count(*)::int from produccion.assets where brief_id=$1`, [BRIEF]), 3);
eq(
  "filename lo pone el trigger",
  await scalar(`select a.filename from produccion.assets a join produccion.ideas i on i.id=a.idea_id where i.brief_id=$1 and i.code='A1' and a.plataforma_code='GG' limit 1`, [BRIEF]),
  "SPAPX_9X16_25S_REAL_VIDEO_IDEAA1_GG_V1_AUG26_RN",
);
eq("Vero quedó asignada a A1", await scalar(`select count(*)::int from produccion.idea_assignments ia join produccion.ideas i on i.id=ia.idea_id where i.brief_id=$1 and i.code='A1' and ia.member_id=$2`, [BRIEF, MEM_VERO]), 1);

// atomicidad: dos tareas con la MISMA variante en la misma familia → choca la
// unique (family_id, variant_number) → la función entera revierte, sin brief a medias.
const badPayload = {
  ...okPayload,
  code: "DIDI-ATOMIC-REAL",
  tasks: [
    { family_letter: "C", variant_number: 1, naming_kind: "real", tipo_asset: "RP Video", plataformas: [], tamanos: [], concepto: "C1", member_ids: [], assets: [] },
    { family_letter: "C", variant_number: 1, naming_kind: "real", tipo_asset: "RP Video", plataformas: [], tamanos: [], concepto: "C1 dup", member_ids: [], assets: [] },
  ],
};
let threw = false;
try { await callCrear(badPayload); } catch { threw = true; }
ok("una tarea inválida hace fallar el RPC", threw);
eq("nada quedó a medias (rollback del brief entero)", await scalar(`select count(*)::int from produccion.briefs where code like 'DIDI-ATOMIC%'`), 0);

// code único: reusar el mismo code sufija en vez de chocar
const dupCode = await callCrear({ ...okPayload, tasks: [okPayload.tasks[2]] });
eq("code duplicado se sufija", await scalar(`select code from produccion.briefs where id=$1`, [dupCode.brief_id]), "DIDI-CREARTEST-REAL-2");

// ── 0031: fan-out por duración en el RPC — dos pastillas → dos archivos ──
// Una tarea de un solo tamaño×plataforma pero DOS duraciones crea DOS assets,
// cada uno con su duracion_code y su propio nombre (TS despliega los combos).
const fanOut = await callCrear({
  ...okPayload,
  code: "DIDI-FANOUT-REAL",
  tasks: [{
    family_letter: "A", variant_number: 1, marca_id: MARCA_CARD,
    naming_base: "SPAPX", naming_kind: "real", tipo_asset: "RP Video",
    plataformas: ["GG"], tamanos: ["9:16"], duracion: ["15-30s", "40s"],
    concepto: "Fan-out", member_ids: [],
    assets: [
      { tamano_code: "9:16", plataforma_code: "GG", duracion_code: "15-30s" },
      { tamano_code: "9:16", plataforma_code: "GG", duracion_code: "40s" },
    ],
  }],
});
eq("fan-out: 2 duraciones → 2 assets", fanOut.created_assets, 2);
eq("la idea guarda ambas pastillas (text[])",
   await scalar(`select array_to_string(duracion,',') from produccion.ideas where brief_id=$1`, [fanOut.brief_id]),
   "15-30s,40s");
eq("los dos archivos difieren sólo por la duración",
   await scalar(`select string_agg(filename, '|' order by duracion_code) from produccion.assets where brief_id=$1`, [fanOut.brief_id]),
   "SPAPX_9X16_15-30S_REAL_VIDEO_IDEAA1_GG_V1_AUG26_RN|SPAPX_9X16_40S_REAL_VIDEO_IDEAA1_GG_V1_AUG26_RN");

// ── rpc_notificar_brief: nuevo brief avisa a cada especialista con su conteo ──
console.log("\n▶ rpc_notificar_brief — nuevo brief avisa a especialistas");
const nAvisos = await scalar(`select produccion.rpc_notificar_brief($1)`, [BRIEF]);
eq("crea 1 aviso (sólo Vero está asignada en el brief)", nAvisos, 1);
eq("aviso es tipo brief_created para Vero",
   await scalar(`select type from produccion.notifications where recipient_member_id=$1 and type='brief_created' limit 1`, [MEM_VERO]), "brief_created");
eq("el cuerpo dice 1 tarea + call to action",
   await scalar(`select body from produccion.notifications where type='brief_created' limit 1`),
   "Tienes 1 tarea en este brief. Da click para ir a tus tareas.");
eq("entregas: in_app sent + email y slack pending",
   await scalar(`select string_agg(d.channel||':'||d.status, ',' order by d.channel) from produccion.notification_deliveries d join produccion.notifications n on n.id=d.notification_id where n.type='brief_created'`),
   "email:pending,slack:pending,in_app:sent"); // orden del enum: email, slack, in_app

// ── rpc_import_planos: importar un guión pegado (replace / append) ──
console.log("\n▶ rpc_import_planos — importar guión pegado");
{
  const IDEA = "00000000-0000-0000-0000-0000000000d1";
  await resetRole();
  await db.exec(`delete from produccion.planos where idea_id='${IDEA}';
    insert into produccion.planos (idea_id, orden, titulo) values ('${IDEA}',1,'viejo 1'),('${IDEA}',2,'viejo 2');`);

  const imp = (planos, modo) =>
    scalar(`select produccion.rpc_import_planos($1, $2::jsonb, $3)`, [IDEA, JSON.stringify(planos), modo]);
  const planos = [
    { titulo: "Plano 1", accion: "hace algo", copy_in: "compra ya", dialogo: "(Actriz) hola cómo estás tú" },
    { titulo: "Plano 2", accion: "otra cosa", sfx: "pop", cta: "  Pídela desde tu celular " },
    { titulo: "Plano 3" }, // sin más campos → todos null
  ];

  // replace: reemplaza los 2 viejos por 3 nuevos, orden 1..3
  eq("replace crea 3 planos", Number(await imp(planos, "replace")), 3);
  eq("replace deja exactamente 3 (borró los viejos)",
     Number(await scalar(`select count(*) from produccion.planos where idea_id=$1`, [IDEA])), 3);
  eq("replace reordena desde 1",
     await scalar(`select string_agg(orden::text,',' order by orden) from produccion.planos where idea_id=$1`, [IDEA]), "1,2,3");
  eq("los planos viejos ya no están",
     Number(await scalar(`select count(*) from produccion.planos where idea_id=$1 and titulo like 'viejo%'`, [IDEA])), 0);
  eq("un campo no provisto queda null (plano 3 sin accion)",
     await scalar(`select accion from produccion.planos where idea_id=$1 and orden=3`, [IDEA]), null);
  eq("0081: el CTA se importa a su columna (recortado)",
     await scalar(`select cta from produccion.planos where idea_id=$1 and orden=2`, [IDEA]), "Pídela desde tu celular");
  eq("0081: sin CTA → null, y no se cuela en copy_in",
     await scalar(`select coalesce(cta,'∅') || ' | ' || copy_in from produccion.planos where idea_id=$1 and orden=1`, [IDEA]), "∅ | compra ya");
  ok("read_time_s lo pone el trigger desde el diálogo (>0 con diálogo)",
     Number(await scalar(`select read_time_s from produccion.planos where idea_id=$1 and orden=1`, [IDEA])) > 0);

  // append: agrega 2 al final → orden 4,5, sin borrar los previos
  eq("append crea 2", Number(await imp([{ titulo: "Plano 4" }, { titulo: "Plano 5" }], "append")), 2);
  eq("append continúa el orden (max = 5)",
     await scalar(`select max(orden)::text from produccion.planos where idea_id=$1`, [IDEA]), "5");
  eq("append no borró los previos (5 en total)",
     Number(await scalar(`select count(*) from produccion.planos where idea_id=$1`, [IDEA])), 5);

  // vacío y modo inválido → se rechazan (rollback)
  let vacio = false;
  try { await db.query(`select produccion.rpc_import_planos($1, '[]'::jsonb, 'replace')`, [IDEA]); } catch { vacio = true; }
  ok("importar 0 planos se rechaza", vacio);
  let malModo = false;
  try { await db.query(`select produccion.rpc_import_planos($1, $2::jsonb, 'nope')`, [IDEA, JSON.stringify([{ titulo: "x" }])]); } catch { malModo = true; }
  ok("modo inválido se rechaza", malModo);

  await db.exec(`delete from produccion.planos where idea_id='${IDEA}'`);
}

// ── 0039 S1 (reap): borrar un plano/estático borra sus correcciones ancladas ──
// Sin FK en comments.target_fila_id, borrar/re-importar planos dejaba correcciones
// huérfanas que jamás cerraban la ronda. El trigger BEFORE DELETE las limpia.
console.log("\n▶ 0039 — correcciones huérfanas se limpian con su plano (S1)");
{
  const IDEA = "00000000-0000-0000-0000-0000000000d1";
  const pid = await scalar(`insert into produccion.planos (idea_id, orden) values ($1, 91) returning id`, [IDEA]);
  const otro = await scalar(`insert into produccion.planos (idea_id, orden) values ($1, 92) returning id`, [IDEA]);
  await db.query(
    `insert into produccion.comments (idea_id, body, kind, target_tabla, target_fila_id)
     values ($1,'arregla esto','correction_request','planos',$2), ($1,'y esto','client_change','planos',$2)`,
    [IDEA, pid],
  );
  await db.query(
    `insert into produccion.comments (idea_id, body, kind, target_tabla, target_fila_id)
     values ($1,'de otro plano','correction_request','planos',$2)`,
    [IDEA, otro],
  );
  eq("2 correcciones ancladas antes de borrar el plano",
     Number(await scalar(`select count(*) from produccion.comments where target_tabla='planos' and target_fila_id=$1`, [pid])), 2);
  await db.query(`delete from produccion.planos where id=$1`, [pid]);
  eq("borrar el plano borró SUS correcciones ancladas (trigger)",
     Number(await scalar(`select count(*) from produccion.comments where target_tabla='planos' and target_fila_id=$1`, [pid])), 0);
  eq("la corrección de OTRO plano quedó intacta",
     Number(await scalar(`select count(*) from produccion.comments where target_tabla='planos' and target_fila_id=$1`, [otro])), 1);
  eq("existe el trigger en planos",
     Number(await scalar(`select count(*) from pg_trigger where tgname='before_delete_plano_correcciones'`)), 1);
  eq("existe el trigger en estaticos",
     Number(await scalar(`select count(*) from pg_trigger where tgname='before_delete_estatico_correcciones'`)), 1);
  await db.query(`delete from produccion.planos where id=$1`, [otro]);
}

// ── H.Ü.E HUB (0045): captura de adopción + Cerebro + KB + ganadores + RLS master-only ──
console.log("\n▶ 0045 — H.Ü.E HUB: captura + entrenamiento + RLS master-only");
{
  const IDEA = "00000000-0000-0000-0000-0000000000d1";
  const GALIE = await scalar(`select id from produccion.track_members where track='real' and name='Galie'`);

  // 1) hue_suggestions — ofrecida (decision null) → aplicada; CHECKs
  const sug = await scalar(
    `insert into produccion.hue_suggestions (idea_id, kind, hecho, sugerencia)
     values ($1,'correction_verdict','parcial','usa «el elemento importante»') returning id`, [IDEA]);
  eq("hue_suggestions arranca sin decisión (ofrecida)",
     await scalar(`select decision from produccion.hue_suggestions where id=$1`, [sug]), null);
  await db.query(`update produccion.hue_suggestions set decision='applied', decided_at=now() where id=$1`, [sug]);
  eq("hue_suggestions sella la decisión aplicada",
     await scalar(`select decision from produccion.hue_suggestions where id=$1`, [sug]), "applied");
  let badKind = false;
  try { await db.query(`insert into produccion.hue_suggestions (idea_id, kind) values ($1,'otro')`, [IDEA]); } catch { badKind = true; }
  ok("hue_suggestions rechaza un kind fuera del CHECK", badKind);
  let badHecho = false;
  try { await db.query(`insert into produccion.hue_suggestions (idea_id, kind, hecho) values ($1,'ortografia','maybe')`, [IDEA]); } catch { badHecho = true; }
  ok("hue_suggestions rechaza un hecho fuera del CHECK", badHecho);
  // idempotencia del veredicto: unique(idea_id, correccion_id) — un re-run hace upsert, no duplica
  const cmt = await scalar(`insert into produccion.comments (idea_id, body, kind) values ($1,'nota','correction_request') returning id`, [IDEA]);
  await db.query(`insert into produccion.hue_suggestions (idea_id, kind, correccion_id, hecho) values ($1,'correction_verdict',$2,'si')`, [IDEA, cmt]);
  let dupVer = false;
  try { await db.query(`insert into produccion.hue_suggestions (idea_id, kind, correccion_id, hecho) values ($1,'correction_verdict',$2,'no')`, [IDEA, cmt]); } catch { dupVer = true; }
  ok("hue_suggestions: dos veredictos de la MISMA corrección chocan (unique idea,correccion)", dupVer);
  await db.query(`insert into produccion.hue_suggestions (idea_id, kind) values ($1,'ortografia'),($1,'ortografia')`, [IDEA]);
  eq("hue_suggestions: ortografía (correccion_id null) NO colisiona — nulls distintos",
     Number(await scalar(`select count(*) from produccion.hue_suggestions where idea_id=$1 and kind='ortografia'`, [IDEA])), 2);

  // 2) hue_instructions — versionado + el trigger set_updated_at PISA un updated_at viejo (prueba determinista)
  const ins = await scalar(
    `insert into produccion.hue_instructions (title, body, source) values ('Hooks cortos','Beneficio en 2s','human') returning id`);
  eq("hue_instructions arranca v1 / activa / human",
     `${await scalar(`select version from produccion.hue_instructions where id=$1`,[ins])}/${await scalar(`select active from produccion.hue_instructions where id=$1`,[ins])}/${await scalar(`select source from produccion.hue_instructions where id=$1`,[ins])}`,
     "1/true/human");
  await db.query(`update produccion.hue_instructions set updated_at='2000-01-01T00:00:00Z', body='Beneficio en los primeros 2s' where id=$1`, [ins]);
  const uForced = await scalar(`select updated_at from produccion.hue_instructions where id=$1`, [ins]);
  ok("hue_instructions: el trigger set_updated_at PISA el updated_at viejo con now()", new Date(uForced).getUTCFullYear() >= 2026);
  let badScope = false;
  try { await db.query(`insert into produccion.hue_instructions (title, body, scope) values ('x','y','equipo')`); } catch { badScope = true; }
  ok("hue_instructions rechaza scope fuera del CHECK", badScope);

  // 3) hue_kb_documents — texto extraído + seam indexed_at null
  const kb = await scalar(
    `insert into produccion.hue_kb_documents (title, storage_path, mime_type, size_bytes, extracted_text)
     values ('Playbook','storage://greenlight-kb/x.pdf','application/pdf',1234,'texto extraído') returning id`);
  eq("hue_kb_documents guarda el texto extraído",
     await scalar(`select extracted_text from produccion.hue_kb_documents where id=$1`, [kb]), "texto extraído");
  eq("hue_kb_documents: indexed_at arranca null (seam de retrieval futuro)",
     await scalar(`select indexed_at from produccion.hue_kb_documents where id=$1`, [kb]), null);

  // 3b) AISLAMIENTO de scope (reap CRITICAL) — un doc de MARCA no se filtra a la marca
  // hermana. Espeja el filtro OR-PLANO del writer (hue-writer.ts): un doc entra si
  //   scope='global' OR client_id=<clienteTarea> OR marca_id=<marcaTarea>.
  // El fix vive en resolverScope: un doc de marca guarda client_id=NULL. Si llevara
  // client_id=DiDi, la clause client_id.eq lo pescaría para AMBAS marcas de DiDi → un
  // doc de "DiDi Card" se filtraría a un guión de "DiDi Préstamos".
  const DIDI = "00000000-0000-0000-0000-000000000001";
  const CARD = "00000000-0000-0000-0000-0000000000a1";
  const PREST = "00000000-0000-0000-0000-0000000000a2";
  await db.exec(`
    insert into produccion.hue_kb_documents (title, storage_path, scope, client_id, marca_id) values
      ('iso-G','s://k/g','global', null, null),
      ('iso-DiDi','s://k/c','client','${DIDI}', null),
      ('iso-Card','s://k/card','marca', null, '${CARD}'),
      ('iso-Prest','s://k/prest','marca', null, '${PREST}');
  `);
  const paraPrestamos = (await q(
    `select title from produccion.hue_kb_documents
      where (scope='global' or client_id='${DIDI}' or marca_id='${PREST}')
        and title like 'iso-%' order by title`)).map((r) => r.title).join(",");
  eq("scope: un guión de DiDi Préstamos NO lee docs de DiDi Card (aislamiento)",
     paraPrestamos, "iso-DiDi,iso-G,iso-Prest");
  const paraCard = (await q(
    `select title from produccion.hue_kb_documents
      where (scope='global' or client_id='${DIDI}' or marca_id='${CARD}')
        and title like 'iso-%' order by title`)).map((r) => r.title).join(",");
  eq("scope: un guión de DiDi Card NO lee docs de DiDi Préstamos (aislamiento)",
     paraCard, "iso-Card,iso-DiDi,iso-G");

  // 4) hue_top_performers — unique(idea_id)
  await db.query(`insert into produccion.hue_top_performers (idea_id, starred_by, reason) values ($1,$2,'ganó')`, [IDEA, GALIE]);
  let dupStar = false;
  try { await db.query(`insert into produccion.hue_top_performers (idea_id) values ($1)`, [IDEA]); } catch { dupStar = true; }
  ok("hue_top_performers: estrellar dos veces la misma idea se rechaza (unique)", dupStar);

  // 5) hue_adaptations — auditoría del cambio auto
  const adap = await scalar(
    `insert into produccion.hue_adaptations (trigger_summary, changed_instruction_id, from_version, to_version)
     values ('estrellado nuevo guión', $1, 1, 2) returning id`, [ins]);
  ok("hue_adaptations registra un cambio auto", adap != null);

  // 6) hue_settings — singleton del interruptor auto_learn
  eq("hue_settings arranca con auto_learn=false (opt-in)",
     await scalar(`select auto_learn from produccion.hue_settings where id=1`), false);
  let dupSettings = false;
  try { await db.query(`insert into produccion.hue_settings (id) values (2)`); } catch { dupSettings = true; }
  ok("hue_settings rechaza id≠1 (singleton)", dupSettings);
  ok("hue_top_snippets() es callable (agrega en SQL, no en JS)",
     Array.isArray(await q(`select * from produccion.hue_top_snippets()`)));

  // RLS — verificar DESDE EL ASIENTO no-master (negativo), no sólo que el master pasa
  const MASTER = "00000000-0000-0000-0000-00000000ea09";
  await db.exec(`insert into produccion.profiles (id, email, full_name, role) values ('${MASTER}','master@runna.mx','Master','master') on conflict (id) do nothing;`);
  await asRole(CREA);
  eq("RLS: un creative (no master) ve 0 filas de hue_instructions",
     Number(await scalar(`select count(*) from produccion.hue_instructions`)), 0);
  let creaWriteBlocked = false;
  try { await db.query(`insert into produccion.hue_instructions (title, body) values ('hack','x')`); } catch { creaWriteBlocked = true; }
  ok("RLS: un creative no puede escribir en hue_instructions", creaWriteBlocked);
  await resetRole();
  await asRole(MASTER);
  ok("RLS: el master SÍ ve las instrucciones del HUB",
     Number(await scalar(`select count(*) from produccion.hue_instructions`)) >= 1);
  await resetRole();
  await db.exec(`select set_config('request.jwt.claims','', false);`);

  // limpieza del fixture propio de este bloque
  await db.query(`delete from produccion.hue_top_performers where idea_id=$1`, [IDEA]);
  await db.query(`delete from produccion.hue_suggestions where idea_id=$1`, [IDEA]);
  await db.query(`delete from produccion.comments where idea_id=$1 and body='nota'`, [IDEA]);
}

// ── H.Ü.E aprende de ediciones (0048): hue_generations + source auto_edit + settings ──
console.log("\n▶ 0048 — H.Ü.E ediciones: hue_generations + FK cascade + source auto_edit + settings");
{
  const IDEA = "00000000-0000-0000-0000-0000000000d1";

  // draft jsonb round-trip + kind CHECK
  const gen = await scalar(
    `insert into produccion.hue_generations (idea_id, kind, draft, model)
     values ($1,'guion','[{"titulo":"Plano 1","dialogo":"(A) Hola"}]'::jsonb,'claude-sonnet-5') returning id`, [IDEA]);
  eq("hue_generations guarda el draft jsonb",
     await scalar(`select draft->0->>'dialogo' from produccion.hue_generations where id=$1`, [gen]), "(A) Hola");
  eq("hue_generations.imported_at arranca null (se sella al importar el borrador)",
     await scalar(`select imported_at from produccion.hue_generations where id=$1`, [gen]), null);
  let badKind = false;
  try { await db.query(`insert into produccion.hue_generations (idea_id, kind, draft) values ($1,'video','[]'::jsonb)`, [IDEA]); } catch { badKind = true; }
  ok("hue_generations rechaza kind fuera del CHECK (guion|copy)", badKind);

  // FK cascade: borrar la idea borra sus generaciones (idea desechable, no la semilla)
  const chain = (await q(`select brief_id, family_id from produccion.ideas where id=$1`, [IDEA]))[0];
  const tmpIdea = await scalar(
    `insert into produccion.ideas (brief_id, family_id, variant_number) values ($1,$2,99) returning id`, [chain.brief_id, chain.family_id]);
  await db.query(`insert into produccion.hue_generations (idea_id, kind, draft) values ($1,'guion','[]'::jsonb)`, [tmpIdea]);
  await db.query(`delete from produccion.ideas where id=$1`, [tmpIdea]);
  eq("hue_generations: borrar la idea borra sus generaciones (cascade)",
     Number(await scalar(`select count(*) from produccion.hue_generations where idea_id=$1`, [tmpIdea])), 0);

  // hue_instructions.source ahora acepta 'auto_edit' (lección aprendida de ediciones)
  const le = await scalar(
    `insert into produccion.hue_instructions (title, body, source) values ('De ediciones','Acorta el 1er plano','auto_edit') returning id`);
  eq("hue_instructions acepta source='auto_edit'",
     await scalar(`select source from produccion.hue_instructions where id=$1`, [le]), "auto_edit");
  let badSrc = false;
  try { await db.query(`insert into produccion.hue_instructions (title, body, source) values ('x','y','robot')`); } catch { badSrc = true; }
  ok("hue_instructions sigue rechazando source fuera del CHECK ampliado", badSrc);

  // hue_settings: switch + debounce del loop de ediciones
  eq("hue_settings.auto_learn_edits arranca false (opt-in, independiente)",
     await scalar(`select auto_learn_edits from produccion.hue_settings where id=1`), false);
  eq("hue_settings.last_synth_edits_at arranca null",
     await scalar(`select last_synth_edits_at from produccion.hue_settings where id=1`), null);

  // RLS master-only (defensa en profundidad; la app escribe por service_role)
  await asRole(CREA);
  eq("RLS: un creative (no master) ve 0 filas de hue_generations",
     Number(await scalar(`select count(*) from produccion.hue_generations`)), 0);
  await resetRole();
  await db.exec(`select set_config('request.jwt.claims','', false);`);

  // limpieza del fixture propio
  await db.query(`delete from produccion.hue_generations where idea_id=$1`, [IDEA]);
  await db.query(`delete from produccion.hue_instructions where id=$1`, [le]);
}

// ── Plantilla Copies (0046): temas con cuota + copies (headline/descripción) ──
console.log("\n▶ 0046 — Copies: temas con cuota + FK cascade + unique + trigger");
{
  const IDEA = "00000000-0000-0000-0000-0000000000d1";
  const tema = await scalar(
    `insert into produccion.copies_temas (idea_id, tema, cuota, orden) values ($1,'Ahorro',5,1) returning id`, [IDEA]);
  eq("copies_temas guarda la cuota", Number(await scalar(`select cuota from produccion.copies_temas where id=$1`, [tema])), 5);
  let badCuota = false;
  try { await db.query(`insert into produccion.copies_temas (idea_id, cuota, orden) values ($1,-1,2)`, [IDEA]); } catch { badCuota = true; }
  ok("copies_temas rechaza cuota negativa (CHECK)", badCuota);
  let dupTema = false;
  try { await db.query(`insert into produccion.copies_temas (idea_id, orden) values ($1,1)`, [IDEA]); } catch { dupTema = true; }
  ok("copies_temas: (idea_id, orden) único", dupTema);

  await db.query(`insert into produccion.copies (tema_id, headline, descripcion, orden) values ($1,'H1','D1',1),($1,'H2','D2',2)`, [tema]);
  eq("2 copies bajo el tema", Number(await scalar(`select count(*) from produccion.copies where tema_id=$1`, [tema])), 2);
  let dupCopy = false;
  try { await db.query(`insert into produccion.copies (tema_id, orden) values ($1,1)`, [tema]); } catch { dupCopy = true; }
  ok("copies: (tema_id, orden) único", dupCopy);

  await db.query(`update produccion.copies_temas set updated_at='2000-01-01T00:00:00Z', tema='Ahorro+' where id=$1`, [tema]);
  ok("copies_temas: el trigger set_updated_at pisa un updated_at viejo",
     new Date(await scalar(`select updated_at from produccion.copies_temas where id=$1`, [tema])).getUTCFullYear() >= 2026);

  // Correcciones huérfanas al borrar (0046 espeja el trigger de 0039). Copies es
  // entregable al cliente: el cliente ancla pins (client_change) a un copy/tema y el
  // equipo puede borrarlo — el pin debe limpiarse o queda con resolved_at=null y la
  // ronda nunca cierra. Se prueban los dos caminos: borrado directo del copy y borrado
  // en cascada (borrar el tema → sus copies → sus pins).
  const copy1 = await scalar(`select id from produccion.copies where tema_id=$1 and orden=1`, [tema]);
  const copy2 = await scalar(`select id from produccion.copies where tema_id=$1 and orden=2`, [tema]);
  // Aísla el sub-test: limpia cualquier client_change previo de esta idea semilla.
  await db.query(`delete from produccion.comments where idea_id=$1 and kind='client_change'`, [IDEA]);
  await db.query(`insert into produccion.comments (idea_id, body, kind, target_tabla, target_fila_id, target_campo)
                  values ($1,'sube el gancho','client_change','copies',$2,'headline')`, [IDEA, copy1]);
  await db.query(`insert into produccion.comments (idea_id, body, kind, target_tabla, target_fila_id, target_campo)
                  values ($1,'renombra el tema','client_change','copies_temas',$2,'tema')`, [IDEA, tema]);
  await db.query(`insert into produccion.comments (idea_id, body, kind, target_tabla, target_fila_id, target_campo)
                  values ($1,'ajusta el copy 2','client_change','copies',$2,'descripcion')`, [IDEA, copy2]);

  await db.query(`delete from produccion.copies where id=$1`, [copy1]);
  eq("borrar un copy limpia SU pin (trigger 0046)",
     Number(await scalar(`select count(*) from produccion.comments where target_tabla='copies' and target_fila_id=$1`, [copy1])), 0);
  eq("borrar un copy NO toca el pin del tema ni de otro copy",
     Number(await scalar(`select count(*) from produccion.comments where kind='client_change' and idea_id=$1`, [IDEA])), 2);

  await db.query(`delete from produccion.copies_temas where id=$1`, [tema]);
  eq("borrar el tema cascada a sus copies (0)", Number(await scalar(`select count(*) from produccion.copies where tema_id=$1`, [tema])), 0);
  eq("borrar el tema limpia SU pin + los de sus copies en cascada",
     Number(await scalar(`select count(*) from produccion.comments where kind='client_change' and idea_id=$1`, [IDEA])), 0);
  eq("limpieza: 0 temas en la idea", Number(await scalar(`select count(*) from produccion.copies_temas where idea_id=$1`, [IDEA])), 0);
}

// ── 0047 — el cambio del CLIENTE avisa al LEAD, no al especialista ──
console.log("\n▶ 0047 — cambios del cliente enrutan al lead");
{
  // flIdea trae a Galie y Mony como ESPECIALISTAS (es_lead=false). El trigger de
  // notificación decide el destinatario de in_corrections según la bandera
  // `notify_to_lead` que prende rpc_client_submit_changes.
  // Asegura ESPECIALISTAS asignados (Galie/Mony, es_lead=false) — otros tests
  // pudieron limpiar las asignaciones de flIdea.
  await db.query(
    `insert into produccion.idea_assignments (idea_id, member_id)
     select $1, id from produccion.track_members where track='real' and name in ('Galie','Mony')
     on conflict do nothing`, [flIdea]);
  const notifsPara = async () => (await q(
    `select tm.name as para from produccion.notifications n
       left join produccion.track_members tm on tm.id = n.recipient_member_id
      where n.entity_id=$1`, [flIdea])).map((r) => r.para);

  // Los cambios de estado pasan por el guard `guard_idea_status`; se mueve con
  // rpc_move_task (override de lead para el setup a published; y el MISMO llamado
  // que hace el cliente en prod para el paso probado: in_corrections sin actor).
  const aPublished = () => db.query(`select produccion.rpc_move_task($1,'published',true,$2,'setup 0047')`, [flIdea, LEAD]);
  const aCorrecciones = () => db.query(`select produccion.rpc_move_task($1,'in_corrections',false,null,null,null)`, [flIdea]);

  // CASO LEAD (primero, sesión limpia SIN bandera): avisa a los que la trabajan.
  await aPublished();
  await db.query(`delete from produccion.notifications where entity_id=$1`, [flIdea]);
  await aCorrecciones();
  const lead = await notifsPara();
  ok("sin bandera (cambio del lead), SÍ avisa a los especialistas",
     lead.some((n) => n === "Galie" || n === "Mony"));

  // CASO CLIENTE: la bandera (que prende rpc_client_submit_changes) enruta al lead.
  await aPublished();
  await db.query(`delete from produccion.notifications where entity_id=$1`, [flIdea]);
  await db.query(`select set_config('produccion.notify_to_lead','true',false)`);
  await aCorrecciones();
  await db.query(`select set_config('produccion.notify_to_lead','false',false)`); // apagar
  const cli = await notifsPara();
  ok("cambio del cliente NO avisa a los especialistas (Galie/Mony)",
     !cli.some((n) => n === "Galie" || n === "Mony"));
  ok("y sí genera aviso (al lead/admin)", cli.length > 0);
}

// ── Preferencias de notificación (0050): task_assigned + scope por-track + watch_all ──
console.log("\n▶ Notificaciones 0050 — task_assigned, scope por-track, watch_all");
await db.exec(`select set_config('produccion.acting_member','',false);`);
await db.exec(`select set_config('produccion.notify_to_lead','false',false);`);

// task_assigned: asignar un miembro (con perfil) crea el aviso al asignado.
const nP = "00000000-0000-0000-0000-0000000000e5";
await db.exec(`
  insert into produccion.profiles (id,email,full_name,role) values ('${nP}','espn@runna.mx','EspN','creative') on conflict (id) do nothing;
  insert into produccion.track_members (track,name,color,role,profile_id) values ('real','EspNotif0050','#775cbf','creative','${nP}') on conflict do nothing;
`);
const nM = await scalar(`select id from produccion.track_members where name='EspNotif0050'`);
const nIdea = await scalar(`select id from produccion.ideas where track='real' limit 1`);
await db.query(`delete from produccion.notifications where entity_id=$1`, [nIdea]);
await db.query(`delete from produccion.idea_assignments where idea_id=$1 and member_id=$2`, [nIdea, nM]);
await db.query(`insert into produccion.idea_assignments (idea_id, member_id) values ($1,$2)`, [nIdea, nM]);
eq("asignar dispara task_assigned al asignado", Number(await scalar(
  `select count(*) from produccion.notifications where entity_id=$1 and type='task_assigned' and recipient_id=$2`, [nIdea, nP])), 1);

// scope: un lead 'my_track' sólo recibe SU track (arregla el firehose).
const lrP = "00000000-0000-0000-0000-0000000000f1", lnP = "00000000-0000-0000-0000-0000000000f2";
await db.exec(`
  insert into produccion.profiles (id,email,full_name,role) values
   ('${lrP}','lrn@runna.mx','LeadReal','lead'),('${lnP}','lnn@runna.mx','LeadNormal','lead') on conflict (id) do nothing;
  insert into produccion.track_members (track,name,color,role,profile_id) values
   ('real','LeadRealN','#775cbf','lead','${lrP}'),('normal','LeadNormalN','#775cbf','lead','${lnP}') on conflict do nothing;
`);
eq("un lead nuevo arranca con notify_scope='my_track' (trigger 0050)",
   await scalar(`select notify_scope from produccion.profiles where id='${lrP}'`), "my_track");
await db.query(`delete from produccion.notifications where entity_id=$1`, [nIdea]);
await db.exec(`select set_config('produccion.acting_member','',false);`);
await db.query(`update produccion.ideas set status='in_progress' where id=$1`, [nIdea]);
await db.query(`update produccion.ideas set status='under_review' where id=$1`, [nIdea]);
eq("el lead del track REAL recibe la revisión de una tarea real", Number(await scalar(
  `select count(*) from produccion.notifications where entity_id=$1 and recipient_id=$2`, [nIdea, lrP])), 1);
eq("el lead de OTRO track (normal) NO la recibe — scope my_track", Number(await scalar(
  `select count(*) from produccion.notifications where entity_id=$1 and recipient_id=$2`, [nIdea, lnP])), 0);

// watch_all: un admin con notify_watch_all recibe hasta eventos que no son su tarea.
const awP = "00000000-0000-0000-0000-0000000000f3";
await db.exec(`
  insert into produccion.profiles (id,email,full_name,role,notify_watch_all,notify_scope)
   values ('${awP}','awn@runna.mx','AdminWatch','admin',true,'all')
   on conflict (id) do update set notify_watch_all=true, notify_scope='all';
`);
await db.query(`delete from produccion.notifications where entity_id=$1`, [nIdea]);
await db.exec(`select set_config('produccion.acting_member','',false);`);
// nIdea está en 'under_review' (de la prueba de scope). Pre-aprobar (0127) y luego la
// transición VÁLIDA → 'completed' (aprobar) dispara task_approved: el admin watch_all NO es
// asignado de la tarea, así que sólo la pata (d) del fan_out se la entrega.
await db.query(`update produccion.ideas set status='pre_approved' where id=$1`, [nIdea]);
eq("entrar a Pre-aprobados no manda ningún aviso", Number(await scalar(
  `select count(*) from produccion.notifications where entity_id=$1`, [nIdea])), 0);
await db.query(`update produccion.ideas set status='completed' where id=$1`, [nIdea]);
eq("admin con watch_all recibe un evento donde NO es stakeholder (task_approved)", Number(await scalar(
  `select count(*) from produccion.notifications where entity_id=$1 and recipient_id=$2`, [nIdea, awP])), 1);

// ── Notificación al CLIENTE (0051): publicar avisa al cliente con ready_for_review ──
console.log("\n▶ Notificación al cliente 0051 — ready_for_review al publicar");
const cliP = "00000000-0000-0000-0000-0000000000f4";
const cliId = await scalar(
  `select b.client_id from produccion.ideas i join produccion.briefs b on b.id=i.brief_id where i.id=$1`, [nIdea]);
await db.query(
  `insert into produccion.profiles (id,email,full_name,role,client_id)
   values ($1,'cli@didi.mx','Cliente DiDi','client',$2) on conflict (id) do nothing`, [cliP, cliId]);
eq("un cliente nuevo arranca con la pref ready_for_review sembrada (trigger 0051)", Number(await scalar(
  `select count(*) from produccion.notification_prefs where profile_id=$1 and event_type='ready_for_review' and email`, [cliP])), 1);
await db.query(`delete from produccion.notifications where entity_id=$1`, [nIdea]);
await db.exec(`select set_config('produccion.acting_member','',false);`);
await db.query(`update produccion.ideas set status='published' where id=$1`, [nIdea]); // completed→published (válido)
eq("publicar avisa al CLIENTE con ready_for_review", Number(await scalar(
  `select count(*) from produccion.notifications where entity_id=$1 and type='ready_for_review' and recipient_id=$2`, [nIdea, cliP])), 1);
eq("la URL del aviso al cliente apunta al PORTAL",
  await scalar(`select url from produccion.notifications where entity_id=$1 and type='ready_for_review' and recipient_id=$2`, [nIdea, cliP]),
  await scalar(`select '/'||c.slug||'/portal' from produccion.clients c
                 join produccion.briefs b on b.client_id=c.id join produccion.ideas i on i.brief_id=b.id where i.id=$1`, [nIdea]));
eq("el cliente NO recibe el task_published INTERNO (ese va a los asignados)", Number(await scalar(
  `select count(*) from produccion.notifications where entity_id=$1 and type='task_published' and recipient_id=$2`, [nIdea, cliP])), 0);

// ── 0061: el actor no se avisa a sí mismo · dados de baja sin avisos · rpc_set_assignees ──
// Contrato, no columnas: quien MUEVE una tarea no recibe su propio aviso por la pata (a)
// (antes sólo la (d) lo excluía); una persona dada de baja no recibe nada; asignar por
// RPC fija al actor (sin "se te asignó" a uno mismo) y sella es_lead/assigned_by.
console.log("\n▶ Avisos 0061 — actor excluido en (a), inactivos fuera, rpc_set_assignees, candado de rutinas");
{
  const leadM = await scalar(`select id from produccion.track_members where name='LeadRealN'`);
  // nIdea está en 'published'. El LEAD REAL (perfil lrP, scope my_track) la mueve a
  // in_corrections como "cambios del cliente" (notify_to_lead) → pata (a): avisa a los
  // admins/leads en scope… menos al ACTOR.
  await db.query(`delete from produccion.notifications where entity_id=$1`, [nIdea]);
  await db.query(`select set_config('produccion.acting_member',$1,false)`, [leadM]);
  await db.query(`select set_config('produccion.notify_to_lead','true',false)`);
  await db.query(`update produccion.ideas set status='in_corrections' where id=$1`, [nIdea]);
  await db.query(`select set_config('produccion.notify_to_lead','false',false)`);
  await db.exec(`select set_config('produccion.acting_member','',false);`);
  eq("(a) el lead que ACTÚA no recibe su propio aviso", Number(await scalar(
    `select count(*) from produccion.notifications where entity_id=$1 and recipient_id=$2`, [nIdea, lrP])), 0);
  eq("(a)/(d) el admin watch_all (no es el actor) SÍ lo recibe — el trigger disparó", Number(await scalar(
    `select count(*) from produccion.notifications where entity_id=$1 and recipient_id=$2`, [nIdea, awP])), 1);

  // (c) un asignado DADO DE BAJA no recibe la aprobación (antes sí: sin filtro active).
  await db.query(`update produccion.track_members set active=false where id=$1`, [nM]);
  await db.query(`delete from produccion.notifications where entity_id=$1`, [nIdea]);
  await db.query(`update produccion.ideas set status='in_progress' where id=$1`, [nIdea]);
  await db.query(`update produccion.ideas set status='under_review' where id=$1`, [nIdea]);
  await db.query(`update produccion.ideas set status='pre_approved' where id=$1`, [nIdea]);
  await db.query(`update produccion.ideas set status='completed' where id=$1`, [nIdea]);
  eq("(c) un asignado dado de baja NO recibe task_approved", Number(await scalar(
    `select count(*) from produccion.notifications where entity_id=$1 and recipient_id=$2 and type='task_approved'`, [nIdea, nP])), 0);
  await db.query(`update produccion.track_members set active=true where id=$1`, [nM]);

  // rpc_notificar_brief: un asignado dado de baja tampoco recibe "Nuevo brief".
  await db.query(`update produccion.track_members set active=false where id=$1`, [MEM_VERO]);
  await db.query(`delete from produccion.notifications where type='brief_created'`);
  eq("rpc_notificar_brief no avisa a un asignado dado de baja",
     Number(await scalar(`select produccion.rpc_notificar_brief($1)`, [BRIEF])), 0);
  await db.query(`update produccion.track_members set active=true where id=$1`, [MEM_VERO]);

  // rpc_set_assignees: el lead se pone a sí mismo → sin "se te asignó"; sella es_lead y assigned_by.
  await db.query(`delete from produccion.notifications where entity_id=$1`, [nIdea]);
  await db.query(`select produccion.rpc_set_assignees($1,$2,$3::uuid[],$4,$5)`, [nIdea, leadM, `{${nM}}`, leadM, lrP]);
  eq("auto-asignación del lead: sin task_assigned para él mismo", Number(await scalar(
    `select count(*) from produccion.notifications where entity_id=$1 and type='task_assigned' and recipient_id=$2`, [nIdea, lrP])), 0);
  eq("es_lead sellado en el lead",
     await scalar(`select es_lead from produccion.idea_assignments where idea_id=$1 and member_id=$2`, [nIdea, leadM]), true);
  eq("assigned_by = perfil del actor",
     await scalar(`select assigned_by from produccion.idea_assignments where idea_id=$1 and member_id=$2`, [nIdea, leadM]), lrP);
  eq("el especialista que ya estaba conserva su fila (DIFF) y no es lead", Number(await scalar(
    `select count(*) from produccion.idea_assignments where idea_id=$1 and member_id=$2 and not es_lead`, [nIdea, nM])), 1);
  // Asignar a OTRO sí avisa (el actor no es el destinatario): el trigger sigue vivo.
  await db.query(`delete from produccion.idea_assignments where idea_id=$1 and member_id=$2`, [nIdea, nM]);
  await db.query(`delete from produccion.notifications where entity_id=$1`, [nIdea]);
  await db.query(`select produccion.rpc_set_assignees($1,$2,$3::uuid[],$4,$5)`, [nIdea, leadM, `{${nM}}`, leadM, lrP]);
  eq("asignar a otra persona SÍ dispara task_assigned para ella", Number(await scalar(
    `select count(*) from produccion.notifications where entity_id=$1 and type='task_assigned' and recipient_id=$2`, [nIdea, nP])), 1);
  // El conjunto deseado manda: quitar al lead lo saca.
  await db.query(`select produccion.rpc_set_assignees($1,null,$2::uuid[],$3,$4)`, [nIdea, `{${nM}}`, leadM, lrP]);
  eq("quitar al lead lo saca del conjunto", Number(await scalar(
    `select count(*) from produccion.idea_assignments where idea_id=$1 and member_id=$2`, [nIdea, leadM])), 0);

  // Candado completo (I6): ninguna rutina ni tabla de produccion con privilegio a PUBLIC
  // (grantee vacío en el ACL) — el test 0056 sólo miraba anon/authenticated por nombre.
  eq("ninguna rutina de produccion es ejecutable por PUBLIC", Number(await scalar(
    `select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace
      where n.nspname='produccion'
        and (p.proacl is null or exists (select 1 from unnest(p.proacl) a where a::text like '=%'))`)), 0);
  eq("ninguna tabla/vista de produccion con privilegio a PUBLIC", Number(await scalar(
    `select count(*) from pg_class c join pg_namespace ns on ns.oid=c.relnamespace
      where ns.nspname='produccion' and c.relkind in ('r','v')
        and exists (select 1 from unnest(c.relacl) a where a::text like '=%')`)), 0);
}

// ── Papelera de 30 días (0057) ──────────────────────────────────────────────
// Lo que importa probar no es "la columna existe", sino el CONTRATO: lo borrado
// desaparece de las superficies, vuelve entero al restaurar, y el corte de 30 días
// separa lo recuperable de lo purgable.
console.log("\n▶ Papelera 30 días (0057)");
{
  const pBrief = "00000000-0000-0000-0000-0000000fa001";
  const pFam = "00000000-0000-0000-0000-0000000fa002";
  const pIdea1 = "00000000-0000-0000-0000-0000000fa011";
  const pIdea2 = "00000000-0000-0000-0000-0000000fa012";
  await db.query(
    `insert into produccion.briefs (id, client_id, code, title) values ($1,$2,'PAPEL-01','Papelera')`,
    [pBrief, CLIENT],
  );
  await db.query(
    `insert into produccion.idea_families (id, brief_id, letter) values ($1,$2,'P')`,
    [pFam, pBrief],
  );
  let vn = 0;
  for (const [id, base] of [[pIdea1, "PAP1"], [pIdea2, "PAP2"]]) {
    await db.query(
      `insert into produccion.ideas (id, family_id, brief_id, variant_number, naming_kind, naming_base, genero_code, mes_code)
       values ($1,$2,$3,$4,'real',$5,'RE','AGO')`,
      [id, pFam, pBrief, ++vn, base],
    );
  }
  const enBoard = async (id) =>
    Number(await scalar(`select count(*) from produccion.board_tasks where id=$1`, [id]));

  eq("board_tasks ve una tarea viva", await enBoard(pIdea1), 1);

  // Sellar UNA tarea (borrado individual)
  await db.query(`update produccion.ideas set deleted_at=now() where id=$1`, [pIdea1]);
  eq("una tarea en la papelera SALE de board_tasks", await enBoard(pIdea1), 0);
  eq("su hermana viva sigue en board_tasks", await enBoard(pIdea2), 1);
  eq(
    "sus hijos NO se tocaron (se llega a ellos por la tarea)",
    Number(await scalar(`select count(*) from produccion.ideas where id=$1`, [pIdea1])),
    1,
  );

  // Restaurar
  await db.query(`update produccion.ideas set deleted_at=null where id=$1`, [pIdea1]);
  eq("restaurar la devuelve a board_tasks", await enBoard(pIdea1), 1);

  // Sellar el BRIEF con su árbol (lo que hace eliminarBrief)
  const sello = await scalar(`select now()`);
  await db.query(`update produccion.ideas set deleted_at=$2 where brief_id=$1 and deleted_at is null`, [pBrief, sello]);
  await db.query(`update produccion.briefs set deleted_at=$2 where id=$1`, [pBrief, sello]);
  eq("borrar el brief saca TODAS sus tareas del board", await enBoard(pIdea1), 0);
  eq("…también la segunda", await enBoard(pIdea2), 0);

  // Restaurar el brief devuelve sólo lo sellado en ESE instante (el árbol que se fue con él)
  await db.query(`update produccion.ideas set deleted_at=null where brief_id=$1 and deleted_at=$2`, [pBrief, sello]);
  await db.query(`update produccion.briefs set deleted_at=null where id=$1`, [pBrief]);
  eq("restaurar el brief devuelve su árbol completo", await enBoard(pIdea1) + await enBoard(pIdea2), 2);

  // El corte de 30 días: 29 días = recuperable, 31 = purgable
  await db.query(`update produccion.ideas set deleted_at=now()-interval '29 days' where id=$1`, [pIdea1]);
  await db.query(`update produccion.ideas set deleted_at=now()-interval '31 days' where id=$1`, [pIdea2]);
  const corte = `now()-interval '30 days'`;
  eq(
    "a los 29 días sigue siendo recuperable",
    Number(await scalar(`select count(*) from produccion.ideas where id=$1 and deleted_at >= ${corte}`, [pIdea1])),
    1,
  );
  eq(
    "a los 31 días ya es purgable",
    Number(await scalar(`select count(*) from produccion.ideas where id=$1 and deleted_at < ${corte}`, [pIdea2])),
    1,
  );
  // La purga perezosa borra DURO lo vencido (y sólo eso)
  await db.query(`delete from produccion.ideas where deleted_at < ${corte}`);
  eq(
    "la purga elimina la vencida",
    Number(await scalar(`select count(*) from produccion.ideas where id=$1`, [pIdea2])),
    0,
  );
  eq(
    "la purga NO toca la de 29 días",
    Number(await scalar(`select count(*) from produccion.ideas where id=$1`, [pIdea1])),
    1,
  );

  // ── Re-importar del sheet una tarea que está en la papelera (regresión 2026-09-01) ──
  // El dedup del sync salta lo que ya importó mirando `staged_rows.idea_id`. Con el
  // borrado DURO, el FK `on delete set null` limpiaba ese vínculo solo y la fila se
  // podía reimportar. Con el borrado suave la idea sigue ahí, así que el dedup tiene
  // que mirar el ESTADO de la idea, no sólo el vínculo — si no, borrar una tarea la
  // vuelve imposible de traer del sheet para siempre (lo que reportó Pedro).
  {
    await db.query(`update produccion.ideas set deleted_at=null where id=$1`, [pIdea1]);
    await db.query(
      `insert into produccion.staged_rows (client_id, source_tab, natural_key, row_hash, data, idea_id)
       values ($1,'Real (01/09)','KEY-PAP-1','hash1','{}'::jsonb,$2)`,
      [CLIENT, pIdea1],
    );
    // "Ya sincronizada" = HAY UNA TAREA VIVA detrás. Un INNER JOIN lo expresa: si no
    // hay idea (vínculo nulo) o está sellada, no hay fila → importable.
    const dedup = async () =>
      Number(await scalar(
        `select count(*) from produccion.staged_rows s
           join produccion.ideas i on i.id = s.idea_id
          where s.natural_key='KEY-PAP-1' and i.deleted_at is null`));

    eq("con la tarea VIVA el sync la salta (ya importada)", await dedup(), 1);
    await db.query(`update produccion.ideas set deleted_at=now() where id=$1`, [pIdea1]);
    eq("con la tarea EN LA PAPELERA el sync la deja reimportar", await dedup(), 0);
    await db.query(`update produccion.ideas set deleted_at=null where id=$1`, [pIdea1]);
    eq("al RESTAURARLA el vínculo vuelve a valer solo (sin duplicar)", await dedup(), 1);

    // EL CASO QUE FALLÓ EN PROD (2026-09-01): la fila quedó HUÉRFANA porque su tarea se
    // borró en DURO antes de que existiera la papelera (el FK `on delete set null` la
    // desvinculó). Mirar sólo `idea_id is not null` la daba por sincronizada y el preview
    // decía "sin cambios" para siempre. Sin tarea detrás = importable.
    await db.query(`update produccion.staged_rows set idea_id=null where natural_key='KEY-PAP-1'`);
    eq("una fila HUÉRFANA (borrado duro viejo) se puede reimportar", await dedup(), 0);
    // …y la simetría con el borrado DURO de verdad: al purgar, la fila queda huérfana sola.
    // (pIdea2 ya no existe: se la llevó el assert de la purga de arriba, así que va una nueva.)
    const pIdea3 = "00000000-0000-0000-0000-0000000fa013";
    await db.query(
      `insert into produccion.ideas (id, family_id, brief_id, variant_number, naming_kind, naming_base, genero_code, mes_code)
       values ($1,$2,$3,9,'real','PAP3','RE','AGO')`,
      [pIdea3, pFam, pBrief],
    );
    await db.query(
      `insert into produccion.staged_rows (client_id, source_tab, natural_key, row_hash, data, idea_id)
       values ($1,'Real (01/09)','KEY-PAP-2','hash2','{}'::jsonb,$2)`,
      [CLIENT, pIdea3],
    );
    await db.query(`delete from produccion.ideas where id=$1`, [pIdea3]);
    eq("purgar la tarea desvincula su fila (FK set null) → reimportable",
       Number(await scalar(
         `select count(*) from produccion.staged_rows where natural_key='KEY-PAP-2' and idea_id is null`)), 1);
  }

  // Limpieza: no dejar fixtures que ensucien otros asserts si se reordena el archivo
  await db.query(`delete from produccion.staged_rows where natural_key like 'KEY-PAP-%'`);
  await db.query(`delete from produccion.briefs where id=$1`, [pBrief]);
}

// ── brief_estado (0060): "en curso" calculado en la BD, MISMA regla que bundle.ts ──
// Lo que importa es el CONTRATO con greenlitDeBundle(): si la vista y el JS discreparan,
// la lista de briefs enseñaría (u ocultaría) briefs distintos según quién calcule.
console.log("\n▶ brief_estado (0060) — contrato con greenlitDeBundle()");
{
  const eBrief = "00000000-0000-0000-0000-0000000be001";
  const eFam = "00000000-0000-0000-0000-0000000be002";
  const eIdea1 = "00000000-0000-0000-0000-0000000be011";
  const eIdea2 = "00000000-0000-0000-0000-0000000be012";
  const eVacio = "00000000-0000-0000-0000-0000000be003";
  await db.query(`insert into produccion.briefs (id, client_id, code, title) values ($1,$2,'BE-01','Estado')`, [eBrief, CLIENT]);
  await db.query(`insert into produccion.briefs (id, client_id, code, title) values ($1,$2,'BE-02','Vacío')`, [eVacio, CLIENT]);
  await db.query(`insert into produccion.idea_families (id, brief_id, letter) values ($1,$2,'E')`, [eFam, eBrief]);
  let vn = 0;
  for (const [id, base] of [[eIdea1, "EST1"], [eIdea2, "EST2"]]) {
    await db.query(
      `insert into produccion.ideas (id, family_id, brief_id, variant_number, naming_kind, naming_base, genero_code, mes_code)
       values ($1,$2,$3,$4,'real',$5,'RE','AGO')`,
      [id, eFam, eBrief, ++vn, base],
    );
  }
  const estado = async (id) => (await q(`select n_tareas, n_pendientes, greenlit_at from produccion.brief_estado where brief_id=$1`, [id]))[0];
  // Lo que diría el JS con las mismas filas (board_tasks expone status + delivered_at).
  const enJs = async (id) => greenlitDeBundle(
    await q(`select status, delivered_at from produccion.board_tasks where brief_id=$1`, [id]),
  );
  const iso = (v) => (v ? new Date(v).toISOString() : null);
  // El trigger de transiciones no deja saltar todo → delivered: se recorre el camino.
  const entregar = async (id, fecha) => {
    for (const st of ["in_progress", "under_review", "pre_approved", "completed"]) await db.query(`update produccion.ideas set status=$2 where id=$1`, [id, st]);
    await db.query(`update produccion.ideas set status='delivered', delivered_at=$2 where id=$1`, [id, fecha]);
  };

  let e = await estado(eBrief);
  eq("2 tareas vivas", Number(e.n_tareas), 2);
  eq("2 pendientes", Number(e.n_pendientes), 2);
  eq("sin entregar → greenlit_at null", e.greenlit_at, null);
  eq("…igual que el JS", await enJs(eBrief), null);

  const v = await estado(eVacio);
  eq("brief sin tareas: 0 tareas", Number(v.n_tareas), 0);
  eq("brief sin tareas NO es greenlit (por vacuidad)", v.greenlit_at, null);

  // Entregar UNA: sigue en curso
  await entregar(eIdea1, "2026-08-20T10:00:00Z");
  e = await estado(eBrief);
  eq("1 pendiente tras entregar una", Number(e.n_pendientes), 1);
  eq("una entregada de dos → sigue sin greenlit", e.greenlit_at, null);

  // Entregar la otra más tarde: greenlit = la ÚLTIMA entrega
  await entregar(eIdea2, "2026-08-25T10:00:00Z");
  e = await estado(eBrief);
  eq("0 pendientes", Number(e.n_pendientes), 0);
  eq("greenlit_at = la última entrega", iso(e.greenlit_at), "2026-08-25T10:00:00.000Z");
  eq("…igual que greenlitDeBundle()", iso(await enJs(eBrief)), iso(e.greenlit_at));

  // delivered SIN fecha (anómalo) cuenta como pendiente — igual que el JS
  await db.query(`update produccion.ideas set delivered_at=null where id=$1`, [eIdea2]);
  e = await estado(eBrief);
  eq("delivered sin fecha → pendiente", Number(e.n_pendientes), 1);
  eq("…y el JS tampoco lo da por greenlit", await enJs(eBrief), null);
  await db.query(`update produccion.ideas set delivered_at='2026-08-25T10:00:00Z' where id=$1`, [eIdea2]);

  // Papelera: una tarea sellada no cuenta (ni como pendiente ni como entregada)
  await db.query(`update produccion.ideas set deleted_at=now() where id=$1`, [eIdea1]);
  e = await estado(eBrief);
  eq("tarea en la papelera no cuenta", Number(e.n_tareas), 1);
  eq("…el brief queda greenlit por la viva", iso(e.greenlit_at), "2026-08-25T10:00:00.000Z");
  eq("…igual que el JS (board_tasks tampoco la ve)", iso(await enJs(eBrief)), iso(e.greenlit_at));

  // Brief sellado: desaparece de la vista
  await db.query(`update produccion.briefs set deleted_at=now() where id=$1`, [eBrief]);
  eq("brief en la papelera sale de brief_estado", (await q(`select 1 from produccion.brief_estado where brief_id=$1`, [eBrief])).length, 0);

  // (El grant público lo vigila el test "Candado RLS 0056", que barre TODAS las
  // relaciones de produccion justo tras las migraciones — incluida esta vista.)

  await db.query(`delete from produccion.briefs where id in ($1,$2)`, [eBrief, eVacio]);
}

// ── Live refresh (0062) — Realtime Broadcast, un canal privado por persona ──
console.log("\n▶ Live refresh 0062 — quién recibe el aviso de 'algo cambió'");
{
  // PGlite no trae el esquema `realtime`. Hasta aquí, cada update de ideas ya pasó por el
  // trigger con `realtime.send` INEXISTENTE — y no tumbó nada (eso ya quedó probado por
  // todo lo de arriba). Ahora se SIMULA `realtime.send` guardando en una tabla, para probar
  // el FAN-OUT real: quién recibe qué, y que un no-cambio no avisa.
  await db.exec(`create schema if not exists realtime;
    create table realtime._enviados (topic text, event text, payload jsonb);
    create function realtime.send(payload jsonb, event text, topic text, private boolean default true)
      returns void language sql as $$ insert into realtime._enviados values (topic, event, payload) $$;`);
  const enviados = async () => q(`select topic, event, payload from realtime._enviados order by topic`);
  const limpiar = async () => db.exec(`delete from realtime._enviados`);

  // Fixtures: una tarea viva con cliente; una cuenta de cliente de ESE cliente y otra de
  // un cliente ajeno (no debe enterarse); un miembro del equipo dado de baja (tampoco).
  const lIdea = await scalar(`select i.id from produccion.ideas i join produccion.briefs b on b.id=i.brief_id
                               where i.deleted_at is null and b.client_id is not null limit 1`);
  const lClient = await scalar(`select b.client_id from produccion.ideas i join produccion.briefs b on b.id=i.brief_id where i.id=$1`, [lIdea]);
  const lSlug = await scalar(`select slug from produccion.clients where id=$1`, [lClient]);
  const cliMio = "aaaaaaaa-0062-4000-8000-000000000001";
  const cliAjeno = "aaaaaaaa-0062-4000-8000-000000000002";
  const bajado = "aaaaaaaa-0062-4000-8000-000000000003";
  const otroClient = await scalar(`insert into produccion.clients (name, slug) values ('Ajeno 0062','ajeno-0062') returning id`);
  await db.exec(`insert into produccion.profiles (id,email,full_name,role,client_id) values
      ('${cliMio}','cli-mio-0062@x.mx','Cliente Mío','client','${lClient}'),
      ('${cliAjeno}','cli-ajeno-0062@x.mx','Cliente Ajeno','client','${otroClient}');
    insert into produccion.profiles (id,email,full_name,role,active) values ('${bajado}','baja-0062@x.mx','Dado de Baja','creative',false);`);
  // Destinatarios esperados = equipo activo + TODAS las cuentas activas de ese cliente (los
  // fixtures de arriba ya dejaron alguna): el cliente ajeno y el dado de baja quedan fuera.
  const destinatarios = Number(await scalar(`select count(*) from produccion.profiles
      where active and (role <> 'client' or client_id = $1)`, [lClient]));
  const equipoActivo = destinatarios - 1; // -1 = la cuenta cliMio; se suma explícito abajo

  // Cambio de estado real → 1 aviso por persona del equipo activo + la cuenta del cliente dueño.
  await limpiar();
  const antes = await scalar(`select status from produccion.ideas where id=$1`, [lIdea]);
  await db.exec(`select set_config('produccion.lead_override','on',false)`);
  await db.query(`update produccion.ideas set status = case when status='in_progress' then 'under_review' else 'in_progress' end::produccion.asset_status where id=$1`, [lIdea]);
  await db.exec(`select set_config('produccion.lead_override','',false)`);
  let msgs = await enviados();
  eq("status: equipo activo + cliente dueño = destinatarios", msgs.length, equipoActivo + 1);
  ok("status: el cliente dueño recibe", msgs.some((m) => m.topic === `greenlight:user:${cliMio}`));
  ok("status: el cliente AJENO no recibe", !msgs.some((m) => m.topic === `greenlight:user:${cliAjeno}`));
  ok("status: el dado de baja no recibe", !msgs.some((m) => m.topic === `greenlight:user:${bajado}`));
  ok("status: todos los topics llevan el prefijo greenlight:user:", msgs.every((m) => m.topic.startsWith("greenlight:user:")));
  eq("status: evento 'cambio'", msgs[0]?.event, "cambio");
  eq("status: payload.kind = update", msgs[0]?.payload?.kind, "update");
  ok("status: payload lleva el slug del cliente", (msgs[0]?.payload?.client_slugs ?? []).includes(lSlug));
  ok("status: payload lleva el id de la tarea", (msgs[0]?.payload?.idea_ids ?? []).includes(lIdea));
  ok("status: el payload NO lleva contenido (ni concepto ni guión)", !("concepto" in (msgs[0]?.payload ?? {})) && !("nombre" in (msgs[0]?.payload ?? {})));
  await db.exec(`select set_config('produccion.lead_override','on',false)`);
  await db.query(`update produccion.ideas set status=$2 where id=$1`, [lIdea, antes]);
  await db.exec(`select set_config('produccion.lead_override','',false)`);

  // Un update que NO cambia nada de lo vigilado → silencio (ni por sentencia).
  await limpiar();
  await db.query(`update produccion.ideas set notas = coalesce(notas,'') || ' ' where id=$1`, [lIdea]);
  eq("columna no vigilada (notas) → 0 avisos", (await enviados()).length, 0);
  await db.query(`update produccion.ideas set deleted_at = deleted_at where id=$1`, [lIdea]);
  eq("set deleted_at = deleted_at (sin cambio real) → 0 avisos", (await enviados()).length, 0);

  // Papelera y restaurar: sí avisan (la tarea aparece/desaparece de tableros).
  await db.query(`update produccion.ideas set deleted_at = now() where id=$1`, [lIdea]);
  eq("a la papelera → avisa", (await enviados()).length, equipoActivo + 1);
  await limpiar();
  await db.query(`update produccion.ideas set deleted_at = null where id=$1`, [lIdea]);
  eq("restaurar → avisa", (await enviados()).length, equipoActivo + 1);

  // Asignación: insertar / quitar en idea_assignments avisa con kind=assign, UNA vez por
  // sentencia aunque entren varias filas.
  await limpiar();
  const m1 = await scalar(`select id from produccion.track_members where active order by name limit 1`);
  const m2 = await scalar(`select id from produccion.track_members where active order by name offset 1 limit 1`);
  await db.query(`delete from produccion.idea_assignments where idea_id=$1`, [lIdea]);
  await limpiar();
  await db.query(`insert into produccion.idea_assignments (idea_id, member_id, es_lead) values ($1,$2,false),($1,$3,false)`, [lIdea, m1, m2]);
  msgs = await enviados();
  eq("asignar 2 personas en una sentencia → 1 aviso por destinatario", msgs.length, equipoActivo + 1);
  eq("asignación: payload.kind = assign", msgs[0]?.payload?.kind, "assign");
  ok("asignación: payload lleva la tarea una sola vez", (msgs[0]?.payload?.idea_ids ?? []).filter((x) => x === lIdea).length === 1);
  // UPDATE en idea_assignments: sólo un cambio REAL (quién / es_lead) avisa.
  await limpiar();
  await db.query(`update produccion.idea_assignments set es_lead = es_lead where idea_id=$1`, [lIdea]);
  eq("update sin cambio real en asignaciones → 0 avisos", (await enviados()).length, 0);
  await db.query(`update produccion.idea_assignments set es_lead = true where idea_id=$1 and member_id=$2`, [lIdea, m1]);
  eq("cambiar es_lead → avisa", (await enviados()).length, equipoActivo + 1);
  await limpiar();
  await db.query(`delete from produccion.idea_assignments where idea_id=$1`, [lIdea]);
  eq("quitar asignación → avisa", (await enviados()).length, equipoActivo + 1);

  // El candado 0061 sigue cerrado para lo nuevo: sin EXECUTE a PUBLIC. (La simulación
  // "RLS enforcement" de arriba concede EXECUTE a `authenticated` a TODAS las rutinas, así
  // que aquí se mira PUBLIC, igual que el barrido I6.)
  eq("las rutinas live_* no son ejecutables por PUBLIC", Number(await scalar(`
    select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'produccion' and p.proname like 'live\\_%'
       and (p.proacl is null or exists (select 1 from unnest(p.proacl) a where a::text like '=%'))`)), 0);

  await db.query(`delete from produccion.profiles where id in ($1,$2,$3)`, [cliMio, cliAjeno, bajado]);
  await db.query(`delete from produccion.clients where id=$1`, [otroClient]);
}

// ── 0077 — la cancha del lead es una BANDERA con ciclo de vida (no "hubo cambios alguna vez") ──
console.log("\n▶ 0077 — cambios del cliente: cancha del lead, enrutado y pastilla");
{
  await db.exec(`select set_config('produccion.notify_to_lead','',false);
                 select set_config('produccion.acting_member','',false);
                 select set_config('request.jwt.claims','{"role":"service_role"}',false)`);
  const I = flIdea;
  const m = async (name) => scalar(`select id from produccion.track_members where name=$1`, [name]);
  const galie = await m("Galie"), mony = await m("Mony");
  const leadM = await scalar(
    `select id from produccion.track_members where role='lead' and active and (track='real' or 'real'=any(tracks)) limit 1`);
  const flag = async () => scalar(`select cambios_cliente_en_lead from produccion.ideas where id=$1`, [I]);
  const avisos = async () => (await q(
    `select n.title, n.body, tm.name from produccion.notifications n
       left join produccion.track_members tm on tm.id = n.recipient_member_id
      where n.entity_id=$1`, [I]));
  const mover = (to) => db.query(`select produccion.rpc_move_task($1,$2,true,null,'test 0077',null)`, [I, to]);
  const enviarCliente = async (body) => {
    await db.query(`insert into produccion.comments (idea_id, body, kind) values ($1,$2,'client_change')`, [I, body]);
    return scalar(`select produccion.rpc_client_submit_changes($1)::text`, [I]);
  };

  // Punto de partida: lead + Galie asignados, todo lo previo resuelto, publicada.
  await db.query(`select produccion.rpc_set_assignees($1,$2,$3::uuid[],null,null)`, [I, leadM, `{${galie}}`]);
  await db.query(`update produccion.comments set resolved_at=now() where idea_id=$1 and resolved_at is null`, [I]);
  await mover("published");
  await db.query(`update produccion.ideas set published_at=coalesce(published_at,now()), deleted_at=null where id=$1`, [I]);
  await db.query(`delete from produccion.notifications where entity_id=$1`, [I]);

  eq("cliente envía → in_corrections", await enviarCliente("Cambia el hook"), "in_corrections");
  eq("…y prende la cancha del lead", await flag(), true);
  let av = await avisos();
  ok("el aviso NO va a la especialista asignada", !av.some((a) => a.name === "Galie"));
  ok("el aviso dice qué hacer (hacerlos o asignarlos)",
     av.length > 0 && av.every((a) => /asígnalos a un especialista/.test(a.body ?? "")));

  // Cambiar SÓLO el lead (la especialista ya estaba) no enruta.
  await db.query(`select produccion.rpc_set_assignees($1,$2,$3::uuid[],null,null)`, [I, leadM, `{${galie}}`]);
  eq("re-guardar la misma asignación NO enruta", await flag(), true);

  // EL BUG: el lead asigna una especialista NUEVA desde el picker normal → enruta.
  await db.query(`delete from produccion.notifications where entity_id=$1`, [I]);
  await db.query(`select produccion.rpc_set_assignees($1,$2,$3::uuid[],$2,null)`, [I, leadM, `{${galie},${mony}}`]);
  eq("asignar especialista nueva apaga la cancha del lead", await flag(), false);
  eq("…y la tarea sigue En correcciones (no desaparece del portal)",
     await scalar(`select status::text from produccion.ideas where id=$1`, [I]), "in_corrections");
  av = await avisos();
  ok("los especialistas reciben 'Cambios del cliente'",
     ["Galie", "Mony"].every((n) => av.some((a) => a.name === n && /Cambios del cliente/.test(a.title))));
  ok("el lead (actor) no se avisa a sí mismo", !av.some((a) => a.name !== "Galie" && a.name !== "Mony" && /Cambios del cliente/.test(a.title)));

  // "Asignar" del banner a la MISMA persona: enruta explícito y avisa (antes: sin aviso).
  await db.query(`update produccion.ideas set cambios_cliente_en_lead=true where id=$1`, [I]);
  await db.query(`delete from produccion.notifications where entity_id=$1`, [I]);
  eq("enrutar explícito avisa a los 2 especialistas",
     Number(await scalar(`select produccion.rpc_enrutar_cambios_cliente($1,$2)`, [I, leadM])), 2);
  eq("…y apaga la bandera", await flag(), false);
  eq("enrutar sin bandera es no-op", Number(await scalar(`select produccion.rpc_enrutar_cambios_cliente($1,$2)`, [I, leadM])), 0);

  // Salir de in_corrections por cualquier camino apaga la bandera.
  await db.query(`update produccion.ideas set cambios_cliente_en_lead=true where id=$1`, [I]);
  await mover("under_review");
  eq("salir de in_corrections apaga la bandera", await flag(), false);

  // Ronda INTERNA posterior: la tarea con historial de cliente ya NO se esconde.
  await db.query(`insert into produccion.comments (idea_id, body, kind, ronda) values ($1,'interno','correction_request',
                    produccion.correction_next_round($1))`, [I]);
  await scalar(`select produccion.rpc_task_send_corrections($1,null,null)`, [I]);
  eq("ronda interna después de una del cliente: NO es cancha del lead", await flag(), false);

  // Reenviar al cliente cierra TODO lo abierto (cliente + internas).
  await db.query(`update produccion.ideas set cambios_cliente_en_lead=true where id=$1`, [I]);
  eq("reenviar → published", await scalar(`select produccion.rpc_lead_reenvia_cliente($1,$2,null)::text`, [I, leadM]), "published");
  eq("reenviar resolvió también la corrección interna abierta",
     Number(await scalar(`select count(*) from produccion.comments where idea_id=$1 and resolved_at is null
       and (kind='correction_request' or ronda is not null)`, [I])), 0);
  eq("y la bandera queda apagada", await flag(), false);

  // El cliente ya no puede "enviar" fuera de published (pestaña vieja).
  await mover("delivered");
  await db.query(`insert into produccion.comments (idea_id, body, kind) values ($1,'tarde','client_change')`, [I]);
  let rechazado = false;
  try { await scalar(`select produccion.rpc_client_submit_changes($1)`, [I]); } catch { rechazado = true; }
  ok("enviar cambios con la pieza fuera de published se rechaza", rechazado);
  ok("…y no estampa ronda al borrador",
     Number(await scalar(`select count(*) from produccion.comments where idea_id=$1 and body='tarde' and ronda is null`, [I])) === 1);
  await db.query(`delete from produccion.comments where idea_id=$1 and body='tarde'`, [I]);
  await db.exec(`select set_config('request.jwt.claims','',false)`);
}

// ── 0082 — hilo interno bajo cada cambio: se borra con su cambio y nadie lo lee por la API ──
console.log("\n▶ 0082 — respuestas bajo un cambio");
{
  await db.exec(`select set_config('request.jwt.claims','{"role":"service_role"}',false)`);
  const I = flIdea;
  const cambio = await scalar(
    `insert into produccion.comments (idea_id, body, kind) values ($1,'cambia la palabra','correction_request') returning id`,
    [I],
  );
  await db.query(
    `insert into produccion.correccion_respuestas (comment_id, idea_id, body) values ($1,$2,'la puse por el brief'),($1,$2,'ok, déjala')`,
    [cambio, I],
  );
  eq("el hilo guarda 2 respuestas",
     Number(await scalar(`select count(*) from produccion.correccion_respuestas where comment_id=$1`, [cambio])), 2);

  let vacia = false;
  try {
    await db.query(`insert into produccion.correccion_respuestas (comment_id, idea_id, body) values ($1,$2,'   ')`, [cambio, I]);
  } catch { vacia = true; }
  ok("una respuesta en blanco se rechaza", vacia);

  // RLS sin policies: un usuario logueado (o el cliente) no lee el hilo aunque tenga GRANT.
  const anyP = await scalar(`select id from produccion.profiles limit 1`);
  await asRole(anyP);
  eq("authenticated no ve respuestas (RLS)",
     Number(await scalar(`select count(*) from produccion.correccion_respuestas`)), 0);
  await resetRole();

  // Descartar el cambio (borrado duro) se lleva su hilo.
  await db.query(`delete from produccion.comments where id=$1`, [cambio]);
  eq("descartar el cambio borra su hilo",
     Number(await scalar(`select count(*) from produccion.correccion_respuestas where comment_id=$1`, [cambio])), 0);
  await db.exec(`select set_config('request.jwt.claims','',false)`);
}

// ── 0083 — respuestas con el cliente + avisos: quién recibe qué, y qué NO se permite ──
console.log("\n▶ 0083 — respuestas: destino, avisos y candados");
{
  await db.exec(`select set_config('produccion.acting_member','',false);
                 select set_config('request.jwt.claims','{"role":"service_role"}',false)`);
  const I = flIdea;
  const m = async (name) => scalar(`select id from produccion.track_members where name=$1`, [name]);
  const galie = await m("Galie"), mony = await m("Mony");
  const leadM = await scalar(
    `select id from produccion.track_members where role='lead' and active and (track='real' or 'real'=any(tracks)) limit 1`);
  // Cada miembro necesita un perfil para recibir avisos (la campana es por perfil).
  const perfilDe = async (memberId, tag) => {
    let p = await scalar(`select profile_id from produccion.track_members where id=$1`, [memberId]);
    if (!p) {
      p = await scalar(`insert into produccion.profiles (id, email, full_name, role) values (gen_random_uuid(),$1,$1,'creative') returning id`, [`${tag}@0083.test`]);
      await db.query(`update produccion.track_members set profile_id=$2 where id=$1`, [memberId, p]);
    }
    return p;
  };
  const pLead = await perfilDe(leadM, "lead"), pGalie = await perfilDe(galie, "galie"), pMony = await perfilDe(mony, "mony");
  const clientId = await scalar(
    `select b.client_id from produccion.ideas i join produccion.briefs b on b.id=i.brief_id where i.id=$1`, [I]);
  const pCliente = await scalar(
    `insert into produccion.profiles (id, email, full_name, role, client_id) values (gen_random_uuid(),'cliente@0083.test','Cliente','client',$1) returning id`, [clientId]);
  // Otro cliente (otra marca de la agencia) NUNCA debe recibir nada.
  const otroClient = await scalar(`insert into produccion.clients (name, slug) values ('Otro0083','otro0083') returning id`);
  const pOtro = await scalar(
    `insert into produccion.profiles (id, email, full_name, role, client_id) values (gen_random_uuid(),'otro@0083.test','Otro','client',$1) returning id`, [otroClient]);

  await db.query(`select produccion.rpc_set_assignees($1,$2,$3::uuid[],null,null)`, [I, leadM, `{${galie},${mony}}`]);
  await db.query(`delete from produccion.notifications where entity_id=$1`, [I]);
  const interno = await scalar(
    `insert into produccion.comments (idea_id, body, kind, author_member_id) values ($1,'interno 0083','correction_request',$2) returning id`, [I, leadM]);
  const delCliente = await scalar(
    `insert into produccion.comments (idea_id, body, kind, ronda) values ($1,'del cliente 0083','client_change',99) returning id`, [I]);
  const borrador = await scalar(
    `insert into produccion.comments (idea_id, body, kind) values ($1,'borrador 0083','client_change') returning id`, [I]);
  const responder = (c, body, deC, paraC, member, profile) =>
    scalar(`select produccion.rpc_responder_cambio($1,$2,$3,$4,$5,$6,$7)`, [c, I, body, deC, paraC, member, profile]);
  const avisos = async () => (await q(
    `select recipient_id, type, url from produccion.notifications where entity_id=$1 order by created_at`, [I]));
  const rechaza = async (fn) => { try { await fn(); return false; } catch { return true; } };

  // Candados: nada interno cruza al cliente.
  ok("para_cliente en un cambio INTERNO se rechaza", await rechaza(() => responder(interno, "x", false, true, leadM, pLead)));
  ok("de_cliente en un cambio INTERNO se rechaza", await rechaza(() => responder(interno, "x", true, false, null, pCliente)));
  ok("de y para el cliente a la vez se rechaza", await rechaza(() => responder(delCliente, "x", true, true, leadM, pLead)));
  ok("en un BORRADOR del cliente se rechaza", await rechaza(() => responder(borrador, "x", false, false, leadM, pLead)));
  ok("un cambio de OTRA tarea se rechaza",
     await rechaza(() => scalar(`select produccion.rpc_responder_cambio($1,gen_random_uuid(),'x',false,false,null,null)`, [interno])));

  // Interno: Galie contesta → lead + Mony (+ quien pidió el cambio = lead); Galie no.
  await db.query(`delete from produccion.notifications where entity_id=$1`, [I]);
  await responder(interno, "la puse por el brief", false, false, galie, pGalie);
  let a = await avisos();
  const dest = (xs) => new Set(xs.map((x) => x.recipient_id));
  ok("especialista contesta → le llega al lead", dest(a).has(pLead));
  ok("…y al otro especialista", dest(a).has(pMony));
  ok("…no a quien escribió", !dest(a).has(pGalie));
  ok("…y NUNCA al cliente", !dest(a).has(pCliente) && !dest(a).has(pOtro));
  ok("…tipo change_reply con liga a la tarea", a.every((x) => x.type === "change_reply" && /\/tareas\//.test(x.url)));
  eq("…un aviso por persona (sin duplicar al lead autor+asignado)", a.length, dest(a).size);

  // Al cliente sólo si la pieza está en su portal.
  // (La papelera la saca del portal; el guard de estados no deja saltar a in_progress.)
  await db.query(`update produccion.ideas set deleted_at=now() where id=$1`, [I]);
  ok("pieza fuera del portal (papelera) → para_cliente se rechaza",
     await rechaza(() => responder(delCliente, "x", false, true, leadM, pLead)));
  await db.query(`update produccion.ideas set deleted_at=null, published_at=coalesce(published_at, now()) where id=$1`, [I]);

  // Lead → cliente: sólo los perfiles cliente de ESTE cliente.
  await db.query(`delete from produccion.notifications where entity_id=$1`, [I]);
  await responder(delCliente, "lo dejamos así porque…", false, true, leadM, pLead);
  a = await avisos();
  ok("lead contesta al cliente → le llega al cliente", dest(a).has(pCliente));
  ok("…no a otro cliente", !dest(a).has(pOtro));
  ok("…ni al equipo", !dest(a).has(pGalie) && !dest(a).has(pMony) && !dest(a).has(pLead));
  ok("…tipo change_reply_client con liga al portal (marca+brief+tarea)",
     a.length > 0 && a.every((x) => x.type === "change_reply_client" && /\/portal\?marca=.+&brief=.+&tarea=/.test(x.url)));

  // Cliente contesta → los leads + quien del equipo ya le contestó; no los especialistas.
  await db.query(`delete from produccion.notifications where entity_id=$1`, [I]);
  await responder(delCliente, "ok, gracias", true, false, null, pCliente);
  a = await avisos();
  ok("cliente contesta → le llega al lead", dest(a).has(pLead));
  ok("…no a los especialistas", !dest(a).has(pGalie) && !dest(a).has(pMony));
  ok("…ni a sí mismo", !dest(a).has(pCliente));

  // Lo que el portal puede ver: sólo de/para el cliente (la respuesta interna no).
  await responder(delCliente, "nota interna en cambio del cliente", false, false, galie, pGalie);
  eq("en un cambio del cliente, el portal ve 2 de 3 respuestas (la interna no)",
     Number(await scalar(`select count(*) from produccion.correccion_respuestas
       where comment_id=$1 and (de_cliente or para_cliente)`, [delCliente])), 2);

  // Limpieza.
  await db.query(`delete from produccion.comments where id = any($1::uuid[])`, [[interno, delCliente, borrador]]);
  await db.query(`delete from produccion.notifications where entity_id=$1`, [I]);
  await db.query(`delete from produccion.profiles where email like '%@0083.test'`);
  await db.query(`delete from produccion.clients where id=$1`, [otroClient]);
  await db.exec(`select set_config('request.jwt.claims','',false)`);
}

// ── 0084 — correos agrupados: el reclamo de la cola y quién puede tocarlo ──
console.log("\n▶ 0084 — correos agrupados: reclamo de la cola");
{
  const p = await scalar(`insert into produccion.profiles (id, email, full_name, role) values (gen_random_uuid(),'agr@0084.test','Agr','creative') returning id`);
  const n = await scalar(`insert into produccion.notifications (recipient_id, type, title) values ($1,'task_assigned','Prueba 0084') returning id`, [p]);
  const fila = async (extra) => scalar(
    `insert into produccion.notification_deliveries (notification_id, channel, status, not_before, claimed_at, created_at)
     values ($1,'email',$2,$3,$4,coalesce($5, now())) returning id`,
    [n, extra.status ?? "pending", extra.not_before ?? null, extra.claimed_at ?? null, extra.created_at ?? null]);
  const lista   = await fila({});
  const pasada  = await fila({ not_before: new Date(Date.now() - 60_000).toISOString() });
  const espera  = await fila({ not_before: new Date(Date.now() + 5 * 60_000).toISOString() });
  const fresca  = await fila({ status: "sending", claimed_at: new Date().toISOString() });
  const vieja   = await fila({ status: "sending", claimed_at: new Date(Date.now() - 20 * 60_000).toISOString() });
  // Reclamada hace poco pero CREADA hace mucho (esperó su turno): NO está atascada.
  const esperoTurno = await fila({ status: "sending", claimed_at: new Date().toISOString(), created_at: new Date(Date.now() - 30 * 60_000).toISOString() });
  const enviada = await fila({ status: "sent" });
  const terca = await fila({ status: "sending", claimed_at: new Date(Date.now() - 20 * 60_000).toISOString() });
  await db.query(`update produccion.notification_deliveries set intentos=2, claimed_at=claimed_at - interval '1 second' where id=$1`, [terca]);
  const mias = [lista, pasada, espera, fresca, vieja, esperoTurno, enviada, terca];

  const tomadas = new Set((await q(`select id from produccion.rpc_reclamar_emails(200)`)).map((r) => r.id).filter((id) => mias.includes(id)));
  ok("reclama la pendiente", tomadas.has(lista));
  ok("reclama la que ya cumplió su espera", tomadas.has(pasada));
  ok("NO reclama la que espera su turno", !tomadas.has(espera));
  ok("NO reclama una recién reclamada por otro envío", !tomadas.has(fresca));
  ok("rescata la atascada (>15 min desde que se reclamó)", tomadas.has(vieja));
  ok("NO toma por atascada la que esperó turno y se acaba de reclamar", !tomadas.has(esperoTurno));
  ok("NO toca lo ya enviado", !tomadas.has(enviada));
  ok("ya rescatada 2 veces (3 envíos): no se reintenta más…", !tomadas.has(terca));
  eq("…se da por fallida", await scalar(`select status from produccion.notification_deliveries where id=$1`, [terca]), "failed");
  eq("reclamar algo pendiente NO cuenta como intento", Number(await scalar(`select intentos from produccion.notification_deliveries where id=$1`, [lista])), 0);
  eq("rescatar una atascada SÍ cuenta", Number(await scalar(`select intentos from produccion.notification_deliveries where id=$1`, [vieja])), 1);
  eq("lo reclamado queda en 'sending' con su hora de reclamo",
     Number(await scalar(`select count(*) from produccion.notification_deliveries
       where id = any($1::uuid[]) and status='sending' and claimed_at > now() - interval '1 minute'`, [[lista, pasada, vieja]])), 3);
  eq("un segundo reclamo no vuelve a tomar lo mismo",
     (await q(`select id from produccion.rpc_reclamar_emails(200)`)).filter((r) => mias.includes(r.id)).length, 0);

  // ── ¿Sale ya o espera? (rpc_reservar_envio, con candado por dirección) ──
  const reclamada = async () => {
    const id = await fila({});
    // Reclamada hace 1 s: el reloj de PGlite sólo cuenta milisegundos y el clock_timestamp()
    // de la reserva salía IGUAL a este now() (179 de 200); el candado de 0084 lo tomaba por un
    // reclamo de la app vieja y la prueba fallaba 2 de cada 3. Producción cuenta microsegundos.
    await db.query(`update produccion.notification_deliveries set status='sending', claimed_at=now() - interval '1 second' where id=$1`, [id]);
    return id;
  };
  const reservar = async (email, ids) => (await q(`select hasta as h from produccion.rpc_reservar_envio($1, $2::uuid[])`, [email, ids]))[0].h;
  const apartadas = async (email, ids) => (await q(`select ids from produccion.rpc_reservar_envio($1, $2::uuid[])`, [email, ids]))[0].ids;
  const a1 = await reclamada(), a2 = await reclamada();
  eq("primer correo a la dirección: sale ya (dos del mismo lote no se frenan entre sí)", await reservar("Uno@0084.Test ", [a1, a2]), null);
  eq("…y quedan apartadas a esa dirección (minúsculas, sin espacios)",
     Number(await scalar(`select count(*) from produccion.notification_deliveries where id = any($1::uuid[]) and to_email='uno@0084.test' and status='sending'`, [[a1, a2]])), 2);
  const b1 = await reclamada();
  const h = await reservar("uno@0084.test", [b1]);
  ok("otro aviso a la misma persona mientras el primero sale: espera su turno", h !== null);
  eq("…vuelve a la cola con su hora", await scalar(`select status from produccion.notification_deliveries where id=$1`, [b1]), "pending");
  ok("…unos 10 minutos después del primero",
     Number(await scalar(`select extract(epoch from (not_before - now())) from produccion.notification_deliveries where id=$1`, [b1])) > 590);
  await db.query(`update produccion.notification_deliveries set status='sent', sent_at=now() - interval '11 minutes' where id = any($1::uuid[])`, [[a1, a2]]);
  const c1 = await reclamada();
  eq("pasados los 10 minutos, el siguiente sale ya", await reservar("uno@0084.test", [c1]), null);
  const otro = await reclamada();
  eq("otra persona no espera por la primera", await reservar("dos@0084.test", [otro]), null);
  await db.query(`update produccion.notification_deliveries set status='failed' where id=$1`, [otro]);
  const otro2 = await reclamada();
  eq("un envío FALLIDO no cuenta como 'le escribimos'", await reservar("dos@0084.test", [otro2]), null);

  // Sólo se manda lo que de verdad se apartó: una fila que otra corrida ya mandó no vuelve.
  const x1 = await reclamada(), x2 = await reclamada();
  await db.query(`update produccion.notification_deliveries set status='sent', sent_at=now() - interval '1 hour' where id=$1`, [x2]);
  eq("reserva sólo devuelve las filas que siguen siendo suyas", JSON.stringify(await apartadas("tres@0084.test", [x1, x2])), JSON.stringify([x1]));

  // Candado contra la app VIEJA: su reclamo (status→sending sin claimed_at) no toma nada.
  const vieja2 = await fila({});
  const tocadas = await q(`update produccion.notification_deliveries set status='sending' where id=$1 returning id`, [vieja2]);
  eq("el reclamo de la versión vieja no toma la fila", tocadas.length, 0);
  eq("…y sigue pendiente", await scalar(`select status from produccion.notification_deliveries where id=$1`, [vieja2]), "pending");
  const enviadaVieja = await q(`update produccion.notification_deliveries set status='sent', sent_at=now() where id=$1 returning id`, [vieja2]);
  eq("otros cambios de estado (sent) siguen pasando", enviadaVieja.length, 1);

  const puede = async (rol, fn) => scalar(`select has_function_privilege($1, $2, 'execute')`, [rol, fn]);
  // (`authenticated` se prueba antes de "RLS enforcement", que le re-concede todo a propósito.)
  ok("anon NO puede reclamar la cola", !(await puede("anon", "produccion.rpc_reclamar_emails(int)")));
  ok("service_role (la app) sí", await puede("service_role", "produccion.rpc_reclamar_emails(int)"));
  ok("anon NO puede reservar envíos", !(await puede("anon", "produccion.rpc_reservar_envio(text,uuid[])")));
  ok("service_role sí reserva", await puede("service_role", "produccion.rpc_reservar_envio(text,uuid[])"));

  await db.query(`delete from produccion.notifications where id=$1`, [n]);
  await db.query(`delete from produccion.profiles where id=$1`, [p]);
}

// ── 0086 — auditoría del flujo de cambios: lo que la base ahora hace cumplir ──
console.log("\n▶ 0086 — auditoría de cambios y conversaciones");
{
  await db.exec(`select set_config('produccion.acting_member','',false);
                 select set_config('request.jwt.claims','{"role":"service_role"}',false)`);
  const I = flIdea;
  const galie = await scalar(`select id from produccion.track_members where name='Galie'`);
  const leadM = await scalar(
    `select id from produccion.track_members where role='lead' and active and (track='real' or 'real'=any(tracks)) limit 1`);
  const estado = (st) => db.exec(`select set_config('produccion.lead_override','on',false);
    update produccion.ideas set status='${st}', deleted_at=null, published_at=coalesce(published_at, now()) where id='${I}';
    select set_config('produccion.lead_override','',false)`);
  const err = async (fn) => { try { await fn(); return null; } catch (e) { return e.message; } };
  const clientId = await scalar(
    `select b.client_id from produccion.ideas i join produccion.briefs b on b.id=i.brief_id where i.id=$1`, [I]);
  const pCli = await scalar(
    `insert into produccion.profiles (id, email, full_name, role, client_id) values (gen_random_uuid(),'cli@0086.test','Cli','client',$1) returning id`, [clientId]);
  const responder = (c, deC, paraC, member, profile) =>
    scalar(`select produccion.rpc_responder_cambio($1,$2,'x',$3,$4,$5,$6)`, [c, I, deC, paraC, member, profile]);
  await db.query(`delete from produccion.comments where idea_id=$1 and kind in ('client_change','correction_request')`, [I]);
  const cambio = await scalar(
    `insert into produccion.comments (idea_id, body, kind, ronda) values ($1,'cambio 0086','client_change',1) returning id`, [I]);

  // 1. Aprobar con la conversación abierta se niega, con el mismo texto que la app.
  await estado("in_corrections");
  await responder(cambio, false, true, leadM, LEAD);
  await estado("under_review");
  eq("pre-aprobar con el cliente esperando respuesta se niega",
     await err(() => scalar(`select produccion.rpc_task_pre_approve($1,$2,null,null)`, [I, leadM])),
     "No se puede pre-aprobar la pieza todavía: 1 cambio espera respuesta del cliente.");
  await estado("pre_approved");
  eq("y aprobar desde Pre-aprobados también se niega",
     await err(() => scalar(`select produccion.rpc_task_approve($1,$2,null,null)`, [I, leadM])),
     "No se puede aprobar la pieza todavía: 1 cambio espera respuesta del cliente.");
  eq("…y el cambio sigue abierto", await scalar(`select resolved_at is null from produccion.comments where id=$1`, [cambio]), true);

  // 4. El cliente contesta (abierto: sí); y en un cambio cerrado ya no.
  await estado("in_corrections");
  await responder(cambio, true, false, null, pCli);
  await estado("under_review");
  eq("pre-aprobar con el cliente pendiente de decisión se niega",
     await err(() => scalar(`select produccion.rpc_task_pre_approve($1,$2,null,null)`, [I, leadM])),
     'No se puede pre-aprobar la pieza todavía: el cliente contestó en 1 cambio: márcalo aplicado o "Sin cambio (acordado)".');
  await estado("pre_approved");
  eq("y aprobar desde Pre-aprobados también se niega (cliente pendiente de decisión)",
     await err(() => scalar(`select produccion.rpc_task_approve($1,$2,null,null)`, [I, leadM])),
     'No se puede aprobar la pieza todavía: el cliente contestó en 1 cambio: márcalo aplicado o "Sin cambio (acordado)".');

  // 10 + 1. Enviar la pieza: sólo un lead, y no con la conversación abierta.
  await estado("in_corrections");
  eq("un especialista no puede enviar la pieza",
     await err(() => scalar(`select produccion.rpc_lead_reenvia_cliente($1,$2,null)`, [I, galie])),
     "Sólo un lead reenvía al cliente.");
  eq("el lead tampoco, con la conversación abierta",
     await err(() => scalar(`select produccion.rpc_lead_reenvia_cliente($1,null,$2)`, [I, LEAD])),
     'No se puede enviar la pieza todavía: el cliente contestó en 1 cambio: márcalo aplicado o "Sin cambio (acordado)".');

  // Cerrado sin cambio → ya se puede, y el cliente ya no contesta ahí.
  await db.query(`update produccion.comments set resolved_at=now(), sin_cambio=true where id=$1`, [cambio]);
  ok("el cliente ya no contesta en un cambio cerrado",
     /ya está cerrado/.test(await err(() => responder(cambio, true, false, null, pCli)) ?? ""));
  ok("el equipo sí puede dejar una nota en el cerrado", !(await err(() => responder(cambio, false, false, galie, null))));
  eq("cerrado el cambio, el lead envía la pieza",
     await scalar(`select produccion.rpc_lead_reenvia_cliente($1,null,$2)::text`, [I, LEAD]), "published");

  // 7. El cliente aprueba sólo desde published (pestaña vieja → error, sin "aprobado" falso).
  await estado("in_corrections");
  const aprobacionesAntes = Number(await scalar(`select count(*) from produccion.comments where idea_id=$1 and kind='approval'`, [I]));
  ok("aprobar fuera de published se niega",
     /ya no está esperando tu aprobación/.test(await err(() => scalar(`select produccion.rpc_client_approve($1)`, [I])) ?? ""));
  eq("…sin dejar un 'Aprobado por el cliente.'",
     Number(await scalar(`select count(*) from produccion.comments where idea_id=$1 and kind='approval'`, [I])), aprobacionesAntes);

  // 4. El cliente no escribe en una pieza que ya no está en su portal.
  const abierto = await scalar(
    `insert into produccion.comments (idea_id, body, kind, ronda) values ($1,'otro 0086','client_change',2) returning id`, [I]);
  await db.query(`update produccion.ideas set deleted_at=now() where id=$1`, [I]);
  ok("respuesta del cliente en la papelera se niega",
     /ya no está en el portal/.test(await err(() => responder(abierto, true, false, null, pCli)) ?? ""));
  await db.query(`update produccion.ideas set deleted_at=null where id=$1`, [I]);

  // 5. Sin lead asignado, lo que escribe el cliente le llega a los leads/admins del alcance.
  await db.query(`update produccion.idea_assignments set es_lead=false where idea_id=$1`, [I]);
  await db.query(`update produccion.profiles set notify_scope='all' where id=$1`, [LEAD]);
  await db.query(`delete from produccion.notifications where entity_id=$1`, [I]);
  await responder(abierto, true, false, null, pCli);
  ok("sin lead asignado, la respuesta del cliente le llega a un lead",
     Number(await scalar(`select count(*) from produccion.notifications where entity_id=$1 and recipient_id=$2 and type='change_reply'`, [I, LEAD])) === 1);
  ok("…y al cliente no",
     Number(await scalar(`select count(*) from produccion.notifications where entity_id=$1 and recipient_id=$2`, [I, pCli])) === 0);

  // 9. Borrar un plano con un cambio del cliente sin cerrar se niega; cerrado, se borra como siempre.
  const pid = await scalar(`insert into produccion.planos (idea_id, orden) values ($1, 186) returning id`, [I]);
  const anclado = await scalar(
    `insert into produccion.comments (idea_id, body, kind, ronda, target_tabla, target_fila_id) values ($1,'en el plano','client_change',2,'planos',$2) returning id`, [I, pid]);
  await responder(anclado, true, false, null, pCli);
  ok("borrar un plano con un cambio del cliente abierto se niega",
     /cambios del cliente sin cerrar/.test(await err(() => db.query(`delete from produccion.planos where id=$1`, [pid])) ?? ""));
  eq("…y la conversación sigue ahí",
     Number(await scalar(`select count(*) from produccion.correccion_respuestas where comment_id=$1`, [anclado])), 1);
  await db.query(`update produccion.comments set resolved_at=now() where id=$1`, [anclado]);
  await db.query(`delete from produccion.planos where id=$1`, [pid]);
  eq("cerrado, el plano se borra con su cambio",
     Number(await scalar(`select count(*) from produccion.comments where id=$1`, [anclado])), 0);

  // Borrar la TAREA entera (cascada ideas → planos) no se frena: la idea ya no se ve.
  const otra = await scalar(
    `insert into produccion.ideas (brief_id, family_id, variant_number) select brief_id, family_id, 86 from produccion.ideas where id=$1 returning id`, [I]);
  const pOtra = await scalar(`insert into produccion.planos (idea_id, orden) values ($1, 1) returning id`, [otra]);
  await db.query(`insert into produccion.comments (idea_id, body, kind, ronda, target_tabla, target_fila_id) values ($1,'x','client_change',1,'planos',$2)`, [otra, pOtra]);
  ok("borrar la tarea entera con un cambio abierto sí procede", !(await err(() => db.query(`delete from produccion.ideas where id=$1`, [otra]))));
  eq("…y no deja nada colgado", Number(await scalar(`select count(*) from produccion.planos where id=$1`, [pOtra])), 0);

  ok("anon no puede leer el bloqueo", !(await scalar(`select has_function_privilege('anon','produccion.motivo_bloqueo_envio(uuid,text)','execute')`)));
  await db.query(`delete from produccion.comments where idea_id=$1 and kind='client_change'`, [I]);
  await db.query(`delete from produccion.profiles where id=$1`, [pCli]);
  await db.exec(`select set_config('request.jwt.claims','',false)`);
}

// ── 0065: HÜE Prisma — la explicación se cachea POR IDIOMA (una columna por idioma) ──
console.log("\n▶ 0065 — prisma_prompts: una explicación por idioma");
{
  const cols = (await q(`select column_name from information_schema.columns where table_schema = 'produccion' and table_name = 'prisma_prompts'`)).map((r) => r.column_name);
  ok("explicacion_es existe", cols.includes("explicacion_es"));
  ok("explicacion_en existe", cols.includes("explicacion_en"));
  ok("la columna vieja `explicacion` ya no existe", !cols.includes("explicacion"));
  // El backfill de la 0065 usa exactamente esta expresión: el prefijo "[es]⏎" mide 5.
  eq("backfill: '[es]⏎…' → texto sin prefijo", await scalar(`select substr(E'[es]\\nhola', 6) where E'[es]\\nhola' like E'[es]\\n%'`), "hola");
  eq("backfill: '[en]⏎…' no cae en la casilla de español", Number(await scalar(`select (E'[en]\\nhi' like E'[es]\\n%')::int`)), 0);
  eq("backfill: sin prefijo (era español) → explicacion_es entera", await scalar(`select 'hola' where 'hola' is not null and 'hola' not like E'[es]\\n%' and 'hola' not like E'[en]\\n%'`), "hola");
}

// ── 0066: HÜE Prisma — eventos de uso (con lo que aprende H.Ü.E) ──
console.log("\n▶ 0066 — prisma_eventos");
{
  eq("la tabla existe con RLS encendido", Number(await scalar(`select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'produccion' and c.relname = 'prisma_eventos' and c.relrowsecurity`)), 1);
  eq("policy master-only presente", Number(await scalar(`select count(*) from pg_policies where schemaname = 'produccion' and tablename = 'prisma_eventos'`)), 1);
  ok("service_role puede insertar", (await q(`select has_table_privilege('service_role', 'produccion.prisma_eventos', 'insert') as ok`))[0].ok);
  // Como el barrido I6 de rutinas: un ACL con entrada "=…" sería un grant a PUBLIC.
  eq("PUBLIC no tiene ningún privilegio", Number(await scalar(`select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'produccion' and c.relname = 'prisma_eventos' and c.relacl is not null and exists (select 1 from unnest(c.relacl) a where a::text like '=%')`)), 0);
  eq("prisma_specs.origen_spec_id existe (la versión sabe de qué spec viene)", Number(await scalar(`select count(*) from information_schema.columns where table_schema = 'produccion' and table_name = 'prisma_specs' and column_name = 'origen_spec_id'`)), 1);
  eq("índice único (prompt, quién, tipo): el mismo click no suma", Number(await scalar(`select count(*) from pg_indexes where schemaname = 'produccion' and tablename = 'prisma_eventos' and indexname = 'prisma_eventos_unico_idx' and indexdef like 'CREATE UNIQUE INDEX%'`)), 1);
  // Con un spec real, los checks se prueban de verdad (no por el FK).
  const specEv = await scalar(`insert into produccion.prisma_specs (job, tool, spec) values ('foto_producto', 'nanobanana', '{}'::jsonb) returning id`);
  const tipoMalo = await db.query(`insert into produccion.prisma_eventos (spec_id, job, tool, tipo) values ($1, 'x', 'y', 'inventado')`, [specEv]).then(() => false).catch(() => true);
  ok("un tipo de evento inventado se rechaza (check)", tipoMalo);
  const detalleLargo = await db.query(`insert into produccion.prisma_eventos (spec_id, job, tool, tipo, detalle) values ($1, 'x', 'y', 'refinado', $2)`, [specEv, "z".repeat(301)]).then(() => false).catch(() => true);
  ok("un detalle de más de 300 letras se rechaza (check)", detalleLargo);
  await db.query(`insert into produccion.prisma_eventos (spec_id, job, tool, tipo, detalle) values ($1, 'x', 'y', 'refinado', 'más luz')`, [specEv]);
  eq("un evento bien formado entra", Number(await scalar(`select count(*) from produccion.prisma_eventos where spec_id = $1`, [specEv])), 1);
  await db.query(`delete from produccion.prisma_specs where id = $1`, [specEv]);
  eq("borrar el spec se lleva sus eventos (cascade)", Number(await scalar(`select count(*) from produccion.prisma_eventos where spec_id = $1`, [specEv])), 0);
}

// ── 0067: HÜE Prisma v1 — conocimiento vivo (prisma_reglas), entrevista, avisos, eventos ──
console.log("\n▶ 0067 — prisma_reglas + columnas + eventos");
{
  eq("prisma_reglas existe con RLS", Number(await scalar(`select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'produccion' and c.relname = 'prisma_reglas' and c.relrowsecurity`)), 1);
  eq("policy master-only", Number(await scalar(`select count(*) from pg_policies where schemaname = 'produccion' and tablename = 'prisma_reglas'`)), 1);
  ok("service_role puede escribir", (await q(`select has_table_privilege('service_role', 'produccion.prisma_reglas', 'insert') as ok`))[0].ok);
  eq("PUBLIC sin privilegios", Number(await scalar(`select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'produccion' and c.relname = 'prisma_reglas' and c.relacl is not null and exists (select 1 from unnest(c.relacl) a where a::text like '=%')`)), 0);
  const seed = Number(await scalar(`select count(*) from produccion.prisma_reglas`));
  ok("el seed metió las notas y reglas (≥ 25)", seed >= 25, String(seed));
  eq("7 notas sembradas, todas con fuente y fecha", Number(await scalar(`select count(*) from produccion.prisma_reglas where clase = 'nota' and fuente_url is not null and fuente_fecha is not null`)), 7);
  eq("ninguna regla sin patrón ni umbral", Number(await scalar(`select count(*) from produccion.prisma_reglas where clase = 'regla' and patron is null and umbral is null`)), 0);
  const dup = await db.query(`insert into produccion.prisma_reglas (codigo, clase, nota_en) values ('nota_veo', 'nota', 'x')`).then(() => false).catch(() => true);
  ok("el código es único", dup);
  const codigoMalo = await db.query(`insert into produccion.prisma_reglas (codigo, clase, nota_en) values ('Con Mayúsculas', 'nota', 'x')`).then(() => false).catch(() => true);
  ok("un código con mayúsculas/espacios se rechaza (check)", codigoMalo);
  const cols = (await q(`select table_name, column_name from information_schema.columns where table_schema = 'produccion' and (table_name, column_name) in (('prisma_specs','respuestas'),('prisma_prompts','avisos'),('prisma_prompts','modelo_sug'))`)).length;
  eq("respuestas / avisos / modelo_sug existen", cols, 3);
  // Eventos: el CHECK nuevo y el índice único parcial
  const specEv = await scalar(`insert into produccion.prisma_specs (job, tool, spec) values ('foto_producto', 'nanobanana', '{}'::jsonb) returning id`);
  const nuevoTipo = await db.query(`insert into produccion.prisma_eventos (spec_id, job, tool, tipo, detalle) values ($1, 'x', 'y', 'respondido', 'angulo=frente')`, [specEv]).then(() => true).catch(() => false);
  ok("el CHECK acepta 'respondido'", nuevoTipo);
  const inventado = await db.query(`insert into produccion.prisma_eventos (spec_id, job, tool, tipo) values ($1, 'x', 'y', 'inventado')`, [specEv]).then(() => false).catch(() => true);
  ok("el CHECK sigue rechazando un tipo inventado", inventado);
  // Por qué anotarEvento hace INSERT llano y tolera 23505 (y NO upsert): Postgres no usa un
  // índice único PARCIAL como árbitro de ON CONFLICT si la sentencia no repite su WHERE, y
  // PostgREST no puede mandarlo. Esta prueba fija ese hecho para que nadie vuelva al upsert.
  const onConflictSinWhere = await db.query(`insert into produccion.prisma_eventos (spec_id, job, tool, tipo) values ($1, 'x', 'y', 'variante') on conflict (prompt_id, user_id, tipo) do nothing`, [specEv]).then(() => false).catch((e) => /no unique or exclusion constraint/i.test(String(e.message)));
  ok("ON CONFLICT sin el WHERE del índice parcial FALLA (por eso el insert llano + 23505)", onConflictSinWhere);
  // Invariantes de clase también en la BD
  const notaSinFuente = await db.query(`insert into produccion.prisma_reglas (codigo, clase, nota_en) values ('nota_sin_fuente', 'nota', 'x')`).then(() => false).catch(() => true);
  ok("una nota sin fuente/fecha la rechaza la BD", notaSinFuente);
  const reglaSinPatron = await db.query(`insert into produccion.prisma_reglas (codigo, clase, campo, que_es, que_en) values ('regla_vacia', 'regla', 'idea', 'a', 'b')`).then(() => false).catch(() => true);
  ok("una regla sin patrón ni umbral la rechaza la BD", reglaSinPatron);
  const campoMalo = await db.query(`insert into produccion.prisma_reglas (codigo, clase, campo, patron, que_es, que_en) values ('campo_malo', 'regla', 'color', 'x', 'a', 'b')`).then(() => false).catch(() => true);
  ok("un campo fuera de la lista lo rechaza la BD", campoMalo);
  const fuenteMala = await db.query(`insert into produccion.prisma_reglas (codigo, clase, nota_en, fuente_url, fuente_fecha) values ('fuente_mala', 'nota', 'x', 'javascript:alert(1)', '2026-01-01')`).then(() => false).catch(() => true);
  ok("una fuente que no es http(s) la rechaza la BD", fuenteMala);
  eq("las fuentes de comunidad quedaron marcadas", Number(await scalar(`select count(*) from produccion.prisma_reglas where fuente_tipo = 'comunidad'`)), 5);
  // 0068: el patrón de texto_no_latino ya va con escapes (sin caracteres de formato crudos)
  const patronNoLatino = await scalar(`select patron from produccion.prisma_reglas where codigo = 'texto_no_latino'`);
  ok("0068: texto_no_latino con escapes \\uXXXX y sin caracteres de formato", /\\u0600/.test(patronNoLatino) && !/[\p{Cc}\p{Cf}]/u.test(patronNoLatino), patronNoLatino);
  eq("0069: prompt_largo con tope 160", Number(await scalar(`select umbral from produccion.prisma_reglas where codigo = 'prompt_largo'`)), 160);
  const promptEv = await scalar(`insert into produccion.prisma_prompts (spec_id, tool, prompt_version, salida, formato) values ($1, 'nanobanana', 'test', 'p', 'texto') returning id`, [specEv]);
  const miembro = await scalar(`select id from produccion.track_members limit 1`);
  if (miembro) {
    await db.query(`insert into produccion.prisma_eventos (spec_id, prompt_id, user_id, job, tool, tipo, detalle) values ($1, $2, $3, 'x', 'y', 'aviso_aplicado', 'texto_largo')`, [specEv, promptEv, miembro]);
    const segundo = await db.query(`insert into produccion.prisma_eventos (spec_id, prompt_id, user_id, job, tool, tipo, detalle) values ($1, $2, $3, 'x', 'y', 'aviso_aplicado', 'hex_en_idea')`, [specEv, promptEv, miembro]).then(() => true).catch(() => false);
    ok("dos 'aviso_aplicado' del mismo prompt y persona SÍ entran (índice parcial)", segundo);
    await db.query(`insert into produccion.prisma_eventos (spec_id, prompt_id, user_id, job, tool, tipo) values ($1, $2, $3, 'x', 'y', 'copiado')`, [specEv, promptEv, miembro]);
    const copiado2 = await db.query(`insert into produccion.prisma_eventos (spec_id, prompt_id, user_id, job, tool, tipo) values ($1, $2, $3, 'x', 'y', 'copiado')`, [specEv, promptEv, miembro]).then(() => false).catch(() => true);
    ok("un segundo 'copiado' del mismo prompt y persona NO entra", copiado2);
  } else {
    ok("(sin track_members en la fixture: se omite la prueba del índice parcial)", true);
  }
  await db.query(`delete from produccion.prisma_specs where id = $1`, [specEv]);
}


// ── 0070: HÜE Prisma v1 · F4 — prisma_resultados + specs de corrección ──
console.log("\n▶ 0070 — prisma_resultados + prisma_specs.correccion_de");
{
  eq("prisma_resultados existe con RLS", Number(await scalar(`select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'produccion' and c.relname = 'prisma_resultados' and c.relrowsecurity`)), 1);
  eq("policy master-only", Number(await scalar(`select count(*) from pg_policies where schemaname = 'produccion' and tablename = 'prisma_resultados'`)), 1);
  ok("service_role puede escribir", (await q(`select has_table_privilege('service_role', 'produccion.prisma_resultados', 'insert') as ok`))[0].ok);
  eq("PUBLIC sin privilegios", Number(await scalar(`select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'produccion' and c.relname = 'prisma_resultados' and c.relacl is not null and exists (select 1 from unnest(c.relacl) a where a::text like '=%')`)), 0);
  eq("prisma_specs.correccion_de existe", Number(await scalar(`select count(*) from information_schema.columns where table_schema = 'produccion' and table_name = 'prisma_specs' and column_name = 'correccion_de'`)), 1);
  const specR = await scalar(`insert into produccion.prisma_specs (job, tool, spec) values ('foto_producto', 'nanobanana', '{}'::jsonb) returning id`);
  const promptR = await scalar(`insert into produccion.prisma_prompts (spec_id, tool, prompt_version, salida, formato) values ($1, 'nanobanana', 'test', 'p', 'texto') returning id`, [specR]);
  const ruta = () => `prisma/out/${crypto.randomUUID()}.png`;
  const resId = await scalar(`insert into produccion.prisma_resultados (spec_id, prompt_id, tool, modelo, storage_path, mime, veredicto, score) values ($1, $2, 'nanobanana', 'gemini-3-pro-image', $3, 'image/png', '{"cumple":[]}'::jsonb, 50) returning id`, [specR, promptR, ruta()]);
  ok("un resultado bien formado entra", !!resId);
  eq("aceptado nace en false", await scalar(`select aceptado from produccion.prisma_resultados where id = $1`, [resId]), false);
  const rutaMala = await db.query(`insert into produccion.prisma_resultados (spec_id, tool, storage_path, mime) values ($1, 'nanobanana', 'prisma/x.png', 'image/png')`, [specR]).then(() => false).catch(() => true);
  ok("una ruta fuera de prisma/out/<uuid>.<ext> la rechaza la BD", rutaMala);
  const mimeMalo = await db.query(`insert into produccion.prisma_resultados (spec_id, tool, storage_path, mime) values ($1, 'nanobanana', $2, 'image/avif')`, [specR, ruta()]).then(() => false).catch(() => true);
  ok("un mime que la visión no lee lo rechaza la BD", mimeMalo);
  const scoreMalo = await db.query(`insert into produccion.prisma_resultados (spec_id, tool, storage_path, mime, score) values ($1, 'nanobanana', $2, 'image/png', 101)`, [specR, ruta()]).then(() => false).catch(() => true);
  ok("un score fuera de 0–100 lo rechaza la BD", scoreMalo);
  const modeloLargo = await db.query(`insert into produccion.prisma_resultados (spec_id, tool, storage_path, mime, modelo) values ($1, 'nanobanana', $2, 'image/png', $3)`, [specR, ruta(), "m".repeat(61)]).then(() => false).catch(() => true);
  ok("un modelo de más de 60 letras lo rechaza la BD", modeloLargo);
  // El spec de corrección enlaza al resultado; borrar el resultado deja el enlace en null (el prompt sigue).
  const specC = await scalar(`insert into produccion.prisma_specs (job, tool, spec, origen_spec_id, correccion_de) values ('correccion', 'nanobanana', '{}'::jsonb, $1, $2) returning id`, [specR, resId]);
  eq("el spec de corrección apunta al resultado", await scalar(`select correccion_de from produccion.prisma_specs where id = $1`, [specC]), resId);
  // Borrar el PROMPT deja el resultado sin prompt (set null), no lo borra.
  await db.query(`delete from produccion.prisma_prompts where id = $1`, [promptR]);
  eq("borrar el prompt deja el resultado (prompt_id a null)", await scalar(`select prompt_id from produccion.prisma_resultados where id = $1`, [resId]), null);
  await db.query(`delete from produccion.prisma_resultados where id = $1`, [resId]);
  eq("borrar el resultado deja el spec de corrección sin enlace (set null)", await scalar(`select correccion_de from produccion.prisma_specs where id = $1`, [specC]), null);
  const resId2 = await scalar(`insert into produccion.prisma_resultados (spec_id, tool, storage_path, mime) values ($1, 'nanobanana', $2, 'image/png') returning id`, [specR, ruta()]);
  await db.query(`delete from produccion.prisma_specs where id = $1`, [specR]);
  eq("borrar el spec se lleva sus resultados (cascade)", Number(await scalar(`select count(*) from produccion.prisma_resultados where id = $1`, [resId2])), 0);
  eq("…y el spec de corrección sobrevive sin origen (set null)", await scalar(`select origen_spec_id from produccion.prisma_specs where id = $1`, [specC]), null);
  await db.query(`delete from produccion.prisma_specs where id = $1`, [specC]);
}

// ── 0071: HÜE Prisma v1 · F6a — prisma_herramientas (los datos de cada herramienta) ──
console.log("\n▶ 0071 — prisma_herramientas");
{
  eq("prisma_herramientas existe con RLS", Number(await scalar(`select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'produccion' and c.relname = 'prisma_herramientas' and c.relrowsecurity`)), 1);
  eq("policy master-only", Number(await scalar(`select count(*) from pg_policies where schemaname = 'produccion' and tablename = 'prisma_herramientas'`)), 1);
  ok("service_role puede escribir", (await q(`select has_table_privilege('service_role', 'produccion.prisma_herramientas', 'update') as ok`))[0].ok);
  eq("PUBLIC sin privilegios", Number(await scalar(`select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'produccion' and c.relname = 'prisma_herramientas' and c.relacl is not null and exists (select 1 from unnest(c.relacl) a where a::text like '=%')`)), 0);
  const filas = await q(`select tool, limites, fortalezas, modelos, fuente_url, fuente_fecha from produccion.prisma_herramientas order by tool`);
  eq("una fila por herramienta (5)", filas.length, 5);
  // Sin esto el test de abajo sería vacío: si el jsonb llegara como texto, todo caería a la base.
  eq("el jsonb llega como datos (Veo: 8, 6, 4 en ese orden)", JSON.stringify(filas.find((f) => f.tool === "veo")?.limites?.duraciones), "[8,6,4]");
  eq("el seed ES el catálogo de las constantes (leído con catalogoDesdeFilas)", JSON.stringify(catalogoDesdeFilas(filas)), JSON.stringify(CATALOGO_BASE));
  const malas = [
    ["un tool con mayúsculas/espacios", `insert into produccion.prisma_herramientas (tool) values ('Mala Tool')`],
    ["limites que no es objeto", `insert into produccion.prisma_herramientas (tool, limites) values ('x_tool', '[]'::jsonb)`],
    ["modelos que no es lista", `insert into produccion.prisma_herramientas (tool, modelos) values ('x_tool', '{}'::jsonb)`],
    ["más de 4 modelos", `insert into produccion.prisma_herramientas (tool, modelos) values ('x_tool', '[1,2,3,4,5]'::jsonb)`],
    ["una fuente que no es http(s)", `insert into produccion.prisma_herramientas (tool, fuente_url) values ('x_tool', 'javascript:alert(1)')`],
    ["una herramienta repetida", `insert into produccion.prisma_herramientas (tool) values ('veo')`],
  ];
  for (const [que, sql] of malas) ok(`la BD rechaza ${que}`, await db.query(sql).then(() => false).catch(() => true));
}

// ── 0072: los modelos EN HIGGSFIELD (sólo datos; no pisa lo editado en el Hub) ──
console.log("\n▶ 0072 — modelos en Higgsfield");
{
  const kling = (await q(`select modelos from produccion.prisma_herramientas where tool = 'kling'`))[0].modelos;
  ok("Kling trae Motion Control y cada modelo su página en higgsfield.ai", kling.some((m) => m.id === "kling-3.0-motion-control") && kling.every((m) => typeof m.url === "string" && m.url.startsWith("https://higgsfield.ai/")), JSON.stringify(kling));
  // Una fila editada a mano (updated_by) no se toca si la 0072 se vuelve a correr.
  const sql0072 = readFileSync(join(migDir, readdirSync(migDir).find((f) => f.includes("_0072_"))), "utf8");
  const editado = JSON.stringify([{ id: "a-mano", etiqueta: "A mano", rol: "fino", como_llegar_es: "x", como_llegar_en: "x" }]);
  await db.query(`update produccion.prisma_herramientas set modelos = $1::jsonb, updated_by = $2 where tool = 'higgsfield'`, [editado, galie]);
  await db.query(`update produccion.prisma_herramientas set modelos = '[]'::jsonb where tool = 'veo'`);
  await db.exec(sql0072);
  const quedo = (await q(`select modelos, updated_by from produccion.prisma_herramientas where tool = 'higgsfield'`))[0];
  ok("lo editado en el Hub (updated_by) se queda como está", !!galie && quedo.updated_by === galie && quedo.modelos.length === 1 && quedo.modelos[0].id === "a-mano", JSON.stringify(quedo));
  ok("lo que nadie editó sí se pone al día", (await q(`select modelos from produccion.prisma_herramientas where tool = 'veo'`))[0].modelos.length === 2);
}

// ── 0075: DoP son 3 modelos y Kling Turbo tiene su página (sólo datos) ──
console.log("\n▶ 0075 — DoP y Kling Turbo");
{
  const sql = (n) => readFileSync(join(migDir, readdirSync(migDir).find((f) => f.includes(`_${n}_`))), "utf8");
  // Partimos de lo que dejó 0072 (el bloque de arriba la volvió a correr) con DoP sin editar.
  await db.query(`update produccion.prisma_herramientas set updated_by = null where tool = 'higgsfield'`);
  await db.exec(sql("0072"));
  await db.exec(sql("0075"));
  const { CATALOGO_BASE: cb75, catalogoDesdeFilas: cdf75 } = await import("../src/lib/prisma/catalogo.ts");
  const filas75 = await q(`select tool, limites, fortalezas, modelos, fuente_url, fuente_fecha from produccion.prisma_herramientas where tool in ('higgsfield', 'kling')`);
  const leido = cdf75(filas75);
  eq("tras 0075, DoP y Kling leídos de la tabla = las constantes", JSON.stringify([leido.higgsfield.modelos, leido.kling.modelos]), JSON.stringify([cb75.higgsfield.modelos, cb75.kling.modelos]));
  ok("los modelos se guardan sin costo (el costo sale del código)", filas75.every((f) => f.modelos.every((m) => !("costo" in m))));
  await db.exec(sql("0075"));
  eq("correrla dos veces da lo mismo", JSON.stringify(cdf75(await q(`select tool, limites, fortalezas, modelos, fuente_url, fuente_fecha from produccion.prisma_herramientas where tool in ('higgsfield', 'kling')`)).kling.modelos), JSON.stringify(cb75.kling.modelos));
  const aMano = JSON.stringify([{ id: "a-mano", etiqueta: "A mano", rol: "fino", como_llegar_es: "x", como_llegar_en: "x" }]);
  await db.query(`update produccion.prisma_herramientas set modelos = $1::jsonb, updated_by = $2 where tool = 'higgsfield'`, [aMano, galie]);
  await db.exec(sql("0075"));
  eq("lo editado en el Hub no se pisa", (await q(`select modelos from produccion.prisma_herramientas where tool = 'higgsfield'`))[0].modelos[0].id, "a-mano");
}

// ── 0074: el vigía (fuentes + propuestas) ──
console.log("\n▶ 0074 — vigía");
{
  for (const t of ["prisma_fuentes", "prisma_propuestas"]) {
    eq(`${t} con RLS y una policy master`, Number(await scalar(`select count(*) from pg_policies p join pg_class c on c.relname = p.tablename join pg_namespace n on n.oid = c.relnamespace and n.nspname = p.schemaname where p.schemaname = 'produccion' and p.tablename = '${t}' and c.relrowsecurity`)), 1);
    ok(`${t}: service_role escribe`, (await q(`select has_table_privilege('service_role', 'produccion.${t}', 'insert') as ok`))[0].ok);
  }
  ok("la función de sumar fuente: sólo service_role la ejecuta", (await q(`select has_function_privilege('service_role', 'produccion.prisma_propuesta_sumar(text, uuid)', 'execute') as s, has_function_privilege('anon', 'produccion.prisma_propuesta_sumar(text, uuid)', 'execute') as a`)).map((r) => r.s && !r.a)[0]);
  const { FUENTES_BASE } = await import("../src/lib/prisma/vigia.ts");
  eq("seed: las fuentes de FUENTES_BASE, activas y sin leer", Number(await scalar(`select count(*) from produccion.prisma_fuentes where activa and ultimo_hash is null`)), FUENTES_BASE.length);
  const f = await scalar(`select id from produccion.prisma_fuentes order by url limit 1`);
  const g = await scalar(`select id from produccion.prisma_fuentes order by url offset 1 limit 1`);
  const h = "a".repeat(64);
  await db.query(`insert into produccion.prisma_propuestas (huella, tipo, tool, origen, fuentes, resumen_es, contenido, cita, cita_url) values ($1, 'nota', 'kling', 'comunidad', array[$2]::uuid[], 'x', '{"nota_en":"x"}', 'cita', 'https://x.y/z')`, [h, f]);
  await db.query(`select produccion.prisma_propuesta_sumar($1, $2)`, [h, g]);
  await db.query(`select produccion.prisma_propuesta_sumar($1, $2)`, [h, g]);
  eq("sumar fuente: agrega la nueva una sola vez", Number(await scalar(`select cardinality(fuentes) from produccion.prisma_propuestas where huella = '${h}'`)), 2);
  const malas = [
    ["la misma huella dos veces", `insert into produccion.prisma_propuestas (huella, tipo, origen, resumen_es, contenido, cita, cita_url) values ('${h}', 'nota', 'oficial', 'x', '{}', 'c', 'https://x.y')`],
    ["una huella que no es sha256", `insert into produccion.prisma_propuestas (huella, tipo, origen, resumen_es, contenido, cita, cita_url) values ('abc', 'nota', 'oficial', 'x', '{}', 'c', 'https://x.y')`],
    ["un tipo desconocido", `insert into produccion.prisma_propuestas (huella, tipo, origen, resumen_es, contenido, cita, cita_url) values ('${"b".repeat(64)}', 'hackear', 'oficial', 'x', '{}', 'c', 'https://x.y')`],
    ["una cita sin https", `insert into produccion.prisma_propuestas (huella, tipo, origen, resumen_es, contenido, cita, cita_url) values ('${"c".repeat(64)}', 'nota', 'oficial', 'x', '{}', 'c', 'http://x.y')`],
    ["aprobada sin fecha de decisión", `update produccion.prisma_propuestas set estado = 'aprobada' where huella = '${h}'`],
    ["contenido que no es objeto", `insert into produccion.prisma_propuestas (huella, tipo, origen, resumen_es, contenido, cita, cita_url) values ('${"d".repeat(64)}', 'nota', 'oficial', 'x', '[]', 'c', 'https://x.y')`],
    ["una fuente http", `insert into produccion.prisma_fuentes (url, nombre) values ('http://x.y/z', 'x')`],
    ["una fuente repetida", `insert into produccion.prisma_fuentes (url, nombre) values ('${FUENTES_BASE[0].url}', 'x')`],
    ["una fuente sin nombre", `insert into produccion.prisma_fuentes (url, nombre) values ('https://x.y/otra', '')`],
    ["un texto guardado de más de 300 000", `update produccion.prisma_fuentes set ultimo_texto = repeat('x', 300001) where id = '${f}'`],
  ];
  for (const [que, sql] of malas) ok(`la BD rechaza ${que}`, await db.query(sql).then(() => false).catch(() => true));
  eq("candado: la primera toma, la segunda no (corriendo)", JSON.stringify([await scalar(`select produccion.prisma_vigia_tomar(0)`), await scalar(`select produccion.prisma_vigia_tomar(0)`)]), "[true,false]");
  await db.query(`select produccion.prisma_vigia_soltar()`);
  eq("candado: soltado pero con pausa de 120 s → no; sin pausa → sí", JSON.stringify([await scalar(`select produccion.prisma_vigia_tomar(120)`), await scalar(`select produccion.prisma_vigia_tomar(0)`)]), "[false,true]");
  await db.query(`update produccion.prisma_vigia_estado set corriendo_desde = now() - interval '20 minutes'`);
  eq("candado: una corrida muerta (>15 min) se puede retomar", await scalar(`select produccion.prisma_vigia_tomar(0)`), true);
  ok("candado: una sola fila (id = 1)", await db.query(`insert into produccion.prisma_vigia_estado (id) values (2)`).then(() => false).catch(() => true));
  const privs = (await q(`select has_function_privilege('service_role', 'produccion.prisma_vigia_tomar(integer)', 'execute') as s, has_function_privilege('anon', 'produccion.prisma_vigia_tomar(integer)', 'execute') as a, has_function_privilege('authenticated', 'produccion.prisma_vigia_soltar()', 'execute') as u, has_function_privilege('anon', 'produccion.prisma_propuesta_sumar(text, uuid)', 'execute') as a2, has_function_privilege('authenticated', 'produccion.prisma_propuesta_sumar(text, uuid)', 'execute') as u2`))[0];
  // `authenticated` no se mira aquí: este archivo le concede TODAS las rutinas a propósito más arriba (simulación
  // pre-0056). En la BD real no las tiene (0056 + el revoke de PUBLIC), y además las funciones son SECURITY INVOKER:
  // sin rol master, la RLS de las tablas las deja sin efecto.
  eq("candado y sumar: service_role ejecuta, anon no", JSON.stringify({ s: privs.s, a: privs.a, a2: privs.a2 }), JSON.stringify({ s: true, a: false, a2: false }));
  ok("aprobada con fecha sí pasa", await db.query(`update produccion.prisma_propuestas set estado = 'aprobada', decidido_at = now() where huella = '${h}'`).then(() => true).catch(() => false));
}

// ── 0078: HÜE Prisma › Formatos — lotes + salidas ──
console.log("\n▶ 0078 — prisma_formatos_lotes + prisma_formatos_salidas");
{
  for (const t of ["prisma_formatos_lotes", "prisma_formatos_salidas"]) {
    eq(`${t} existe con RLS`, Number(await scalar(`select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'produccion' and c.relname = '${t}' and c.relrowsecurity`)), 1);
    eq(`${t}: policy master-only`, Number(await scalar(`select count(*) from pg_policies where schemaname = 'produccion' and tablename = '${t}' and qual like '%master%'`)), 1);
    ok(`${t}: service_role puede escribir`, (await q(`select has_table_privilege('service_role', 'produccion.${t}', 'update') as ok`))[0].ok);
    eq(`${t}: PUBLIC sin privilegios`, Number(await scalar(`select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'produccion' and c.relname = '${t}' and c.relacl is not null and exists (select 1 from unnest(c.relacl) a where a::text like '=%')`)), 0);
  }
  const u = () => crypto.randomUUID();
  const fuente = `fuente/${u()}.png`;
  const lote = await scalar(`insert into produccion.prisma_formatos_lotes (fuente_path, nombre) values ($1, 'promo') returning id`, [fuente]);
  eq("el lote nace 'subiendo'", await scalar(`select estado from produccion.prisma_formatos_lotes where id = $1`, [lote]), "subiendo");
  const rechaza = async (sql, params = []) => db.query(sql, params).then(() => false).catch(() => true);
  ok("la BD rechaza 'listo' sin mime ni medidas", await rechaza(`update produccion.prisma_formatos_lotes set estado = 'listo' where id = $1`, [lote]));
  ok("con mime y medidas, 'listo' pasa", !(await rechaza(`update produccion.prisma_formatos_lotes set estado = 'listo', fuente_mime = 'image/png', fuente_w = 1200, fuente_h = 1500 where id = $1`, [lote])));
  ok("la BD rechaza una ruta de fuente fuera de fuente/<uuid>", await rechaza(`insert into produccion.prisma_formatos_lotes (fuente_path) values ('prisma/../x.png')`));
  ok("la BD rechaza la misma fuente en dos lotes", await rechaza(`insert into produccion.prisma_formatos_lotes (fuente_path) values ($1)`, [fuente]));
  ok("la BD rechaza un mime que no es png/jpg/webp", await rechaza(`insert into produccion.prisma_formatos_lotes (fuente_path, fuente_mime) values ($1, 'image/gif')`, [`fuente/${u()}.png`]));
  const sal = await scalar(`insert into produccion.prisma_formatos_salidas (lote_id, preset, ancho, alto, modo, costo_estimado_usd) values ($1, 'meta-1080x1920', 1080, 1920, 'ia', 0.102) returning id`, [lote]);
  eq("la salida nace 'pendiente' con 0 intentos", JSON.stringify(await q(`select estado, intentos from produccion.prisma_formatos_salidas where id = $1`, [sal])), JSON.stringify([{ estado: "pendiente", intentos: 0 }]));
  const malas = [
    ["el mismo tamaño dos veces en un lote", `insert into produccion.prisma_formatos_salidas (lote_id, preset, ancho, alto, modo) values ('${lote}', 'meta-1080x1920', 1080, 1920, 'blur')`],
    ["un modo desconocido", `insert into produccion.prisma_formatos_salidas (lote_id, preset, ancho, alto, modo) values ('${lote}', 'x-1600x900', 1600, 900, 'magia')`],
    ["modo color sin color", `insert into produccion.prisma_formatos_salidas (lote_id, preset, ancho, alto, modo) values ('${lote}', 'x-1600x900', 1600, 900, 'color')`],
    ["un color que no es #rrggbb", `insert into produccion.prisma_formatos_salidas (lote_id, preset, ancho, alto, modo, color) values ('${lote}', 'x-1600x900', 1600, 900, 'color', 'red')`],
    ["una medida de 5000 px", `insert into produccion.prisma_formatos_salidas (lote_id, preset, ancho, alto, modo) values ('${lote}', 'otro-5000x900', 5000, 900, 'blur')`],
    ["un preset con forma rara", `insert into produccion.prisma_formatos_salidas (lote_id, preset, ancho, alto, modo) values ('${lote}', '../x', 100, 100, 'blur')`],
    ["'listo' sin archivos ni pixel-lock", `update produccion.prisma_formatos_salidas set estado = 'listo' where id = '${sal}'`],
    ["'listo' con pixel-lock FALSO", `update produccion.prisma_formatos_salidas set estado = 'listo', png_path = 'salida/${lote}/${u()}.png', jpg_path = 'salida/${lote}/${u()}.jpg', pixel_lock_ok = false where id = '${sal}'`],
    ["una ruta de salida fuera de salida/<lote>/<uuid>", `update produccion.prisma_formatos_salidas set png_path = 'fuente/x.png' where id = '${sal}'`],
    ["un costo negativo", `update produccion.prisma_formatos_salidas set costo_real_usd = -1 where id = '${sal}'`],
  ];
  for (const [que, sql] of malas) ok(`la BD rechaza ${que}`, await rechaza(sql));
  const png = `salida/${lote}/${u()}.png`;
  ok("'listo' con PNG, JPG y pixel-lock pasa", !(await rechaza(`update produccion.prisma_formatos_salidas set estado = 'listo', png_path = $2, jpg_path = $3, pixel_lock_ok = true, costo_real_usd = 0.0712, deriva = 4.2 where id = $1`, [sal, png, png.replace(/\.png$/, ".jpg")])));
  // Reclamo atómico: sólo un "procesando" gana aunque dos llamadas lleguen juntas.
  const sal2 = await scalar(`insert into produccion.prisma_formatos_salidas (lote_id, preset, ancho, alto, modo) values ($1, 'google-300x250', 300, 250, 'blur') returning id`, [lote]);
  const reclamo = `update produccion.prisma_formatos_salidas set estado = 'procesando', intentos = intentos + 1 where id = $1 and estado in ('pendiente', 'error') returning id`;
  const r1 = await q(reclamo, [sal2]);
  const r2 = await q(reclamo, [sal2]);
  eq("reclamo atómico: el primero toma la salida, el segundo no", `${r1.length}/${r2.length}`, "1/0");
  // Reinicio CONDICIONAL de prepararSalidas: un "procesando" vivo no vuelve a "pendiente"; uno muerto (>4 min) sí.
  const reinicio = `update produccion.prisma_formatos_salidas set estado = 'pendiente' where id = $1 and (estado <> 'procesando' or updated_at < now() - interval '4 minutes') returning id`;
  eq("reinicio condicional: un 'procesando' vivo NO se reinicia (no hay segundo reclamo = no hay doble cobro)", (await q(reinicio, [sal2])).length, 0);
  await db.query(`update produccion.prisma_formatos_salidas set updated_at = now() - interval '5 minutes' where id = $1`, [sal2]);
  eq("reinicio condicional: un 'procesando' muerto sí se reinicia", (await q(reinicio, [sal2])).length, 1);
  // Un resultado de "¿Cómo salió?" → UN lote por persona (dos pestañas a la vez no duplican la copia).
  const specX = await scalar(`insert into produccion.prisma_specs (job, tool, spec) values ('foto_producto', 'nanobanana', '{}'::jsonb) returning id`);
  const resX = await scalar(`insert into produccion.prisma_resultados (spec_id, tool, storage_path, mime) values ($1, 'nanobanana', $2, 'image/png') returning id`, [specX, `prisma/out/${u()}.png`]);
  const quien = (await q(`select id from produccion.track_members limit 1`))[0]?.id;
  ok("hay un resultado y una persona para probar el índice único", !!resX && !!quien);
  if (resX && quien) {
    const conRes = `insert into produccion.prisma_formatos_lotes (fuente_path, resultado_id, created_by) values ($1, $2, $3)`;
    ok("el primer lote de un resultado pasa", !(await rechaza(conRes, [`fuente/${u()}.png`, resX, quien])));
    ok("la BD rechaza un segundo lote del MISMO resultado y la misma persona", await rechaza(conRes, [`fuente/${u()}.png`, resX, quien]));
    ok("lotes subidos a mano (sin resultado) no chocan entre sí", !(await rechaza(`insert into produccion.prisma_formatos_lotes (fuente_path, created_by) values ($1, $2)`, [`fuente/${u()}.png`, quien])) && !(await rechaza(`insert into produccion.prisma_formatos_lotes (fuente_path, created_by) values ($1, $2)`, [`fuente/${u()}.png`, quien])));
    await db.query(`delete from produccion.prisma_formatos_lotes where created_by = $1`, [quien]);
  }
  await db.query(`delete from produccion.prisma_specs where id = $1`, [specX]);
  const borra = await scalar(`select count(*) from produccion.prisma_formatos_salidas where lote_id = $1`, [lote]);
  await db.query(`delete from produccion.prisma_formatos_lotes where id = $1`, [lote]);
  eq("borrar el lote se lleva sus salidas (cascade)", `${borra}→${await scalar(`select count(*) from produccion.prisma_formatos_salidas where lote_id = $1`, [lote])}`, "2→0");
}

// ── 0079: biblioteca de tipografías (Formatos las pide por nombre) ──
console.log("\n▶ 0079 — tipografias");
{
  const t = "tipografias";
  eq(`${t} existe con RLS`, Number(await scalar(`select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'produccion' and c.relname = '${t}' and c.relrowsecurity`)), 1);
  eq(`${t}: policy master-only`, Number(await scalar(`select count(*) from pg_policies where schemaname = 'produccion' and tablename = '${t}' and qual like '%master%'`)), 1);
  ok(`${t}: service_role puede escribir`, (await q(`select has_table_privilege('service_role', 'produccion.${t}', 'insert') as ok`))[0].ok);
  eq(`${t}: PUBLIC sin privilegios`, Number(await scalar(`select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'produccion' and c.relname = '${t}' and c.relacl is not null and exists (select 1 from unnest(c.relacl) a where a::text like '=%')`)), 0);
  const rechaza = async (sql, params = []) => db.query(sql, params).then(() => false).catch(() => true);
  const cli = await scalar(`insert into produccion.clients (name, slug) values ('Tipos SA', 'tipos-sa') returning id`);
  const otro = await scalar(`insert into produccion.clients (name, slug) values ('Otro SA', 'otro-sa') returning id`);
  const sha = "a".repeat(64);
  // c = el cliente (null = de Google); `origen` sale de c si no se dice.
  const fila = (c, s, ruta, extra = {}) => db.query(
    `insert into produccion.${t} (client_id, origen, exclusiva, archivo, ruta, sha256, bytes, nombres) values ($1, $2, $3, $4, $5, $6, $7, $8) returning id`,
    [c, extra.origen ?? (c ? "subida" : "google"), extra.exclusiva ?? false, extra.archivo ?? "DiDiSans-Pro-Medium.otf", ruta, s, extra.bytes ?? 46768, extra.nombres ?? ["DiDiSans-Pro-Medium"]],
  );
  ok("una tipografía de cliente bien formada entra", !!(await fila(cli, sha, `${cli}/${sha}.otf`)).rows[0]?.id);
  ok("una EXCLUSIVA de cliente entra", !!(await fila(cli, "9".repeat(64), `${cli}/${"9".repeat(64)}.otf`, { exclusiva: true })).rows[0]?.id);
  const g = "8".repeat(64);
  ok("una de Google (sin cliente) entra, hasta 10 MB", !!(await fila(null, g, `google/${g}.ttf`, { bytes: 9_000_000, archivo: "Montserrat[wght].ttf" })).rows[0]?.id);
  const malas = [
    ["el mismo archivo dos veces en el cliente", () => fila(cli, sha, `${cli}/${sha}.ttf`)],
    ["una ruta que apunta a OTRO cliente", () => fila(cli, "b".repeat(64), `${otro}/${"b".repeat(64)}.otf`)],
    ["una ruta con otra huella", () => fila(cli, "c".repeat(64), `${cli}/${"d".repeat(64)}.otf`)],
    ["una ruta que no es .otf/.ttf", () => fila(cli, "e".repeat(64), `${cli}/${"e".repeat(64)}.woff2`)],
    ["una ruta con ../", () => fila(cli, "f".repeat(64), `../${"f".repeat(64)}.otf`)],
    ["una huella que no es sha256", () => fila(cli, "xyz", `${cli}/xyz.otf`)],
    ["una subida de más de 4 MB", () => fila(cli, "1".repeat(64), `${cli}/${"1".repeat(64)}.otf`, { bytes: 4_000_001 })],
    ["un archivo sin nombres", () => fila(cli, "2".repeat(64), `${cli}/${"2".repeat(64)}.otf`, { nombres: [] })],
    ["un nombre vacío en la lista", () => fila(cli, "3".repeat(64), `${cli}/${"3".repeat(64)}.otf`, { nombres: ["A", null] })],
    ["un nombre de archivo de más de 120", () => fila(cli, "4".repeat(64), `${cli}/${"4".repeat(64)}.otf`, { archivo: "x".repeat(121) })],
    ["la misma de Google dos veces", () => fila(null, g, `google/${g}.otf`)],
    ["una de Google de más de 10 MB", () => fila(null, "5".repeat(64), `google/${"5".repeat(64)}.ttf`, { bytes: 10_000_001 })],
    ["una de Google con cliente", () => fila(cli, "6".repeat(64), `${cli}/${"6".repeat(64)}.ttf`, { origen: "google" })],
    ["una subida sin cliente", () => fila(null, "7".repeat(64), `google/${"7".repeat(64)}.ttf`, { origen: "subida" })],
    ["una de Google exclusiva (no es de nadie)", () => fila(null, "0".repeat(64), `google/${"0".repeat(64)}.ttf`, { exclusiva: true })],
    ["una de Google guardada en la carpeta de un cliente", () => fila(null, "ab".repeat(32), `${cli}/${"ab".repeat(32)}.ttf`)],
    ["una de cliente guardada en la carpeta de Google", () => fila(cli, "cd".repeat(32), `google/${"cd".repeat(32)}.ttf`)],
    ["un origen inventado", () => fila(cli, "ef".repeat(32), `${cli}/${"ef".repeat(32)}.ttf`, { origen: "otro" })],
  ];
  for (const [que, hacer] of malas) ok(`la BD rechaza ${que}`, await hacer().then(() => false).catch(() => true));
  ok("el mismo archivo en OTRO cliente sí entra (cada cliente tiene su copia)", !(await rechaza(`insert into produccion.${t} (client_id, archivo, ruta, sha256, bytes, nombres) values ($1, 'x.otf', $2, $3, 46768, '{X}')`, [otro, `${otro}/${sha}.otf`, sha])));
  ok("una subida nueva es para todos (no exclusiva) y de origen 'subida' si no se dice", (await q(`select exclusiva = false and origen = 'subida' as ok from produccion.${t} where client_id = $1 and archivo = 'x.otf'`, [otro]))[0]?.ok === true);
  await asRole(CREA);
  eq("un creativo con sesión NO ve las tipografías (sólo por el servidor)", Number(await scalar(`select count(*) from produccion.${t}`)), 0);
  await resetRole();
  ok("la BD NO deja borrar un cliente que aún tiene tipografías (sus archivos quedarían sin fila)", await rechaza(`delete from produccion.clients where id = $1`, [cli]));
  await db.query(`delete from produccion.${t} where client_id in ($1, $2) or client_id is null`, [cli, otro]);
  ok("sin tipografías, el cliente sí se borra", !(await rechaza(`delete from produccion.clients where id = $1`, [cli])) && !(await rechaza(`delete from produccion.clients where id = $1`, [otro])));
}

// ── 0087: lecturas de imagen plana guardadas (la misma imagen, la misma lectura) ──
console.log("\n▶ 0087 — prisma_formatos_lecturas");
{
  const t = "prisma_formatos_lecturas";
  eq(`${t} existe con RLS`, Number(await scalar(`select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'produccion' and c.relname = '${t}' and c.relrowsecurity`)), 1);
  eq(`${t}: policy master-only`, Number(await scalar(`select count(*) from pg_policies where schemaname = 'produccion' and tablename = '${t}' and qual like '%master%'`)), 1);
  ok(`${t}: service_role puede escribir`, (await q(`select has_table_privilege('service_role', 'produccion.${t}', 'insert') as ok`))[0].ok);
  const fila = (sha, extra = {}) => db.query(
    `insert into produccion.${t} (sha256, modelo, w, h, elementos) values ($1, $2, $3, $4, $5::jsonb)`,
    [sha, extra.modelo ?? "gemini-x", extra.w ?? 1024, extra.h ?? 1280, extra.elementos ?? JSON.stringify([{ label: "titulo", caja: [0, 0, 10, 10] }])],
  );
  const sha = "a".repeat(64);
  ok("una lectura bien formada entra", await fila(sha).then(() => true).catch(() => false));
  ok("la misma imagen con OTRO modelo entra aparte", await fila(sha, { modelo: "gemini-y" }).then(() => true).catch(() => false));
  const malas = [
    ["la misma imagen y modelo dos veces", () => fila(sha)],
    ["una huella que no es sha256", () => fila("xyz")],
    ["un modelo vacío", () => fila("b".repeat(64), { modelo: "" })],
    ["un ancho de 0", () => fila("c".repeat(64), { w: 0 })],
    ["un alto de más de 4096", () => fila("d".repeat(64), { h: 5000 })],
    ["elementos que no son lista", () => fila("e".repeat(64), { elementos: JSON.stringify({ a: 1 }) })],
    ["elementos de más de 500 KB", () => fila("f".repeat(64), { elementos: JSON.stringify(["x".repeat(500_001)]) })],
  ];
  for (const [que, hacer] of malas) ok(`la BD rechaza ${que}`, await hacer().then(() => false).catch(() => true));
  await asRole(CREA);
  eq("un creativo con sesión NO ve las lecturas (sólo por el servidor)", Number(await scalar(`select count(*) from produccion.${t}`)), 0);
  await resetRole();
  await db.query(`delete from produccion.${t}`);
}

// ── 0088: gasto de Gemini y tope diario ──
console.log("\n▶ 0088 — prisma_gemini_gastos + tope");
{
  eq("el tope nace apagado", await scalar(`select gemini_tope_diario_usd from produccion.hue_settings where id = 1`), null);
  let topeCero = false;
  try { await db.query(`update produccion.hue_settings set gemini_tope_diario_usd = 0 where id = 1`); } catch { topeCero = true; }
  ok("un tope de 0 se rechaza", topeCero);
  const resumen = async () => (await q(`select * from produccion.prisma_gemini_resumen()`))[0];
  eq("sin llamadas, hoy suma 0", Number((await resumen()).hoy_usd), 0);
  await db.query(`insert into produccion.prisma_gemini_gastos (ruta, modelo, usd) values ('tamano', 'm', 0.04), ('leer', 'm', 0.01), ('fondo_plano', 'm', null)`);
  // Medianoche en México, no en UTC: esto pasó ayer allá.
  await db.query(`insert into produccion.prisma_gemini_gastos (ruta, modelo, usd, created_at)
                  values ('copia', 'm', 7, (date_trunc('day', now() at time zone 'America/Mexico_City') - interval '1 minute') at time zone 'America/Mexico_City')`);
  const r = await resumen();
  eq("hoy suma sólo lo de hoy", Number(r.hoy_usd), 0.05);
  eq("cuenta las llamadas de hoy", r.llamadas_hoy, 3);
  eq("cuenta las de hoy sin costo", r.sin_costo_hoy, 1);
  let rutaMala = false;
  try { await db.query(`insert into produccion.prisma_gemini_gastos (ruta, modelo) values ('otra', 'm')`); } catch { rutaMala = true; }
  ok("una ruta inventada se rechaza", rutaMala);
  await asRole(CREA);
  eq("un creativo con sesión NO ve el gasto", Number(await scalar(`select count(*) from produccion.prisma_gemini_gastos`)), 0);
  await db.query(`update produccion.hue_settings set gemini_tope_diario_usd = 1 where id = 1`).catch(() => {});
  await resetRole();
  eq("un creativo con sesión NO puede poner el tope", await scalar(`select gemini_tope_diario_usd from produccion.hue_settings where id = 1`), null);
  ok("service_role sí ejecuta el resumen", await scalar(`select has_function_privilege('service_role', 'produccion.prisma_gemini_resumen()', 'execute')`));
  await db.query(`delete from produccion.prisma_gemini_gastos`);
}

// ── 0089: rama de cada persona ──
console.log("\n▶ 0089 — track_members.rama");
{
  const idRama = await scalar(`insert into produccion.track_members (name, track, role) values ('Prueba Rama', 'normal', 'creative') returning id`);
  eq("quien no elige rama queda en Creativo", await scalar(`select rama from produccion.track_members where id = $1`, [idRama]), "creativo");
  for (const r of ["diseno", "produccion", "creativo"]) {
    await db.query(`update produccion.track_members set rama = $2 where id = $1`, [idRama, r]);
    eq(`la rama ${r} se guarda`, await scalar(`select rama from produccion.track_members where id = $1`, [idRama]), r);
  }
  let ramaMala = false;
  try { await db.query(`update produccion.track_members set rama = 'ventas' where id = $1`, [idRama]); } catch { ramaMala = true; }
  ok("una rama inventada se rechaza", ramaMala);
  await db.query(`delete from produccion.track_members where id = $1`, [idRama]);
}

// ── 0090: acceso a HÜE Prisma por persona ──
console.log("\n▶ 0090 — track_members.prisma_acceso");
{
  const idNuevo = await scalar(`insert into produccion.track_members (name, track) values ('Prueba Prisma', 'real') returning id`);
  eq("una persona nueva entra sin acceso", await scalar(`select prisma_acceso from produccion.track_members where id = $1`, [idNuevo]), false);
  await db.query(`update produccion.track_members set prisma_acceso = true where id = $1`, [idNuevo]);
  eq("el acceso se prende", await scalar(`select prisma_acceso from produccion.track_members where id = $1`, [idNuevo]), true);
  await db.query(`delete from produccion.track_members where id = $1`, [idNuevo]);
}

// ── 0092: HÜE Creativo por persona ──
console.log("\n▶ 0092 — track_members.hue_creativo");
{
  const idNuevo = await scalar(`insert into produccion.track_members (name, track) values ('Prueba Creativo', 'real') returning id`);
  eq("una persona nueva entra sin HÜE Creativo", await scalar(`select hue_creativo from produccion.track_members where id = $1`, [idNuevo]), false);
  await db.query(`update produccion.track_members set hue_creativo = true where id = $1`, [idNuevo]);
  eq("HÜE Creativo se prende", await scalar(`select hue_creativo from produccion.track_members where id = $1`, [idNuevo]), true);
  await db.query(`delete from produccion.track_members where id = $1`, [idNuevo]);
}

// ── 0091: bitácora de actividad ──
console.log("\n▶ 0091 — prisma_actividad y los resúmenes");
for (const t of ["prisma_actividad", "prisma_gemini_gastos"]) {
  const q = await scalar(`select string_agg(qual, ' ') from pg_policies where schemaname = 'produccion' and tablename = '${t}' and cmd in ('SELECT', 'ALL')`);
  ok(`0091: ${t} la leen master y admin`, /master/.test(q) && /admin/.test(q));
  ok(`0091: ${t} no la leen lead, especialista ni cliente`, !/lead|creative|client/.test(q));
}
{
  const hoy = (await q(`select (now() at time zone 'America/Mexico_City')::date::text as d`))[0].d;
  const personas = async () => q(`select * from produccion.prisma_actividad_personas($1::date, $1::date)`, [hoy]);
  const proyectos = async () => q(`select * from produccion.prisma_actividad_proyectos($1::date, $1::date)`, [hoy]);
  const vaciarBitacora = async () => db.exec(`delete from produccion.prisma_actividad`);

  // Punto de partida limpio: lo que dejaron bloques anteriores no debe mover las cuentas de aquí.
  await db.exec(`delete from produccion.status_events; delete from produccion.correccion_respuestas; delete from produccion.comments where kind in ('correction_request','client_change');
    delete from produccion.prisma_eventos; delete from produccion.prisma_resultados; delete from produccion.prisma_specs; delete from produccion.prisma_formatos_salidas; delete from produccion.prisma_formatos_lotes; delete from produccion.prisma_gemini_gastos;`);
  eq("sin eventos no hay filas, ni la del total", (await personas()).length + (await proyectos()).length, 0);

  // Lista cerrada y topes.
  for (const a of ["psd_abierto", "descarga_zip", "descarga_png", "descarga_psd", "edicion", "error", "trabajo_recuperado", "trabajo_borrado"]) {
    await db.query(`insert into produccion.prisma_actividad (accion) values ($1)`, [a]);
  }
  eq("las 8 acciones de la lista entran", Number(await scalar(`select count(*) from produccion.prisma_actividad`)), 8);
  await vaciarBitacora();
  const rechaza = async (sql, params) => { try { await db.query(sql, params); return false; } catch { return true; } };
  ok("una acción inventada se rechaza", await rechaza(`insert into produccion.prisma_actividad (accion) values ('hackeo')`));
  ok("un archivo de más de 200 se rechaza", await rechaza(`insert into produccion.prisma_actividad (accion, archivo) values ('edicion', repeat('x', 201))`));
  ok("un detalle de más de 300 se rechaza", await rechaza(`insert into produccion.prisma_actividad (accion, detalle) values ('error', repeat('x', 301))`));
  ok("un gasto con archivo de más de 200 se rechaza", await rechaza(`insert into produccion.prisma_gemini_gastos (ruta, modelo, archivo) values ('leer', 'm', repeat('x', 201))`));

  // Privilegios: la app inserta y lee; la bitácora no se reescribe.
  for (const [p, want] of [["select", true], ["insert", true], ["update", false], ["delete", false]]) {
    eq(`service_role ${p} sobre prisma_actividad`, await scalar(`select has_table_privilege('service_role', 'produccion.prisma_actividad', $1)`, [p]), want);
  }
  for (const fn of ["prisma_actividad_eventos(date,date)", "prisma_actividad_personas(date,date)", "prisma_actividad_proyectos(date,date)", "prisma_actividad_linea(date,date,int)"]) {
    ok(`service_role ejecuta ${fn}`, await scalar(`select has_function_privilege('service_role', $1, 'execute')`, [`produccion.${fn}`]));
  }
  // Los resúmenes corren como service_role: tiene que poder leer TODO lo que tocan, o la pantalla truena en la base real.
  for (const t of ["status_events", "comments", "correccion_respuestas", "assets", "ideas", "briefs", "clients", "profiles", "track_members", "prisma_specs", "prisma_eventos", "prisma_resultados", "prisma_formatos_lotes", "prisma_formatos_salidas", "prisma_gemini_gastos"]) {
    ok(`service_role lee ${t}`, await scalar(`select has_table_privilege('service_role', $1, 'select')`, [`produccion.${t}`]));
  }

  // Datos sembrados: dos personas, un cliente, una tarea.
  const ana = await scalar(`insert into produccion.track_members (name, track, color) values ('Ana 0091', 'real', '#112233') returning id`);
  const luis = await scalar(`insert into produccion.track_members (name, track) values ('Luis 0091', 'real') returning id`);
  const cli = await scalar(`insert into produccion.clients (name, slug) values ('Cliente 0091', 'cliente-0091') returning id`);
  const idea = await scalar(`select i.id from produccion.ideas i limit 1`);
  const brief = await scalar(`select brief_id from produccion.ideas where id = $1`, [idea]);
  const clienteTarea = await scalar(`select client_id from produccion.briefs where id = $1`, [brief]);
  const codigoBrief = await scalar(`select code from produccion.briefs where id = $1`, [brief]);

  // Greenlight
  await db.query(`insert into produccion.status_events (idea_id, from_status, to_status, actor_member_id, override) values ($1, 'todo', 'in_progress', $2, true), ($1, 'in_progress', 'under_review', $2, false)`, [idea, ana]);
  const c1 = await scalar(`insert into produccion.comments (idea_id, body, kind, ronda, author_member_id, resolved_member_id, resolved_at) values ($1, 'cambia esto', 'correction_request', 1, $2, $3, now()) returning id`, [idea, ana, luis]);
  await db.query(`insert into produccion.comments (idea_id, body, kind, ronda, author_member_id) values ($1, 'y esto', 'correction_request', 1, $2), ($1, 'otra', 'client_change', 2, $2)`, [idea, ana]);
  await db.query(`insert into produccion.comments (idea_id, body, kind, author_member_id) values ($1, 'hola', 'comment', $2)`, [idea, ana]);
  await db.query(`insert into produccion.correccion_respuestas (comment_id, idea_id, body, author_member_id) values ($1, $2, 'listo', $3)`, [c1, idea, luis]);
  // Prisma
  const spec = await scalar(`insert into produccion.prisma_specs (client_id, job, tool, spec, created_by) values ($1, 'x', 't', '{}', $2) returning id`, [cli, ana]);
  await db.query(`insert into produccion.prisma_specs (client_id, job, tool, spec, created_by, origen_spec_id) values ($1, 'x', 't', '{}', $2, $3)`, [cli, ana, spec]); // hermano de variante: no es prompt nuevo
  await db.query(`insert into produccion.prisma_eventos (spec_id, client_id, job, tool, user_id, tipo) values ($1,$2,'x','t',$3,'variante'), ($1,$2,'x','t',$3,'refinado'), ($1,$2,'x','t',$3,'copiado')`, [spec, cli, ana]);
  await db.query(`insert into produccion.prisma_resultados (spec_id, client_id, tool, storage_path, mime, created_by) values ($1, $2, 't', 'prisma/out/00000000-0000-4000-8000-000000000091.png', 'image/png', $3)`, [spec, cli, ana]);
  const lote = await scalar(`insert into produccion.prisma_formatos_lotes (client_id, nombre, estado, fuente_path, fuente_mime, fuente_w, fuente_h, created_by) values ($1, 'plano.png', 'listo', 'fuente/00000000-0000-4000-8000-000000000091.png', 'image/png', 10, 10, $2) returning id`, [cli, ana]);
  await db.query(`insert into produccion.prisma_formatos_lotes (nombre, estado, fuente_path, created_by) values ('a-medias', 'subiendo', 'fuente/00000000-0000-4000-8000-000000000092.png', $1)`, [ana]);
  await db.query(`insert into produccion.prisma_formatos_salidas (lote_id, preset, ancho, alto, modo, estado, error) values ($1, 'ig-100x100', 100, 100, 'extender', 'error', 'falló')`, [lote]);
  // Navegador
  await db.query(`insert into produccion.prisma_actividad (member_id, accion, archivo, client_id) values ($1,'psd_abierto','anuncio.psd',$2), ($1,'descarga_zip','anuncio.psd',$2), ($1,'descarga_png','anuncio.psd',$2), ($1,'edicion','anuncio.psd',$2), ($1,'error','anuncio.psd',$2), ($1,'trabajo_borrado','anuncio.psd',$2)`, [ana, cli]);
  // IA: conocido, desconocido, rutas nuevas, ayer no cuenta, y otra persona sólo con costo desconocido.
  await db.query(`insert into produccion.prisma_gemini_gastos (ruta, modelo, usd, member_id, archivo, client_id) values ('fondo_ampliar','m',0.04,$1,'anuncio.psd',$2), ('rellenar_hueco','m',0.06,$1,'anuncio.psd',$2), ('tamano','m',null,$1,'anuncio.psd',$2)`, [ana, cli]);
  await db.query(`insert into produccion.prisma_gemini_gastos (ruta, modelo, usd, member_id) values ('leer','m',null,$1)`, [luis]);
  await db.query(`insert into produccion.prisma_gemini_gastos (ruta, modelo, usd, member_id, created_at) values ('copia','m',9,$1,(date_trunc('day', now() at time zone 'America/Mexico_City') - interval '1 minute') at time zone 'America/Mexico_City')`, [ana]);

  // El tope diario sigue sumando las rutas nuevas (hoy: 0.04 + 0.06 con costo, 2 sin costo).
  const res = (await q(`select * from produccion.prisma_gemini_resumen()`))[0];
  eq("el tope suma las rutas nuevas", Number(res.hoy_usd), 0.1);
  eq("el tope cuenta las sin costo de las rutas nuevas", res.sin_costo_hoy, 2);

  const per = await personas();
  const a = per.find((f) => f.persona === "Ana 0091");
  const l = per.find((f) => f.persona === "Luis 0091");
  const tp = per.find((f) => f.es_total);
  eq("Ana: movimientos", a.movimientos, 2);
  eq("Ana: cambios pedidos (un comentario normal no cuenta)", a.cambios, 3);
  eq("Ana: rondas distintas, no renglones", a.rondas, 2);
  eq("Ana: prompts (el hermano no cuenta)", a.prompts, 1);
  eq("Ana: variantes + refinados (copiado no cuenta)", a.variantes, 2);
  eq("Ana: resultados", a.resultados, 1);
  eq("Ana: imágenes planas (la que sigue subiendo no cuenta)", a.lotes, 1);
  eq("Ana: PSD abiertos", a.psd_abiertos, 1);
  eq("Ana: descargas", a.descargas, 2);
  eq("Ana: ediciones", a.ediciones, 1);
  eq("Ana: llamadas de IA de hoy (ayer no)", a.ia_llamadas, 3);
  eq("Ana: gasto suma sólo lo reportado", Number(a.ia_usd), 0.1);
  eq("Ana: sin costo se cuenta aparte", a.ia_sin_costo, 1);
  eq("Ana: errores = navegador + tamaño fallido", a.errores, 2);
  eq("Ana: su color", a.color, "#112233");
  ok("Ana: última actividad", a.ultima instanceof Date);
  eq("Luis: respuestas", l.respuestas, 1);
  eq("Luis: rondas tocadas por resolver y responder", l.rondas, 1);
  eq("Luis: sólo costo desconocido = gasto NULL, nunca 0", l.ia_usd, null);
  eq("Luis: su llamada sin costo", l.ia_sin_costo, 1);
  eq("total: una ronda que dos tocaron cuenta una vez", tp.rondas, 2);
  eq("total: llamadas", tp.ia_llamadas, 4);
  eq("total: el total va primero", per[0].es_total, true);

  const pro = await proyectos();
  const cCli = pro.find((f) => f.nivel === "cliente" && f.cliente === "Cliente 0091");
  const psd = pro.find((f) => f.nivel === "elemento" && f.cliente === "Cliente 0091" && f.elemento === "anuncio.psd");
  const plano = pro.find((f) => f.nivel === "elemento" && f.elemento === "plano.png");
  const general = pro.find((f) => f.nivel === "elemento" && f.cliente === "Cliente 0091" && f.elemento === null);
  const sinCli = pro.find((f) => f.nivel === "cliente" && f.cliente === "Sin cliente");
  const tarea = pro.find((f) => f.nivel === "elemento" && f.tipo_elemento === "tarea" && f.client_id === clienteTarea);
  eq("proyecto: gasto del cliente", Number(cCli.ia_usd), 0.1);
  eq("proyecto: prompts del cliente", cCli.prompts, 1);
  eq("proyecto: gasto del PSD", Number(psd.ia_usd), 0.1);
  eq("proyecto: llamadas del PSD", psd.ia_llamadas, 3);
  eq("proyecto: es archivo", psd.tipo_elemento, "archivo");
  eq("proyecto: el error del tamaño cae en su imagen plana", plano.errores, 1);
  eq("proyecto: lo de prompts cae en el cliente, sin archivo", general.prompts, 1);
  eq("proyecto: gasto sin cliente va a «Sin cliente»", sinCli.ia_llamadas, 1);
  eq("proyecto: sin cliente, el desconocido sigue sin costo", sinCli.ia_sin_costo, 1);
  ok("proyecto: la tarea lleva el código del brief", tarea.elemento.startsWith(codigoBrief));
  eq("proyecto: movimientos de la tarea", tarea.movimientos, 2);
  eq("proyecto: una sola fila de total", pro.filter((f) => f.nivel === "total").length, 1);

  // Línea de tiempo
  const linea = await q(`select * from produccion.prisma_actividad_linea($1::date, $1::date, 500)`, [hoy]);
  ok("línea: mezcla fuentes", ["movimiento", "cambio_pedido", "cambio_resuelto", "respuesta", "prompt", "variante", "resultado", "lote", "psd_abierto", "ia", "error"].every((t) => linea.some((f) => f.tipo === t)));
  ok("línea: lo más nuevo primero", linea.every((f, i) => i === 0 || linea[i - 1].created_at >= f.created_at));
  eq("línea: ids únicos", new Set(linea.map((f) => f.fila_id)).size, linea.length);
  // 0115: la línea trae el id de la persona para su círculo (foto).
  ok("línea (0115): trae persona_id del equipo", linea.some((f) => f.persona_id === luis));

  // 0115: foto de cada persona del equipo — la ruta sólo puede ser de ella misma.
  {
    const err = async (sql, params) => { try { await db.query(sql, params); return null; } catch (e) { return e.code ?? "error"; } };
    const otro = await scalar(`insert into produccion.track_members (name, track) values ('Otra 0115', 'real') returning id`);
    const nombre = "0b8f2a3e-1c4d-4e5f-8a9b-0c1d2e3f4a5b";
    eq("foto (0115): sin foto por defecto", await scalar(`select foto_path from produccion.track_members where id=$1`, [luis]), null);
    eq("foto (0115): su propia carpeta se guarda", await err(`update produccion.track_members set foto_path=$2 where id=$1`, [luis, `equipo/${luis}/${nombre}.jpg`]), null);
    eq("foto (0115): la carpeta de otra persona se rechaza", await err(`update produccion.track_members set foto_path=$2 where id=$1`, [luis, `equipo/${otro}/${nombre}.jpg`]), "23514");
    eq("foto (0115): una ruta con ../ se rechaza", await err(`update produccion.track_members set foto_path=$2 where id=$1`, [luis, `equipo/${luis}/../x.jpg`]), "23514");
    eq("foto (0115): quitarla (null) se guarda", await err(`update produccion.track_members set foto_path=null where id=$1`, [luis]), null);
    await db.query(`delete from produccion.track_members where id=$1`, [otro]);
  }
  eq("línea: el override llega", linea.filter((f) => f.tipo === "movimiento" && f.override).length, 1);
  eq("línea: sin costo sigue null", linea.find((f) => f.tipo === "ia" && f.ruta === "leer").usd, null);
  await db.query(`insert into produccion.prisma_actividad (accion) select 'edicion' from generate_series(1, 250)`);
  eq("línea: el tope es 200 aunque pidan más", (await q(`select 1 from produccion.prisma_actividad_linea($1::date, $1::date, 500)`, [hoy])).length, 200);
  eq("línea: sin límite trae 100", (await q(`select 1 from produccion.prisma_actividad_linea($1::date, $1::date)`, [hoy])).length, 100);
  await vaciarBitacora();
  await db.query(`insert into produccion.prisma_actividad (member_id, accion) values ($1, 'error')`, [luis]);

  // Medianoche en México, no en UTC.
  const ayer = (await q(`select ((now() at time zone 'America/Mexico_City')::date - 1)::text as d`))[0].d;
  const perAyer = await q(`select * from produccion.prisma_actividad_personas($1::date, $1::date)`, [ayer]);
  eq("ayer en México: sólo lo de ayer", Number(perAyer.find((f) => f.persona === "Ana 0091")?.ia_usd), 9);

  // Un miembro borrado no se lleva su gasto ni su cuenta; queda en «Sin persona».
  await db.query(`delete from produccion.track_members where id = $1`, [luis]);
  const sinP = (await personas()).find((f) => f.persona === "Sin persona");
  ok("miembro borrado: su gasto sigue", sinP && sinP.ia_llamadas === 1 && sinP.ia_sin_costo === 1, JSON.stringify(sinP));
  eq("miembro borrado: «Sin persona» sin id", sinP.persona_id, null);
  // Y un cliente borrado manda sus números a «Sin cliente».
  const llamadasAntes = (await proyectos()).find((f) => f.nivel === "total").ia_llamadas;
  await db.query(`delete from produccion.clients where id = $1`, [cli]);
  const proSin = await proyectos();
  eq("cliente borrado: el total no cambia", proSin.find((f) => f.nivel === "total").ia_llamadas, llamadasAntes);
  eq("cliente borrado: ya no aparece", proSin.filter((f) => f.cliente === "Cliente 0091").length, 0);
  eq("cliente borrado: sus llamadas van a «Sin cliente»", proSin.find((f) => f.nivel === "cliente" && f.cliente === "Sin cliente").ia_llamadas, 4);

  // RLS: master y admin leen; lead, especialista, cliente no; nadie escribe por aquí.
  const ADMIN = "00000000-0000-0000-0000-000000091001", MASTER91 = "00000000-0000-0000-0000-000000091002", CLI91 = "00000000-0000-0000-0000-000000091003";
  await db.exec(`insert into produccion.profiles (id, email, full_name, role) values ('${ADMIN}','admin91@runna.mx','Admin','admin'), ('${MASTER91}','master91@runna.mx','Master','master'), ('${CLI91}','cli91@cliente.mx','Cliente','client');`);
  for (const [quien, uid, ve] of [["admin", ADMIN, 1], ["master", MASTER91, 1], ["lead", LEAD, 0], ["creative", CREA, 0], ["client", CLI91, 0]]) {
    await asRole(uid);
    eq(`RLS: ${quien} ${ve ? "lee" : "no lee"} la bitácora`, Number(await scalar(`select count(*) from produccion.prisma_actividad`)), ve);
    const noEscribe = await db.query(`insert into produccion.prisma_actividad (accion) values ('edicion')`).then(() => false, () => true);
    ok(`RLS: ${quien} no escribe en la bitácora`, noEscribe);
    await resetRole();
  }
  await db.exec(`delete from produccion.profiles where id in ('${ADMIN}','${MASTER91}','${CLI91}'); delete from produccion.prisma_gemini_gastos;`);
  await vaciarBitacora();
  await db.query(`delete from produccion.track_members where id = $1`, [ana]);
}

console.log("\n▶ 0093 — mover planos y agregar uno debajo");
{
  const IDEA = IDEA_D;
  const err = async (fn) => { try { await fn(); return null; } catch (e) { return e.message; } };
  const idea = await scalar(
    `insert into produccion.ideas (brief_id, family_id, variant_number) select brief_id, family_id, 93 from produccion.ideas where id=$1 returning id`, [IDEA]);
  // Con hueco (1, 2, 4) como queda tras borrar un plano.
  const ids = [];
  for (const [o, t] of [[1, "A"], [2, "B"], [4, "C"]])
    ids.push(await scalar(`insert into produccion.planos (idea_id, orden, titulo) values ($1,$2,$3) returning id`, [idea, o, t]));
  const orden = async () => (await q(`select titulo, orden from produccion.planos where idea_id=$1 order by orden`, [idea]))
    .map((r) => `${r.titulo ?? "nuevo"}${r.orden}`).join(" ");
  await q(`select produccion.rpc_plano_mover($1, -1)`, [ids[2]]);
  eq("subir C: queda en 2º y los números se emparejan", await orden(), "A1 C2 B3");
  await q(`select produccion.rpc_plano_mover($1, -1)`, [ids[0]]);
  eq("subir el primero no hace nada", await orden(), "A1 C2 B3");
  await q(`select produccion.rpc_plano_mover($1, 1)`, [ids[1]]);
  eq("bajar el último no hace nada", await orden(), "A1 C2 B3");
  await q(`select produccion.rpc_plano_mover($1, 1)`, [ids[0]]);
  eq("bajar A", await orden(), "C1 A2 B3");
  const nuevo = await scalar(`select produccion.rpc_plano_insertar_debajo($1)`, [ids[2]]);
  eq("agregar debajo de C: el nuevo en 2º, los demás bajan", await orden(), "C1 nuevo2 A3 B4");
  ok("devuelve el id del nuevo", Number(await scalar(`select count(*) from produccion.planos where id=$1 and titulo is null`, [nuevo])) === 1);
  await scalar(`select produccion.rpc_plano_insertar_debajo($1)`, [ids[1]]);
  eq("agregar debajo del último", await orden(), "C1 nuevo2 A3 B4 nuevo5");
  // Borrar como lo hace la app (borrarPlano): delete + renumerar. Sin hueco.
  await q(`delete from produccion.planos where id=$1`, [ids[0]]);
  await q(`select produccion._planos_renumerar($1)`, [idea]);
  eq("borrar A y renumerar: sin hueco", await orden(), "C1 nuevo2 B3 nuevo4");
  ok("dirección inválida se rechaza", await err(() => db.query(`select produccion.rpc_plano_mover($1, 2)`, [ids[0]])));
  ok("anon no puede mover planos", !(await scalar(`select has_function_privilege('anon','produccion.rpc_plano_mover(uuid,int)','execute')`)));
  await db.query(`delete from produccion.ideas where id=$1`, [idea]);
}

// ── 0095 — delivered_at es "Greenlit DESDE cuándo": se limpia al salir y se re-estampa al entrar ──
console.log("\n▶ 0095 — delivered_at se limpia al salir de Greenlit");
{
  await db.exec(`select set_config('request.jwt.claims','{"role":"service_role"}',false)`);
  const idea = await scalar(
    `insert into produccion.ideas (brief_id, family_id, variant_number) select brief_id, family_id, 95 from produccion.ideas where id=$1 returning id`, [IDEA_D]);
  const mover = (to) => db.query(`select produccion.rpc_move_task($1,$2,true,null,'test 0095',null)`, [idea, to]);
  const fecha = async () => scalar(`select delivered_at::text from produccion.ideas where id=$1`, [idea]);
  const enTablero = async () => scalar(`select delivered_at::text from produccion.board_tasks where id=$1`, [idea]);

  // El caso real (A1 CMCOOKINGSP, 2026-11-09): Greenlit el 22 de octubre, devuelta a Con Cliente,
  // y vuelta a Greenlit semanas después. Antes conservaba la fecha del 22 de octubre.
  await mover("delivered");
  ok("entrar a Greenlit estampa la fecha", (await fecha()) !== null);
  await db.query(`update produccion.ideas set delivered_at='2026-10-22T22:39:53Z' where id=$1`, [idea]);
  await mover("published");
  eq("salir de Greenlit (→ Con Cliente) limpia delivered_at", await fecha(), null);
  eq("…y el tablero (board_tasks) ya no ve fecha", await enTablero(), null);
  ok("published_at se conserva (el cliente ya la vio)",
     (await scalar(`select published_at::text from produccion.ideas where id=$1`, [idea])) !== null);
  await mover("delivered");
  const otraVez = await fecha();
  ok("volver a Greenlit estampa una fecha NUEVA (no la del 22 de octubre)",
     otraVez !== null && otraVez > "2026-11-01");
  // Salir por cualquier otro camino también limpia (es el trigger, no la RPC). Ninguna salida de
  // delivered es legal, así que el UPDATE directo lleva el override de lead encendido (a nivel sesión:
  // en PGlite un set_config local no sobrevive entre sentencias).
  await db.exec(`select set_config('produccion.lead_override','on',false)`);
  await db.query(`update produccion.ideas set status='in_corrections' where id=$1`, [idea]);
  await db.exec(`select set_config('produccion.lead_override','',false)`);
  eq("salir por UPDATE directo también limpia", await fecha(), null);
  // completed_at NO se toca: es inmutable por diseño (unidad del mes en Performance).
  await mover("completed");
  const completada = await scalar(`select completed_at::text from produccion.ideas where id=$1`, [idea]);
  await mover("delivered");
  await mover("published");
  eq("completed_at no cambia al entrar y salir de Greenlit",
     await scalar(`select completed_at::text from produccion.ideas where id=$1`, [idea]), completada);
  await db.query(`delete from produccion.ideas where id=$1`, [idea]);
  await db.exec(`select set_config('request.jwt.claims','',false)`);
}

// ── 0096 — bot de Slack: canal activo, espacio por persona, reclamo sólo de Slack ──
console.log("\n▶ 0096 — bot de Slack");
{
  eq("slack es un canal activo",
     await scalar(`select array_to_string(produccion.active_notify_channels(), ',')`), "in_app,email,slack");
  ok("track_members tiene slack_team_id",
     Number(await scalar(`select count(*) from information_schema.columns
                           where table_schema='produccion' and table_name='track_members' and column_name='slack_team_id'`)) === 1);

  const p = await scalar(`insert into produccion.profiles (id, email, full_name, role) values (gen_random_uuid(),'bot@0096.test','Bot','creative') returning id`);
  const n = await scalar(`insert into produccion.notifications (recipient_id, type, title) values ($1,'task_assigned','Prueba 0096') returning id`, [p]);
  const fila = (canal, extra = {}) => scalar(
    `insert into produccion.notification_deliveries (notification_id, channel, status, not_before, claimed_at)
     values ($1,$2,$3,$4,$5) returning id`,
    [n, canal, extra.status ?? "pending", extra.not_before ?? null, extra.claimed_at ?? null]);
  const slackLista = await fila("slack");
  const slackEspera = await fila("slack", { not_before: new Date(Date.now() + 5 * 60_000).toISOString() });
  const slackVieja = await fila("slack", { status: "sending", claimed_at: new Date(Date.now() - 20 * 60_000).toISOString() });
  const correo = await fila("email");

  const reclamadas = (await db.query(`select id from produccion.rpc_reclamar_slack(50)`)).rows.map((r) => r.id);
  ok("reclama la de Slack pendiente", reclamadas.includes(slackLista));
  ok("…y rescata la atascada", reclamadas.includes(slackVieja));
  ok("…pero no la que espera su turno", !reclamadas.includes(slackEspera));
  ok("…ni ninguna de correo", !reclamadas.includes(correo));
  eq("la reclamada queda en 'sending'",
     await scalar(`select status from produccion.notification_deliveries where id=$1`, [slackLista]), "sending");

  const deCorreo = (await db.query(`select id from produccion.rpc_reclamar_emails(50)`)).rows.map((r) => r.id);
  ok("el reclamo de correos no toma filas de Slack", !deCorreo.includes(slackEspera) && !deCorreo.includes(slackLista));

  // (`authenticated` se prueba arriba, en el candado de 0084: más abajo se le re-concede todo.)
  const puede = (rol) => scalar(`select has_function_privilege($1, 'produccion.rpc_reclamar_slack(int)', 'execute')`, [rol]);
  ok("anon NO puede reclamar la cola de Slack", !(await puede("anon")));
  ok("service_role (la app) sí", await puede("service_role"));

  await db.query(`delete from produccion.notifications where id=$1`, [n]);
  await db.query(`delete from produccion.profiles where id=$1`, [p]);
}

// ── 0097 — Brief › Paquete › Tarea ──
console.log("\n▶ 0097 — paquetes");
{
  const clave = (s) => scalar(`select produccion.paquete_clave($1)`, [s]);
  eq("la clave ignora espacios y mayúsculas", await clave("LT AfterBF - November"), "ltafterbfnovember");
  eq("…así 'LT After BF' es el mismo paquete", await clave("LT After BF - November"), "ltafterbfnovember");
  eq("…y quita acentos", await clave("Préstamos ÑANDÚ Ça"), "prestamosnanduca");
  eq("un nombre vacío da clave vacía", await clave("   "), "");
  eq("un acento fuera de la lista se quita igual que en JS", await clave("Ā-Ōb Ÿ2"), "b2");

  const cli = await scalar(`select b.client_id from produccion.ideas i join produccion.briefs b on b.id=i.brief_id where i.id=$1`, [IDEA_D]);
  const pq = await scalar(
    `insert into produccion.paquetes (client_id, brief_date, nombre, clave) values ($1,'2026-10-30','  LT AfterBF - November ','x') returning id`, [cli]);
  eq("el trigger pone la clave (ignora la que mande la app)",
     await scalar(`select clave from produccion.paquetes where id=$1`, [pq]), "ltafterbfnovember");
  eq("…y recorta el nombre", await scalar(`select nombre from produccion.paquetes where id=$1`, [pq]), "LT AfterBF - November");
  let dup = null;
  try {
    await db.query(`insert into produccion.paquetes (client_id, brief_date, nombre, clave) values ($1,'2026-10-30','lt after bf - NOVEMBER','')`, [cli]);
  } catch (e) { dup = e.message; }
  ok("el mismo paquete escrito distinto en el mismo brief choca (único por cliente+fecha+clave)", !!dup && /duplicate|unique/i.test(dup));
  const otroDia = await scalar(
    `insert into produccion.paquetes (client_id, brief_date, nombre, clave) values ($1,'2026-10-23','LT After BF - November','') returning id`, [cli]);
  ok("…pero en otro brief (otra fecha) es otro paquete", !!otroDia);

  // 0100 — carpeta de Drive del paquete: sólo https.
  await db.query(`update produccion.paquetes set drive_url='https://drive.google.com/drive/folders/abc' where id=$1`, [pq]);
  eq("0100: el paquete guarda su link de Drive",
     await scalar(`select drive_url from produccion.paquetes where id=$1`, [pq]), "https://drive.google.com/drive/folders/abc");
  let sinHttps = null;
  try { await db.query(`update produccion.paquetes set drive_url='javascript:alert(1)' where id=$1`, [pq]); }
  catch (e) { sinHttps = e.message; }
  ok("0100: un link que no empieza con https:// se rechaza", !!sinHttps && /check/i.test(sinHttps));

  // 0101 — la última visita del cliente a su Archivo vive en su perfil (null = nunca).
  eq("0101: el perfil arranca sin visita al Archivo",
     await scalar(`select count(*)::int from produccion.profiles where archivo_visto_at is not null`), 0);

  await db.query(`update produccion.ideas set paquete_id=$2 where id=$1`, [IDEA_D, pq]);
  eq("la tarea queda en su paquete", await scalar(`select paquete_id::text from produccion.ideas where id=$1`, [IDEA_D]), pq);
  // board_tasks NO se redefine en 0097: la vista viva trae columnas de la rama de Diseño (0076)
  // que esta rama no conoce, y redefinirla las borraría (Postgres lo rechaza en vivo).
  eq("0097 no toca board_tasks (no tiene paquete_id)",
     Number(await scalar(`select count(*) from information_schema.columns where table_schema='produccion' and table_name='board_tasks' and column_name='paquete_id'`)), 0);
  await db.query(`delete from produccion.paquetes where id=$1`, [pq]);
  eq("borrar el paquete deja la tarea sin paquete (no la borra)",
     await scalar(`select coalesce(paquete_id::text,'null') from produccion.ideas where id=$1`, [IDEA_D]), "null");
  await db.query(`delete from produccion.paquetes where id=$1`, [otroDia]);

  // Que anon/authenticated no lean `paquetes` lo vigila el "Candado RLS 0056" (barre todas las
  // tablas y corre antes del bloque que re-concede a `authenticated` a propósito).
}

// ── 0098 — Slack para clientes: conexiones, ligas de un solo uso, interruptores ──
console.log("\n▶ 0098 — Slack para clientes e interruptores");
{
  eq("los 4 interruptores generales existen y arrancan encendidos",
     await scalar(`select string_agg(audiencia||'/'||canal||'='||activo, ',' order by audiencia, canal) from produccion.notif_canales`),
     "clientes/email=true,clientes/slack=true,equipo/email=true,equipo/slack=true");
  let malo = false;
  try { await db.query(`insert into produccion.notif_canales (audiencia, canal) values ('todos','email')`); } catch { malo = true; }
  ok("un grupo que no existe se rechaza", malo);
  ok("profiles tiene slack_team_id",
     Number(await scalar(`select count(*) from information_schema.columns where table_schema='produccion' and table_name='profiles' and column_name='slack_team_id'`)) === 1);

  const cli = await scalar(`select id from produccion.clients limit 1`);
  await db.query(`insert into produccion.slack_conexiones (team_id, team_name, client_id, token_cifrado) values ('T0098A','DiDi', $1, 'v1:x:y:z')`, [cli]);
  let doble = false;
  try { await db.query(`insert into produccion.slack_conexiones (team_id, client_id, token_cifrado) values ('T0098A', $1, 'v1:a:b:c')`, [cli]); } catch { doble = true; }
  ok("un espacio de Slack sólo se conecta una vez", doble);
  let dosPorCliente = false;
  try { await db.query(`insert into produccion.slack_conexiones (team_id, client_id, token_cifrado) values ('T0098B', $1, 'v1:a:b:c')`, [cli]); } catch { dosPorCliente = true; }
  ok("un cliente sólo tiene un espacio de Slack", dosPorCliente);
  eq("una conexión nueva arranca PENDIENTE (no recibe avisos hasta que Runna la aprueba)",
     await scalar(`select active from produccion.slack_conexiones where team_id='T0098A'`), false);

  // La liga: se aparta una sola vez y no sirve vencida (lo que hace la ruta de regreso).
  const inst = await scalar(`insert into produccion.slack_instalaciones (client_id, redirect_uri) values ($1, 'https://greenlight.runna.agency/api/slack/oauth') returning id`, [cli]);
  const apartar = async (id) => (await db.query(
    `update produccion.slack_instalaciones set usado_at = now() where id=$1 and usado_at is null and expira_at > now() returning id`, [id])).rows.length;
  eq("la liga se aparta la primera vez", await apartar(inst), 1);
  eq("…y la segunda ya no", await apartar(inst), 0);
  const vencida = await scalar(`insert into produccion.slack_instalaciones (client_id, redirect_uri, expira_at) values ($1, 'https://greenlight.runna.agency/api/slack/oauth', now() - interval '1 minute') returning id`, [cli]);
  eq("una liga vencida no se aparta", await apartar(vencida), 0);
  ok("la liga vence sola a los 7 días",
     Number(await scalar(`select round(extract(epoch from (expira_at - created_at)) / 86400) from produccion.slack_instalaciones where id=$1`, [inst])) === 7);

  await db.query(`delete from produccion.slack_instalaciones where client_id=$1`, [cli]);
  await db.query(`delete from produccion.slack_conexiones where team_id='T0098A'`);
}

// ── 0099 — Revisor del cliente por tarea ──
console.log("\n▶ 0099 — revisor del cliente");
{
  const tipos = await q(`select column_name, data_type, is_nullable from information_schema.columns
     where table_schema='produccion' and table_name='ideas' and column_name like 'revisor_cliente%' order by column_name`);
  eq("las 3 columnas existen y aceptan vacío",
     tipos.map((t) => `${t.column_name}:${t.data_type}:${t.is_nullable}`).join(","),
     "revisor_cliente_at:timestamp with time zone:YES,revisor_cliente_id:uuid:YES,revisor_cliente_por:uuid:YES");

  const I = await scalar(`select i.id from produccion.ideas i join produccion.briefs b on b.id=i.brief_id
                          where i.deleted_at is null and b.client_id is not null limit 1`);
  const C = await scalar(`select b.client_id from produccion.ideas i join produccion.briefs b on b.id=i.brief_id where i.id=$1`, [I]);
  const R = "aaaaaaaa-0099-4000-8000-000000000001";
  await db.query(`insert into produccion.profiles (id,email,full_name,role,client_id) values ($1,'rev-0099@x.mx','Revisora 0099','client',$2)`, [R, C]);
  eq("una tarea arranca sin revisor", await scalar(`select coalesce(revisor_cliente_id::text,'null') from produccion.ideas where id=$1`, [I]), "null");

  let fkMala = false;
  try { await db.query(`update produccion.ideas set revisor_cliente_id='aaaaaaaa-0099-4000-8000-0000000000ff' where id=$1`, [I]); } catch { fkMala = true; }
  ok("un revisor que no es un perfil se rechaza", fkMala);

  // Poner el revisor avisa en vivo (tablero y portal se enteran); un no-cambio no avisa.
  await db.exec(`delete from realtime._enviados`);
  await db.query(`update produccion.ideas set revisor_cliente_id=$2, revisor_cliente_por=$2, revisor_cliente_at=now() where id=$1`, [I, R]);
  const avisos = await q(`select topic from realtime._enviados`);
  ok("poner revisor → avisa en vivo", avisos.length > 0);
  ok("…y la revisora (cliente de esa empresa) recibe el aviso", avisos.some((m) => m.topic === `greenlight:user:${R}`));
  await db.exec(`delete from realtime._enviados`);
  await db.query(`update produccion.ideas set revisor_cliente_id=revisor_cliente_id where id=$1`, [I]);
  eq("mismo revisor (sin cambio) → 0 avisos", (await q(`select 1 from realtime._enviados`)).length, 0);

  // El revisor se queda entre rondas: cambiar de estado no lo toca.
  const antes = await scalar(`select status from produccion.ideas where id=$1`, [I]);
  await db.exec(`select set_config('produccion.lead_override','on',false)`);
  await db.query(`update produccion.ideas set status = case when status='in_progress' then 'under_review' else 'in_progress' end::produccion.asset_status where id=$1`, [I]);
  eq("cambiar de estado no quita el revisor", await scalar(`select revisor_cliente_id::text from produccion.ideas where id=$1`, [I]), R);
  await db.query(`update produccion.ideas set status=$2 where id=$1`, [I, antes]);
  await db.exec(`select set_config('produccion.lead_override','',false)`);

  // Borrar el perfil deja la tarea sin revisor (no la borra).
  await db.query(`delete from produccion.profiles where id=$1`, [R]);
  eq("borrar el perfil deja revisor_cliente_id vacío",
     await scalar(`select coalesce(revisor_cliente_id::text,'null') || '/' || coalesce(revisor_cliente_por::text,'null') from produccion.ideas where id=$1`, [I]), "null/null");
  ok("la tarea sigue viva", Number(await scalar(`select count(*) from produccion.ideas where id=$1`, [I])) === 1);
  await db.query(`update produccion.ideas set revisor_cliente_at=null where id=$1`, [I]);
}

// ── 0103: Pool de Talentos ──
console.log("\n▶ 0103 — Pool de Talentos");
{
  const idNuevo = await scalar(`insert into produccion.track_members (name, track) values ('Prueba Talentos', 'real') returning id`);
  eq("una persona nueva entra sin acceso al Pool", await scalar(`select talentos_acceso from produccion.track_members where id = $1`, [idNuevo]), false);
  await db.query(`delete from produccion.track_members where id = $1`, [idNuevo]);

  const T = await scalar(`insert into produccion.talentos (nombres, apellidos, tipos) values ('Jane', 'Doe', '{ugc,inhouse}') returning id`);
  eq("un talento nuevo nace disponible", await scalar(`select disponibilidad from produccion.talentos where id = $1`, [T]), "si");
  const falla = async (sql, params) => { try { await db.query(sql, params); return false; } catch { return true; } };
  ok("nombre vacío se rechaza", await falla(`insert into produccion.talentos (nombres) values ('  ')`));
  ok("un tipo inventado se rechaza", await falla(`update produccion.talentos set tipos = '{actor}' where id = $1`, [T]));
  ok("un género inventado se rechaza", await falla(`update produccion.talentos set genero = 'x' where id = $1`, [T]));
  ok("«No» sin fecha se rechaza", await falla(`update produccion.talentos set disponibilidad = 'no' where id = $1`, [T]));
  ok("fecha con «Sí» se rechaza", await falla(`update produccion.talentos set no_disponible_hasta = '2030-01-01' where id = $1`, [T]));
  ok("«No» con fecha pasa", !(await falla(`update produccion.talentos set disponibilidad = 'no', no_disponible_hasta = '2030-01-01' where id = $1`, [T])));
  ok("una ruta de foto fuera de talentos/ se rechaza", await falla(`update produccion.talentos set foto_path = '../x.jpg' where id = $1`, [T]));
  ok("una ruta de foto buena pasa", !(await falla(`update produccion.talentos set foto_path = 'talentos/0f8fad5b-d9cb-469f-a165-70867728950e.jpg' where id = $1`, [T])));
  ok("un demo reel que no es web se rechaza", await falla(`update produccion.talentos set demo_reel_url = 'javascript:alert(1)' where id = $1`, [T]));
  const antes = await scalar(`select updated_at::text from produccion.talentos where id = $1`, [T]);
  await db.query(`select pg_sleep(0.01)`);
  await db.query(`update produccion.talentos set telefono = '55-23-00-16-82' where id = $1`, [T]);
  ok("updated_at se mueve al editar", (await scalar(`select updated_at::text from produccion.talentos where id = $1`, [T])) !== antes);
  const q0103 = await scalar(`select string_agg(qual, ' ') from pg_policies where schemaname = 'produccion' and tablename = 'talentos'`);
  ok("0103: la política directa es sólo del master", /master/.test(q0103) && !/lead|creative|client/.test(q0103));
  await db.query(`delete from produccion.talentos where id = $1`, [T]);
}

// ── 0104: Tablero de Producción ──
console.log("\n▶ 0104 — tablero de Producción");
{
  const falla = async (sql, params) => { try { await db.query(sql, params); return false; } catch { return true; } };
  const cols = await q(`select column_name from information_schema.columns where table_schema='produccion' and table_name='ideas'
     and column_name in ('produccion_etapa','produccion_etapa_at','produccion_etapa_por','filmacion_fecha','filmacion_hora') order by 1`);
  eq("las 5 columnas de Producción existen", cols.map((c) => c.column_name).join(","),
     "filmacion_fecha,filmacion_hora,produccion_etapa,produccion_etapa_at,produccion_etapa_por");

  const I = await scalar(`select i.id from produccion.ideas i join produccion.briefs b on b.id=i.brief_id where i.deleted_at is null limit 1`);
  const statusAntes = await scalar(`select status::text from produccion.ideas where id=$1`, [I]);
  ok("una etapa inventada se rechaza", await falla(`update produccion.ideas set produccion_etapa='rodaje' where id=$1`, [I]));
  ok("etapa «plan» con fecha y hora pasa", !(await falla(
    `update produccion.ideas set produccion_etapa='plan', produccion_etapa_at=now(), filmacion_fecha='2026-12-05', filmacion_hora='09:30' where id=$1`, [I])));
  eq("mover la etapa no cambia el status de Creativo", await scalar(`select status::text from produccion.ideas where id=$1`, [I]), statusAntes);

  const nuevo = (nombre, role) => scalar(
    `insert into produccion.track_members (name, track, role, rama) values ($1, 'real', $2, 'produccion') returning id`, [nombre, role]);
  const L = await nuevo("Lead Prod 0104", "lead");
  const E1 = await nuevo("Esp Prod A 0104", "creative");
  const E2 = await nuevo("Esp Prod B 0104", "creative");
  const equipo = async () => (await q(
    `select member_id::text as m, es_lead from produccion.asignaciones_produccion where idea_id=$1 order by es_lead desc, member_id`, [I]))
    .map((r) => (r.m === L ? "L" : r.m === E1 ? "E1" : r.m === E2 ? "E2" : "?") + (r.es_lead ? "*" : "")).sort().join(",");

  await db.query(`select produccion.rpc_set_asignados_produccion($1, $2, $3::uuid[], null)`, [I, L, [E1, E2]]);
  eq("asignar: un lead y dos especialistas", await equipo(), "E1,E2,L*");
  await db.query(`select produccion.rpc_set_asignados_produccion($1, $2, $3::uuid[], null)`, [I, E1, [E2]]);
  eq("reasignar: el lead cambia y quien sale se borra", await equipo(), "E1*,E2");
  await db.query(`select produccion.rpc_set_asignados_produccion($1, null, $2::uuid[], null)`, [I, [E2]]);
  eq("sin lead: queda sólo el especialista", await equipo(), "E2");
  ok("dos leads en la misma tarjeta se rechaza", await falla(
    `insert into produccion.asignaciones_produccion (idea_id, member_id, es_lead) values ($1,$2,true), ($1,$3,true)`, [I, L, E1]));
  ok("la misma persona dos veces se rechaza", await falla(
    `insert into produccion.asignaciones_produccion (idea_id, member_id) values ($1,$2)`, [I, E2]));
  await db.query(`select produccion.rpc_set_asignados_produccion($1, null, '{}'::uuid[], null)`, [I]);
  eq("lista vacía: la tarjeta queda sin nadie", await equipo(), "");

  const q0104 = await scalar(`select string_agg(qual, ' ') from pg_policies where schemaname = 'produccion' and tablename = 'asignaciones_produccion'`);
  ok("0104: la política directa es sólo del master", /master/.test(q0104) && !/lead|creative|client/.test(q0104));

  await db.query(`select produccion.rpc_set_asignados_produccion($1, $2, '{}'::uuid[], null)`, [I, L]);
  await db.query(`delete from produccion.track_members where id = any($1::uuid[])`, [[L, E1, E2]]);
  eq("borrar a la persona borra su asignación", Number(await scalar(`select count(*) from produccion.asignaciones_produccion where idea_id=$1`, [I])), 0);
  await db.query(`update produccion.ideas set produccion_etapa=null, produccion_etapa_at=null, filmacion_fecha=null, filmacion_hora=null where id=$1`, [I]);
}

// ── 0105: Plan de Rodaje ──
console.log("\n▶ 0105 — plan de rodaje");
{
  const falla = async (sql, params) => { try { await db.query(sql, params); return false; } catch { return true; } };
  const I = await scalar(`select i.id from produccion.ideas i join produccion.briefs b on b.id=i.brief_id
                          where i.deleted_at is null and b.client_id is not null limit 1`);
  const loc = await scalar(`insert into produccion.locaciones (nombre, maps_url) values ('Estudio 0105', 'https://maps.app/x') returning id`);
  ok("la misma locación con otras mayúsculas se rechaza", await falla(`insert into produccion.locaciones (nombre) values ('  estudio 0105 ')`));
  ok("una locación sin nombre se rechaza", await falla(`insert into produccion.locaciones (nombre) values ('   ')`));
  ok("un link que no es web se rechaza", await falla(`insert into produccion.locaciones (nombre, maps_url) values ('Otra 0105', 'javascript:alert(1)')`));
  ok("0106: una dirección vacía se rechaza", await falla(`update produccion.locaciones set direccion = ' ' where id = '${loc}'`));
  ok("0106: una dirección normal pasa", !(await falla(`update produccion.locaciones set direccion = 'Calle 1, Centro' where id = '${loc}'`)));

  await db.query(`insert into produccion.planes_rodaje (idea_id, locacion_id, bloques) values ($1, $2, '[]')`, [I, loc]);
  ok("un segundo plan de la misma idea se rechaza", await falla(`insert into produccion.planes_rodaje (idea_id) values ($1)`, [I]));
  ok("0107: props, vestuario y fin del llamado se guardan", !(await falla(`update produccion.planes_rodaje set props='Taza', vestuario='Camisa azul', llamado_fin='15:30' where idea_id=$1`, [I])));
  eq("0107: el fin del llamado es una hora", await scalar(`select llamado_fin::text from produccion.planes_rodaje where idea_id=$1`, [I]), "15:30:00");
  ok("0107: props de más de 4000 letras se rechaza", await falla(`update produccion.planes_rodaje set props = repeat('x', 4001) where idea_id=$1`, [I]));
  ok("0107: vestuario de más de 4000 letras se rechaza", await falla(`update produccion.planes_rodaje set vestuario = repeat('x', 4001) where idea_id=$1`, [I]));
  await db.query(`update produccion.planes_rodaje set props=null, vestuario=null, llamado_fin=null where idea_id=$1`, [I]);
  await db.query(`insert into produccion.planes_rodaje (idea_id, notas) values ($1, 'pisado') on conflict (idea_id) do nothing`, [I]);
  eq("crear si falta no pisa el que ya está", await scalar(`select coalesce(notas,'-') from produccion.planes_rodaje where idea_id=$1`, [I]), "-");
  const u = "gen_random_uuid()";
  // 0108 subió el tope de 4 a 12 (Pedro, 2026-12-04); esta prueba seguía en 4 y fallaba desde entonces.
  const talentos = (n) => `array[${Array(n).fill(u).join(",")}]`;
  ok("12 talentos pasan (0108)", !(await falla(`update produccion.planes_rodaje set talento_ids = ${talentos(12)} where idea_id=$1`, [I])));
  ok("13 talentos se rechazan (0108)", await falla(`update produccion.planes_rodaje set talento_ids = ${talentos(13)} where idea_id=$1`, [I]));
  ok("bloques que no son lista se rechazan", await falla(`update produccion.planes_rodaje set bloques = '{}' where idea_id=$1`, [I]));
  const v1 = await db.query(`update produccion.planes_rodaje set version = 2 where idea_id=$1 and version=1 returning 1`, [I]);
  const v2 = await db.query(`update produccion.planes_rodaje set version = 2 where idea_id=$1 and version=1 returning 1`, [I]);
  eq("el segundo guardado sobre la misma versión no pisa", `${v1.rows.length}/${v2.rows.length}`, "1/0");
  eq("quitar el plan sin tocar no borra uno con trabajo", (await db.query(`delete from produccion.planes_rodaje where idea_id=$1 and version=1 returning 1`, [I])).rows.length, 0);
  await db.query(`delete from produccion.locaciones where id=$1`, [loc]);
  eq("borrar la locación deja el plan sin ella", await scalar(`select coalesce(locacion_id::text,'-') from produccion.planes_rodaje where idea_id=$1`, [I]), "-");

  // El aviso «dejó su versión»: a quién le llega y por qué canales.
  const persona = async (n, nombre, role, rama) => {
    const perfil = `aaaaaaaa-0105-4000-8000-00000000000${n}`;
    await db.query(`insert into produccion.profiles (id, email, full_name, role) values ($1, $2, $3, $4)`, [perfil, `p${n}-0105@x.mx`, nombre, role]);
    return scalar(`insert into produccion.track_members (name, track, role, rama, profile_id) values ($1, 'real', $2, $3, $4) returning id`, [nombre, role, rama, perfil]);
  };
  const otrosMasters = (await q(`select id from produccion.track_members where role='master' and active and profile_id is not null`)).map((r) => r.id);
  await db.query(`update produccion.track_members set active=false where id = any($1::uuid[])`, [otrosMasters]);
  const M = await persona(1, "Master 0105", "master", "creativo");
  const avisar = async (actor) => Number(await scalar(`select produccion.rpc_avisar_cambio_guion($1, $2, 'Plano 1: cambió.')`, [I, actor]));
  const quienes = async () => (await q(`select tm.name from produccion.notifications n join produccion.track_members tm on tm.id = n.recipient_member_id
     where n.type='plan_guion_cambiado' and n.entity_id=$1 order by 1`, [I])).map((r) => r.name).join(",");
  const limpiar = () => db.query(`delete from produccion.notifications where type='plan_guion_cambiado' and entity_id=$1`, [I]);
  const E = await persona(2, "Esp 0105", "creative", "produccion");
  await avisar(E);
  eq("sin leads de Producción le llega al master", await quienes(), "Master 0105");
  await limpiar();
  const L1 = await persona(3, "Lead A 0105", "lead", "produccion");
  const L2 = await persona(4, "Lead B 0105", "lead", "produccion");
  await avisar(E);
  eq("sin lead en la tarjeta, a los leads de la rama", await quienes(), "Lead A 0105,Lead B 0105");
  await limpiar();
  await db.query(`select produccion.rpc_set_asignados_produccion($1, $2, $3::uuid[], null)`, [I, L1, [E]]);
  eq("con lead en la tarjeta, sólo a él", await avisar(E), 1);
  eq("y es él", await quienes(), "Lead A 0105");
  eq("sale por campana y Slack, no por correo",
     (await q(`select d.channel::text as c, d.status::text as s from produccion.notification_deliveries d join produccion.notifications n on n.id=d.notification_id
        where n.type='plan_guion_cambiado' and n.entity_id=$1 order by 1`, [I])).map((r) => `${r.c}:${r.s}`).sort().join(","), "in_app:sent,slack:pending");
  ok("dice quién lo dejó", /Esp 0105 dejó su versión/.test(await scalar(`select body from produccion.notifications where type='plan_guion_cambiado' and entity_id=$1`, [I])));
  await limpiar();
  eq("si lo deja el propio lead, no se avisa a sí mismo ni a los demás", await avisar(L1), 0);
  await db.query(`update produccion.track_members set rama='creativo' where id=$1`, [L1]);
  await avisar(E);
  eq("un lead de la tarjeta que pasó a Creativo ya no lo recibe; sí los de la rama", await quienes(), "Lead B 0105");

  const q0105 = await scalar(`select string_agg(qual, ' ') from pg_policies where schemaname='produccion' and tablename in ('locaciones','planes_rodaje')`);
  ok("0105: las políticas directas son sólo del master", /master/.test(q0105) && !/lead|creative|client/.test(q0105));
  await limpiar();
  await db.query(`update produccion.planes_rodaje set version = 1 where idea_id=$1`, [I]);
  eq("y sí borra el que se quedó en la copia", (await db.query(`delete from produccion.planes_rodaje where idea_id=$1 and version=1 returning 1`, [I])).rows.length, 1);
  await db.query(`delete from produccion.planes_rodaje where idea_id=$1`, [I]);
  await db.query(`delete from produccion.track_members where id = any($1::uuid[])`, [[M, E, L1, L2]]);
  await db.query(`delete from produccion.profiles where id::text like 'aaaaaaaa-0105-%'`);
  await db.query(`update produccion.track_members set active=true where id = any($1::uuid[])`, [otrosMasters]);
}

// ── 0109: clientes a medida, cimientos (divisiones, ajustes, equipo, tamaños) ──
console.log("\n▶ 0109 — clientes a medida: cimientos");
{
  const DIDI = "00000000-0000-0000-0000-000000000001";
  // En PGlite DiDi se siembra DESPUÉS de las migraciones: el relleno se corre aquí, igual que en vivo.
  await db.query(`select produccion._rellenar_cliente_didi()`);
  await db.query(`select produccion._rellenar_cliente_didi()`); // idempotente
  // 0120 (Card video 4:5 → FB) corrió en vivo DESPUÉS de este relleno; aquí igual. Dos veces: idempotente.
  const sql0120 = readFileSync(join(migDir, readdirSync(migDir).find((f) => f.includes("_0120_"))), "utf8");
  await db.exec(sql0120);
  await db.exec(sql0120);
  eq("0120: Card video 4:5 = FB", JSON.stringify(await scalar(
    `select t.tabla #> '{video,4:5}' from produccion.cliente_tamanos t join produccion.marcas m on m.id=t.marca_id where t.client_id=$1 and m.slug='card'`, [DIDI])), '["FB"]');

  const divs = await q(`select slug, nombre, entra_produccion, legacy_track::text as lt from produccion.divisiones where client_id=$1 order by orden`, [DIDI]);
  eq("DiDi tiene dos divisiones: Real y Normal", divs.map((d) => d.nombre).join(","), "Real,Normal");
  ok("sólo Real entra a Producción", divs[0].entra_produccion && !divs[1].entra_produccion);
  eq("el puente al enum viejo", divs.map((d) => d.lt).join(","), "real,normal");
  const [REAL, NORMAL] = (await q(`select id from produccion.divisiones where client_id=$1 order by orden`, [DIDI])).map((r) => r.id);

  const aj = (await q(`select * from produccion.cliente_ajustes where client_id=$1`, [DIDI]))[0];
  eq("prefijo del brief de DiDi", aj.prefijo_brief, "DIDI");
  eq("plataformas con regla de DiDi", aj.plataformas_con_regla.join(","), "GG,FB,TT");
  ok("DiDi: hoja sí, onboarding completo", aj.usa_hoja && aj.onboarding_completo);
  eq("fórmula de DiDi: 11 piezas", aj.formula_nombre.length, 11);
  eq("todos los clientes tienen ajustes",
    await scalar(`select count(*)::int from produccion.clients c where not exists (select 1 from produccion.cliente_ajustes a where a.client_id=c.id)`), 0);

  // Un cliente nuevo nace con ajustes vacíos y sin divisiones.
  const QS = await scalar(`insert into produccion.clients (name, slug) values ('Quiksilver 0109','qs-0109') returning id`);
  const ajQs = (await q(`select * from produccion.cliente_ajustes where client_id=$1`, [QS]))[0];
  ok("cliente nuevo: fila de ajustes creada sola", !!ajQs);
  ok("cliente nuevo: sin prefijo, sin onboarding, México", ajQs.prefijo_brief === null && !ajQs.onboarding_completo && ajQs.zona_horaria === "America/Mexico_City");
  eq("cliente nuevo: 0 divisiones", await scalar(`select count(*)::int from produccion.divisiones where client_id=$1`, [QS]), 0);

  // Tabla tamaño↔plataforma = brand.ts, letra por letra (contrato).
  const tablas = await q(`select m.slug, t.tabla from produccion.cliente_tamanos t left join produccion.marcas m on m.id=t.marca_id where t.client_id=$1`, [DIDI]);
  const por = Object.fromEntries(tablas.map((t) => [t.slug ?? "sin-marca", t.tabla]));
  // jsonb reordena las llaves: se comparan con las llaves ordenadas (el orden de las listas sí cuenta).
  const ordenar = (o) => (o && typeof o === "object" && !Array.isArray(o)
    ? Object.fromEntries(Object.keys(o).sort().map((k) => [k, ordenar(o[k])])) : o);
  const igual = (a, b) => a !== undefined && JSON.stringify(ordenar(a)) === JSON.stringify(ordenar(b));
  ok("cliente_tamanos Card = brand.ts", igual(por.card, SIZE_PLATFORMS_POR_MARCA.Card));
  ok("cliente_tamanos Préstamos = brand.ts", igual(por.prestamos, SIZE_PLATFORMS_POR_MARCA["Préstamos"]));
  ok("cliente_tamanos sin marca = brand.ts", igual(por["sin-marca"], SIZE_PLATFORMS));

  // Listas: todas de DiDi; las de un track van a su división, 'both' a ninguna.
  eq("vocab sin dueño tras el relleno", await scalar(`select count(*)::int from produccion.vocab_terms where client_id is null`), 0);
  eq("vocab real → división Real", await scalar(`select count(*)::int from produccion.vocab_terms where track='real' and division_id is distinct from $1`, [REAL]), 0);
  eq("vocab normal → división Normal", await scalar(`select count(*)::int from produccion.vocab_terms where track='normal' and division_id is distinct from $1`, [NORMAL]), 0);
  eq("vocab both → todas", await scalar(`select count(*)::int from produccion.vocab_terms where track='both' and division_id is not null`), 0);
  const errCode = async (sql, params) => { try { await db.query(sql, params); return null; } catch (e) { return e.code ?? "error"; } };
  eq("otro cliente puede tener su propio TT",
    await errCode(`insert into produccion.vocab_terms (set, code, label_es, client_id) values ('plataforma','TT','TikTok',$1)`, [QS]), null);
  eq("pero no dos TT en el mismo cliente (llave única)",
    await errCode(`insert into produccion.vocab_terms (set, code, label_es, client_id) values ('plataforma','TT','TikTok',$1)`, [QS]), "23505");
  const QS_DIV = await scalar(`insert into produccion.divisiones (client_id, nombre, slug) values ($1,'Surf','surf') returning id`, [QS]);
  eq("el mismo código en una división y en «todas» convive",
    await errCode(`insert into produccion.vocab_terms (set, code, label_es, client_id, division_id) values ('plataforma','TT','TikTok',$1,$2)`, [QS, QS_DIV]), null);
  eq("una lista no puede apuntar a la división de otro cliente",
    await errCode(`insert into produccion.vocab_terms (set, code, label_es, client_id, division_id) values ('plataforma','IG','Instagram',$1,$2)`, [QS, REAL]), "23503");

  // Trabajo existente: division_id sigue a track en todas las filas de DiDi.
  for (const t of ["ideas", "assets"]) {
    ok(`hay ${t} de DiDi para comparar`, (await scalar(`select count(*)::int from produccion.${t} x join produccion.briefs b on b.id=x.brief_id where b.client_id=$1`, [DIDI])) > 0);
    eq(`${t} de DiDi: division_id = su track`, await scalar(`
      select count(*)::int from produccion.${t} x join produccion.briefs b on b.id=x.brief_id
      join produccion.divisiones d on d.client_id=b.client_id and d.legacy_track=x.track
      where b.client_id=$1 and x.division_id is distinct from d.id`, [DIDI]), 0);
  }
  eq("briefs de DiDi con track: division_id = su track", await scalar(`
    select count(*)::int from produccion.briefs b join produccion.divisiones d on d.client_id=b.client_id and d.legacy_track=b.track
    where b.client_id=$1 and b.division_id is distinct from d.id`, [DIDI]), 0);

  // El relleno no toca updated_at ni dispara triggers (los apaga): se borra una división a mano,
  // se anota updated_at y se vuelve a rellenar.
  const Iviejo = await scalar(`select i.id from produccion.ideas i join produccion.briefs b on b.id=i.brief_id where b.client_id=$1 limit 1`, [DIDI]);
  await db.query(`update produccion.ideas set division_id=null where id=$1`, [Iviejo]);
  const antes = await scalar(`select updated_at::text from produccion.ideas where id=$1`, [Iviejo]);
  await db.query(`select produccion._rellenar_cliente_didi()`);
  ok("el relleno repone la división", (await scalar(`select division_id from produccion.ideas where id=$1`, [Iviejo])) !== null);
  eq("y no mueve updated_at", await scalar(`select updated_at::text from produccion.ideas where id=$1`, [Iviejo]), antes);
  eq("y deja los triggers encendidos", await scalar(`select count(*)::int from pg_trigger t join pg_class c on c.oid=t.tgrelid join pg_namespace n on n.oid=c.relnamespace
      where n.nspname='produccion' and c.relname in ('briefs','ideas','assets','staged_rows') and not t.tgisinternal and t.tgenabled='D'`), 0);
  // Y no pisa ajustes ya editados.
  await db.query(`update produccion.cliente_ajustes set usa_hoja=false where client_id=$1`, [DIDI]);
  await db.query(`select produccion._rellenar_cliente_didi()`);
  eq("el relleno no pisa un ajuste editado", await scalar(`select usa_hoja from produccion.cliente_ajustes where client_id=$1`, [DIDI]), false);
  await db.query(`update produccion.cliente_ajustes set usa_hoja=true where client_id=$1`, [DIDI]);

  // Puente en filas nuevas y cambios de track.
  const B = await scalar(`insert into produccion.briefs (client_id, code, title, track) values ($1,'T0109','Prueba 0109','normal') returning id`, [DIDI]);
  eq("brief nuevo de DiDi: su división sale del track", await scalar(`select division_id from produccion.briefs where id=$1`, [B]), NORMAL);
  const F = await scalar(`insert into produccion.idea_families (brief_id, letter) values ($1,'Z') returning id`, [B]);
  const I = await scalar(`insert into produccion.ideas (family_id, brief_id, variant_number, track, naming_kind) values ($1,$2,1,'normal','normal') returning id`, [F, B]);
  eq("idea nueva de DiDi: división Normal", await scalar(`select division_id from produccion.ideas where id=$1`, [I]), NORMAL);
  await db.query(`update produccion.ideas set track='real' where id=$1`, [I]);
  eq("cambia el track → cambia la división", await scalar(`select division_id from produccion.ideas where id=$1`, [I]), REAL);
  const A = await scalar(`insert into produccion.assets (idea_id, brief_id, naming_kind, naming_base, tamano_code, plataforma_code, idea_code, mes_code, track)
    values ($1,$2,'normal','PRUEBA0109','9:16','FB','Z1','DIC26','normal') returning id`, [I, B]);
  eq("archivo nuevo de DiDi: su división sale del track", await scalar(`select division_id from produccion.assets where id=$1`, [A]), NORMAL);
  eq("una división escrita a propósito se respeta (no la pisa el track)",
    await scalar(`insert into produccion.ideas (family_id, brief_id, variant_number, track, naming_kind, division_id) values ($1,$2,2,'real','normal',$3) returning division_id`, [F, B, NORMAL]), NORMAL);
  eq("una idea no puede llevar la división de otro cliente",
    await errCode(`update produccion.ideas set division_id=$2 where id=$1`, [I, QS_DIV]), "23503");
  const Bq = await scalar(`insert into produccion.briefs (client_id, code, title, track) values ($1,'T0109Q','Prueba QS','normal') returning id`, [QS]);
  eq("cliente sin esa división: el puente no inventa una", await scalar(`select division_id from produccion.briefs where id=$1`, [Bq]), null);
  const Fq = await scalar(`insert into produccion.idea_families (brief_id, letter) values ($1,'Z') returning id`, [Bq]);
  eq("idea de otro cliente con su propia división: se respeta aunque track diga 'real'",
    await scalar(`insert into produccion.ideas (family_id, brief_id, variant_number, division_id) values ($1,$2,1,$3) returning division_id`, [Fq, Bq, QS_DIV]), QS_DIV);
  await db.query(`update produccion.ideas set brief_id=$2, family_id=$3, variant_number=5 where id=$1`, [I, Bq, Fq]);
  eq("una idea que se muda a otro cliente suelta la división ajena", await scalar(`select division_id from produccion.ideas where id=$1`, [I]), null);
  const S = await scalar(`insert into produccion.staged_rows (client_id, source_tab, source_row, track, natural_key, row_hash, data) values ($1,'Normal (Prueba)',1,'normal','k0109','h','{}') returning id`, [DIDI]);
  eq("fila del sync de DiDi: su división sale del track", await scalar(`select division_id from produccion.staged_rows where id=$1`, [S]), NORMAL);

  // Equipo de DiDi = quién es asignable HOY según roles.ts (puedeSerLead / puedeSerEspecialista),
  // sin admin/master (globales). Se calcula con las funciones de la app, no con la regla del SQL.
  const esperadoDe = async () => (await q(`select id, role, rama, active, track::text as track, tracks::text[] as tracks from produccion.track_members`))
    .filter((m) => m.role !== "admin" && m.role !== "master")
    .flatMap((m) => ["real", "normal"].filter((t) => puedeSerLead(m, t) || puedeSerEspecialista(m, t))
      .map((t) => `${m.id}|${t === "real" ? REAL : NORMAL}|${puedeSerLead(m, t)}`))
    .sort();
  const equipo = async () => (await q(`select member_id, division_id, es_lead from produccion.cliente_equipo where client_id=$1`, [DIDI]))
    .map((r) => `${r.member_id}|${r.division_id}|${r.es_lead}`).sort();
  const filasDe = async (id) => (await q(`select division_id, es_lead from produccion.cliente_equipo where member_id=$1`, [id]))
    .map((r) => `${r.division_id === REAL ? "R" : "N"}${r.es_lead ? "-lead" : ""}`).sort().join(",");
  // Casos que el equipo sembrado no trae: inactivo, rama Producción, otro rol.
  const Minac = await scalar(`insert into produccion.track_members (name, track, role, active) values ('Inactivo 0109','real','creative',false) returning id`);
  const Mprod = await scalar(`insert into produccion.track_members (name, track, role, rama) values ('Produccion 0109','real','creative','produccion') returning id`);
  const esperado = await esperadoDe();
  ok("hay equipo de DiDi para comparar", esperado.length > 0, `(${esperado.length})`);
  eq("cliente_equipo de DiDi = asignables según roles.ts", JSON.stringify(await equipo()), JSON.stringify(esperado));
  eq("inactivo: sin filas", await filasDe(Minac), "");
  eq("rama Producción: sin filas", await filasDe(Mprod), "");
  await db.query(`update produccion.track_members set active=true where id=$1`, [Minac]);
  eq("al reactivarlo entra a su división", await filasDe(Minac), "R");
  await db.query(`update produccion.track_members set rama='creativo' where id=$1`, [Mprod]);
  eq("al pasar a Creativo entra a su división", await filasDe(Mprod), "R");
  const Mx = await scalar(`insert into produccion.track_members (name, track, role) values ('Equipo 0109','normal','lead') returning id`);
  eq("persona nueva de DiDi: entra a su división como lead", await filasDe(Mx), "N-lead");
  await db.query(`update produccion.track_members set tracks='{normal,real}', role='creative' where id=$1`, [Mx]);
  eq("le dan las dos divisiones y deja de ser lead", await filasDe(Mx), "N,R");
  await db.query(`update produccion.track_members set active=false where id=$1`, [Mx]);
  eq("al desactivarla sale del equipo", await filasDe(Mx), "");
  await db.query(`update produccion.track_members set active=true, role='admin', track=null, tracks=null where id=$1`, [Mx]);
  eq("pasa a admin: sin filas (es global)", await filasDe(Mx), "");
  eq("y el equipo entero sigue = roles.ts", JSON.stringify(await equipo()), JSON.stringify(await esperadoDe()));

  // (Los permisos de las tablas nuevas se prueban arriba, en el bloque 0084/0098, antes de que
  // las pruebas le re-concedan todo a `authenticated`.)

  await db.query(`delete from produccion.staged_rows where id=$1`, [S]);
  await db.query(`delete from produccion.assets where id=$1`, [A]);
  await db.query(`delete from produccion.ideas where brief_id = any($1::uuid[])`, [[B, Bq]]);
  await db.query(`delete from produccion.idea_families where id = any($1::uuid[])`, [[F, Fq]]);
  await db.query(`delete from produccion.briefs where id = any($1::uuid[])`, [[B, Bq]]);
  await db.query(`delete from produccion.track_members where id = any($1::uuid[])`, [[Mx, Minac, Mprod]]);

  await db.query(`delete from produccion.clients where id=$1`, [QS]);
}

// ── 0110: el Nuevo brief lee los ajustes del cliente ──
console.log("\n▶ 0110 — Nuevo brief por cliente");
{
  const DIDI = "00000000-0000-0000-0000-000000000001";
  // En PGlite DiDi se siembra después de las migraciones: el relleno se corre aquí, igual que en vivo.
  await db.query(`select produccion._rellenar_didi_0110()`);
  await db.query(`select produccion._rellenar_didi_0110()`); // idempotente
  const [REAL, NORMAL] = (await q(`select id from produccion.divisiones where client_id=$1 order by orden`, [DIDI])).map((r) => r.id);

  // Las listas EXACTAMENTE como las lee leerFormularioCliente (activas, del cliente,
  // por sort_order y luego code), por división (las suyas + las de todas).
  const filas = await q(
    `select set, code, label_es, division_id from produccion.vocab_terms
      where client_id=$1 and active order by sort_order nulls last, code`, [DIDI]);
  const lista = (set, div) => [...new Set(filas.filter((f) => f.set === set && (f.division_id === null || f.division_id === div)).map((f) => f.label_es))];
  const marcas = (await q(`select name from produccion.marcas where client_id=$1 and active order by name`, [DIDI])).map((r) => r.name);
  eq("DiDi marcas = vocab.ts MARCA", JSON.stringify(marcas), JSON.stringify(MARCA));
  for (const [div, nombre] of [[REAL, "Real"], [NORMAL, "Normal"]]) {
    const track = nombre === "Real" ? "real" : "normal";
    eq(`DiDi ${nombre} plataformas = PLATAFORMA`, JSON.stringify(filas.filter((f) => f.set === "plataforma").map((f) => f.code)), JSON.stringify(PLATAFORMA));
    eq(`DiDi ${nombre} tipos = TIPO_ASSET.${track}`, JSON.stringify(lista("tipo", div)), JSON.stringify(TIPO_ASSET[track]));
    eq(`DiDi ${nombre} formatos = FORMATO.${track}`, JSON.stringify(lista("formato", div)), JSON.stringify(FORMATO[track]));
    eq(`DiDi ${nombre} tamaños = TAMANO (sin 1.91:1)`, JSON.stringify(lista("tamano", div)), JSON.stringify(TAMANO));
    eq(`DiDi ${nombre} duraciones = DURACION (con 10-15s y 20-30s)`, JSON.stringify(lista("duracion", div)), JSON.stringify(DURACION));
    eq(`DiDi ${nombre} géneros = GENERO`, JSON.stringify(lista("genero", div)), JSON.stringify(GENERO));
  }
  eq("etiquetas de plataforma = PLATAFORMA_LABEL",
    JSON.stringify(Object.fromEntries(filas.filter((f) => f.set === "plataforma").map((f) => [f.code, f.label_es]))),
    JSON.stringify(PLATAFORMA_LABEL));
  eq("1.91:1 sigue guardada (escondida)", await scalar(`select count(*)::int from produccion.vocab_terms where client_id=$1 and code='1.91X1' and not active`, [DIDI]), 1);
  eq("las duraciones no se duplican al correr dos veces", await scalar(`select count(*)::int from produccion.vocab_terms where client_id=$1 and set='duracion'`, [DIDI]), DURACION.length);

  const descr = (await q(`select legacy_track::text as t, descripcion from produccion.divisiones where client_id=$1`, [DIDI]));
  for (const d of descr) eq(`descripción de ${d.t} = TRACK_HINT`, d.descripcion, TRACK_HINT[d.t]);
  const ej = await scalar(`select ejemplos from produccion.cliente_ajustes where client_id=$1`, [DIDI]);
  for (const k of ["brief_name", "mes", "naming", "version", "concepto", "peloteo", "selling_points", "referencias"]) {
    eq(`ejemplo ${k} de DiDi = PLACEHOLDER`, ej[k], PLACEHOLDER[k]);
  }
  // No pisa lo que alguien ya editó.
  await db.query(`update produccion.divisiones set descripcion='Editada' where id=$1`, [REAL]);
  await db.query(`update produccion.cliente_ajustes set ejemplos='{"naming":"MIO"}' where client_id=$1`, [DIDI]);
  await db.query(`select produccion._rellenar_didi_0110()`);
  eq("el relleno no pisa una descripción editada", await scalar(`select descripcion from produccion.divisiones where id=$1`, [REAL]), "Editada");
  eq("el relleno no pisa ejemplos editados", (await scalar(`select ejemplos from produccion.cliente_ajustes where client_id=$1`, [DIDI])).naming, "MIO");
  await db.query(`update produccion.divisiones set descripcion=$2 where id=$1`, [REAL, TRACK_HINT.real]);
  await db.query(`update produccion.cliente_ajustes set ejemplos=$2::jsonb where client_id=$1`, [DIDI, JSON.stringify(ej)]);
  const CE = await scalar(`insert into produccion.clients (name, slug) values ('Ejemplos 0110','ejemplos-0110') returning id`);
  eq("un cliente nuevo nace sin ejemplos (el formulario usa los neutros)",
    JSON.stringify(await scalar(`select ejemplos from produccion.cliente_ajustes where client_id=$1`, [CE])), "{}");

  // rpc_crear_brief guarda la división en el brief, cada idea y cada asset.
  const tarea = (letra) => ({
    family_letter: letra, variant_number: 1, naming_base: "SPAPDIV", naming_kind: "real", tipo_asset: "RP Video",
    plataformas: ["GG"], tamanos: ["9:16"], duracion: ["15-30s"], concepto: "Div", member_ids: [],
    assets: [{ tamano_code: "9:16", plataforma_code: "GG", duracion_code: "15-30s" }],
  });
  const crear = async (extra) => {
    const r = (await db.query(`select produccion.rpc_crear_brief($1::jsonb) as out`, [JSON.stringify({ client_id: DIDI, code: "DIDI-DIV0110-REAL", title: "Div 0110", track: "real", mes_code: "DEC26", tasks: [tarea("A")], ...extra })])).rows[0].out;
    return typeof r === "string" ? JSON.parse(r) : r;
  };
  const conDiv = await crear({ division_id: REAL });
  const divsDe = async (b) => scalar(
    `select string_agg(distinct coalesce(x.d::text,'∅'), ',') from (
       select division_id d from produccion.briefs where id=$1
       union all select division_id from produccion.ideas where brief_id=$1
       union all select division_id from produccion.assets where brief_id=$1) x`, [b]);
  eq("con division_id: brief, idea y asset en Real", await divsDe(conDiv.brief_id), REAL);
  const sinDiv = await crear({});
  eq("payload viejo (sin division_id): el puente pone Real", await divsDe(sinDiv.brief_id), REAL);
  const norm = await crear({ track: "normal", division_id: NORMAL, code: "DIDI-DIV0110-NORMAL" });
  eq("Normal con su división", await divsDe(norm.brief_id), NORMAL);

  const falla = async (extra) => {
    try { await crear(extra); return "sin error"; } catch (e) { return `${e.code}|${e.message}`; }
  };
  eq("división que no corresponde al track se rechaza",
    /no corresponde/.test(await falla({ track: "real", division_id: NORMAL })), true);
  const QS = await scalar(`insert into produccion.clients (name, slug) values ('Otro 0110','otro-0110') returning id`);
  const DQS = await scalar(`insert into produccion.divisiones (client_id, nombre, slug) values ($1,'Surf','surf') returning id`, [QS]);
  ok("división de otro cliente se rechaza (23503)", (await falla({ division_id: DQS })).startsWith("23503|"));
  ok("brief sin track se rechaza (antes caía en 'real' = Producción)",
    /todavía no puede crear briefs/.test(await falla({ track: null })));
  // Desde 0111 Real/Normal no se desactivan; para probar el RPC se apaga esa regla un momento.
  await db.query(`alter table produccion.divisiones disable trigger divisiones_llave_fija`);
  await db.query(`update produccion.divisiones set activa=false where id=$1`, [NORMAL]);
  ok("una división desactivada se rechaza", (await falla({ track: "normal", division_id: NORMAL, code: "DIDI-X-NORMAL" })).startsWith("23503|"));
  await db.query(`update produccion.divisiones set activa=true where id=$1`, [NORMAL]);
  await db.query(`alter table produccion.divisiones enable trigger divisiones_llave_fija`);
  // Si otro cliente llegara a tener Real/Normal, el relleno truena en vez de escribirle textos de DiDi.
  await db.query(`insert into produccion.divisiones (client_id, nombre, slug, legacy_track) values ($1,'Real QS','real-qs','real')`, [QS]);
  let trono = false;
  try { await db.query(`select produccion._rellenar_didi_0110()`); } catch { trono = true; }
  ok("con dos clientes con Real/Normal el relleno se niega", trono);
  eq("y no tocó los ejemplos del otro cliente", JSON.stringify(await scalar(`select ejemplos from produccion.cliente_ajustes where client_id=$1`, [QS])), "{}");
  await db.query(`delete from produccion.divisiones where client_id=$1 and slug='real-qs'`, [QS]);
  // «Quick unlock» (Pedro 2026-12-09): un cliente SIN divisiones manda division_id null y
  // track 'normal' (SIN_DIVISION). El brief se crea; el puente no le pone una división de DiDi.
  const sinDivisiones = await crear({ client_id: CE, code: "EJ-DEC", track: "normal", division_id: null });
  eq("cliente sin divisiones: el brief se crea sin división (ni la Normal de DiDi)", await divsDe(sinDivisiones.brief_id), "∅");
  eq("cliente sin divisiones: brief, idea y asset con el equipo Normal",
    await scalar(`select string_agg(distinct t::text, ',') from (
       select track t from produccion.briefs where id=$1
       union all select track from produccion.ideas where brief_id=$1
       union all select track from produccion.assets where brief_id=$1) x`, [sinDivisiones.brief_id]), "normal");
  eq("cliente sin divisiones: queda en su cliente", await scalar(`select client_id from produccion.briefs where id=$1`, [sinDivisiones.brief_id]), CE);
  eq("los rechazos no dejan brief a medias",
    await scalar(`select count(*)::int from produccion.briefs where client_id=$1 and title='Div 0110'`, [DIDI]), 3);

  for (const b of [conDiv.brief_id, sinDiv.brief_id, norm.brief_id, sinDivisiones.brief_id]) {
    await db.query(`delete from produccion.assets where brief_id=$1`, [b]);
    await db.query(`delete from produccion.ideas where brief_id=$1`, [b]);
    await db.query(`delete from produccion.idea_families where brief_id=$1`, [b]);
    await db.query(`delete from produccion.briefs where id=$1`, [b]);
  }
  await db.query(`delete from produccion.clients where id=$1 or slug='ejemplos-0110'`, [QS]);
}


// ── 0111: ajustes del cliente (onboarding) ──
console.log("\n▶ 0111 — Ajustes del cliente");
{
  const DIDI = "00000000-0000-0000-0000-000000000001";
  const { namingKindForTipo } = await import("../src/lib/filename.ts");
  await db.query(`select produccion._rellenar_didi_0111()`);
  await db.query(`select produccion._rellenar_didi_0111()`); // idempotente
  const tipos = await q(`select id, label_es, meta->>'media' as media from produccion.vocab_terms where client_id=$1 and set='tipo'`, [DIDI]);
  ok("DiDi tiene tipos de asset", tipos.length > 0);
  for (const t of tipos) {
    eq(`media de «${t.label_es}» = namingKindForTipo`, t.media, namingKindForTipo(t.label_es) === "static" ? "static" : "video");
  }
  const T0 = tipos[0];
  await db.query(`update produccion.vocab_terms set meta = meta || '{"media":"static"}' where id=$1`, [T0.id]);
  await db.query(`select produccion._rellenar_didi_0111()`);
  eq("el relleno no pisa un video/imagen editado", await scalar(`select meta->>'media' from produccion.vocab_terms where id=$1`, [T0.id]), "static");
  await db.query(`update produccion.vocab_terms set meta = meta || jsonb_build_object('media', $2::text) where id=$1`, [T0.id, T0.media]);

  const code = async (sql, params) => { try { await db.query(sql, params); return null; } catch (e) { return e.code ?? "error"; } };
  const [REAL, NORMAL] = (await q(`select id from produccion.divisiones where client_id=$1 order by orden`, [DIDI])).map((r) => r.id);
  eq("slug de una división no cambia", await code(`update produccion.divisiones set slug='otro' where id=$1`, [REAL]), "23514");
  eq("Real de DiDi no se desactiva", await code(`update produccion.divisiones set activa=false where id=$1`, [REAL]), "23514");
  eq("Real de DiDi no cambia «entra a Producción»", await code(`update produccion.divisiones set entra_produccion=false where id=$1`, [REAL]), "23514");
  eq("legacy_track no cambia", await code(`update produccion.divisiones set legacy_track='normal' where id=$1`, [REAL]), "23514");
  const nombreAntes = await scalar(`select nombre from produccion.divisiones where id=$1`, [REAL]);
  eq("nombre y descripción de Real sí se editan", await code(`update produccion.divisiones set nombre='Real P', descripcion='x' where id=$1`, [REAL]), null);
  await db.query(`update produccion.divisiones set nombre=$2, descripcion='Real Person · equipo in-house / UGC' where id=$1`, [REAL, nombreAntes]);

  const QS = await scalar(`insert into produccion.clients (name, slug) values ('Prueba 0111','prueba-0111') returning id`);
  const D1 = await scalar(`insert into produccion.divisiones (client_id, nombre, slug, orden) values ($1,'Surf','surf',1) returning id`, [QS]);
  const D2 = await scalar(`insert into produccion.divisiones (client_id, nombre, slug, orden) values ($1,'Ropa','ropa',2) returning id`, [QS]);
  eq("una división normal sí se desactiva", await code(`update produccion.divisiones set activa=false, entra_produccion=true where id=$1`, [D1]), null);
  eq("una división nueva no recibe Real/Normal con un UPDATE", await code(`update produccion.divisiones set legacy_track='real' where id=$1`, [D2]), "23514");
  eq("una división no cambia de cliente", await code(`update produccion.divisiones set client_id=$2 where id=$1`, [D1, DIDI]), "23514");

  const ins = async (codeT, label, div = null, set = "genero") =>
    scalar(`insert into produccion.vocab_terms (client_id, set, code, label_es, sort_order, track, division_id) values ($1,$2,$3,$4,0,'both',$5) returning id`, [QS, set, codeT, label, div]);
  const G1 = await ins("MUJER", "Mujer");
  const G2 = await ins("HOMBRE", "Hombre");
  const G3 = await ins("NA", "N/A", D1);
  eq("código de un término no cambia", await code(`update produccion.vocab_terms set code='OTRO' where id=$1`, [G1]), "23514");
  eq("lista de un término no cambia", await code(`update produccion.vocab_terms set set='tamano' where id=$1`, [G1]), "23514");
  eq("un término no cambia de división", await code(`update produccion.vocab_terms set division_id=$2 where id=$1`, [G3, D2]), "23514");
  eq("un término no cambia de cliente", await code(`update produccion.vocab_terms set client_id=$2 where id=$1`, [G1, DIDI]), "23514");
  eq("de «todas» a una división sí (relleno de 0109)", await code(`update produccion.vocab_terms set division_id=$2 where id=$1`, [G2, D2]), null);
  await db.query(`update produccion.vocab_terms set label_es='Mujeres', active=false, sort_order=9, meta='{"x":1}' where id=$1`, [G1]);
  eq("etiqueta, activo, orden y meta sí se editan", await scalar(`select label_es from produccion.vocab_terms where id=$1`, [G1]), "Mujeres");

  await db.query(`select produccion.rpc_ordenar_vocab($1,'genero',$2::uuid[])`, [QS, [G3, G1, G2]]);
  eq("ordenar guarda 1..N", (await q(`select id from produccion.vocab_terms where client_id=$1 and set='genero' order by sort_order`, [QS])).map((r) => r.id).join(","), [G3, G1, G2].join(","));
  const didiTipo = T0.id;
  eq("ordenar rechaza un término de otro cliente", await code(`select produccion.rpc_ordenar_vocab($1,'genero',$2::uuid[])`, [QS, [G1, didiTipo]]), "22023");
  eq("ordenar rechaza otra lista", await code(`select produccion.rpc_ordenar_vocab($1,'tamano',$2::uuid[])`, [QS, [G1]]), "22023");
  eq("ordenar rechaza repetidos", await code(`select produccion.rpc_ordenar_vocab($1,'genero',$2::uuid[])`, [QS, [G1, G1]]), "22023");
  eq("ordenar rechaza una lista incompleta", await code(`select produccion.rpc_ordenar_vocab($1,'genero',$2::uuid[])`, [QS, [G1, G2]]), "22023");
  eq("ordenar rechaza lista vacía", await code(`select produccion.rpc_ordenar_vocab($1,'genero',$2::uuid[])`, [QS, []]), "22023");
  eq("un rechazo no movió nada", (await q(`select id from produccion.vocab_terms where client_id=$1 and set='genero' order by sort_order`, [QS])).map((r) => r.id).join(","), [G3, G1, G2].join(","));

  await db.query(`select produccion.rpc_ordenar_divisiones($1,$2::uuid[])`, [QS, [D2, D1]]);
  eq("ordenar divisiones guarda 1..N", (await q(`select slug from produccion.divisiones where client_id=$1 order by orden`, [QS])).map((r) => r.slug).join(","), "ropa,surf");
  eq("ordenar divisiones rechaza una lista incompleta", await code(`select produccion.rpc_ordenar_divisiones($1,$2::uuid[])`, [QS, [D1]]), "22023");
  eq("ordenar divisiones rechaza una de otro cliente", await code(`select produccion.rpc_ordenar_divisiones($1,$2::uuid[])`, [QS, [D1, REAL]]), "22023");
  eq("Real y Normal de DiDi siguen en su orden", (await q(`select id from produccion.divisiones where client_id=$1 order by orden`, [DIDI])).map((r) => r.id).join(","), [REAL, NORMAL].join(","));

  // Tabla tamaño ↔ plataforma: tabla + plataformas con regla juntas.
  const tablaV = { video: { "9:16": ["FB"] }, static: {} };
  await db.query(`select produccion.rpc_guardar_tabla($1, null, $2::jsonb, $3::text[])`, [QS, JSON.stringify(tablaV), ["FB"]]);
  await db.query(`select produccion.rpc_guardar_tabla($1, null, $2::jsonb, $3::text[])`, [QS, JSON.stringify({ video: { "1:1": [] }, static: {} }), ["FB", "TT"]]);
  eq("guardar tabla base: una sola fila, la última", await scalar(`select count(*)::int from produccion.cliente_tamanos where client_id=$1 and marca_id is null`, [QS]), 1);
  eq("guardar tabla base: contenido nuevo", JSON.stringify(await scalar(`select tabla from produccion.cliente_tamanos where client_id=$1 and marca_id is null`, [QS])), JSON.stringify({ video: { "1:1": [] }, static: {} }));
  eq("plataformas con regla guardadas", (await scalar(`select plataformas_con_regla from produccion.cliente_ajustes where client_id=$1`, [QS])).join(","), "FB,TT");
  const MQS = await scalar(`insert into produccion.marcas (client_id, name, slug) values ($1,'Surf QS','surf-qs') returning id`, [QS]);
  await db.query(`select produccion.rpc_guardar_tabla($1, $2, $3::jsonb, $4::text[])`, [QS, MQS, JSON.stringify(tablaV), ["FB"]]);
  eq("tabla por marca aparte de la base", await scalar(`select count(*)::int from produccion.cliente_tamanos where client_id=$1`, [QS]), 2);
  const didiMarca = await scalar(`select id from produccion.marcas where client_id=$1 limit 1`, [DIDI]);
  const reglaAntes = (await scalar(`select plataformas_con_regla from produccion.cliente_ajustes where client_id=$1`, [QS])).join(",");
  eq("guardar tabla con marca de otro cliente se rechaza", await code(`select produccion.rpc_guardar_tabla($1, $2, $3::jsonb, $4::text[])`, [QS, didiMarca, JSON.stringify(tablaV), ["GG"]]), "22023");
  eq("y no cambió las plataformas con regla", (await scalar(`select plataformas_con_regla from produccion.cliente_ajustes where client_id=$1`, [QS])).join(","), reglaAntes);

  await db.query(`delete from produccion.clients where id=$1`, [QS]);
}


// ── 0112: borrar un elemento de lista que nunca se usó ──
console.log("\n▶ 0112 — Borrar sin uso");
{
  const DIDI = "00000000-0000-0000-0000-000000000001";
  const code = async (sql, params) => { try { await db.query(sql, params); return null; } catch (e) { return e.code ?? "error"; } };
  const QS = await scalar(`insert into produccion.clients (name, slug) values ('Prueba 0112','prueba-0112') returning id`);
  const T = async (set, c, label) =>
    scalar(`insert into produccion.vocab_terms (client_id, set, code, label_es, sort_order, track, meta) values ($1,$2,$3,$4,0,'both',$5) returning id`,
      [QS, set, c, label, set === "tipo" ? '{"media":"video"}' : "{}"]);
  const tipoUsado = await T("tipo", "VIDEO", "Video");
  const tipoLibre = await T("tipo", "NORMAL", "Normal");
  const tamUsado = await T("tamano", "9X16", "9:16");
  const tamLibre = await T("tamano", "1X1", "1:1");
  const platUsada = await T("plataforma", "FB", "Facebook");
  const platLibre = await T("plataforma", "TT", "TikTok");
  const genAsset = await T("genero", "MUJER", "Mujer");
  const durIdea = await T("duracion", "15-30S", "15-30s");
  const formLibre = await T("formato", "STOCK", "Stock");
  // Una tarea y un archivo de este cliente (directo: rpc_crear_brief todavía pide Real/Normal).
  const B = await scalar(`insert into produccion.briefs (client_id, code, title) values ($1,'QS-0112','0112') returning id`, [QS]);
  const F = await scalar(`insert into produccion.idea_families (brief_id, letter) values ($1,'A') returning id`, [B]);
  const I = await scalar(
    `insert into produccion.ideas (family_id, brief_id, variant_number, naming_kind, naming_base, mes_code, tipo_code, tipo_asset, tamanos, duracion, plataformas)
     values ($1,$2,1,'normal','PRUEBA','DEC26','Video','Video',array['9:16'],array['15-30s'],array['FB']) returning id`, [F, B]);
  await db.query(
    `insert into produccion.assets (idea_id, brief_id, naming_kind, naming_base, tamano_code, plataforma_code, duracion_code, genero_code, idea_code, mes_code, version)
     values ($1,$2,'normal','PRUEBA','9X16','FB','15-30S','MUJER','A1','DEC26',1)`, [I, B]);

  const enUso = new Set((await q(`select produccion.terminos_en_uso($1) as id`, [QS])).map((r) => r.id));
  ok("tipo usado por su TEXTO en una tarea = en uso", enUso.has(tipoUsado));
  ok("tamaño usado = en uso", enUso.has(tamUsado));
  ok("plataforma usada = en uso", enUso.has(platUsada));
  ok("género usado sólo en un archivo = en uso", enUso.has(genAsset));
  ok("duración usada por su texto en la tarea = en uso", enUso.has(durIdea));
  ok("tipo sin uso = libre", !enUso.has(tipoLibre));
  ok("tamaño, plataforma y formato sin uso = libres", !enUso.has(tamLibre) && !enUso.has(platLibre) && !enUso.has(formLibre));

  eq("borrar uno usado se rechaza (23503)", await code(`select produccion.rpc_borrar_termino($1,$2)`, [QS, tipoUsado]), "23503");
  eq("borrar uno de otro cliente se rechaza (22023)", await code(`select produccion.rpc_borrar_termino($1,$2)`, [DIDI, tipoLibre]), "22023");
  eq("borrar uno sin uso funciona", await code(`select produccion.rpc_borrar_termino($1,$2)`, [QS, tipoLibre]), null);
  eq("y ya no existe", await scalar(`select count(*)::int from produccion.vocab_terms where id=$1`, [tipoLibre]), 0);

  await db.query(`select produccion.rpc_guardar_tabla($1, null, $2::jsonb, $3::text[])`,
    [QS, JSON.stringify({ video: { "1:1": ["FB", "TT"], "9:16": ["FB"] }, static: { "1:1": [] } }), ["FB", "TT"]]);
  await db.query(`select produccion.rpc_borrar_termino($1,$2)`, [QS, tamLibre]);
  eq("borrar un tamaño lo saca de la tabla", JSON.stringify(await scalar(`select tabla from produccion.cliente_tamanos where client_id=$1 and marca_id is null`, [QS])),
    JSON.stringify({ video: { "9:16": ["FB"] }, static: {} }));
  await db.query(`select produccion.rpc_borrar_termino($1,$2)`, [QS, platLibre]);
  eq("borrar una plataforma la saca de «con regla»", (await scalar(`select plataformas_con_regla from produccion.cliente_ajustes where client_id=$1`, [QS])).join(","), "FB");

  const didiLibre = await scalar(`select id from produccion.vocab_terms where client_id=$1 and set='genero' limit 1`, [DIDI]);
  ok("DiDi: todo cuenta como en uso (su hoja lee los textos)", (await q(`select produccion.terminos_en_uso($1) as id`, [DIDI])).some((r) => r.id === didiLibre));
  eq("DiDi: borrar se rechaza", await code(`select produccion.rpc_borrar_termino($1,$2)`, [DIDI, didiLibre]), "23503");

  await db.query(`delete from produccion.assets where brief_id=$1`, [B]);
  await db.query(`delete from produccion.ideas where brief_id=$1`, [B]);
  await db.query(`delete from produccion.idea_families where brief_id=$1`, [B]);
  await db.query(`delete from produccion.briefs where id=$1`, [B]);
  await db.query(`delete from produccion.clients where id=$1`, [QS]);
}

// ── 0114: el nombre de archivo sigue la fórmula de cada cliente (fase 4) ──
console.log("\n▶ 0114 — Fórmula de nombre por cliente");
{
  await resetRole();
  const FQS = ["naming", "tamano", "duracion", "formato", "media", "plataforma", "mes", "firma"];
  // Contrato: con la fórmula de DiDi, la función nueva = build_filename (letra por letra),
  // y la de TS = la de SQL con otra fórmula. Mismo barrido que el contrato de siempre.
  let revisados = 0, distintosDidi = 0, distintosTs = 0, i = 0;
  for (const kind of ["real", "normal", "static"])
    for (const size of ["9:16", "1:1", "1.91:1"])
      for (const gen of ["WOMAN", "NA", null])
        for (const idea of ["A1", "", null]) {
          i++;
          const args = [kind, "MY TOPIC", size, ["6s", "30-40s", null][i % 3], gen, ["STOCK", null][i % 2], idea, ["FB", "TT"][i % 2], (i % 3) + 1, ["AUG26", null][i % 2]];
          const viejo = await scalar(`select produccion.build_filename($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`, args);
          const didi = await scalar(`select produccion.build_filename_formula($1::text[],$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`, [ORDEN_DIDI, ...args]);
          const qsSql = await scalar(`select produccion.build_filename_formula($1::text[],$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`, [FQS, ...args]);
          const [k, base, tamano, duracion, genero, formato, id, plataforma, version, mes] = args;
          const qsTs = buildFilenameFormula(FQS, { kind: k, base, tamano, duracion, genero, formato, idea: id, plataforma, version, mes });
          revisados++;
          if (viejo !== didi) distintosDidi++;
          if (qsSql !== qsTs) { distintosTs++; if (distintosTs <= 3) console.error(`      sql: ${qsSql}\n      ts:  ${qsTs}`); }
        }
  ok(`fórmula de DiDi en SQL = build_filename en ${revisados} casos`, distintosDidi === 0);
  ok(`fórmula de Quiksilver: TS = SQL en ${revisados} casos`, distintosTs === 0);
  eq("TS: la fórmula de DiDi = buildFilename", buildFilenameFormula(ORDEN_DIDI, { kind: "real", base: "X", tamano: "9:16", duracion: "6s", genero: "MAN", formato: null, idea: "B2", plataforma: "GG", version: 3, mes: "MAR26" }),
    buildFilename({ kind: "real", base: "X", tamano: "9:16", duracion: "6s", genero: "MAN", formato: null, idea: "B2", plataforma: "GG", version: 3, mes: "MAR26" }));

  // El trigger: un archivo de un cliente con fórmula se nombra con ella; sin fórmula, como siempre.
  const CL = await scalar(`insert into produccion.clients (name, slug) values ('Prueba 0114','prueba-0114') returning id`);
  const B = await scalar(`insert into produccion.briefs (client_id, code, title) values ($1,'P-0114','0114') returning id`, [CL]);
  const F = await scalar(`insert into produccion.idea_families (brief_id, letter) values ($1,'A') returning id`, [B]);
  const I = await scalar(
    `insert into produccion.ideas (family_id, brief_id, variant_number, naming_kind, naming_base, mes_code)
     values ($1,$2,1,'normal','OLA','DEC26') returning id`, [F, B]);
  // Cada archivo con otra versión: (tarea, tamaño, plataforma, duración, versión) es único (0031).
  const nuevo = async (v) => scalar(
    `insert into produccion.assets (idea_id, brief_id, naming_kind, naming_base, tamano_code, plataforma_code, duracion_code, genero_code, formato_code, idea_code, mes_code, version)
     values ($1,$2,'normal','OLA','9:16','TT','15-30s','WOMAN','STOCK','A1','DEC26',$3) returning filename`, [I, B, v]);
  await db.query(`update produccion.cliente_ajustes set formula_nombre=null where client_id=$1`, [CL]);
  eq("sin fórmula guardada: el nombre de siempre", await nuevo(2), "OLA_9X16_15-30S_WOMAN_STOCK_VIDEO_IDEAA1_TT_V2_DEC26_RN");
  await db.query(`update produccion.cliente_ajustes set formula_nombre=$2::jsonb where client_id=$1`, [CL, JSON.stringify(FQS)]);
  eq("con la fórmula del cliente: sin género, idea ni versión", await nuevo(3), "OLA_9X16_15-30S_STOCK_VIDEO_TT_DEC26_RN");
  await db.query(`update produccion.cliente_ajustes set formula_nombre='[]'::jsonb where client_id=$1`, [CL]);
  eq("fórmula vacía = la de siempre", await nuevo(4), "OLA_9X16_15-30S_WOMAN_STOCK_VIDEO_IDEAA1_TT_V4_DEC26_RN");
  await db.query(`update produccion.cliente_ajustes set formula_nombre=$2::jsonb where client_id=$1`, [CL, JSON.stringify(FQS)]);
  const conManual = await scalar(
    `insert into produccion.assets (idea_id, brief_id, naming_kind, naming_base, tamano_code, plataforma_code, idea_code, mes_code, version, filename_override)
     values ($1,$2,'normal','OLA','9:16','TT','A1','DEC26',1,'MANUAL_NOMBRE') returning filename`, [I, B]);
  eq("un nombre manual se respeta", conManual, "MANUAL_NOMBRE");
  // Cambiar la fórmula NO renombra archivos ya hechos al tocar otra cosa (estado, liga…);
  // sólo cuando cambia una pieza del nombre se rehace con la fórmula vigente.
  const A = await scalar(`select id from produccion.assets where brief_id=$1 and version=2`, [B]);
  const nombreDe = async () => scalar(`select filename from produccion.assets where id=$1`, [A]);
  const antes = await nombreDe();
  await db.query(`update produccion.cliente_ajustes set formula_nombre=$2::jsonb where client_id=$1`, [CL, JSON.stringify(["naming", "firma"])]);
  await db.query(`update produccion.assets set entrega_link='https://x', sort_order=7 where id=$1`, [A]);
  eq("editar algo que no es del nombre: el nombre se queda", await nombreDe(), antes);
  await db.query(`update produccion.assets set filename='OTRO_A_MANO' where id=$1`, [A]);
  eq("escribir filename a mano no se queda (lo pone el trigger)", await nombreDe(), antes);
  await db.query(`update produccion.assets set version=9 where id=$1`, [A]);
  eq("cambia una pieza del nombre: se rehace con la fórmula vigente", await nombreDe(), "OLA_RN");
  // Una fórmula escrita directo en la base se limpia igual que en TS (limpiarFormula).
  await db.query(`update produccion.cliente_ajustes set formula_nombre=$2::jsonb where client_id=$1`, [CL, JSON.stringify(["naming", "naming", "otra", "firma"])]);
  eq("piezas repetidas o desconocidas se ignoran", await nuevo(5), "OLA_RN");
  await db.query(`update produccion.cliente_ajustes set formula_nombre=$2::jsonb where client_id=$1`, [CL, JSON.stringify(["otra"])]);
  eq("ninguna pieza válida = la de siempre", await nuevo(6), "OLA_9X16_15-30S_WOMAN_STOCK_VIDEO_IDEAA1_TT_V6_DEC26_RN");
  // (Una fórmula que no es lista ya la rechaza el check de 0109.)

  // DiDi con su fórmula guardada (la de siempre) da el mismo nombre que build_filename.
  const DIDI = "00000000-0000-0000-0000-000000000001";
  const didiF = await scalar(`select formula_nombre from produccion.cliente_ajustes where client_id=$1`, [DIDI]);
  await db.query(`update produccion.cliente_ajustes set formula_nombre=$2::jsonb where client_id=$1`, [DIDI, JSON.stringify(ORDEN_DIDI)]);
  const distintos = await scalar(
    `select count(*)::int from produccion.assets a join produccion.briefs b on b.id=a.brief_id
      where b.client_id=$1 and a.filename_override is null
        and a.filename is distinct from produccion.build_filename(a.naming_kind, a.naming_base, a.tamano_code, a.duracion_code,
              a.genero_code, a.formato_code, a.idea_code, a.plataforma_code, a.version, a.mes_code)`, [DIDI]);
  eq("DiDi: ningún nombre de la semilla cambia de fórmula", distintos, 0);
  await db.query(`update produccion.cliente_ajustes set formula_nombre=$2 where client_id=$1`, [DIDI, didiF]);

  await db.query(`delete from produccion.assets where brief_id=$1`, [B]);
  await db.query(`delete from produccion.ideas where brief_id=$1`, [B]);
  await db.query(`delete from produccion.idea_families where brief_id=$1`, [B]);
  await db.query(`delete from produccion.briefs where id=$1`, [B]);
  await db.query(`delete from produccion.clients where id=$1`, [CL]);
}

// ── 0116: el brief del formulario marca al lead y pone el paquete (prueba de Quiksilver) ──
console.log("\n▶ 0116 — Lead y paquete del Nuevo brief");
{
  const DIDI = "00000000-0000-0000-0000-000000000001";
  const LEAD = await scalar(`insert into produccion.track_members (track,name,color,role) values ('normal','Lead0116','#775cbf','lead') returning id`);
  const ESP = await scalar(`insert into produccion.track_members (track,name,color,role) values ('normal','Esp0116','#775cbf','creative') returning id`);
  const tarea = (letra, extra = {}) => ({
    family_letter: letra, variant_number: 1, naming_base: `OLA${letra}`, naming_kind: "normal", tipo_asset: "Normal Video",
    plataformas: ["TT"], tamanos: ["9:16"], duracion: ["15-30s"], concepto: "0116",
    member_ids: [ESP, LEAD], lead_id: LEAD,
    assets: [{ tamano_code: "9:16", plataforma_code: "TT", duracion_code: "15-30s" }], ...extra,
  });
  const crear = async (extra) => {
    const r = (await db.query(`select produccion.rpc_crear_brief($1::jsonb) as out`, [JSON.stringify({
      client_id: DIDI, code: "DIDI-0116", title: "Titulo 0116", track: "normal", mes_code: "JAN27",
      tasks: [tarea("A"), tarea("B", { lead_id: null })], ...extra })])).rows[0].out;
    return typeof r === "string" ? JSON.parse(r) : r;
  };
  const r1 = await crear({ brief_date: "2026-12-10", paquete_nombre: "Social Enero" });
  const leads = await q(`select i.code, ia.member_id, ia.es_lead from produccion.idea_assignments ia
    join produccion.ideas i on i.id=ia.idea_id where i.brief_id=$1 order by i.code, ia.es_lead desc`, [r1.brief_id]);
  eq("A: el lead queda marcado y sólo él", leads.filter((x) => x.code === "A1" && x.es_lead).map((x) => x.member_id).join(","), LEAD);
  eq("A: el especialista no es lead", leads.filter((x) => x.code === "A1" && !x.es_lead).map((x) => x.member_id).join(","), ESP);
  eq("B sin lead_id: nadie queda como lead (como antes)", leads.filter((x) => x.code === "B1" && x.es_lead).length, 0);
  const paq = await q(`select p.nombre, p.brief_date::text f, count(i.*)::int n from produccion.paquetes p
    join produccion.ideas i on i.paquete_id=p.id where i.brief_id=$1 group by p.nombre, p.brief_date`, [r1.brief_id]);
  eq("las tareas quedan en el paquete del Brief Name, con la fecha", JSON.stringify(paq), JSON.stringify([{ nombre: "Social Enero", f: "2026-12-10", n: 2 }]));
  eq("el brief guarda su fecha", await scalar(`select brief_date::text from produccion.briefs where id=$1`, [r1.brief_id]), "2026-12-10");
  // Otro brief el mismo día con el mismo nombre (escrito distinto) entra al MISMO paquete, como el import.
  const r2 = await crear({ code: "DIDI-0116-B", brief_date: "2026-12-10", paquete_nombre: " social  enero " });
  eq("mismo día y misma clave → mismo paquete",
    await scalar(`select count(distinct paquete_id)::int from produccion.ideas where brief_id = any($1::uuid[])`, [[r1.brief_id, r2.brief_id]]), 1);
  // Payload viejo: ni paquete ni fecha, ni lead (lo de antes sigue igual).
  const r3 = await crear({ code: "DIDI-0116-C" });
  eq("sin paquete_nombre: sin paquete", await scalar(`select count(*)::int from produccion.ideas where brief_id=$1 and paquete_id is not null`, [r3.brief_id]), 0);
  // Un lead_id que no está entre los asignados no marca a nadie.
  const r4 = await crear({ code: "DIDI-0116-D", tasks: [tarea("A", { member_ids: [ESP] })] });
  eq("lead_id fuera de member_ids: nadie es lead",
    await scalar(`select count(*)::int from produccion.idea_assignments ia join produccion.ideas i on i.id=ia.idea_id where i.brief_id=$1 and ia.es_lead`, [r4.brief_id]), 0);

  const bs = [r1, r2, r3, r4].map((r) => r.brief_id);
  await db.query(`delete from produccion.idea_assignments where idea_id in (select id from produccion.ideas where brief_id = any($1::uuid[]))`, [bs]);
  await db.query(`delete from produccion.assets where brief_id = any($1::uuid[])`, [bs]);
  await db.query(`delete from produccion.ideas where brief_id = any($1::uuid[])`, [bs]);
  await db.query(`delete from produccion.idea_families where brief_id = any($1::uuid[])`, [bs]);
  await db.query(`delete from produccion.briefs where id = any($1::uuid[])`, [bs]);
  await db.query(`delete from produccion.paquetes where client_id=$1 and brief_date='2026-12-10'`, [DIDI]);
  await db.query(`delete from produccion.track_members where id = any($1::uuid[])`, [[LEAD, ESP]]);
}

console.log("\n▶ 0117 — Revisor del cliente por paquete");
{
  const DIDI = "00000000-0000-0000-0000-000000000001";
  const OTRO = await scalar(`insert into produccion.clients (name, slug) values ('Otro 0117','otro-0117') returning id`);
  const R1 = "aaaaaaaa-0117-4000-8000-000000000001";
  const R2 = "aaaaaaaa-0117-4000-8000-000000000002";
  const POR = "aaaaaaaa-0117-4000-8000-000000000003";
  await db.query(`insert into produccion.profiles (id,email,full_name,role,client_id) values
    ($1,'r1-0117@x.mx','Revisora Uno','client',$4), ($2,'r2-0117@x.mx','Revisor Dos','client',$4), ($3,'adm-0117@x.mx','Admin 0117','admin',null)`, [R1, R2, POR, DIDI]);
  const tarea = (letra) => ({
    family_letter: letra, variant_number: 1, naming_base: `REV${letra}`, naming_kind: "normal", tipo_asset: "Normal Video",
    plataformas: ["TT"], tamanos: ["9:16"], duracion: ["15-30s"], concepto: "0117",
    assets: [{ tamano_code: "9:16", plataforma_code: "TT", duracion_code: "15-30s" }],
  });
  const crear = async (code, letras, paquete = "Paquete 0117") => {
    const r = (await db.query(`select produccion.rpc_crear_brief($1::jsonb) as out`, [JSON.stringify({
      client_id: DIDI, code, title: "Titulo 0117", track: "normal", mes_code: "JAN27",
      brief_date: "2026-12-11", paquete_nombre: paquete, tasks: letras.map(tarea) })])).rows[0].out;
    return typeof r === "string" ? JSON.parse(r) : r;
  };
  const b1 = await crear("DIDI-0117", ["A", "B", "C"]);
  const P = await scalar(`select distinct paquete_id::text from produccion.ideas where brief_id=$1`, [b1.brief_id]);
  const ideas = (await q(`select id from produccion.ideas where brief_id=$1 order by code`, [b1.brief_id])).map((r) => r.id);
  const revisores = async (ids) => (await q(`select coalesce(revisor_cliente_id::text,'-') r from produccion.ideas where id = any($1::uuid[]) order by code`, [ids])).map((x) => x.r).join(",");
  const rpc = (paq, cli, rev) => scalar(`select produccion.rpc_revisor_paquete($1,$2,$3,$4)`, [paq, cli, rev, POR]);

  const cols = await q(`select column_name from information_schema.columns where table_schema='produccion' and table_name='paquetes' and column_name like 'revisor_cliente%' order by 1`);
  eq("paquetes tiene las 3 columnas del revisor", cols.map((c) => c.column_name).join(","), "revisor_cliente_at,revisor_cliente_id,revisor_cliente_por");
  eq("al aplicar, ningún paquete tiene revisor", await scalar(`select count(*)::int from produccion.paquetes where revisor_cliente_id is not null`), 0);

  // Una tarea ya con su propio revisor (puesto a mano) también cambia: el paquete manda en todas.
  await db.query(`update produccion.ideas set revisor_cliente_id=$2 where id=$1`, [ideas[2], R2]);
  eq("poner revisor al paquete → cuenta las 3 tareas", await rpc(P, DIDI, R1), 3);
  eq("…las 3 tareas quedan con ese revisor", await revisores(ideas), [R1, R1, R1].join(","));
  eq("…y el paquete lo guarda con quién y cuándo",
    await scalar(`select revisor_cliente_id::text || '/' || revisor_cliente_por::text || '/' || (revisor_cliente_at is not null) from produccion.paquetes where id=$1`, [P]), `${R1}/${POR}/true`);

  // Un paquete de otro cliente no se toca: null, sin escribir nada.
  eq("paquete con otro cliente → null", await rpc(P, OTRO, null), null);
  eq("…y nada cambió", await revisores(ideas), [R1, R1, R1].join(","));

  // Segundo candado: el revisor tiene que ser un usuario activo del portal de ESE cliente.
  const AJENO = "aaaaaaaa-0117-4000-8000-000000000004";
  await db.query(`insert into produccion.profiles (id,email,full_name,role,client_id) values ($1,'ajeno-0117@x.mx','Ajeno','client',$2)`, [AJENO, OTRO]);
  eq("revisor de otra empresa → -1", await rpc(P, DIDI, AJENO), -1);
  eq("revisor que no es cliente (admin) → -1", await rpc(P, DIDI, POR), -1);
  await db.query(`update produccion.profiles set active=false where id=$1`, [R2]);
  eq("revisor dado de baja → -1", await rpc(P, DIDI, R2), -1);
  await db.query(`update produccion.profiles set active=true where id=$1`, [R2]);
  eq("…y nada cambió con ninguno", await revisores(ideas), [R1, R1, R1].join(","));

  // Elegir al MISMO revisor vuelve a ponerlo en la tarea cambiada a mano, sin tocar quién/cuándo del paquete.
  const cuandoAntes = await scalar(`select revisor_cliente_at::text from produccion.paquetes where id=$1`, [P]);
  await db.query(`update produccion.ideas set revisor_cliente_id=$2 where id=$1`, [ideas[0], R2]);
  eq("mismo revisor otra vez → vuelve a contar las 3", await rpc(P, DIDI, R1), 3);
  eq("…la tarea cambiada a mano vuelve al del paquete", await revisores(ideas), [R1, R1, R1].join(","));
  eq("…y el paquete conserva su fecha", await scalar(`select revisor_cliente_at::text from produccion.paquetes where id=$1`, [P]), cuandoAntes);

  // Una tarea en la papelera no se toca.
  await db.query(`update produccion.ideas set deleted_at=now() where id=$1`, [ideas[1]]);
  eq("cambiar revisor → cuenta sólo las 2 vivas", await rpc(P, DIDI, R2), 2);
  eq("…la de la papelera se queda con el anterior", await revisores(ideas), [R2, R1, R2].join(","));
  await db.query(`update produccion.ideas set deleted_at=null where id=$1`, [ideas[1]]);

  // Una tarea NUEVA en el paquete (mismo día, mismo nombre) toma el revisor del paquete.
  const b2 = await crear("DIDI-0117-B", ["D"]);
  const nueva = await scalar(`select id from produccion.ideas where brief_id=$1`, [b2.brief_id]);
  eq("la tarea nueva entra al mismo paquete", await scalar(`select paquete_id::text from produccion.ideas where id=$1`, [nueva]), P);
  eq("…y toma su revisor", await revisores([nueva]), R2);

  // Mover una tarea DE OTRO paquete a éste: toma el revisor de éste.
  const b3 = await crear("DIDI-0117-C", ["E"], "Otro paquete 0117");
  const movida = await scalar(`select id from produccion.ideas where brief_id=$1`, [b3.brief_id]);
  eq("en un paquete sin revisor arranca sin revisor", await revisores([movida]), "-");
  await db.query(`update produccion.ideas set paquete_id=$2 where id=$1`, [movida, P]);
  eq("moverla al paquete con revisor → lo toma", await revisores([movida]), R2);
  // Moverla a un paquete SIN revisor no le quita el que tiene.
  const P3 = await scalar(`select id::text from produccion.paquetes where client_id=$1 and nombre='Otro paquete 0117'`, [DIDI]);
  await db.query(`update produccion.ideas set paquete_id=$2 where id=$1`, [movida, P3]);
  eq("moverla a un paquete sin revisor → conserva el suyo", await revisores([movida]), R2);
  // Editar otra cosa de una tarea (no el paquete) no le cambia el revisor.
  await db.query(`update produccion.ideas set revisor_cliente_id=$2 where id=$1`, [ideas[0], R1]);
  await db.query(`update produccion.ideas set concepto='otro' where id=$1`, [ideas[0]]);
  eq("editar otra cosa no toca el revisor puesto a mano", await revisores([ideas[0]]), R1);

  // Quitar: el paquete y TODAS sus tareas vivas quedan sin revisor.
  eq("quitar revisor del paquete → cuenta las 4 tareas sin revisor", await rpc(P, DIDI, null), 4);
  eq("…ninguna tarea del paquete conserva revisor", await scalar(`select count(*)::int from produccion.ideas where paquete_id=$1 and revisor_cliente_id is not null`, [P]), 0);
  eq("…ni el paquete (sin quién ni cuándo)",
    await scalar(`select coalesce(revisor_cliente_id::text,'-') || coalesce(revisor_cliente_por::text,'-') || coalesce(revisor_cliente_at::text,'-') from produccion.paquetes where id=$1`, [P]), "---");

  // Borrar el perfil deja el paquete sin revisor (no lo borra).
  await rpc(P, DIDI, R1);
  await db.query(`delete from produccion.profiles where id=$1`, [R1]);
  eq("borrar el perfil vacía el revisor del paquete", await scalar(`select coalesce(revisor_cliente_id::text,'null') from produccion.paquetes where id=$1`, [P]), "null");

  // Una tarea de OTRO cliente que apunte a este paquete (la app nunca lo hace) no se toca ni hereda.
  const bOtro = await scalar(`insert into produccion.briefs (client_id, code, title) values ($1,'OTRO-0117','Otro 0117') returning id`, [OTRO]);
  await db.query(`update produccion.ideas set brief_id=$2 where id=$1`, [ideas[1], bOtro]);
  await db.query(`update produccion.ideas set revisor_cliente_id=null, paquete_id=null where id=$1`, [ideas[1]]);
  await rpc(P, DIDI, R2);
  await db.query(`update produccion.ideas set paquete_id=$2 where id=$1`, [ideas[1], P]);
  eq("tarea de otro cliente que entra al paquete → no hereda su revisor", await revisores([ideas[1]]), "-");
  await rpc(P, DIDI, R2);
  eq("…ni la toca el revisor del paquete", await revisores([ideas[1]]), "-");
  await db.query(`update produccion.ideas set brief_id=$2 where id=$1`, [ideas[1], b1.brief_id]);
  await db.query(`delete from produccion.briefs where id=$1`, [bOtro]);

  // Que sólo el servidor la llame se prueba arriba (candado 0084), antes de la simulación que le
  // vuelve a dar todas las rutinas a `authenticated`.
  ok("service_role sí ejecuta rpc_revisor_paquete",
    await scalar(`select has_function_privilege('service_role','produccion.rpc_revisor_paquete(uuid,uuid,uuid,uuid)','execute')`));

  const bs = [b1, b2, b3].map((r) => r.brief_id);
  await db.query(`delete from produccion.idea_assignments where idea_id in (select id from produccion.ideas where brief_id = any($1::uuid[]))`, [bs]);
  await db.query(`delete from produccion.assets where brief_id = any($1::uuid[])`, [bs]);
  await db.query(`delete from produccion.ideas where brief_id = any($1::uuid[])`, [bs]);
  await db.query(`delete from produccion.idea_families where brief_id = any($1::uuid[])`, [bs]);
  await db.query(`delete from produccion.briefs where id = any($1::uuid[])`, [bs]);
  await db.query(`delete from produccion.paquetes where client_id=$1 and brief_date='2026-12-11'`, [DIDI]);
  await db.query(`delete from produccion.profiles where id = any($1::uuid[])`, [[R2, POR, AJENO]]);
  await db.query(`delete from produccion.clients where id=$1`, [OTRO]);
}

console.log("\n▶ 0118 — Fechas clave por paquete y flujo");
{
  const DIDI = "00000000-0000-0000-0000-000000000001";
  const POR = "aaaaaaaa-0118-4000-8000-000000000001";
  await db.query(`insert into produccion.profiles (id,email,full_name,role) values ($1,'adm-0118@x.mx','Admin 0118','admin')`, [POR]);
  // DiDi en la base de prueba: sus divisiones Real y Normal (0109).
  const REAL = await scalar(`select id::text from produccion.divisiones where client_id=$1 and legacy_track='real'`, [DIDI]);
  const NORMAL = await scalar(`select id::text from produccion.divisiones where client_id=$1 and legacy_track='normal'`, [DIDI]);
  const tarea = (letra) => ({
    family_letter: letra, variant_number: 1, naming_base: `FEC${letra}`, naming_kind: "normal", tipo_asset: "Normal Video",
    plataformas: ["TT"], tamanos: ["9:16"], duracion: ["15-30s"], concepto: "0118",
    assets: [{ tamano_code: "9:16", plataforma_code: "TT", duracion_code: "15-30s" }],
  });
  const crear = async (code, track, letras, paquete) => {
    const r = (await db.query(`select produccion.rpc_crear_brief($1::jsonb) as out`, [JSON.stringify({
      client_id: DIDI, code, title: "Titulo 0118", track, mes_code: "JAN27",
      brief_date: "2026-12-12", paquete_nombre: paquete, tasks: letras.map(tarea) })])).rows[0].out;
    return typeof r === "string" ? JSON.parse(r) : r;
  };
  // Paquete MIXTO (Real + Normal) y paquete sólo Normal.
  const bR = await crear("DIDI-0118-R", "real", ["A"], "Mixto 0118");
  const bN = await crear("DIDI-0118-N", "normal", ["B", "C"], "Mixto 0118");
  const bS = await crear("DIDI-0118-S", "normal", ["D"], "Solo Normal 0118");
  const MIX = await scalar(`select distinct paquete_id::text from produccion.ideas where brief_id=$1`, [bR.brief_id]);
  const SOLO = await scalar(`select distinct paquete_id::text from produccion.ideas where brief_id=$1`, [bS.brief_id]);
  eq("Real y Normal del mismo día y nombre comparten paquete", await scalar(`select count(distinct paquete_id)::int from produccion.ideas where brief_id = any($1::uuid[])`, [[bR.brief_id, bN.brief_id]]), 1);
  ok("las tareas Real quedan en la división Real", (await scalar(`select division_id::text from produccion.ideas where brief_id=$1`, [bR.brief_id])) === REAL);

  const guardar = (paqs, filas, aMano = false, cli = DIDI) =>
    scalar(`select produccion.rpc_guardar_fechas_clave($1,$2::uuid[],$3::jsonb,$4,$5)`, [cli, paqs, JSON.stringify(filas), POR, aMano]);
  const fila = (div, campos) => ({ division_id: div, campos });
  const fecha = (paq) => scalar(`select coalesce(fecha_entrega::text,'-') from produccion.paquetes where id=$1`, [paq]);
  const filaDe = async (paq, div) => (await q(`select guiones::text g, handover::text h, masters::text m, adaptaciones::text a, hub::text hub, editado_a_mano em
     from produccion.fechas_clave where paquete_id=$1 and division_id is not distinct from $2`, [paq, div]))[0];

  eq("tabla vacía al aplicar", await scalar(`select count(*)::int from produccion.fechas_clave where client_id=$1`, [DIDI]), 0);
  await db.query(`update produccion.paquetes set fecha_entrega='2026-12-30' where id=$1`, [SOLO]);

  // Guardar desde el brief: los dos flujos en los dos paquetes.
  const real = { guiones: "2026-12-15", handover: "2026-12-20", masters: "2026-12-28", adaptaciones: "2027-01-05", hub: "2027-01-10" };
  const normal = { guiones: "2026-12-14", handover: "2026-12-16", masters: "2026-12-22", adaptaciones: "2026-12-29", hub: "2027-01-03" };
  eq("guardar en 2 paquetes → 2", await guardar([MIX, SOLO], [fila(REAL, real), fila(NORMAL, normal)]), 2);
  eq("4 filas (2 paquetes × 2 flujos)", await scalar(`select count(*)::int from produccion.fechas_clave where paquete_id = any($1::uuid[])`, [[MIX, SOLO]]), 4);
  eq("la fila Real del paquete mixto tiene sus 5 fechas", JSON.stringify(await filaDe(MIX, REAL)),
     JSON.stringify({ g: "2026-12-15", h: "2026-12-20", m: "2026-12-28", a: "2027-01-05", hub: "2027-01-10", em: false }));
  eq("paquete con Real y Normal → Hub de Real (la tardía)", await fecha(MIX), "2027-01-10");
  eq("paquete sólo Normal → Hub de Normal (pisa la fecha a mano de antes)", await fecha(SOLO), "2027-01-03");

  // Sólo se tocan las llaves que llegan.
  await guardar([MIX], [fila(NORMAL, { masters: "2026-12-23" })]);
  eq("mandar sólo masters no borra las otras fechas", JSON.stringify(await filaDe(MIX, NORMAL)),
     JSON.stringify({ g: "2026-12-14", h: "2026-12-16", m: "2026-12-23", a: "2026-12-29", hub: "2027-01-03", em: false }));
  // Vaciar una fecha: la llave con null.
  await guardar([MIX], [fila(NORMAL, { masters: null })]);
  eq("una llave con null vacía esa fecha", (await filaDe(MIX, NORMAL)).m, null);

  // «Ver fechas clave» de UN paquete lo marca a mano; el brief lo vuelve a poner y quita la marca.
  await guardar([SOLO], [fila(NORMAL, { hub: "2027-01-07" })], true);
  eq("editar un paquete solo lo marca «a mano»", (await filaDe(SOLO, NORMAL)).em, true);
  eq("…y su Hub mueve la fecha del paquete", await fecha(SOLO), "2027-01-07");
  eq("…sin tocar el otro paquete", await fecha(MIX), "2027-01-10");
  await guardar([MIX, SOLO], [fila(NORMAL, { hub: "2027-01-04" })]);
  eq("guardar desde el brief quita la marca", (await filaDe(SOLO, NORMAL)).em, false);
  eq("…y reemplaza su Hub", await fecha(SOLO), "2027-01-04");

  // La tarea Real sale del paquete mixto (papelera): ahora manda Normal.
  const tReal = await scalar(`select id from produccion.ideas where brief_id=$1`, [bR.brief_id]);
  await db.query(`update produccion.ideas set deleted_at=now() where id=$1`, [tReal]);
  eq("sin tareas Real vivas, el paquete toma el Hub de Normal", await fecha(MIX), "2027-01-04");
  await db.query(`update produccion.ideas set deleted_at=null where id=$1`, [tReal]);
  eq("vuelve la tarea Real → vuelve el Hub de Real", await fecha(MIX), "2027-01-10");
  // Una tarea Real que se MUEVE al paquete sólo Normal lo lleva al Hub de Real… de ESE paquete.
  await db.query(`update produccion.ideas set paquete_id=$2 where id=$1`, [tReal, SOLO]);
  eq("mover la tarea Real al otro paquete → ese toma su Hub de Real", await fecha(SOLO), "2027-01-10");
  eq("…y el paquete que dejó vuelve a Normal", await fecha(MIX), "2027-01-04");
  await db.query(`update produccion.ideas set paquete_id=$2 where id=$1`, [tReal, MIX]);
  // Cambiar SÓLO el track: la división la pone el trigger BEFORE de 0109 y el Hub se recalcula igual.
  await db.query(`update produccion.ideas set track='normal' where id=$1`, [tReal]);
  eq("cambiar sólo el track a Normal → el paquete toma el Hub de Normal", await fecha(MIX), "2027-01-04");
  await db.query(`update produccion.ideas set track='real' where id=$1`, [tReal]);
  eq("…y de vuelta a Real → Hub de Real", await fecha(MIX), "2027-01-10");
  // Una tarea NUEVA que entra a un paquete con fechas clave también lo recalcula.
  await guardar([SOLO], [fila(REAL, { hub: "2027-02-15" })]);
  eq("Hub sólo de Real en un paquete sin tareas Real no mueve su fecha", await fecha(SOLO), "2027-01-04");
  const bS2 = await crear("DIDI-0118-S2", "real", ["F"], "Solo Normal 0118");
  ok("la tarea Real nueva cae en el paquete sólo Normal", (await scalar(`select paquete_id::text from produccion.ideas where brief_id=$1`, [bS2.brief_id])) === SOLO);
  eq("…y el paquete toma el Hub de Real", await fecha(SOLO), "2027-02-15");
  eq("paquetes repetidos en la lista cuentan una vez", await guardar([SOLO, SOLO], [fila(NORMAL, { hub: "2027-01-04" })]), 1);

  // Un paquete sin fechas clave no cambia su fecha puesta a mano.
  const bX = await crear("DIDI-0118-X", "normal", ["E"], "Sin fechas 0118");
  const SIN = await scalar(`select distinct paquete_id::text from produccion.ideas where brief_id=$1`, [bX.brief_id]);
  await db.query(`update produccion.paquetes set fecha_entrega='2026-12-31' where id=$1`, [SIN]);
  await db.query(`update produccion.ideas set concepto='x' where brief_id=$1`, [bX.brief_id]);
  eq("paquete sin fechas clave conserva su fecha a mano", await fecha(SIN), "2026-12-31");

  // Candados: paquete de otro cliente, división de otro cliente o faltante.
  const OTRO = await scalar(`insert into produccion.clients (name, slug) values ('Otro 0118','otro-0118') returning id`);
  eq("paquete que no es del cliente → null", await guardar([MIX], [fila(REAL, { hub: "2027-02-01" })], false, OTRO), null);
  const DOTRA = await scalar(`insert into produccion.divisiones (client_id, nombre, slug) values ($1,'Otra','otra') returning id`, [OTRO]);
  eq("división de otro cliente → -1", await guardar([MIX], [fila(DOTRA, { hub: "2027-02-01" })]), -1);
  eq("cliente con divisiones y fila sin división → -1", await guardar([MIX], [fila(null, { hub: "2027-02-01" })]), -1);
  eq("…y nada cambió", await fecha(MIX), "2027-01-10");
  let fueraDeRango = false;
  try { await guardar([MIX], [fila(REAL, { hub: "1999-01-01" })]); } catch { fueraDeRango = true; }
  ok("una fecha antes de 2020 se rechaza", fueraDeRango);

  // ── 0131 (F4): in-house y revisión de cliente ──
  const f4 = async (paq, div) => Object.values((await q(`select handover::text h, handover_inhouse::text i, revision::text r, revision_hora::text hr
     from produccion.fechas_clave where paquete_id=$1 and division_id is not distinct from $2`, [paq, div]))[0]).map((x) => x ?? "-").join(" ");
  await guardar([MIX], [fila(REAL, { handover: "2026-12-20", handover_inhouse: "2026-12-22", revision: "2026-12-18", revision_hora: "17:00" })]);
  eq("0131: guarda los dos handovers y la revisión con hora", await f4(MIX, REAL), "2026-12-20 2026-12-22 2026-12-18 17:00:00");
  await guardar([MIX], [fila(REAL, { handover: "2026-12-21", hub: "2027-01-10" })]);
  eq("0131: el código de antes (sin las llaves nuevas) no las borra", await f4(MIX, REAL), "2026-12-21 2026-12-22 2026-12-18 17:00:00");
  await guardar([MIX], [fila(REAL, { revision: "2026-12-19" })]);
  eq("0131: cambiar sólo el día conserva la hora", await f4(MIX, REAL), "2026-12-21 2026-12-22 2026-12-19 17:00:00");
  await guardar([MIX], [fila(REAL, { revision_hora: null })]);
  eq("0131: quitar sólo la hora deja el día", await f4(MIX, REAL), "2026-12-21 2026-12-22 2026-12-19 -");
  await guardar([MIX], [fila(REAL, { revision: null, revision_hora: "09:00" })]);
  eq("0131: sin día la hora se va", await f4(MIX, REAL), "2026-12-21 2026-12-22 - -");
  await guardar([MIX, SOLO], [fila(NORMAL, { revision: "2026-12-17" })]);
  await guardar([SOLO], [fila(NORMAL, { revision: null })]);
  await guardar([MIX, SOLO], [fila(NORMAL, { revision_hora: "10:00" })]);
  eq("0131: una hora para varios paquetes sólo entra donde hay día", [(await f4(MIX, NORMAL)).split(" ").at(-1), (await f4(SOLO, NORMAL)).split(" ").at(-1)].join(), "10:00:00,-");
  let horaSola = false;
  try { await db.query(`update produccion.fechas_clave set revision=null, revision_hora='09:00' where paquete_id=$1`, [MIX]); } catch { horaSola = true; }
  ok("0131: la tabla rechaza una hora sin día", horaSola);
  eq("0131: nada de esto mueve la Entrega en Hub", await fecha(MIX), "2027-01-10");

  // Cliente SIN divisiones: una sola fila por paquete (division_id null).
  const SINDIV = await scalar(`insert into produccion.clients (name, slug) values ('SinDiv 0118','sindiv-0118') returning id`);
  const PQ = await scalar(`insert into produccion.paquetes (client_id, brief_date, nombre, clave) values ($1,'2026-12-12','P','p') returning id`, [SINDIV]);
  eq("cliente sin divisiones: fila sin división → 1", await guardar([PQ], [fila(null, { hub: "2027-03-01" })], false, SINDIV), 1);
  eq("…y una división ahí → -1", await guardar([PQ], [fila(REAL, { hub: "2027-03-01" })], false, SINDIV), -1);
  eq("…sin tareas, la fecha del paquete no se toca", await fecha(PQ), "-");

  // Borrar el paquete borra sus fechas clave.
  await db.query(`delete from produccion.paquetes where id=$1`, [PQ]);
  eq("borrar el paquete borra sus fechas", await scalar(`select count(*)::int from produccion.fechas_clave where paquete_id=$1`, [PQ]), 0);
  ok("service_role ejecuta rpc_guardar_fechas_clave", await scalar(`select has_function_privilege('service_role','produccion.rpc_guardar_fechas_clave(uuid,uuid[],jsonb,uuid,boolean)','execute')`));

  const bs = [bR, bN, bS, bX, bS2].map((r) => r.brief_id);
  await db.query(`delete from produccion.fechas_clave where client_id=$1`, [DIDI]);
  await db.query(`delete from produccion.idea_assignments where idea_id in (select id from produccion.ideas where brief_id = any($1::uuid[]))`, [bs]);
  await db.query(`delete from produccion.assets where brief_id = any($1::uuid[])`, [bs]);
  await db.query(`delete from produccion.ideas where brief_id = any($1::uuid[])`, [bs]);
  await db.query(`delete from produccion.idea_families where brief_id = any($1::uuid[])`, [bs]);
  await db.query(`delete from produccion.briefs where id = any($1::uuid[])`, [bs]);
  await db.query(`delete from produccion.paquetes where client_id=$1 and brief_date='2026-12-12'`, [DIDI]);
  await db.query(`delete from produccion.clients where id = any($1::uuid[])`, [[OTRO, SINDIV]]);
  await db.query(`delete from produccion.profiles where id=$1`, [POR]);
}

// ── 0119: Tablero de Diseño ──
console.log("\n▶ 0119 — tablero de Diseño");
{
  const falla = async (sql, params) => { try { await db.query(sql, params); return false; } catch { return true; } };
  const cols = await q(`select column_name from information_schema.columns where table_schema='produccion' and table_name='ideas'
     and column_name like 'diseno_etapa%' order by 1`);
  eq("las 3 columnas de Diseño existen", cols.map((c) => c.column_name).join(","), "diseno_etapa,diseno_etapa_at,diseno_etapa_por");

  const I = await scalar(`select i.id from produccion.ideas i join produccion.briefs b on b.id=i.brief_id where i.deleted_at is null limit 1`);
  const antes = await q(`select status::text as s, produccion_etapa as p from produccion.ideas where id=$1`, [I]);
  ok("una etapa inventada se rechaza", await falla(`update produccion.ideas set diseno_etapa='rodaje' where id=$1`, [I]));
  for (const e of ["masters", "adaptaciones", "hub"]) {
    ok(`etapa «${e}» pasa`, !(await falla(`update produccion.ideas set diseno_etapa=$2, diseno_etapa_at=now() where id=$1`, [I, e])));
  }
  const despues = await q(`select status::text as s, produccion_etapa as p from produccion.ideas where id=$1`, [I]);
  eq("mover la etapa de Diseño no toca Creativo ni Producción", JSON.stringify(despues), JSON.stringify(antes));
  ok("el refresco en vivo escucha diseno_etapa",
    /diseno_etapa/.test(await scalar(`select pg_get_functiondef('produccion.live_ideas_stmt()'::regprocedure)`)));

  const PERFIL = "aaaaaaaa-0119-4000-8000-000000000001";
  await db.query(`insert into produccion.profiles (id,email,full_name,role) values ($1,'esp-0119@x.mx','Esp 0119','creative')`, [PERFIL]);
  const nuevo = (nombre, role, perfil = null) => scalar(
    `insert into produccion.track_members (name, track, role, rama, profile_id) values ($1, 'normal', $2, 'diseno', $3) returning id`, [nombre, role, perfil]);
  const L = await nuevo("Lead Diseño 0119", "lead");
  const E1 = await nuevo("Esp Diseño A 0119", "creative", PERFIL);
  const E2 = await nuevo("Esp Diseño B 0119", "creative");
  const equipo = async () => (await q(
    `select member_id::text as m, es_lead from produccion.asignaciones_diseno where idea_id=$1 order by es_lead desc, member_id`, [I]))
    .map((r) => (r.m === L ? "L" : r.m === E1 ? "E1" : r.m === E2 ? "E2" : "?") + (r.es_lead ? "*" : "")).sort().join(",");
  const avisos = () => scalar(`select count(*)::int from produccion.notifications where recipient_member_id=$1 and type='task_assigned' and entity_id=$2`, [E1, I]);

  const av0 = await avisos();
  await db.query(`select produccion.rpc_set_asignados_diseno($1, $2, $3::uuid[], $2)`, [I, L, [E1, E2]]);
  eq("asignar: un lead y dos especialistas", await equipo(), "E1,E2,L*");
  eq("quien entra con cuenta recibe «se te asignó»", (await avisos()) - av0, 1);
  await db.query(`select produccion.rpc_set_asignados_diseno($1, $2, $3::uuid[], null)`, [I, E1, [E2]]);
  eq("reasignar: el lead cambia y quien sale se borra", await equipo(), "E1*,E2");
  eq("…seguir en la tarjeta no repite el aviso", (await avisos()) - av0, 1);
  ok("dos leads en la misma tarjeta se rechaza", await falla(
    `insert into produccion.asignaciones_diseno (idea_id, member_id, es_lead) values ($1,$2,true)`, [I, L]));
  ok("la misma persona dos veces se rechaza", await falla(
    `insert into produccion.asignaciones_diseno (idea_id, member_id) values ($1,$2)`, [I, E2]));
  // Producción y Diseño no se pisan: cada uno su lista.
  await db.query(`select produccion.rpc_set_asignados_produccion($1, null, '{}'::uuid[], null)`, [I]);
  eq("vaciar Producción no toca Diseño", await equipo(), "E1*,E2");
  await db.query(`select produccion.rpc_set_asignados_diseno($1, null, '{}'::uuid[], null)`, [I]);
  eq("lista vacía: la tarjeta queda sin nadie", await equipo(), "");

  const q0119 = await scalar(`select string_agg(qual, ' ') from pg_policies where schemaname = 'produccion' and tablename = 'asignaciones_diseno'`);
  ok("0119: la política directa es sólo del master", /master/.test(q0119) && !/lead|creative|client/.test(q0119));
  ok("service_role ejecuta rpc_set_asignados_diseno",
    await scalar(`select has_function_privilege('service_role','produccion.rpc_set_asignados_diseno(uuid,uuid,uuid[],uuid)','execute')`));

  await db.query(`select produccion.rpc_set_asignados_diseno($1, $2, '{}'::uuid[], null)`, [I, L]);
  await db.query(`delete from produccion.notifications where recipient_member_id = any($1::uuid[])`, [[L, E1, E2]]);
  await db.query(`delete from produccion.track_members where id = any($1::uuid[])`, [[L, E1, E2]]);
  eq("borrar a la persona borra su asignación", Number(await scalar(`select count(*) from produccion.asignaciones_diseno where idea_id=$1`, [I])), 0);
  await db.query(`delete from produccion.profiles where id=$1`, [PERFIL]);
  await db.query(`update produccion.ideas set diseno_etapa=null, diseno_etapa_at=null where id=$1`, [I]);
}

// ── 0121 — Frame.io conectado (paso 6) ──
// (Que anon y authenticated no lean ni escriban estas tablas se prueba arriba, en el candado.)
console.log("\n▶ 0121 — Frame.io");
{
  const falla = async (sql, p) => { try { await db.query(sql, p); return false; } catch { return true; } };
  const cli = await scalar(`select id from produccion.clients order by id limit 1`);
  const otroCli = await scalar(`insert into produccion.clients (name, slug) values ('Otro0121','otro0121') returning id`);
  const CUENTA = "11111111-2222-3333-4444-555555555555";
  const con = await scalar(`insert into produccion.frameio_conexiones (client_id, cuenta_id, token_cifrado) values ($1,$2,'v1:a:b:c') returning id`, [cli, CUENTA]);
  ok("una cuenta de Frame.io sólo se conecta a un cliente", await falla(
    `insert into produccion.frameio_conexiones (client_id, cuenta_id, token_cifrado) values ($1,$2,'v1:a:b:c')`, [otroCli, CUENTA]));
  ok("un cliente sólo tiene una cuenta de Frame.io", await falla(
    `insert into produccion.frameio_conexiones (client_id, cuenta_id, token_cifrado) values ($1,'99999999-2222-3333-4444-555555555555','v1:a:b:c')`, [cli]));
  ok("un id de cuenta raro se rechaza", await falla(
    `insert into produccion.frameio_conexiones (client_id, cuenta_id, token_cifrado) values ($1,'x; drop','v1:a:b:c')`, [otroCli]));
  eq("las reglas arrancan vacías", await scalar(`select reglas::text from produccion.frameio_conexiones where id=$1`, [con]), "[]");
  ok("reglas que no son lista se rechazan", await falla(`update produccion.frameio_conexiones set reglas='{}'::jsonb where id=$1`, [con]));

  const idea = await scalar(`select id from produccion.ideas order by created_at limit 1`);
  const asset = (await q(`select id from produccion.assets limit 1`))[0]?.id ?? null;
  ok("enlazada a pieza sin tarea se rechaza", !asset || await falla(
    `insert into produccion.frameio_archivos (file_id, conexion_id, nombre, asset_id, enlace) values ('f1',$1,'x',$2,'nombre')`, [con, asset]));
  ok("tarea sin forma de enlace se rechaza", await falla(
    `insert into produccion.frameio_archivos (file_id, conexion_id, nombre, idea_id) values ('f2',$1,'x',$2)`, [con, idea]));
  await db.query(`insert into produccion.frameio_archivos (file_id, conexion_id, nombre, idea_id, enlace, campos) values ('f3',$1,'X.png',$2,'link','{"Fase del Proyecto":"1.1- Master DiDi"}')`, [con, idea]);
  await db.query(`insert into produccion.frameio_archivos (file_id, conexion_id, nombre) values ('f4',$1,'suelto.png')`, [con]);
  ok("comentarios negativos se rechazan", await falla(`update produccion.frameio_archivos set comentarios=-1 where file_id='f3'`));

  await db.query(`insert into produccion.frameio_eventos (client_id, conexion_id, evento_id, tipo, file_id) values ($2,$1,'h1','comment.created','f3')`, [con, cli]);
  ok("el mismo aviso no se apunta dos veces", await falla(
    `insert into produccion.frameio_eventos (client_id, conexion_id, evento_id, tipo) values ($2,$1,'h1','comment.created')`, [con, cli]));
  await db.query(`insert into produccion.frameio_eventos (client_id, conexion_id, tipo) values ($2,$1,'metadata.value.updated'), ($2,$1,'metadata.value.updated')`, [con, cli]);
  eq("avisos sin id propio sí se repiten", Number(await scalar(`select count(*) from produccion.frameio_eventos where conexion_id=$1 and tipo='metadata.value.updated'`, [con])), 2);
  ok("un aviso sin cliente se rechaza", await falla(`insert into produccion.frameio_eventos (conexion_id, tipo) values ($1,'x')`, [con]));

  const P1 = "aaaaaaaa-2222-3333-4444-555555555555";
  await db.query(`insert into produccion.frameio_pendientes (conexion_id, recurso_id, tipo_recurso) values ($1,$2,'file')`, [con, P1]);
  ok("la fila de espera no repite un archivo", await falla(
    `insert into produccion.frameio_pendientes (conexion_id, recurso_id, tipo_recurso) values ($1,$2,'file')`, [con, P1]));
  ok("la fila de espera sólo acepta ids de Frame.io", await falla(
    `insert into produccion.frameio_pendientes (conexion_id, recurso_id, tipo_recurso) values ($1,'x; drop','file')`, [con]));
  ok("la fila de espera sólo acepta archivo, pila o comentario", await falla(
    `insert into produccion.frameio_pendientes (conexion_id, recurso_id, tipo_recurso) values ($1,'bbbbbbbb-2222-3333-4444-555555555555','folder')`, [con]));
  const marca = await scalar(`update produccion.frameio_pendientes set tomado_at = now() where conexion_id=$1 and recurso_id=$2 and tomado_at is null returning tomado_at::text`, [con, P1]);
  eq("…sólo un trabajo la toma", (await db.query(`update produccion.frameio_pendientes set tomado_at = now() where conexion_id=$1 and recurso_id=$2 and tomado_at is null returning 1`, [con, P1])).rows.length, 0);
  eq("…y la suelta sólo quien la tomó", (await db.query(`delete from produccion.frameio_pendientes where conexion_id=$1 and recurso_id=$2 and tomado_at=$3::timestamptz returning 1`, [con, P1, marca])).rows.length, 1);
  const candado = async () => (await db.query(`update produccion.frameio_conexiones set drenando_hasta = now() + interval '1 minute' where id=$1 and (drenando_hasta is null or drenando_hasta < now()) returning 1`, [con])).rows.length;
  eq("el candado de la fila lo toma uno", await candado(), 1);
  eq("…y el segundo espera", await candado(), 0);
  await db.query(`insert into produccion.frameio_pendientes (conexion_id, recurso_id, tipo_recurso) values ($1,$2,'comment')`, [con, P1]);

  await db.query(`insert into produccion.frameio_webhooks (id, conexion_id, workspace_id, secreto_cifrado) values ('w1',$1,'ws1','v1:a:b:c')`, [con]);
  const st = await scalar(`insert into produccion.frameio_estados (client_id, redirect_uri) values ($1,'https://greenlight.runna.agency/api/frameio/callback') returning id`, [cli]);
  const apartar = async (id) => (await db.query(
    `update produccion.frameio_estados set usado_at = now() where id=$1 and usado_at is null and expira_at > now() returning id`, [id])).rows.length;
  eq("el inicio de login se aparta una vez", await apartar(st), 1);
  eq("…y la segunda ya no", await apartar(st), 0);
  ok("el inicio de login vence a los 10 min",
     Number(await scalar(`select round(extract(epoch from (expira_at - created_at)) / 60) from produccion.frameio_estados where id=$1`, [st])) === 10);

  await db.query(`delete from produccion.frameio_conexiones where id=$1`, [con]);
  eq("desconectar borra archivos, webhooks y la fila de espera", Number(await scalar(
    `select (select count(*) from produccion.frameio_archivos) + (select count(*) from produccion.frameio_webhooks) + (select count(*) from produccion.frameio_pendientes)`)), 0);
  eq("…pero la bitácora del cliente se queda (score de Diseño)", Number(await scalar(`select count(*) from produccion.frameio_eventos where client_id=$1 and conexion_id is null`, [cli])), 3);
  await db.query(`delete from produccion.frameio_eventos where client_id=$1`, [cli]);
  ok("borrar la tarea deja el archivo sin enlace (no lo borra)",
     /on delete set null/i.test(await scalar(`select pg_get_constraintdef(oid) from pg_constraint where conname like 'frameio_archivos_idea_id%'`)));
  await db.query(`delete from produccion.frameio_estados where client_id=$1`, [cli]);
  await db.query(`delete from produccion.clients where id=$1`, [otroCli]);
}

// ── 0122: la Versión de la tarea llega al nombre del archivo (H2 V3 salía V1) ──
console.log("\n▶ 0122 — Versión del sheet y del Nuevo brief");
{
  const DIDI = "00000000-0000-0000-0000-000000000001";
  const tarea = (letra, extra = {}) => ({
    family_letter: letra, variant_number: 1, naming_base: `VER${letra}`, naming_kind: "normal", tipo_asset: "Normal Video",
    plataformas: ["TT"], tamanos: ["9:16"], duracion: ["15-30s"], concepto: "0122", member_ids: [],
    assets: [{ tamano_code: "9:16", plataforma_code: "TT", duracion_code: "15-30s" }], ...extra,
  });
  const crear = async (code, tasks) => {
    const r = (await db.query(`select produccion.rpc_crear_brief($1::jsonb) as out`, [JSON.stringify({
      client_id: DIDI, code, title: "Titulo 0122", track: "normal", mes_code: "JAN27", tasks })])).rows[0].out;
    return typeof r === "string" ? JSON.parse(r) : r;
  };
  const archivos = async (b, fam) => q(`select a.id, a.version, a.filename, a.duracion_code d from produccion.assets a
    join produccion.ideas i on i.id=a.idea_id where a.brief_id=$1 and i.code=$2 order by a.duracion_code nulls first`, [b, fam]);

  const r = await crear("DIDI-0122", [
    tarea("A", { version: 3 }), tarea("B"), tarea("C", { version: "3" }), tarea("D", { version: 0 }), tarea("E", { version: 1000 }),
  ]);
  const a = await archivos(r.brief_id, "A1");
  eq("Nuevo brief: Versión 3 → el archivo nace en versión 3", a.map((x) => x.version).join(","), "3");
  ok("…y su nombre dice V3", /_V3_JAN27_RN$/.test(a[0].filename));
  eq("sin el campo version (página vieja) → 1", (await archivos(r.brief_id, "B1"))[0].version, 1);
  eq("version como texto → 1 (la app manda número)", (await archivos(r.brief_id, "C1"))[0].version, 1);
  eq("version 0 → 1", (await archivos(r.brief_id, "D1"))[0].version, 1);
  eq("version 1000 → 1", (await archivos(r.brief_id, "E1"))[0].version, 1);

  // Editar duraciones de una tarea V3: lo nuevo nace V3, y quitar una duración virgen V3 se deja.
  const ideaA = await scalar(`select id from produccion.ideas where brief_id=$1 and code='A1'`, [r.brief_id]);
  await db.query(`select produccion.rpc_set_duraciones($1, array['15-30s','40s'])`, [ideaA]);
  const a2 = await archivos(r.brief_id, "A1");
  eq("agregar duración a una tarea V3 → los dos archivos en V3", a2.map((x) => `${x.d}:${x.version}`).join(","), "15-30s:3,40s:3");
  ok("…el archivo nuevo también dice V3", a2.every((x) => /_V3_/.test(x.filename)));
  await db.query(`select produccion.rpc_set_duraciones($1, array['40s'])`, [ideaA]);
  eq("quitar una duración V3 sin nada entregado se deja (antes «version > 1» la bloqueaba)",
    (await archivos(r.brief_id, "A1")).map((x) => x.d).join(","), "40s");
  // …pero con una entrega guardada sigue bloqueada.
  const [a40] = await archivos(r.brief_id, "A1");
  await db.query(`insert into produccion.asset_versions (asset_id, version, filename_snapshot) values ($1, 3, 'x')`, [a40.id]);
  let bloqueo = false;
  try { await db.query(`select produccion.rpc_set_duraciones($1, array['15-30s'])`, [ideaA]); } catch { bloqueo = true; }
  ok("quitar una duración con una entrega en asset_versions se RECHAZA", bloqueo);
  await db.query(`delete from produccion.asset_versions where asset_id=$1`, [a40.id]);

  // La corrección de datos (parte 3 de 0122), corrida otra vez sobre filas de prueba.
  const sql0122 = readFileSync(join(migDir, readdirSync(migDir).find((f) => f.includes("_0122_"))), "utf8");
  const arreglo = sql0122.slice(sql0122.indexOf("\n-- 3) "));
  ok("0122 trae la parte 3", arreglo.length > 100 && /update produccion\.assets/.test(arreglo));
  const idea = async (fam) => scalar(`select id from produccion.ideas where brief_id=$1 and code=$2`, [r.brief_id, fam]);
  const hoja = async (fam, data, edited = null) => db.query(
    `insert into produccion.staged_rows (client_id, source_tab, source_row, track, natural_key, row_hash, status, data, edited, idea_id)
     values ($1, 'Normal 0122', 1, 'normal', $2, 'h', 'approved', $3::jsonb, $4::jsonb, $5)`,
    [DIDI, `0122|${fam}`, JSON.stringify(data), edited && JSON.stringify(edited), await idea(fam)]);
  await hoja("B1", { "Versión": "V3" });
  await hoja("C1", { "Versión": "V5" }, { "Versión": "v2" });
  await hoja("D1", { "Versión": "V4" });
  await db.query(`update produccion.assets set storage_path='x/d.mp4' where idea_id=$1`, [await idea("D1")]);
  await hoja("E1", { "Versión": "V1" });
  await db.exec(arreglo);
  const b = (await archivos(r.brief_id, "B1"))[0];
  eq("importada V3 y guardada V1 → pasa a 3", b.version, 3);
  ok("…y el trigger rehace el nombre con V3", /_V3_JAN27_RN$/.test(b.filename));
  eq("lo editado en Revisar manda sobre el sheet (v2, no V5)", (await archivos(r.brief_id, "C1"))[0].version, 2);
  eq("con archivo subido no se toca", (await archivos(r.brief_id, "D1"))[0].version, 1);
  eq("V1 en el sheet → se queda en 1", (await archivos(r.brief_id, "E1"))[0].version, 1);

  await db.query(`delete from produccion.staged_rows where source_tab='Normal 0122'`);
  await db.query(`delete from produccion.assets where brief_id=$1`, [r.brief_id]);
  await db.query(`delete from produccion.ideas where brief_id=$1`, [r.brief_id]);
  await db.query(`delete from produccion.idea_families where brief_id=$1`, [r.brief_id]);
  await db.query(`delete from produccion.briefs where id=$1`, [r.brief_id]);
}

// ── 0123: Admin y Master editan los detalles de una tarea (archivos + nombres) ──
console.log("\n▶ 0123 — rpc_editar_detalles");
{
  const DIDI = "00000000-0000-0000-0000-000000000001";
  const r = (await db.query(`select produccion.rpc_crear_brief($1::jsonb) as out`, [JSON.stringify({
    client_id: DIDI, code: "DIDI-0123", title: "Titulo 0123", track: "normal", mes_code: "JAN27",
    tasks: [{
      family_letter: "A", variant_number: 1, naming_base: "EDITAR", naming_kind: "real", tipo_asset: "RP Video",
      genero_code: "WOMAN", formato_code: "UGC", plataformas: ["FB"], tamanos: ["9:16"], duracion: ["15-30s"],
      concepto: "0123", member_ids: [], version: 3,
      assets: [{ tamano_code: "9:16", plataforma_code: "FB", duracion_code: "15-30s" }],
    }] })])).rows[0].out;
  const brief = (typeof r === "string" ? JSON.parse(r) : r).brief_id;
  const I = await scalar(`select id from produccion.ideas where brief_id=$1`, [brief]);
  const division = await scalar(`select division_id from produccion.ideas where id=$1`, [I]);
  const campos = (extra = {}) => ({
    tipo_asset: "RP Video", naming_kind: "real", formato_code: "UGC", genero_code: "WOMAN", marca_id: null,
    plataformas: ["FB"], tamanos: ["9:16"], ...extra,
  });
  const editar = (c, assets) => db.query(`select produccion.rpc_editar_detalles($1, $2::jsonb, $3::jsonb)`,
    [I, JSON.stringify(c), JSON.stringify(assets)]);
  const archivos = async () => (await q(`select tamano_code||':'||plataforma_code||':'||coalesce(duracion_code,'') k, filename, version, division_id
    from produccion.assets where idea_id=$1 order by 1`, [I]));
  const a = (t, p, d = "15-30s") => ({ tamano_code: t, plataforma_code: p, duracion_code: d });

  // Agregar TikTok: 9:16 pasa a FBTT (el archivo FB, virgen, se va; FBTT nace) + un 1:1 FB.
  await editar(campos({ plataformas: ["FB", "TT"], tamanos: ["9:16", "1:1"] }), [a("9:16", "FBTT"), a("1:1", "FB")]);
  const f1 = await archivos();
  eq("agregar canal y tamaño → los archivos que pide la regla", f1.map((x) => x.k).join(" "), "1:1:FB:15-30s 9:16:FBTT:15-30s");
  ok("los nuevos copian la versión (V3) y la división", f1.every((x) => x.version === 3 && x.division_id === division));
  ok("…y su nombre trae V3 y FBTT", f1.some((x) => /_9X16_15-30S_WOMAN_REAL_VIDEO_IDEAA1_FBTT_V3_JAN27_RN$/.test(x.filename)));
  eq("la tarea guarda canales y tamaños",
    await scalar(`select array_to_string(plataformas,',')||' | '||array_to_string(tamanos,',') from produccion.ideas where id=$1`, [I]), "FB,TT | 9:16,1:1");

  // Cambiar Género y Formato: el nombre de los que se quedan se rehace.
  await editar(campos({ plataformas: ["FB", "TT"], tamanos: ["9:16", "1:1"], genero_code: "MAN", naming_kind: "normal", tipo_asset: "Normal Video", formato_code: "STOCK" }),
    [a("9:16", "FBTT"), a("1:1", "FB")]);
  const f2 = await archivos();
  ok("Normal Video + MAN + STOCK → nombres nuevos sin REAL", f2.every((x) => /_MAN_STOCK_VIDEO_/.test(x.filename)));
  eq("la tarea guarda tipo, naming_kind, género y formato",
    await scalar(`select tipo_asset||'|'||naming_kind||'|'||genero_code||'|'||formato_code from produccion.ideas where id=$1`, [I]),
    "Normal Video|normal|MAN|STOCK");

  // GUARDA: con una entrega en el 1:1, quitar el 1:1 aborta y no cambia NADA.
  const uno = await scalar(`select id from produccion.assets where idea_id=$1 and tamano_code='1:1'`, [I]);
  await db.query(`update produccion.assets set storage_path='x/1x1.mp4' where id=$1`, [uno]);
  let bloqueo = "";
  try {
    await editar(campos({ plataformas: ["FB", "TT"], tamanos: ["9:16"], genero_code: "WOMAN" }), [a("9:16", "FBTT")]);
  } catch (e) { bloqueo = e.message; }
  ok("quitar un tamaño con archivo subido se RECHAZA, nombrando el archivo", /No se puede quitar: .*1X1/.test(bloqueo));
  eq("…y no cambió nada (género sigue MAN, siguen 2 archivos)",
    `${await scalar(`select genero_code from produccion.ideas where id=$1`, [I])} ${(await archivos()).length}`, "MAN 2");
  await db.query(`update produccion.assets set storage_path=null where id=$1`, [uno]);
  // Las otras dos señales de trabajo también frenan: una entrega en asset_versions…
  await db.query(`insert into produccion.asset_versions (asset_id, version, filename_snapshot) values ($1, 3, 'x')`, [uno]);
  let b2 = false;
  try { await editar(campos({ plataformas: ["FB", "TT"], tamanos: ["9:16"] }), [a("9:16", "FBTT")]); } catch { b2 = true; }
  ok("con una entrega en asset_versions tampoco se quita", b2);
  await db.query(`delete from produccion.asset_versions where asset_id=$1`, [uno]);
  // …y un estado del archivo distinto de 'todo' (directo, sin el trigger de transiciones).
  await db.query(`alter table produccion.assets disable trigger user`);
  await db.query(`update produccion.assets set status='in_progress' where id=$1`, [uno]);
  await db.query(`alter table produccion.assets enable trigger user`);
  let b3 = false;
  try { await editar(campos({ plataformas: ["FB", "TT"], tamanos: ["9:16"] }), [a("9:16", "FBTT")]); } catch { b3 = true; }
  ok("con el archivo fuera de 'todo' tampoco se quita", b3);
  await db.query(`alter table produccion.assets disable trigger user`);
  await db.query(`update produccion.assets set status='todo' where id=$1`, [uno]);
  await db.query(`alter table produccion.assets enable trigger user`);

  // Sólo Género: los mismos archivos (mismos ids), nombre nuevo.
  const ids0 = (await q(`select id from produccion.assets where idea_id=$1 order by id`, [I])).map((x) => x.id).join(",");
  await editar(campos({ plataformas: ["FB", "TT"], tamanos: ["9:16", "1:1"], genero_code: "WOMAN", naming_kind: "normal", tipo_asset: "Normal Video", formato_code: "STOCK" }),
    [a("9:16", "FBTT"), a("1:1", "FB")]);
  eq("cambiar sólo el género deja los mismos archivos (mismos ids)",
    (await q(`select id from produccion.assets where idea_id=$1 order by id`, [I])).map((x) => x.id).join(","), ids0);
  ok("…con WOMAN en el nombre", (await archivos()).every((x) => /_WOMAN_STOCK_VIDEO_/.test(x.filename)));

  // Duraciones que cambiaron entre la lectura del servidor y el candado → aborta.
  let b4 = "";
  try { await editar(campos({ plataformas: ["FB"], tamanos: ["9:16"], duracion: ["40s"] }), [a("9:16", "FB", "40s")]); } catch (e) { b4 = e.message; }
  ok("duraciones viejas en el pedido → aborta sin tocar nada", /duraciones de la tarea cambiaron/.test(b4) && (await archivos()).length === 2);

  // A imagen (sin contenido): los archivos de video se van y nace el estático, sin duración.
  await editar(campos({ tipo_asset: "Images", naming_kind: "static", plataformas: ["FB"], tamanos: ["9:16"], formato_code: "STOCK" }),
    [{ tamano_code: "9:16", plataforma_code: "FB", duracion_code: "15-30s" }]);
  const f3 = await archivos();
  eq("a Images → un archivo 9:16 FB sin duración", f3.map((x) => x.k).join(" "), "9:16:FB:");
  ok("…con nombre de estático", /_STATIC_IDEAA1_FB_V3_JAN27_RN$/.test(f3[0].filename));

  // A Copies: sin archivos.
  await editar(campos({ tipo_asset: "Copies", naming_kind: "static", plataformas: [], tamanos: [] }), []);
  eq("a Copies → sin archivos", (await archivos()).length, 0);
  // Y de regreso a video: nace de la tarea (sin representativo), versión 1.
  await editar(campos({ plataformas: ["FB"], tamanos: ["9:16"] }), [a("9:16", "FB")]);
  const f4 = await archivos();
  eq("de Copies a video → el archivo nace de la tarea", f4.map((x) => `${x.k} v${x.version}`).join(" "), "9:16:FB:15-30s v1");
  ok("…con el código de la idea y el mes", /_IDEAA1_FB_V1_JAN27_RN$/.test(f4[0].filename));

  await db.query(`delete from produccion.assets where idea_id=$1`, [I]);
  await db.query(`delete from produccion.ideas where brief_id=$1`, [brief]);
  await db.query(`delete from produccion.idea_families where brief_id=$1`, [brief]);
  await db.query(`delete from produccion.briefs where id=$1`, [brief]);
}

// ── 0124: el autor edita su cambio o su respuesta; queda la marca «editado» ──
console.log("\n▶ 0124 — edited_at en comments y correccion_respuestas");
{
  const cols = await q(
    `select table_name, data_type, is_nullable from information_schema.columns
      where table_schema='produccion' and column_name='edited_at'
        and table_name in ('comments','correccion_respuestas') order by table_name`,
  );
  eq("edited_at existe en las dos tablas", cols.map((c) => c.table_name).join(","), "comments,correccion_respuestas");
  ok("…es timestamptz y acepta null (nada se marca editado solo)",
    cols.every((c) => c.data_type === "timestamp with time zone" && c.is_nullable === "YES"));
  eq("ninguna fila nace editada", (await q(
    `select count(*)::int n from (select edited_at from produccion.comments union all
       select edited_at from produccion.correccion_respuestas) x where edited_at is not null`,
  ))[0].n, 0);
}

// ── 0125: Notas Leads (F3) + segundos de lectura editables que HÜE aprende (C1) ──
console.log("\n▶ 0125 — notas_leads, lectura_manual_s y lectura_ajustes");
{
  const falla = async (sql, params) => { try { await db.query(sql, params); return false; } catch { return true; } };
  const cols = await q(
    `select column_name, data_type, is_nullable from information_schema.columns
      where table_schema='produccion' and table_name='ideas'
        and column_name in ('notas_leads','lectura_manual_s','lectura_manual_por','lectura_manual_at')
      order by column_name`,
  );
  eq("las 4 columnas nuevas existen en ideas",
    cols.map((c) => `${c.column_name}:${c.data_type}`).join(","),
    "lectura_manual_at:timestamp with time zone,lectura_manual_por:uuid,lectura_manual_s:integer,notas_leads:text");
  ok("…y todas aceptan null (ninguna tarea cambia al aplicar)", cols.every((c) => c.is_nullable === "YES"));
  eq("ninguna tarea nace con notas ni con segundos a mano", Number(await scalar(
    `select count(*) from produccion.ideas where notas_leads is not null or lectura_manual_s is not null`)), 0);

  const idea = await scalar(`select id from produccion.ideas order by created_at limit 1`);
  const cliente = await scalar(
    `select b.client_id from produccion.ideas i join produccion.briefs b on b.id = i.brief_id where i.id=$1`, [idea]);
  ok("hay una tarea con cliente para probar", !!idea && !!cliente);

  ok("segundos a mano = 0 se rechaza", await falla(`update produccion.ideas set lectura_manual_s=0 where id=$1`, [idea]));
  ok("segundos a mano = 601 se rechaza", await falla(`update produccion.ideas set lectura_manual_s=601 where id=$1`, [idea]));
  await db.query(`update produccion.ideas set lectura_manual_s=34, notas_leads='Ojo con el hook' where id=$1`, [idea]);
  eq("34 s se guardan", Number(await scalar(`select lectura_manual_s from produccion.ideas where id=$1`, [idea])), 34);
  await db.query(`update produccion.ideas set lectura_manual_s=null, notas_leads=null where id=$1`, [idea]);

  const ins = `insert into produccion.lectura_ajustes (client_id, idea_id, palabras, palabras_plano, segundos_hue, segundos_equipo, legal_s)`;
  ok("un ejemplo con 0 palabras se rechaza", await falla(`${ins} values ($1,$2,0,'{0}',10,12,0)`, [cliente, idea]));
  ok("un ejemplo con 0 s del equipo se rechaza", await falla(`${ins} values ($1,$2,40,'{40}',12,0,0)`, [cliente, idea]));
  ok("un ejemplo sin planos se rechaza", await falla(`${ins} values ($1,$2,40,'{}',12,15,0)`, [cliente, idea]));
  ok("un ejemplo sin cliente se rechaza", await falla(`${ins} values (null,$1,40,'{40}',12,15,0)`, [idea]));
  await db.query(`${ins} values ($1,$2,40,'{25,15}',14,18,2)`, [cliente, idea]);
  eq("un ejemplo bueno se guarda", Number(await scalar(
    `select count(*) from produccion.lectura_ajustes where idea_id=$1`, [idea])), 1);
  // Una fila por tarea: 200 guardados de la misma tarea no llenan la ventana del cliente.
  ok("un segundo ejemplo de la MISMA tarea se rechaza (una fila por tarea)",
    await falla(`${ins} values ($1,$2,40,'{25,15}',14,20,2)`, [cliente, idea]));
  await db.query(
    `${ins} values ($1,$2,40,'{25,15}',14,22,2)
       on conflict (idea_id) do update set segundos_equipo = excluded.segundos_equipo, corregido_at = now()`, [cliente, idea]);
  eq("…la corrección nueva pisa la anterior (upsert por idea_id)", Number(await scalar(
    `select segundos_equipo from produccion.lectura_ajustes where idea_id=$1`, [idea])), 22);
  await db.query(`${ins} values ($1,null,40,'{40}',14,18,0), ($1,null,30,'{30}',10,12,0)`, [cliente]);
  eq("tareas borradas para siempre (idea_id null) no chocan entre sí", Number(await scalar(
    `select count(*) from produccion.lectura_ajustes where idea_id is null and client_id=$1`, [cliente])), 2);
  ok("si la tarea se borra para siempre, el ejemplo se queda (idea_id → null)",
    /on delete set null/i.test(await scalar(
      `select pg_get_constraintdef(oid) from pg_constraint where conname like 'lectura_ajustes_idea_id%'`)));
  await db.query(`delete from produccion.lectura_ajustes where client_id=$1`, [cliente]);
}

// ── 0126 + 0127: Pre-aprobados (C2) — Pre-aprobar → Aprobar → Enviar a cliente ──
console.log("\n▶ 0126/0127 — Pre-aprobados");
{
  const err = async (fn) => { try { await fn(); return null; } catch (e) { return e.message; } };
  const forzar = (id, st) => db.exec(`select set_config('produccion.lead_override','on',false);
    update produccion.ideas set status='${st}' where id='${id}';
    select set_config('produccion.lead_override','',false)`);
  const I = await scalar(`select id from produccion.ideas order by created_at limit 1`);
  const antes = await scalar(`select status::text from produccion.ideas where id=$1`, [I]);
  const quien = await scalar(`select id from produccion.track_members where active limit 1`);
  const corregir = (txt) => scalar(
    `select produccion.rpc_add_correction($1,'planos',null,'dialogo','Plano 1',$2,$3)`, [I, txt, quien]);
  // El último paso HACIA `to` (en PGlite dos pasos seguidos pueden compartir created_at).
  const ultimo = async (to) => (await q(
    `select from_status::text f, to_status::text t, override, actor_member_id m
       from produccion.status_events where idea_id=$1 and to_status=$2::produccion.asset_status
      order by created_at desc limit 1`, [I, to]))[0];
  await db.query(`delete from produccion.comments where idea_id=$1`, [I]);

  await forzar(I, "in_progress");
  eq("pre-aprobar fuera de En revisión se niega",
     await err(() => scalar(`select produccion.rpc_task_pre_approve($1,$2,null,null)`, [I, quien])),
     "Sólo se pre-aprueba una tarea En revisión. Recarga la página.");

  await forzar(I, "under_review");
  eq("aprobar directo desde En revisión ya no se puede",
     await err(() => scalar(`select produccion.rpc_task_approve($1,$2,null,null)`, [I, quien])),
     "Transición no permitida: under_review → completed");
  eq("…ni con un UPDATE directo",
     await err(() => db.query(`update produccion.ideas set status='completed' where id=$1`, [I])),
     "Transición no permitida: under_review → completed");
  eq("…y la tarea sigue En revisión", await scalar(`select status::text from produccion.ideas where id=$1`, [I]), "under_review");

  await corregir("Cambia el hook");
  await db.query(`delete from produccion.notifications where entity_id=$1`, [I]);
  eq("pre-aprobar → Pre-aprobados",
     await scalar(`select produccion.rpc_task_pre_approve($1,$2,null,'Bien; falta el ok de otro lead')::text`, [I, quien]),
     "pre_approved");
  eq("la nota queda como comentario de aprobación", Number(await scalar(
    `select count(*) from produccion.comments where idea_id=$1 and kind='approval'`, [I])), 1);
  eq("las correcciones abiertas quedan cerradas", Number(await scalar(
    `select count(*) from produccion.comments where idea_id=$1 and kind='correction_request' and resolved_at is null`, [I])), 0);
  const ev = await ultimo("pre_approved");
  eq("el historial dice En revisión → Pre-aprobados, sin override", `${ev.f}→${ev.t} override=${ev.override}`,
     "under_review→pre_approved override=false");
  eq("…y quién lo pre-aprobó", ev.m, quien);
  eq("entrar a Pre-aprobados no manda avisos", Number(await scalar(
    `select count(*) from produccion.notifications where entity_id=$1`, [I])), 0);
  eq("pre-aprobar otra vez (pestaña vieja) se niega",
     await err(() => scalar(`select produccion.rpc_task_pre_approve($1,$2,null,null)`, [I, quien])),
     "Sólo se pre-aprueba una tarea En revisión. Recarga la página.");

  // El segundo lead pide cambios desde Pre-aprobados.
  await corregir("Otro lead: cambia el cierre");
  eq("pedir cambios desde Pre-aprobados → En correcciones",
     await scalar(`select produccion.rpc_task_send_corrections($1,$2,null)::text`, [I, quien]), "in_corrections");
  eq("…sin override", (await ultimo("in_corrections")).override, false);

  // De vuelta: revisión → Pre-aprobar → Aprobar.
  await db.query(`update produccion.ideas set status='under_review' where id=$1`, [I]);
  await scalar(`select produccion.rpc_task_pre_approve($1,$2,null,null)`, [I, quien]);
  eq("aprobar desde Pre-aprobados → Listo para enviar",
     await scalar(`select produccion.rpc_task_approve($1,$2,null,null)::text`, [I, quien]), "completed");
  const ap = await ultimo("completed");
  eq("…desde Pre-aprobados y sin override", `${ap.f} override=${ap.override}`, "pre_approved override=false");
  eq("Pre-aprobados no salta al cliente sin «Aprobar»",
     await scalar(`select produccion.transition_allowed('pre_approved','published')`), false);

  // Un lead aún puede saltarse el paso con «Mover»: queda como fuera de flujo.
  await forzar(I, "under_review");
  eq("un lead puede forzar En revisión → Listo para enviar",
     await scalar(`select produccion.rpc_move_task($1,'completed',true,null,'urgente',null)::text`, [I]), "completed");
  const fz = await ultimo("completed");
  eq("…y queda marcado como override", `${fz.f} override=${fz.override}`, "under_review override=true");

  // Sólo el servidor llama rpc_task_pre_approve (la puerta de roles vive en la server action).
  // `authenticated` se prueba arriba, en la lista de 0084: este arnés se lo re-concede todo después.
  eq("anon no puede llamar rpc_task_pre_approve", await scalar(
    `select has_function_privilege('anon','produccion.rpc_task_pre_approve(uuid,uuid,uuid,text)','execute')`), false);
  eq("service_role sí", await scalar(
    `select has_function_privilege('service_role','produccion.rpc_task_pre_approve(uuid,uuid,uuid,text)','execute')`), true);
  eq("es security definer con search_path vacío", await scalar(
    `select prosecdef and proconfig @> array['search_path=""'] from pg_proc
      where oid='produccion.rpc_task_pre_approve(uuid,uuid,uuid,text)'::regprocedure`), true);

  await db.query(`delete from produccion.comments where idea_id=$1`, [I]);
  await forzar(I, antes);
}

// ── 0129 + 0130: Cuentas (F1) — el PM, sus clientes, cambios a nombre del cliente y «Paquete completo» ──
console.log("\n▶ 0129/0130 — Cuentas / Project Manager");
{
  const errCode = async (sql, params) => { try { await db.query(sql, params); return null; } catch (e) { return e.code ?? "error"; } };
  const err = async (fn) => { try { await fn(); return null; } catch (e) { return e.message; } };
  const DIDI = "00000000-0000-0000-0000-000000000001";
  const forzar = (id, st) => db.exec(`select set_config('produccion.lead_override','on',false);
    update produccion.ideas set status='${st}' where id='${id}';
    select set_config('produccion.lead_override','',false)`);
  const persona = async (nombre, n, rama = "cuentas", role = "pm") => {
    const perfil = `00000000-0000-0000-0000-0000000c00${n}`;
    await db.query(`insert into produccion.profiles (id, email, full_name, role) values ($1,$2,$3,$4::produccion.app_role)`,
      [perfil, `cuentas${n}@runna.mx`, nombre, role]);
    const id = await scalar(`insert into produccion.track_members (name, track, role, rama, profile_id)
      values ($1, null, $2::produccion.app_role, $3, $4) returning id`, [nombre, role, rama, perfil]);
    return { id, perfil };
  };

  // ── El área y el rol van juntos ──
  eq("un lead no puede vivir en Cuentas", await errCode(
    `insert into produccion.track_members (name, track, role, rama) values ('X0130','real','lead','cuentas')`), "23514");
  eq("un PM no puede vivir en otra área", await errCode(
    `insert into produccion.track_members (name, role, rama) values ('X0130','pm','creativo')`), "23514");
  eq("para la base un PM no es equipo ni lead (RLS nace cerrado)", await (async () => {
    const { perfil } = await persona("PM RLS", "09");
    await asUser(perfil);
    const r = await scalar(`select produccion.is_team()::text || ',' || produccion.is_lead()::text || ',' || produccion.is_client_user()::text`);
    await db.exec(`select set_config('request.jwt.claims', '', false);`);
    return r;
  })(), "false,false,false");

  // ── Sus clientes ──
  const QS = await scalar(`insert into produccion.clients (name, slug) values ('Otro 0130','otro-0130') returning id`);
  const ana = await persona("Ana Cuentas", "01");
  const beto = await persona("Beto Cuentas", "02");
  const filas = async (id) => Number(await scalar(`select count(*) from produccion.cliente_equipo where member_id=$1`, [id]));
  eq("un PM nuevo nace sin clientes", await filas(ana.id), 0);
  const lleva = (quien, cliente) => db.query(`insert into produccion.cliente_equipo (client_id, member_id) values ($1,$2)`, [cliente, quien.id]);
  await lleva(ana, DIDI);
  await lleva(beto, QS);
  await db.query(`update produccion.track_members set active=false where id=$1`, [ana.id]);
  await db.query(`update produccion.track_members set active=true where id=$1`, [ana.id]);
  eq("editar a un PM no le quita DiDi (el espejo de 0109 lo deja en paz)", await filas(ana.id), 1);
  const mudada = await scalar(`insert into produccion.track_members (name, track, role) values ('Mudada 0130','real','creative') returning id`);
  ok("una especialista entra sola al equipo de DiDi", (await filas(mudada)) === 1);
  await db.query(`update produccion.track_members set role='pm', rama='cuentas', track=null, tracks=null where id=$1`, [mudada]);
  eq("al pasar a Cuentas empieza sin clientes", await filas(mudada), 0);
  await db.query(`insert into produccion.cliente_equipo (client_id, member_id) values ($1,$2),($3,$2)`, [DIDI, mudada, QS]);
  await db.query(`update produccion.track_members set role='creative', rama='creativo', track='normal' where id=$1`, [mudada]);
  eq("al salir de Cuentas pierde esos clientes y vuelve a su división de DiDi", JSON.stringify(
    await q(`select client_id, division_id is not null as division from produccion.cliente_equipo where member_id=$1`, [mudada])),
    JSON.stringify([{ client_id: DIDI, division: true }]));

  // ── Un brief con un paquete de tres tareas, y otro brief con una más del MISMO paquete ──
  const brief = (t, c = DIDI) => scalar(`insert into produccion.briefs (client_id, code, title, track, brief_date)
    values ($1,$2,$2,'normal','2026-12-17') returning id`, [c, t]);
  const B = await brief("T0130A"), B2 = await brief("T0130B");
  const P = await scalar(`insert into produccion.paquetes (client_id, brief_date, nombre) values ($1,'2026-12-17','LT 0130') returning id`, [DIDI]);
  const fam = (b) => scalar(`insert into produccion.idea_families (brief_id, letter) values ($1,'Z') returning id`, [b]);
  const F = await fam(B), F2 = await fam(B2);
  const idea = (b, f, n) => scalar(`insert into produccion.ideas (family_id, brief_id, variant_number, track, naming_kind, paquete_id)
    values ($1,$2,$3,'normal','normal',$4) returning id`, [f, b, n, P]);
  const [i1, i2, i3] = [await idea(B, F, 1), await idea(B, F, 2), await idea(B, F, 3)];
  const avisos = (p) => q(`select id, recipient_member_id, entity_type, title, body, url from produccion.notifications
    where type='paquete_listo' and recipient_id=$1 order by created_at`, [p.perfil]);

  await forzar(i1, "completed");
  await forzar(i2, "completed");
  eq("faltando una tarea, Cuentas no recibe nada", (await avisos(ana)).length, 0);
  await forzar(i3, "under_review");
  // El camino real: Pre-aprobar → Aprobar.
  const quien = await scalar(`select id from produccion.track_members where active and role='lead' limit 1`);
  await scalar(`select produccion.rpc_task_pre_approve($1,$2,null,null)`, [i3, quien]);
  eq("pre-aprobar la última todavía no avisa", (await avisos(ana)).length, 0);
  await scalar(`select produccion.rpc_task_approve($1,$2,null,null)`, [i3, quien]);
  const a1 = await avisos(ana);
  eq("la última tarea del paquete avisa UNA vez", a1.length, 1);
  eq("…con el paquete en el título", a1[0]?.title, "Paquete completo: LT 0130 está listo para enviar");
  ok("…el brief y cuántas son en el texto", / · Brief 17\/12\. Sus 3 tareas están en «Listo para enviar»\.$/.test(a1[0]?.body ?? ""), a1[0]?.body);
  eq("…la liga abre el tablero en ese paquete", a1[0]?.url, `/${await scalar(`select slug from produccion.clients where id=$1`, [DIDI])}/tablero?paquete=${P}`);
  eq("…va a su perfil (así manda su interruptor de Mi perfil)", a1[0]?.recipient_member_id, null);
  eq("…por la campana, el correo y Slack", (await q(`select channel::text || ':' || status as c from produccion.notification_deliveries where notification_id=$1 order by 1`, [a1[0]?.id])).map((r) => r.c).join(" "),
    "email:pending in_app:sent slack:pending");
  eq("el PM de otro cliente no recibe nada", (await avisos(beto)).length, 0);

  // Una regresa y vuelve: es un paquete completo otra vez.
  await scalar(`select produccion.rpc_task_send_client($1,$2,null)`, [i1, quien]);
  await forzar(i2, "in_progress");
  await forzar(i2, "completed");
  const a2 = await avisos(ana);
  eq("una tarea que regresó y se volvió a aprobar avisa otra vez", a2.length, 2);
  ok("…y dice cuántas ya tiene el cliente", (a2[1]?.body ?? "").endsWith("2 de sus 3 tareas están en «Listo para enviar»; la otra ya la tiene el cliente."), a2[1]?.body);

  // Papelera: se va la única pendiente.
  const j1 = await idea(B2, F2, 1), j2 = await idea(B2, F2, 2);
  eq("agregar pendientes no avisa", (await avisos(ana)).length, 2);
  await db.query(`update produccion.ideas set deleted_at=now() where id = any($1::uuid[])`, [[j1, j2]]);
  eq("borrar de un golpe las dos que faltaban avisa UNA vez", (await avisos(ana)).length, 3);
  await db.query(`update produccion.ideas set deleted_at=now() where id=$1`, [i2]);
  eq("borrar una que ya estaba lista no avisa", (await avisos(ana)).length, 3);
  await db.query(`update produccion.track_members set active=false where id=$1`, [ana.id]);
  await forzar(i3, "in_progress");
  await forzar(i3, "completed");
  eq("un PM desactivado no recibe", (await avisos(ana)).length, 3);
  await db.query(`update produccion.track_members set active=true where id=$1`, [ana.id]);
  await forzar(i3, "in_progress");
  await db.query(`update produccion.ideas set deleted_at=now() where paquete_id=$1 and deleted_at is null`, [P]);
  eq("borrar el paquete entero no avisa", (await avisos(ana)).length, 3);
  eq("ningún aviso falló en silencio", Number(await scalar(
    `select count(*) from produccion.activity_log where verb='notify_failed' and payload->>'aviso'='paquete_listo'`)), 0);

  // ── Cambios a nombre del cliente ──
  const k = await idea(B, F, 4);
  await db.query(`insert into produccion.idea_assignments (idea_id, member_id, es_lead) values ($1,$2,true)`, [k, quien]);
  const nota = (miembro) => scalar(`select produccion.rpc_client_add_change($1,'ideas',null,'nota_guion','Notas',$2,null,null,null,$3)`, [k, "Cambia el cierre", miembro]);
  eq("si nunca se le envió al cliente, el PM no puede poner cambios", await err(() => nota(ana.id)), "Esta idea no está disponible para revisión.");
  await forzar(k, "published");
  await db.query(`update produccion.ideas set published_at=coalesce(published_at, now()) where id=$1`, [k]);
  await forzar(k, "in_corrections");
  eq("…ni cuando ya regresó al equipo", await err(() => nota(ana.id)), "Esta idea ya no está en revisión del cliente.");
  await forzar(k, "published");
  eq("el PM de otro cliente tampoco", await err(() => nota(beto.id)), "No llevas este cliente.");
  eq("ni alguien que no es de Cuentas", await err(() => nota(quien)), "No llevas este cliente.");
  const c1 = await nota(ana.id);
  eq("el PM del cliente sí, y queda su nombre", await scalar(`select author_member_id from produccion.comments where id=$1`, [c1]), ana.id);
  const c2 = await scalar(`select produccion.rpc_client_add_change($1,'ideas',null,'nota_guion','Notas','Del cliente')`, [k]);
  eq("el código de antes (sin actor) sigue sirviendo: lo puso el cliente", await scalar(`select author_member_id from produccion.comments where id=$1`, [c2]), null);
  eq("otro PM no puede enviarlos", await err(() => scalar(`select produccion.rpc_client_submit_changes($1,$2)`, [k, beto.id])), "No llevas este cliente.");
  await db.query(`delete from produccion.notifications where entity_id=$1`, [k]);
  eq("el PM los envía → En correcciones", await scalar(`select produccion.rpc_client_submit_changes($1,$2)::text`, [k, ana.id]), "in_corrections");
  eq("…sólo los suyos: lo que el cliente dejó a medias sigue sin enviar", await scalar(`select ronda from produccion.comments where id=$1`, [c2]), null);
  eq("…es cancha del lead de Creativo, como si lo pidiera el cliente", await scalar(`select cambios_cliente_en_lead from produccion.ideas where id=$1`, [k]), true);
  eq("…el aviso dice quién los puso", await scalar(`select distinct body from produccion.notifications where entity_id=$1 and type='task_changes_requested'`, [k]),
    "Ana Cuentas (Cuentas) pidió 1 cambio a nombre del cliente. Hazlos tú o asígnalos a un especialista.");
  eq("…y el historial también", await scalar(`select actor_member_id from produccion.status_events where idea_id=$1 and to_status='in_corrections' order by created_at desc limit 1`, [k]), ana.id);
  const resp = (miembro, perfil) => scalar(`select produccion.rpc_responder_cambio($1,$2,'Ya quedó hablado',true,false,$3,$4)`, [c1, k, miembro, perfil]);
  eq("otro PM no contesta por el cliente", await err(() => resp(beto.id, beto.perfil)), "No llevas este cliente.");
  await resp(ana.id, ana.perfil);
  ok("su respuesta dice que es a nombre del cliente", String(await scalar(
    `select title from produccion.notifications where entity_id=$1 and type='change_reply' limit 1`, [k])).startsWith("Ana Cuentas (a nombre del cliente) respondió en "));
  await resp(null, null);
  eq("sin actor sigue diciendo «El cliente»", Number(await scalar(
    `select count(*) from produccion.notifications where entity_id=$1 and title like 'El cliente respondió en %'`, [k])) > 0, true);
  // Lo que el equipo le contesta al cliente le llega al PM que puso el cambio; la plática interna no.
  const contesta = async (alCliente) => {
    await db.query(`delete from produccion.notifications where entity_id=$1`, [k]);
    await scalar(`select produccion.rpc_responder_cambio($1,$2,'Va de nuevo',false,$4,$3,null)`, [c1, k, quien, alCliente]);
    return (await q(`select type || ' → ' || url as t from produccion.notifications where entity_id=$1 and recipient_id=$2`, [k, ana.perfil])).map((r) => r.t).join(" | ");
  };
  eq("una respuesta interna no le llega al PM", await contesta(false), "");
  ok("la respuesta al cliente sí, con liga al portal", /^change_reply → \/[^/]+\/portal\?.*tarea=/.test(await contesta(true)));
  const suyo = await scalar(`select client_id from produccion.briefs where id=$1`, [B]);
  await db.query(`delete from produccion.cliente_equipo where member_id=$1 and client_id=$2`, [ana.id, suyo]);
  eq("…y si ya no lleva al cliente, tampoco", await contesta(true), "");
  await db.query(`insert into produccion.cliente_equipo (client_id, member_id, division_id) values ($1,$2,null)`, [suyo, ana.id]);

  // Al revés: con notas del cliente y del PM a medias, el cliente envía sólo las suyas.
  const k2 = await idea(B, F, 5);
  await db.query(`insert into produccion.idea_assignments (idea_id, member_id, es_lead) values ($1,$2,true)`, [k2, quien]);
  await forzar(k2, "published");
  await db.query(`update produccion.ideas set published_at=coalesce(published_at, now()) where id=$1`, [k2]);
  const dePm = await scalar(`select produccion.rpc_client_add_change($1,'ideas',null,'nota_guion','Notas','Del PM',null,null,null,$2)`, [k2, ana.id]);
  eq("con sólo notas del PM, el cliente no tiene nada que enviar", await err(() => scalar(`select produccion.rpc_client_submit_changes($1)`, [k2])), "No hay cambios que enviar.");
  const deCl = await scalar(`select produccion.rpc_client_add_change($1,'ideas',null,'nota_guion','Notas','Del cliente')`, [k2]);
  await scalar(`select produccion.rpc_client_submit_changes($1)`, [k2]);
  eq("el cliente envía la suya y la del PM no sale en su nombre", await scalar(
    `select string_agg(case when id=$2 then 'pm' else 'cliente' end || ':' || coalesce(ronda::text,'sin enviar'), ',' order by created_at, id=$3) from produccion.comments where idea_id=$1 and kind='client_change'`, [k2, dePm, deCl]), "pm:sin enviar,cliente:1");

  for (const f of ["cuentas_lleva_idea(uuid,uuid)", "rpc_client_add_change(uuid,text,uuid,text,text,text,text,int,int,uuid)", "rpc_client_submit_changes(uuid,uuid)"]) {
    eq(`anon no puede llamar ${f}`, await scalar(`select has_function_privilege('anon', 'produccion.' || $1, 'execute')`, [f]), false);
    eq(`service_role sí puede llamar ${f}`, await scalar(`select has_function_privilege('service_role', 'produccion.' || $1, 'execute')`, [f]), true);
  }
  eq("no queda una segunda versión de los RPC (PostgREST no sabría cuál llamar)", Number(await scalar(
    `select count(*) from pg_proc where proname in ('rpc_client_add_change','rpc_client_submit_changes')`)), 2);

  await db.query(`delete from produccion.ideas where brief_id = any($1::uuid[])`, [[B, B2]]);
  await db.query(`delete from produccion.paquetes where id=$1`, [P]);
  await db.query(`delete from produccion.idea_families where id = any($1::uuid[])`, [[F, F2]]);
  await db.query(`delete from produccion.briefs where id = any($1::uuid[])`, [[B, B2]]);
  await db.query(`delete from produccion.track_members where rama='cuentas' or id=$1`, [mudada]);
  await db.query(`delete from produccion.profiles where email like 'cuentas0%'`);
  await db.query(`delete from produccion.clients where id=$1`, [QS]);
}

// ── 0132: avisos del cliente por paquete completo (F5) ──
console.log("\n▶ 0132 — Mis avisos del cliente: paquete completo");
{
  const DIDI = "00000000-0000-0000-0000-000000000001";
  const forzar = (id, st) => db.exec(`select set_config('produccion.lead_override','on',false);
    update produccion.ideas set status='${st}' where id='${id}';
    select set_config('produccion.lead_override','',false)`);
  const cliente = async (n, modo) => {
    const id = `00000000-0000-0000-0000-0000000d00${n}`;
    await db.query(`insert into produccion.profiles (id, email, full_name, role, client_id) values ($1,$2,$3,'client',$4)`,
      [id, `cliente${n}@didi.mx`, `Cliente ${n}`, DIDI]);
    // Al crear un perfil la base ya le siembra sus preferencias: se reescriben (o se quitan).
    await db.query(`delete from produccion.notification_prefs where profile_id=$1 and event_type in ('ready_for_review','paquete_para_revisar')`, [id]);
    if (modo) await db.query(`insert into produccion.notification_prefs (profile_id, event_type, email, slack) values ($1,'ready_for_review',$2,$2),($1,'paquete_para_revisar',$3,false)`,
      [id, modo === "pieza", modo === "paquete"]);
    return id;
  };
  const porPaquete = await cliente("01", "paquete");
  const porPieza = await cliente("02", "pieza");
  const sinFilas = await cliente("03", null);
  const B = await scalar(`insert into produccion.briefs (client_id, code, title, track, brief_date) values ($1,'T0132','T0132','normal','2026-12-21') returning id`, [DIDI]);
  const F = await scalar(`insert into produccion.idea_families (brief_id, letter) values ($1,'Z') returning id`, [B]);
  const P = await scalar(`insert into produccion.paquetes (client_id, brief_date, nombre) values ($1,'2026-12-21','LT 0132') returning id`, [DIDI]);
  const idea = (n, paq = P) => scalar(`insert into produccion.ideas (family_id, brief_id, variant_number, track, naming_kind, paquete_id)
    values ($1,$2,$3,'normal','normal',$4) returning id`, [F, B, n, paq]);
  const [i1, i2, i3] = [await idea(1), await idea(2), await idea(3)];
  const avisos = (perfil) => q(`select id, entity_type, entity_id, title, body, url from produccion.notifications
    where type='paquete_para_revisar' and recipient_id=$1 order by created_at`, [perfil]);

  await forzar(i1, "published");
  await forzar(i2, "published");
  eq("faltando una pieza, nadie recibe el paquete", (await avisos(porPaquete)).length, 0);
  await forzar(i3, "published");
  const a1 = await avisos(porPaquete);
  eq("la última pieza del paquete avisa UNA vez a quien eligió paquete", a1.length, 1);
  eq("…con el paquete en el título", a1[0]?.title, "Paquete completo para tu revisión: LT 0132");
  eq("…cuántas son", a1[0]?.body, "Brief 21/12. Las 3 piezas ya están en tu portal.");
  eq("…la liga abre su portal", a1[0]?.url, `/${await scalar(`select slug from produccion.clients where id=$1`, [DIDI])}/portal`);
  eq("…de la entidad paquete", `${a1[0]?.entity_type}:${a1[0]?.entity_id}`, `paquete:${P}`);
  eq("…por la campana, el correo y Slack", (await q(`select channel::text || ':' || status as c from produccion.notification_deliveries where notification_id=$1 order by 1`, [a1[0]?.id])).map((r) => r.c).join(" "),
    "email:pending in_app:sent slack:pending");
  eq("quien eligió cada pieza no recibe el del paquete", (await avisos(porPieza)).length, 0);
  eq("quien nunca eligió nada tampoco", (await avisos(sinFilas)).length, 0);

  // El cliente aprueba una y pide cambios en otra; regresa: paquete completo otra vez.
  await forzar(i1, "delivered");
  await forzar(i2, "in_corrections");
  eq("con una en cambios no avisa", (await avisos(porPaquete)).length, 1);
  await forzar(i2, "published");
  const a2 = await avisos(porPaquete);
  eq("cuando todas vuelven a estar con él avisa otra vez", a2.length, 2);
  eq("…y dice cuántas esperan y cuántas aprobó", a2[1]?.body, "Brief 21/12. 2 de las 3 piezas esperan tu revisión; la otra ya la aprobaste.");

  // Varias enviadas en la misma operación: un solo aviso.
  await forzar(i2, "in_corrections");
  await forzar(i3, "in_corrections");
  await db.exec(`select set_config('produccion.lead_override','on',false);
    update produccion.ideas set status='published' where id in ('${i2}','${i3}');
    select set_config('produccion.lead_override','',false)`);
  eq("dos enviadas de un golpe: un solo aviso", (await avisos(porPaquete)).length, 3);

  // Todas aprobadas: no hay nada por revisar.
  await forzar(i2, "delivered");
  await forzar(i3, "delivered");
  eq("aprobar todo no avisa", (await avisos(porPaquete)).length, 3);

  // Una pieza en la papelera no cuenta como pendiente.
  const i4 = await idea(4), i5 = await idea(5);
  await db.query(`update produccion.ideas set deleted_at=now() where id=$1`, [i5]);
  await forzar(i4, "published");
  eq("una en la papelera no frena el paquete", (await avisos(porPaquete)).length, 4);

  // La única que faltaba se va a la Papelera: el paquete queda completo.
  const i6 = await idea(7), i7 = await idea(8);
  await forzar(i6, "published");
  eq("con una pendiente no avisa", (await avisos(porPaquete)).length, 4);
  await db.query(`update produccion.ideas set deleted_at=now() where id=$1`, [i7]);
  eq("borrar la única que faltaba avisa", (await avisos(porPaquete)).length, 5);
  await db.query(`update produccion.ideas set deleted_at=now() where id=$1`, [i6]);
  eq("borrar una que ya tenía no avisa", (await avisos(porPaquete)).length, 5);

  // Con el correo apagado y Slack sin elegir paquete, no hay a dónde avisar.
  await db.query(`update produccion.profiles set notify_email=false where id=$1`, [porPaquete]);
  const i8 = await idea(9);
  await forzar(i8, "published");
  eq("canal apagado: no recibe el del paquete", (await avisos(porPaquete)).length, 5);
  await db.query(`update produccion.profiles set notify_email=true where id=$1`, [porPaquete]);
  await db.query(`update produccion.ideas set deleted_at=now() where id=$1`, [i8]);

  // Un paquete de otra empresa (dato roto): nada.
  const OTRA = await scalar(`insert into produccion.clients (name, slug) values ('Otra 0132','otra-0132') returning id`);
  const PO = await scalar(`insert into produccion.paquetes (client_id, brief_date, nombre) values ($1,'2026-12-21','AJENO 0132') returning id`, [OTRA]);
  const rota = await idea(10, PO);
  await forzar(rota, "published");
  eq("un paquete de otra empresa no avisa", (await avisos(porPaquete)).length, 5);

  // Sin paquete: la pieza es su propio paquete.
  const suelta = await idea(6, null);
  await forzar(suelta, "published");
  const a5 = await avisos(porPaquete);
  eq("una pieza sin paquete avisa sola", `${a5.length}:${a5[5]?.entity_type}:${a5[5]?.entity_id}`, `6:idea:${suelta}`);

  // Un cliente desactivado o de otra empresa no recibe.
  await db.query(`update produccion.profiles set active=false where id=$1`, [porPaquete]);
  await forzar(suelta, "in_corrections");
  await forzar(suelta, "published");
  eq("desactivado no recibe", (await avisos(porPaquete)).length, 6);
  eq("ningún aviso falló en silencio", Number(await scalar(
    `select count(*) from produccion.activity_log where verb='notify_failed' and payload->>'aviso'='paquete_para_revisar'`)), 0);
  eq("anon no puede llamar la función", await scalar(`select has_function_privilege('anon', 'produccion.avisar_cliente_paquete()', 'execute')`), false);

  const nueva = await cliente("04", null);
  await db.query(`delete from produccion.profiles where id=$1`, [nueva]);
  await db.query(`insert into produccion.profiles (id, email, full_name, role, client_id) values ($1,'cliente04@didi.mx','Nueva','client',$2)`, [nueva, DIDI]);
  eq("una persona del cliente nueva nace con cada pieza en correo y Slack", JSON.stringify(await q(
    `select event_type, email, slack from produccion.notification_prefs where profile_id=$1`, [nueva])),
    JSON.stringify([{ event_type: "ready_for_review", email: true, slack: true }]));
  // La copia de datos: el Slack del cliente sigue a su correo.
  eq("la migración dejó slack = email en las preferencias de clientes", Number(await scalar(
    `select count(*) from produccion.notification_prefs np join produccion.profiles p on p.id=np.profile_id
      where p.role='client' and np.event_type in ('ready_for_review','change_reply_client') and np.slack is distinct from np.email
        and p.id not in ($1,$2,$3)`, [porPaquete, porPieza, sinFilas])), 0);

  await db.query(`delete from produccion.ideas where brief_id=$1`, [B]);
  await db.query(`delete from produccion.paquetes where id = any($1::uuid[])`, [[P, PO]]);
  await db.query(`delete from produccion.idea_families where id=$1`, [F]);
  await db.query(`delete from produccion.clients where id=$1`, [OTRA]);
  await db.query(`delete from produccion.briefs where id=$1`, [B]);
  await db.query(`delete from produccion.profiles where email like 'cliente0%@didi.mx'`);
}

console.log(`\n${fail === 0 ? "✅" : "❌"} ${pass} pass, ${fail} fail\n`);
process.exit(fail === 0 ? 0 : 1);
