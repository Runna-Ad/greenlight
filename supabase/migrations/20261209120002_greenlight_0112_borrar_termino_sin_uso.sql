-- 0112 · Clientes a medida: borrar un elemento de una lista que NUNCA se usó.
--
-- Pedro (2026-12-09): «what if i want to delete something like a tipo de asset that i got
-- wrong». Lo usado se sigue desactivando (las tareas guardan su texto o su código); lo que
-- ninguna tarea ni archivo del cliente tiene se puede borrar de verdad.
--
-- Dónde guardan las tareas cada lista (revisado en la base en vivo 2026-12-09):
--   ideas:  tipo_code y tipo_asset (TEXTO, «RP Video»), formato_code, genero_code (código),
--           plataformas[] (código), tamanos[] y duracion[] (TEXTO, «9:16», «15-30s»).
--   assets: tamano_code, plataforma_code, duracion_code, genero_code, formato_code (código).
-- Ideas y assets llegan al cliente por su brief (briefs.client_id); se cuentan también los
-- de briefs en la Papelera. DiDi (Real/Normal) nunca borra: su Google Sheet lee los textos.

create or replace function produccion._termino_en_uso(t produccion.vocab_terms)
returns boolean language sql stable set search_path = '' as $$
  select
    exists (select 1 from produccion.divisiones d where d.client_id = t.client_id and d.legacy_track is not null)
    or case t.set
      when 'tipo' then exists (
        select 1 from produccion.ideas i join produccion.briefs b on b.id = i.brief_id
         where b.client_id = t.client_id
           and (i.tipo_code in (t.label_es, t.code) or i.tipo_asset in (t.label_es, t.code)))
      when 'formato' then exists (
        select 1 from produccion.ideas i join produccion.briefs b on b.id = i.brief_id
         where b.client_id = t.client_id and i.formato_code = t.code)
        or exists (
        select 1 from produccion.assets a join produccion.briefs b on b.id = a.brief_id
         where b.client_id = t.client_id and a.formato_code = t.code)
      when 'genero' then exists (
        select 1 from produccion.ideas i join produccion.briefs b on b.id = i.brief_id
         where b.client_id = t.client_id and i.genero_code = t.code)
        or exists (
        select 1 from produccion.assets a join produccion.briefs b on b.id = a.brief_id
         where b.client_id = t.client_id and a.genero_code = t.code)
      when 'plataforma' then exists (
        select 1 from produccion.ideas i join produccion.briefs b on b.id = i.brief_id
         where b.client_id = t.client_id and t.code = any (i.plataformas))
        or exists (
        select 1 from produccion.assets a join produccion.briefs b on b.id = a.brief_id
         where b.client_id = t.client_id and a.plataforma_code = t.code)
      when 'tamano' then exists (
        select 1 from produccion.ideas i join produccion.briefs b on b.id = i.brief_id
         where b.client_id = t.client_id and t.label_es = any (i.tamanos))
        or exists (
        select 1 from produccion.assets a join produccion.briefs b on b.id = a.brief_id
         where b.client_id = t.client_id and a.tamano_code = t.code)
      when 'duracion' then exists (
        select 1 from produccion.ideas i join produccion.briefs b on b.id = i.brief_id
         where b.client_id = t.client_id and t.label_es = any (i.duracion))
        or exists (
        select 1 from produccion.assets a join produccion.briefs b on b.id = a.brief_id
         where b.client_id = t.client_id and a.duracion_code = t.code)
      -- Otra lista (origen_idea, red): nunca se borra desde aquí.
      else true
    end;
$$;

-- Los términos del cliente que ya usa alguna tarea o archivo (la página no les pone el bote).
create or replace function produccion.terminos_en_uso(p_client uuid)
returns setof uuid language sql stable security invoker set search_path = '' as $$
  select t.id from produccion.vocab_terms t
   where t.client_id = p_client and produccion._termino_en_uso(t);
$$;

-- Borra UN término sin uso, en la misma transacción en que lo revisa. Si es un tamaño,
-- también sale de las tablas tamaño↔plataforma del cliente; si es una plataforma, de
-- «plataformas con regla».
create or replace function produccion.rpc_borrar_termino(p_client uuid, p_id uuid)
returns void language plpgsql security invoker set search_path = '' as $$
declare
  t produccion.vocab_terms;
begin
  select * into t from produccion.vocab_terms where id = p_id and client_id = p_client for update;
  if not found then
    raise exception 'rpc_borrar_termino: no es de este cliente' using errcode = '22023';
  end if;
  if produccion._termino_en_uso(t) then
    raise exception 'rpc_borrar_termino: ya lo usa una tarea' using errcode = '23503';
  end if;
  delete from produccion.vocab_terms where id = t.id;
  if t.set = 'tamano' then
    update produccion.cliente_tamanos
       set tabla = jsonb_build_object(
         'video',  coalesce(tabla->'video',  '{}'::jsonb) - t.label_es,
         'static', coalesce(tabla->'static', '{}'::jsonb) - t.label_es)
     where client_id = p_client;
  elsif t.set = 'plataforma' then
    update produccion.cliente_ajustes
       set plataformas_con_regla = array_remove(plataformas_con_regla, t.code)
     where client_id = p_client;
  end if;
end $$;

revoke execute on function produccion._termino_en_uso(produccion.vocab_terms) from public, anon, authenticated;
revoke execute on function produccion.terminos_en_uso(uuid) from public, anon, authenticated;
revoke execute on function produccion.rpc_borrar_termino(uuid, uuid) from public, anon, authenticated;
grant execute on function produccion._termino_en_uso(produccion.vocab_terms) to service_role;
grant execute on function produccion.terminos_en_uso(uuid) to service_role;
grant execute on function produccion.rpc_borrar_termino(uuid, uuid) to service_role;
