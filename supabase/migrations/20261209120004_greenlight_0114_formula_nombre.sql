-- 0114 · Fase 4 (clientes a medida): el nombre de archivo sigue la fórmula de CADA cliente.
--
-- Antes: `build_filename` armaba siempre el nombre de DiDi
--   NAMING_TAMAÑO_DURACIÓN_GÉNERO_FORMATO_VIDEO_IDEAA1_PLATAFORMA_V1_MES_RN
-- y la fórmula que se guarda en Admin › Clientes › Ajustes (`cliente_ajustes.formula_nombre`,
-- 0109/0111) no la leía nadie. Pedro (2026-12-09) quitó # Idea y Versión de la de Quiksilver.
--
-- 1. `build_filename_formula(formula, …)`: las MISMAS piezas que `build_filename`, en el orden
--    de la fórmula. Con la fórmula de DiDi da el mismo texto, letra por letra (prueba de
--    contrato en test-db y ensayo en vivo sobre todos los archivos de DiDi).
-- 2. `set_asset_filename` (partiendo de la versión EN VIVO, leída con pg_get_functiondef el
--    2026-12-09: igual a 0003) busca la fórmula del cliente del brief. Sin fórmula guardada
--    (o vacía) usa `build_filename` como siempre. Un nombre manual (`filename_override`) no
--    cambia. Una edición que no toca ninguna pieza del nombre deja el nombre como estaba
--    (revisión 2026-12-09: cambiar la fórmula no renombra archivos ya hechos).
-- `build_filename` se queda tal cual: la usan las pruebas de contrato y es el respaldo.
-- Espejo en TS: src/lib/filename.ts (`buildFilenameFormula`).

create or replace function produccion.build_filename_formula(
  p_formula    text[],
  p_kind       produccion.naming_kind,
  p_base       text,
  p_tamano     text,
  p_duracion   text,
  p_genero     text,
  p_formato    text,
  p_idea       text,
  p_plataforma text,
  p_version    int,
  p_mes        text
) returns text language plpgsql immutable set search_path = '' as $$
declare
  parts text[] := '{}';
  g     text   := produccion.norm_token(p_genero);
  pieza text;
begin
  foreach pieza in array coalesce(p_formula, '{}'::text[]) loop
    parts := array_append(parts, case pieza
      when 'naming'     then produccion.norm_token(p_base)
      when 'tamano'     then produccion.norm_token(p_tamano)
      -- Un estático no dura: sin token de duración (igual que build_filename).
      when 'duracion'   then case when p_kind <> 'static' then produccion.norm_token(p_duracion) else '' end
      -- Género «N/A» (→ NA) o vacío no se escribe.
      when 'genero'     then case when g <> 'NA' then g else '' end
      when 'formato'    then case when p_kind = 'real' then 'REAL' else produccion.norm_token(p_formato) end
      when 'media'      then case when p_kind = 'static' then 'STATIC' else 'VIDEO' end
      when 'idea'       then 'IDEA' || produccion.norm_token(p_idea)
      when 'plataforma' then produccion.norm_token(p_plataforma)
      when 'version'    then 'V' || coalesce(p_version, 1)::text
      when 'mes'        then produccion.norm_token(p_mes)
      when 'firma'      then 'RN'
      else ''  -- pieza desconocida: se ignora (el servidor sólo guarda las conocidas)
    end);
  end loop;
  -- Nunca un token vacío: un campo que falta no deja «A__B».
  return array_to_string(array_remove(parts, ''), '_');
end $$;

create or replace function produccion.set_asset_filename()
returns trigger language plpgsql set search_path = '' as $$
declare
  v_formula text[];
begin
  if new.filename_override is not null and length(trim(new.filename_override)) > 0 then
    if new.filename_override !~ '^[A-Z0-9.\-]+(_[A-Z0-9.\-]+)+$' then
      raise exception 'filename_override "%" no cumple el formato (MAYÚSCULAS_TOKENS)', new.filename_override;
    end if;
    new.filename := new.filename_override;
    return new;
  end if;

  -- Una edición que no toca nada del nombre (estado, fecha, liga…) deja el nombre como
  -- estaba: si el cliente cambia su fórmula, sus archivos ya hechos no se renombran solos.
  -- (Antes se recalculaba siempre; con la misma fórmula da lo mismo, así que DiDi no cambia.)
  if tg_op = 'UPDATE' and old.filename is not null
     and (new.naming_kind, new.naming_base, new.tamano_code, new.duracion_code, new.genero_code,
          new.formato_code, new.idea_code, new.plataforma_code, new.version, new.mes_code,
          new.brief_id, new.filename_override)
         is not distinct from
         (old.naming_kind, old.naming_base, old.tamano_code, old.duracion_code, old.genero_code,
          old.formato_code, old.idea_code, old.plataforma_code, old.version, old.mes_code,
          old.brief_id, old.filename_override) then
    new.filename := old.filename;
    return new;
  end if;

  -- La fórmula del cliente dueño del brief: sólo piezas conocidas, sin repetir, en su orden
  -- (igual que limpiarFormula en TS). Sin fórmula, vacía o sin una pieza válida = la de siempre.
  select array_agg(x.p order by x.o)
    into v_formula
    from (select e.p, min(e.o) as o
            from produccion.briefs b
            join produccion.cliente_ajustes a on a.client_id = b.client_id
            cross join lateral jsonb_array_elements_text(
              case when jsonb_typeof(a.formula_nombre) = 'array' then a.formula_nombre else '[]'::jsonb end
            ) with ordinality as e(p, o)
           where b.id = new.brief_id
             and e.p in ('naming','tamano','duracion','genero','formato','media',
                         'idea','plataforma','version','mes','firma')
           group by e.p) x;

  if coalesce(cardinality(v_formula), 0) = 0 then
    new.filename := produccion.build_filename(
      new.naming_kind, new.naming_base, new.tamano_code, new.duracion_code,
      new.genero_code, new.formato_code, new.idea_code, new.plataforma_code,
      new.version, new.mes_code);
  else
    new.filename := produccion.build_filename_formula(
      v_formula,
      new.naming_kind, new.naming_base, new.tamano_code, new.duracion_code,
      new.genero_code, new.formato_code, new.idea_code, new.plataforma_code,
      new.version, new.mes_code);
  end if;
  return new;
end $$;

-- Regla de la casa (test-db): ninguna rutina de produccion la ejecuta PUBLIC/anon/authenticated.
-- La llama el trigger cuando escribe el servidor (service_role).
revoke execute on function produccion.build_filename_formula(text[], produccion.naming_kind, text, text, text, text, text, text, text, int, text) from public, anon, authenticated;
grant execute on function produccion.build_filename_formula(text[], produccion.naming_kind, text, text, text, text, text, text, text, int, text) to service_role;
