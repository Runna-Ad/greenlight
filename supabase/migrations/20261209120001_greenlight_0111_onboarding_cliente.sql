-- 0111 · Clientes a medida, fase 3: los ajustes de cada cliente se editan en Admin › Clientes.
--
-- Qué cambia:
--   1. Cada Tipo de Asset dice si es video o imagen (`meta.media` = 'video' | 'static').
--      Decide la tabla tamaño↔plataforma. DiDi se llena igual que namingKindForTipo
--      (filename.ts): Images y Copies → static; los demás → video.
--   2. Lo que guardan las tareas no se mueve: el slug de una división (va en el código
--      del brief) y el set/código de un término (van en ideas/assets) nunca cambian.
--      client_id, division_id y legacy_track sólo pueden pasar de vacío a un valor
--      (así siguen sirviendo los rellenos de 0109). Una división con legacy_track (Real y
--      Normal de DiDi) no se desactiva ni cambia «entra a Producción»: el código todavía
--      lee `track` hasta la fase 5.
--   3. rpc_ordenar_vocab / rpc_ordenar_divisiones: guardan un orden nuevo (1..N) en una
--      sola transacción; rechazan ids de otro cliente o de otra lista.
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
  if old.legacy_track is not null and new.legacy_track is distinct from old.legacy_track then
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
-- Recibe la lista ENTERA en su orden nuevo. Todos los ids deben ser de ese cliente (y
-- esa lista); si falta o sobra alguno, no se guarda nada.
create or replace function produccion.rpc_ordenar_vocab(
  p_client uuid, p_set produccion.vocab_set, p_ids uuid[]
) returns void language plpgsql security definer set search_path = '' as $$
declare
  v_suyos int;
  v_dados int := coalesce(array_length(p_ids, 1), 0);
begin
  if v_dados = 0 or (select count(distinct x) from unnest(p_ids) x) <> v_dados then
    raise exception 'rpc_ordenar_vocab: lista vacía o con repetidos' using errcode = '22023';
  end if;
  select count(*) into v_suyos from produccion.vocab_terms
   where id = any(p_ids) and client_id = p_client and set = p_set;
  if v_suyos <> v_dados then
    raise exception 'rpc_ordenar_vocab: hay términos de otro cliente o de otra lista' using errcode = '22023';
  end if;
  update produccion.vocab_terms v
     set sort_order = o.pos
    from unnest(p_ids) with ordinality as o(id, pos)
   where v.id = o.id;
end $$;

create or replace function produccion.rpc_ordenar_divisiones(p_client uuid, p_ids uuid[])
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_suyos int;
  v_dados int := coalesce(array_length(p_ids, 1), 0);
begin
  if v_dados = 0 or (select count(distinct x) from unnest(p_ids) x) <> v_dados then
    raise exception 'rpc_ordenar_divisiones: lista vacía o con repetidos' using errcode = '22023';
  end if;
  select count(*) into v_suyos from produccion.divisiones where id = any(p_ids) and client_id = p_client;
  if v_suyos <> v_dados then
    raise exception 'rpc_ordenar_divisiones: hay divisiones de otro cliente' using errcode = '22023';
  end if;
  update produccion.divisiones d
     set orden = o.pos
    from unnest(p_ids) with ordinality as o(id, pos)
   where d.id = o.id;
end $$;

revoke execute on function produccion.rpc_ordenar_vocab(uuid, produccion.vocab_set, uuid[]) from public, anon, authenticated;
revoke execute on function produccion.rpc_ordenar_divisiones(uuid, uuid[]) from public, anon, authenticated;
grant execute on function produccion.rpc_ordenar_vocab(uuid, produccion.vocab_set, uuid[]) to service_role;
grant execute on function produccion.rpc_ordenar_divisiones(uuid, uuid[]) to service_role;
