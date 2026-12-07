-- ══════════════════════════════════════════════════════════════════════════════
-- 0109 — Clientes a medida, fase 1: cimientos (NADA de la app los lee todavía)
-- ══════════════════════════════════════════════════════════════════════════════
-- Pedro, 2026-12-07: "not all clients are the same". Cada cliente define sus propias
-- divisiones (0, 1 o más; Real/Normal es sólo de DiDi), su equipo, sus listas del brief,
-- su tabla tamaño↔plataforma y su fórmula de nombre de archivo. Plan completo en
-- tasks/todo.md («Clientes a medida»).
--
-- Esta migración SÓLO agrega y rellena; no cambia nada de lo que DiDi ve:
--   · divisiones         — las divisiones de cada cliente (DiDi: Real y Normal).
--   · cliente_ajustes    — prefijo del brief, zona horaria, fórmula de nombre, hoja sí/no.
--   · cliente_equipo     — quién trabaja en qué cliente/división y si es lead ahí.
--   · cliente_tamanos    — tabla tamaño↔plataforma por cliente y marca (antes en brand.ts).
--   · vocab_terms        + client_id, division_id (las listas del brief por cliente).
--   · briefs, ideas, assets, staged_rows + division_id.
-- Las columnas `track` se quedan: mientras el código las lea, unos triggers mantienen
-- division_id y cliente_equipo al día desde ellas (doble escritura hasta la fase 9).
-- `size_platform_validity` NO se toca: sólo la lee rpc_generate_assets (0002), que la app
-- ya no llama; las reglas reales vivían en src/lib/brand.ts y pasan a cliente_tamanos.
--
-- OJO hasta la fase 2: los lectores de vocab_terms (briefs/nuevo/actions.ts, import-lote.ts)
-- todavía NO filtran por cliente; no se crean listas de otro cliente antes de esa fase.

-- ── 1. Divisiones ─────────────────────────────────────────────────────────────
create table produccion.divisiones (
  id               uuid primary key default gen_random_uuid(),
  client_id        uuid not null references produccion.clients(id) on delete cascade,
  nombre           text not null check (length(btrim(nombre)) between 1 and 40),
  slug             text not null check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  orden            int  not null default 0,
  activa           boolean not null default true,   -- una división se esconde, nunca se borra
  -- ¿Sus ideas en video pasan al tablero de Producción? (DiDi: sólo Real.)
  entra_produccion boolean not null default false,
  -- Puente con el enum viejo mientras el código lea `track`. Sólo DiDi lo llena.
  legacy_track     produccion.track,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  unique (client_id, slug),
  unique (client_id, legacy_track),
  unique (id, client_id)                            -- para FKs compuestas (división del MISMO cliente)
);
create trigger divisiones_updated_at before update on produccion.divisiones
  for each row execute function produccion.set_updated_at();

-- ── 2. Ajustes por cliente ────────────────────────────────────────────────────
create table produccion.cliente_ajustes (
  client_id             uuid primary key references produccion.clients(id) on delete cascade,
  -- Primera parte del código del brief (DiDi: «DIDI-NOV-REAL»). Null = aún sin onboarding.
  prefijo_brief         text check (prefijo_brief ~ '^[A-Z0-9]{2,8}$'),
  zona_horaria          text not null default 'America/Mexico_City',
  -- Piezas del nombre de archivo, en orden. La semántica de cada pieza la fija la fase 4;
  -- null = la fórmula de hoy (la de DiDi).
  formula_nombre        jsonb check (formula_nombre is null or jsonb_typeof(formula_nombre) = 'array'),
  -- Plataformas a las que aplica la tabla tamaño↔plataforma; las demás quedan abiertas
  -- (DiDi: GG/FB/TT; EC o una tecleada no tienen regla — intake-crear.ts:isAllowed).
  plataformas_con_regla text[] not null default '{}',
  usa_hoja              boolean not null default false, -- ¿briefs también por Google Sheet?
  onboarding_completo   boolean not null default false,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now()
);
create trigger cliente_ajustes_updated_at before update on produccion.cliente_ajustes
  for each row execute function produccion.set_updated_at();

-- Cada cliente nuevo nace con su fila de ajustes (vacía: el onboarding la llena).
create or replace function produccion._cliente_ajustes_al_crear()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into produccion.cliente_ajustes (client_id) values (new.id)
  on conflict (client_id) do nothing;
  return new;
end $$;
create trigger clients_crea_ajustes after insert on produccion.clients
  for each row execute function produccion._cliente_ajustes_al_crear();

-- ── 3. Equipo por cliente (y división) ────────────────────────────────────────
-- division_id null = todo el cliente. Una persona puede estar en varios clientes y ser
-- lead de una división y no de otra (Pedro, 2026-12-07). Admin/Master no van aquí: ven todo.
create table produccion.cliente_equipo (
  id          uuid primary key default gen_random_uuid(),
  client_id   uuid not null references produccion.clients(id) on delete cascade,
  member_id   uuid not null references produccion.track_members(id) on delete cascade,
  division_id uuid,
  es_lead     boolean not null default false,
  created_at  timestamptz not null default now(),
  foreign key (division_id, client_id) references produccion.divisiones(id, client_id) on delete cascade
);
create unique index cliente_equipo_unico on produccion.cliente_equipo
  (client_id, member_id, coalesce(division_id, '00000000-0000-0000-0000-000000000000'::uuid));
create index cliente_equipo_member   on produccion.cliente_equipo (member_id);
create index cliente_equipo_division on produccion.cliente_equipo (division_id, client_id);

-- ── 4. Tabla tamaño ↔ plataforma por cliente y marca ──────────────────────────
-- Misma forma que brand.ts (TablaTamanos): {"video": {"9:16": ["FB","TT"]}, "static": {...}}.
-- Un tamaño con lista vacía no lleva ninguna plataforma con regla; un tamaño ausente queda
-- abierto. marca_id null = la tabla para tareas sin marca. La marca es del MISMO cliente.
alter table produccion.marcas add constraint marcas_id_client_key unique (id, client_id);
create table produccion.cliente_tamanos (
  id         uuid primary key default gen_random_uuid(),
  client_id  uuid not null references produccion.clients(id) on delete cascade,
  marca_id   uuid,
  tabla      jsonb not null default '{"video": {}, "static": {}}'
             check (jsonb_typeof(tabla) = 'object'),
  updated_at timestamptz not null default now(),
  foreign key (marca_id, client_id) references produccion.marcas(id, client_id) on delete cascade
);
create unique index cliente_tamanos_unico on produccion.cliente_tamanos
  (client_id, coalesce(marca_id, '00000000-0000-0000-0000-000000000000'::uuid));
create trigger cliente_tamanos_updated_at before update on produccion.cliente_tamanos
  for each row execute function produccion.set_updated_at();

-- ── 5. Listas del brief por cliente (vocab_terms) ─────────────────────────────
-- client_id null = fila heredada sin dueño (sólo en bases de prueba); division_id null = vale
-- para todas las divisiones del cliente. La llave vieja (set, code, track) impediría que dos
-- clientes tengan «TT»; la nueva incluye cliente y división (y track, mientras exista).
alter table produccion.vocab_terms
  add column client_id   uuid references produccion.clients(id) on delete cascade,
  add column division_id uuid,
  add foreign key (division_id, client_id) references produccion.divisiones(id, client_id) on delete cascade;
alter table produccion.vocab_terms drop constraint vocab_terms_set_code_track_key;
create unique index vocab_terms_cliente_unico on produccion.vocab_terms (
  coalesce(client_id,   '00000000-0000-0000-0000-000000000000'::uuid),
  set, code,
  coalesce(division_id, '00000000-0000-0000-0000-000000000000'::uuid),
  track
);
create index vocab_terms_division on produccion.vocab_terms (division_id);

-- ── 6. division_id en el trabajo ──────────────────────────────────────────────
-- briefs y staged_rows tienen client_id: FK compuesta (la división es de SU cliente).
-- ideas y assets no lo tienen: lo revisa el trigger del paso 7 contra su brief.
alter table produccion.briefs add column division_id uuid;
alter table produccion.briefs
  add foreign key (division_id, client_id) references produccion.divisiones(id, client_id);
alter table produccion.staged_rows add column division_id uuid;
alter table produccion.staged_rows
  add foreign key (division_id, client_id) references produccion.divisiones(id, client_id);
alter table produccion.ideas  add column division_id uuid references produccion.divisiones(id);
alter table produccion.assets add column division_id uuid references produccion.divisiones(id);
create index briefs_division      on produccion.briefs (division_id);
create index staged_rows_division on produccion.staged_rows (division_id);
create index ideas_division       on produccion.ideas (division_id);
create index assets_division      on produccion.assets (division_id);

-- ── 7. Puente: track → division_id, y la división siempre del cliente correcto ───
-- Hasta que el código escriba division_id (fase 2) y deje de leer track (fase 9).
--   · INSERT sin division_id: se deduce del track (si el cliente tiene esa división).
--     Un division_id escrito a propósito se respeta.
--   · UPDATE que cambia track, o mueve la fila a otro brief/cliente: se vuelve a deducir;
--     si el nuevo cliente no tiene esa división, se limpia (nunca se queda una ajena).
--   · Siempre: si hay division_id, tiene que ser del cliente de la fila; si no, error.
create or replace function produccion._division_desde_track()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_new     jsonb := to_jsonb(new);
  v_old     jsonb := case when tg_op = 'UPDATE' then to_jsonb(old) end;
  v_padre   text  := case when tg_table_name in ('briefs', 'staged_rows') then 'client_id' else 'brief_id' end;
  v_client  uuid;
  v_div     uuid;
  v_movida  boolean := tg_op = 'UPDATE' and (v_new->>v_padre) is distinct from (v_old->>v_padre);
  v_deducir boolean;
begin
  if v_padre = 'client_id' then
    v_client := (v_new->>'client_id')::uuid;
  else
    select b.client_id into v_client from produccion.briefs b where b.id = (v_new->>'brief_id')::uuid;
  end if;

  v_deducir := case when tg_op = 'INSERT' then new.division_id is null
                    else v_movida or new.track is distinct from old.track end;
  if v_deducir then
    if new.track is not null and v_client is not null then
      select d.id into v_div from produccion.divisiones d
      where d.client_id = v_client and d.legacy_track = new.track;
    end if;
    if v_div is not null then
      new.division_id := v_div;
    elsif tg_op = 'UPDATE' and (v_movida or new.track is null) then
      new.division_id := null;
    end if;
  end if;

  if new.division_id is not null and not exists (
    select 1 from produccion.divisiones d where d.id = new.division_id and d.client_id = v_client
  ) then
    raise exception 'La división % no es del cliente de esta fila', new.division_id
      using errcode = '23503';
  end if;
  return new;
end $$;

create trigger briefs_division_desde_track
  before insert or update of track, client_id, division_id on produccion.briefs
  for each row execute function produccion._division_desde_track();
create trigger staged_rows_division_desde_track
  before insert or update of track, client_id, division_id on produccion.staged_rows
  for each row execute function produccion._division_desde_track();
create trigger ideas_division_desde_track
  before insert or update of track, brief_id, division_id on produccion.ideas
  for each row execute function produccion._division_desde_track();
create trigger assets_division_desde_track
  before insert or update of track, brief_id, division_id on produccion.assets
  for each row execute function produccion._division_desde_track();

-- ── 8. Puente: track_members → cliente_equipo de DiDi ─────────────────────────
-- Hasta la fase 5 el equipo de DiDi se sigue editando en Admin › Equipo (track/tracks/role).
-- Mismo criterio que roles.ts hoy (puedeSerLead / puedeSerEspecialista, 0059): activo, rol
-- lead o creative, fuera de la rama Producción; sus divisiones = `tracks` si tiene algo, si no
-- su `track`; lead = role 'lead'. Admin/Master son globales y no llevan filas.
-- DiDi = el cliente cuyas divisiones tienen legacy_track (no el slug: un lead puede cambiarlo).
-- PENDIENTE fase 5: este trigger se quita antes de que cliente_equipo mande (un lead puede
-- escribir track_members por PostgREST, 0003 track_members_lead_write).
create or replace function produccion._sincronizar_equipo_didi(p_member uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_client uuid := (select distinct d.client_id from produccion.divisiones d where d.legacy_track is not null);
begin
  if v_client is null then return; end if;
  perform pg_advisory_xact_lock(hashtext('cliente_equipo:' || p_member::text));
  delete from produccion.cliente_equipo where client_id = v_client and member_id = p_member;
  insert into produccion.cliente_equipo (client_id, member_id, division_id, es_lead)
  select distinct v_client, m.id, d.id, (m.role = 'lead')
  from produccion.track_members m
  cross join lateral unnest(coalesce(nullif(m.tracks, '{}'), array[m.track])) as t(track)
  join produccion.divisiones d on d.client_id = v_client and d.legacy_track = t.track
  where m.id = p_member
    and m.active
    and m.role in ('lead', 'creative')
    and m.rama is distinct from 'produccion';
end $$;

create or replace function produccion._equipo_desde_track_members()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform produccion._sincronizar_equipo_didi(new.id);
  return new;
end $$;
create trigger track_members_equipo_didi
  after insert or update of track, tracks, role, active, rama on produccion.track_members
  for each row execute function produccion._equipo_desde_track_members();

-- ── 9. Relleno de DiDi ────────────────────────────────────────────────────────
-- Sólo llena lo vacío (correrla dos veces no pisa ajustes que ya se editaron). Sólo la corre
-- esta migración (y las pruebas, tras sembrar DiDi): nadie más tiene permiso.
-- El relleno de briefs/ideas/assets/staged_rows va con los triggers de usuario APAGADOS:
-- sólo escribe division_id, y así no mueve updated_at, no recalcula nombres de archivo ni
-- dispara el refresco en vivo.
create or replace function produccion._rellenar_cliente_didi()
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_client uuid := coalesce(
    (select distinct d.client_id from produccion.divisiones d where d.legacy_track is not null),
    (select id from produccion.clients where slug = 'didi'));
  v_real   uuid;
  v_normal uuid;
  v_estaticos jsonb := '{"1:1": ["GG"], "9:16": ["FB"], "4:5": ["FB"], "1.91:1": ["GG"]}';
begin
  -- Todos los clientes tienen su fila de ajustes (los que existían antes del trigger).
  insert into produccion.cliente_ajustes (client_id)
  select id from produccion.clients on conflict (client_id) do nothing;

  if v_client is null then return; end if;

  insert into produccion.divisiones (client_id, nombre, slug, orden, entra_produccion, legacy_track) values
    (v_client, 'Real',   'real',   1, true,  'real'),
    (v_client, 'Normal', 'normal', 2, false, 'normal')
  on conflict do nothing;
  select id into v_real   from produccion.divisiones where client_id = v_client and legacy_track = 'real';
  select id into v_normal from produccion.divisiones where client_id = v_client and legacy_track = 'normal';

  -- Ajustes de DiDi = lo que hace el código hoy. Sólo la primera vez.
  update produccion.cliente_ajustes set
    prefijo_brief         = coalesce(prefijo_brief, 'DIDI'),
    formula_nombre        = coalesce(formula_nombre,
      '["naming","tamano","duracion","genero","formato","media","idea","plataforma","version","mes","firma"]'::jsonb),
    plataformas_con_regla = array['GG','FB','TT'],
    usa_hoja              = true,
    onboarding_completo   = true
  where client_id = v_client and not onboarding_completo;

  -- Tabla tamaño↔plataforma de brand.ts (Notion «Formatos por red», 2026-11-12). La primera
  -- escritura gana: desde aquí se edita en el onboarding, no en brand.ts.
  insert into produccion.cliente_tamanos (client_id, marca_id, tabla)
  select v_client, m.id, case m.slug
    when 'prestamos' then jsonb_build_object('video',
      '{"1:1": ["GG"], "9:16": ["FB","TT","GG"], "4:5": ["FB"], "16:9": ["GG"]}'::jsonb, 'static', v_estaticos)
    when 'card' then jsonb_build_object('video',
      '{"1:1": ["FB"], "9:16": ["FB","TT","GG"], "4:5": [], "16:9": ["GG"]}'::jsonb, 'static', v_estaticos)
    end
  from produccion.marcas m
  where m.client_id = v_client and m.slug in ('prestamos', 'card')
  on conflict do nothing;
  insert into produccion.cliente_tamanos (client_id, marca_id, tabla) values
    (v_client, null, jsonb_build_object('video',
      '{"1:1": ["GG","FB"], "9:16": ["FB","TT","GG"], "4:5": ["FB"], "16:9": ["GG"]}'::jsonb, 'static', v_estaticos))
  on conflict do nothing;

  -- Las listas que existen hoy son de DiDi; 'both' = todas sus divisiones. Una sola vez:
  -- después, una fila sin dueño no se le regala a DiDi.
  if not exists (select 1 from produccion.vocab_terms where client_id = v_client) then
    update produccion.vocab_terms set
      client_id   = v_client,
      division_id = case track when 'real' then v_real when 'normal' then v_normal end
    where client_id is null;
  end if;

  -- El trabajo que ya existe (triggers de usuario apagados; ver arriba).
  alter table produccion.briefs      disable trigger user;
  alter table produccion.ideas       disable trigger user;
  alter table produccion.assets      disable trigger user;
  alter table produccion.staged_rows disable trigger user;

  update produccion.briefs set division_id = case track when 'real' then v_real when 'normal' then v_normal end
  where client_id = v_client and division_id is null and track is not null;
  update produccion.ideas i set division_id = case i.track when 'real' then v_real when 'normal' then v_normal end
  from produccion.briefs b
  where b.id = i.brief_id and b.client_id = v_client and i.division_id is null;
  update produccion.assets a set division_id = case a.track when 'real' then v_real when 'normal' then v_normal end
  from produccion.briefs b
  where b.id = a.brief_id and b.client_id = v_client and a.division_id is null;
  update produccion.staged_rows set division_id = case track when 'real' then v_real when 'normal' then v_normal end
  where client_id = v_client and division_id is null and track is not null;

  alter table produccion.briefs      enable trigger user;
  alter table produccion.ideas       enable trigger user;
  alter table produccion.assets      enable trigger user;
  alter table produccion.staged_rows enable trigger user;

  -- Equipo.
  perform produccion._sincronizar_equipo_didi(m.id) from produccion.track_members m;
end $$;

select produccion._rellenar_cliente_didi();

-- ── 10. Acceso: sólo el servidor (service role), como talentos (0103) ─────────
alter table produccion.divisiones      enable row level security;
alter table produccion.cliente_ajustes enable row level security;
alter table produccion.cliente_equipo  enable row level security;
alter table produccion.cliente_tamanos enable row level security;
revoke all on produccion.divisiones, produccion.cliente_ajustes, produccion.cliente_equipo,
              produccion.cliente_tamanos from public, anon, authenticated;
grant select, insert, update, delete on produccion.divisiones, produccion.cliente_ajustes,
              produccion.cliente_equipo, produccion.cliente_tamanos to service_role;

revoke all on function produccion._cliente_ajustes_al_crear(),
                       produccion._division_desde_track(),
                       produccion._sincronizar_equipo_didi(uuid),
                       produccion._equipo_desde_track_members(),
                       produccion._rellenar_cliente_didi()
  from public, anon, authenticated, service_role;
