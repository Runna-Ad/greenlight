-- 0120 · RRSS juntado por tamaño + Card video 4:5 → FB (DiDi, 2026-12-14)
--
-- DiDi reportó en CMCOMBOIPHONE (Card, Real video, Facebook + Google, 1:1 16:9 9:16 4:5):
--   · 9:16 salía en DOS archivos (…_FB_… y …_GG_…); DiDi quiere UNO con el código juntado
--     (…_FBGG_…). El código (plataformasDelTamano, intake-crear.ts) ya arma los nuevos así;
--     esto corrige los archivos que ya existen.
--   · 4:5 no salía: la tabla de Card video tenía 4:5 vacío. DiDi lo pone en FB.
--
-- 1. cliente_tamanos de DiDi, marca Card: video 4:5 = ["FB"] (igual que brand.ts).
-- 2. Datos vivos (revisados 2026-12-14, ningún archivo empezado: status todo, sin liga,
--    sin archivo, sin override, sin versiones/comentarios/eventos):
--    a. CMCOMBOIPHONE A5 y B2: el 9:16 FB pasa a FBGG (el trigger rehace el nombre) y el
--       9:16 GG se borra.
--    b. Esos dos + CMIMAGETOVIDEO A3 y B2 (Card video que piden 4:5 con FB): se agrega el
--       4:5 FB, copiado de su 1:1 FB.
--    Cada paso revisa que la fila siga como se vio; si alguien ya la tocó, no hace nada.

-- ── 1. La tabla ──────────────────────────────────────────────────────────────
update produccion.cliente_tamanos t
   set tabla = jsonb_set(t.tabla, '{video,4:5}', '["FB"]'::jsonb, true)
  from produccion.marcas m
 where m.id = t.marca_id
   and m.slug = 'card'
   -- DiDi, igual que 0109 (su id en vivo no es el de la base de pruebas).
   and t.client_id = coalesce(
         (select distinct d.client_id from produccion.divisiones d where d.legacy_track is not null),
         (select id from produccion.clients where slug = 'didi'))
   and coalesce(t.tabla #> '{video,4:5}', '[]'::jsonb) = '[]'::jsonb;

-- ── 2a. 9:16 FB + 9:16 GG → un solo 9:16 FBGG ─────────────────────────────────
with pares as (
  select fb.id as fb_id, gg.id as gg_id
    from produccion.assets fb
    join produccion.assets gg
      on gg.idea_id = fb.idea_id and gg.tamano_code = fb.tamano_code
     and coalesce(gg.duracion_code, '') = coalesce(fb.duracion_code, '')
     and gg.version = fb.version and gg.plataforma_code = 'GG'
    join produccion.ideas i on i.id = fb.idea_id and i.deleted_at is null
   where fb.idea_id in ('5f085c72-ef18-4c13-b0aa-da42a333317f',   -- CMCOMBOIPHONE A5
                        'a13e6a9b-c97b-496f-ba4e-37ad6b739d1c')   -- CMCOMBOIPHONE B2
     and fb.tamano_code = '9:16' and fb.plataforma_code = 'FB'
     and fb.status = 'todo' and gg.status = 'todo'
     and fb.filename_override is null and gg.filename_override is null
     and fb.entrega_link is null and gg.entrega_link is null
     and fb.storage_path is null and gg.storage_path is null
     and not exists (select 1 from produccion.asset_versions v where v.asset_id in (fb.id, gg.id))
     and not exists (select 1 from produccion.comments c where c.asset_id in (fb.id, gg.id))
     and not exists (select 1 from produccion.status_events s where s.asset_id in (fb.id, gg.id))
), borradas as (
  delete from produccion.assets a using pares p where a.id = p.gg_id returning p.fb_id
)
update produccion.assets a
   set plataforma_code = 'FBGG'
  from borradas b
 where a.id = b.fb_id;

-- ── 2b. 4:5 FB que faltaba en Card video ─────────────────────────────────────
insert into produccion.assets (
  idea_id, brief_id, pod_id, wave_id, status, naming_kind, naming_base,
  tamano_code, plataforma_code, duracion_code, genero_code, formato_code,
  idea_code, mes_code, version, due_date, sort_order, track, division_id)
select a.idea_id, a.brief_id, a.pod_id, a.wave_id, 'todo', a.naming_kind, a.naming_base,
       '4:5', 'FB', a.duracion_code, a.genero_code, a.formato_code,
       a.idea_code, a.mes_code, a.version, a.due_date, a.sort_order, a.track, a.division_id
  from produccion.assets a
  join produccion.ideas i on i.id = a.idea_id and i.deleted_at is null
 where a.idea_id in ('5f085c72-ef18-4c13-b0aa-da42a333317f',   -- CMCOMBOIPHONE A5
                     'a13e6a9b-c97b-496f-ba4e-37ad6b739d1c',   -- CMCOMBOIPHONE B2
                     '5d5ba883-5bab-44b8-b5e1-4d8502961003',   -- CMIMAGETOVIDEO A3
                     'e59adb84-b295-4351-b9a0-281696be1ccf')   -- CMIMAGETOVIDEO B2
   and a.tamano_code = '1:1' and a.plataforma_code = 'FB'
   and '4:5' = any (i.tamanos) and 'FB' = any (i.plataformas)
on conflict (idea_id, tamano_code, plataforma_code, coalesce(duracion_code, ''), version) do nothing;
