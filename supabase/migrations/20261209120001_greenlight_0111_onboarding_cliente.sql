-- 0111 · Clientes a medida, fase 3: los ajustes de cada cliente se editan en Admin › Clientes.
--
-- Qué cambia:
--   1. Cada Tipo de Asset dice si es video o imagen (`meta.media` = 'video' | 'static').
--      Decide la tabla tamaño↔plataforma. DiDi se llena igual que namingKindForTipo
--      (filename.ts): Images y Copies → static; los demás → video.
--   2. Lo que guardan las tareas no se mueve: el slug de una división (va en el código
--      del brief) y el set/código de un término (van en ideas/assets) nunca cambian.
--      client_id y division_id de un término sólo pueden pasar de vacío a un valor
--      (así siguen sirviendo los rellenos de 0109); legacy_track nunca cambia. Una división con legacy_track (Real y
--      Normal de DiDi) no se desactiva ni cambia «entra a Producción»: el código todavía
--      lee `track` hasta la fase 5.
--   3. rpc_ordenar_vocab / rpc_ordenar_divisiones: guardan un orden nuevo (1..N) en una
--      sola transacción; piden la lista COMPLETA y rechazan ids de otro cliente o lista.
--   4. rpc_guardar_tabla: la tabla tamaño↔plataforma (base o de una marca) y las plataformas
--      con regla, juntas en una sola transacción.
--   Las RPC son `security invoker` y sólo las corre service_role (que ya ve todo).
--
-- Nada se borra. Lo de DiDi sólo llena lo vacío.

-- ── 1. Video o imagen por Tipo de Asset ───────────────────────────────────────
-- Función aparte (y no un DO) para que test-db la corra después de sembrar a DiDi
-- (igual que 0109 y 0110). Se puede correr dos veces.
create or replace function produccion._rellenar_didi_0111()
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_client uuid;
begin
  -- DiDi = el cliente con divisiones legacy_track. Si fueran dos, truena (más de una fila).
  v_client := (select distinct d.client_id from produccion.divisiones d where d.legacy_track is not null);
  if v_client is null then
    return;
  end if;

  update produccion.vocab_terms
     set meta = meta || jsonb_build_object(
       'media', case when label_es in ('Images', 'Copies') then 'static' else 'video' end)
   where client_id = v_client and set = 'tipo' and not (meta ? 'media');
end $$;

revoke execute on function produccion._rellenar_didi_0111() from public, anon, authenticated, service_role;
select produccion._rellenar_didi_0111();

-- ── 2. Llaves que no se mueven ────────────────────────────────────────────────
create or replace function produccion._divisiones_llave_fija()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.slug is distinct from old.slug then
    raise exception 'divisiones: el slug no cambia (va en el código de sus briefs)'
      using errcode = '23514';
  end if;
  if new.client_id is distinct from old.client_id then
    raise exception 'divisiones: una división no cambia de cliente' using errcode = '23514';
  end if;
  -- legacy_track sólo nace con la división (0109 la crea con INSERT): un UPDATE no se lo
  -- da a otro cliente (si dos clientes lo tuvieran, el puente de DiDi tronaría).
  if new.legacy_track is distinct from old.legacy_track then
    raise exception 'divisiones: Real/Normal de DiDi no cambian' using errcode = '23514';
  end if;
  if old.legacy_track is not null
     and (new.activa is distinct from old.activa or new.entra_produccion is distinct from old.entra_produccion) then
    raise exception 'divisiones: Real/Normal de DiDi no se desactivan ni cambian Producción hasta la fase 5'
      using errcode = '23514';
  end if;
  return new;
end $$;
create trigger divisiones_llave_fija before update on produccion.divisiones
  for each row execute function produccion._divisiones_llave_fija();

create or replace function produccion._vocab_llave_fija()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.set is distinct from old.set or new.code is distinct from old.code then
    raise exception 'vocab_terms: la lista y el código no cambian (las tareas guardan el código)'
      using errcode = '23514';
  end if;
  if old.client_id is not null and new.client_id is distinct from old.client_id then
    raise exception 'vocab_terms: un término no cambia de cliente' using errcode = '23514';
  end if;
  if old.division_id is not null and new.division_id is distinct from old.division_id then
    raise exception 'vocab_terms: un término no cambia de división' using errcode = '23514';
  end if;
  return new;
end $$;
create trigger vocab_terms_llave_fija before update on produccion.vocab_terms
  for each row execute function produccion._vocab_llave_fija();

-- Funciones de trigger: nadie las llama directo.
revoke execute on function produccion._divisiones_llave_fija() from public, anon, authenticated;
revoke execute on function produccion._vocab_llave_fija() from public, anon, authenticated;

-- ── 3. Ordenar ─────────────────────────────────────────────────────────────────
-- Recibe la lista ENTERA en su orden nuevo: todos los términos de esa lista del cliente
-- (activos y no), sin repetir. Si falta, sobra o es ajeno alguno, no se guarda nada.
create or replace function produccion.rpc_ordenar_vocab(
  p_client uuid, p_set produccion.vocab_set, p_ids uuid[]
) returns void language plpgsql security invoker set search_path = '' as $$
declare
  v_dados int := coalesce(array_length(p_ids, 1), 0);
begin
  if v_dados = 0 or (select count(distinct x) from unnest(p_ids) x) <> v_dados then
    raise exception 'rpc_ordenar_vocab: lista vacía o con repetidos' using errcode = '22023';
  end if;
  if (select count(*) from produccion.vocab_terms where id = any(p_ids) and client_id = p_client and set = p_set) <> v_dados
     or (select count(*) from produccion.vocab_terms where client_id = p_client and set = p_set) <> v_dados then
    raise exception 'rpc_ordenar_vocab: la lista no es la completa de ese cliente' using errcode = '22023';
  end if;
  update produccion.vocab_terms v
     set sort_order = o.pos
    from unnest(p_ids) with ordinality as o(id, pos)
   where v.id = o.id;
end $$;

create or replace function produccion.rpc_ordenar_divisiones(p_client uuid, p_ids uuid[])
returns void language plpgsql security invoker set search_path = '' as $$
declare
  v_dados int := coalesce(array_length(p_ids, 1), 0);
begin
  if v_dados = 0 or (select count(distinct x) from unnest(p_ids) x) <> v_dados then
    raise exception 'rpc_ordenar_divisiones: lista vacía o con repetidos' using errcode = '22023';
  end if;
  if (select count(*) from produccion.divisiones where id = any(p_ids) and client_id = p_client) <> v_dados
     or (select count(*) from produccion.divisiones where client_id = p_client) <> v_dados then
    raise exception 'rpc_ordenar_divisiones: la lista no es la completa de ese cliente' using errcode = '22023';
  end if;
  update produccion.divisiones d
     set orden = o.pos
    from unnest(p_ids) with ordinality as o(id, pos)
   where d.id = o.id;
end $$;

-- ── 4. Tabla tamaño ↔ plataforma ──────────────────────────────────────────────
-- La tabla (ya limpia por el servidor) y las plataformas con regla del cliente, juntas.
create or replace function produccion.rpc_guardar_tabla(
  p_client uuid, p_marca uuid, p_tabla jsonb, p_regla text[]
) returns void language plpgsql security invoker set search_path = '' as $$
begin
  if p_marca is not null
     and not exists (select 1 from produccion.marcas m where m.id = p_marca and m.client_id = p_client) then
    raise exception 'rpc_guardar_tabla: la marca no es de ese cliente' using errcode = '22023';
  end if;
  insert into produccion.cliente_tamanos (client_id, marca_id, tabla)
  values (p_client, p_marca, p_tabla)
  on conflict (client_id, coalesce(marca_id, '00000000-0000-0000-0000-000000000000'::uuid))
  do update set tabla = excluded.tabla;
  update produccion.cliente_ajustes set plataformas_con_regla = coalesce(p_regla, '{}') where client_id = p_client;
  if not found then
    raise exception 'rpc_guardar_tabla: el cliente no tiene ajustes' using errcode = '22023';
  end if;
end $$;

revoke execute on function produccion.rpc_ordenar_vocab(uuid, produccion.vocab_set, uuid[]) from public, anon, authenticated;
revoke execute on function produccion.rpc_ordenar_divisiones(uuid, uuid[]) from public, anon, authenticated;
revoke execute on function produccion.rpc_guardar_tabla(uuid, uuid, jsonb, text[]) from public, anon, authenticated;
grant execute on function produccion.rpc_ordenar_vocab(uuid, produccion.vocab_set, uuid[]) to service_role;
grant execute on function produccion.rpc_ordenar_divisiones(uuid, uuid[]) to service_role;
grant execute on function produccion.rpc_guardar_tabla(uuid, uuid, jsonb, text[]) to service_role;
