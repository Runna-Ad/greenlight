-- Greenlight · by Rünna — Cuentas / Project Manager (0130)
--
-- F1 (equipo + Pedro 2026-12-17). Requiere 0129 (el valor 'pm').
--   1. El área «Cuentas» en track_members.rama, atada al rol: pm ⇔ cuentas.
--   2. Qué clientes lleva: filas de cliente_equipo con division_id null. El espejo de DiDi
--      (0109) ya no toca a un PM, y entrar o salir de Cuentas vacía su lista.
--   3. Cambios a nombre del cliente: los RPC del portal aceptan quién los puso.
--   4. Aviso «Paquete completo»: la última tarea de un paquete llega a Listo para enviar.
--
-- Compatible con el código en vivo de antes: los parámetros nuevos tienen valor por omisión y
-- nada de lo que hoy se usa se quita. Regresar la app a la versión anterior no pide deshacer esto
-- (pero ese código lee 'pm' como Especialista: desactiva a los PM primero).
--
-- No toca fan_out_task_notification (en vivo es la de 0076, no la del repo).

-- ── 1. El área ────────────────────────────────────────────────────────────────
alter table produccion.track_members drop constraint track_members_rama_check;
alter table produccion.track_members add constraint track_members_rama_check
  check (rama in ('creativo', 'diseno', 'produccion', 'cuentas'));
-- Un lead o un especialista en Cuentas caería en las puertas de Creativo; un PM fuera de
-- Cuentas, en ninguna. La base no deja guardar ninguno de los dos.
alter table produccion.track_members add constraint track_members_pm_cuentas
  check ((role = 'pm') = (rama = 'cuentas'));

-- ── 2. Los clientes de cada PM ────────────────────────────────────────────────
create or replace function produccion._sincronizar_equipo_didi(p_member uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_client uuid := (select distinct d.client_id from produccion.divisiones d where d.legacy_track is not null);
begin
  if v_client is null then return; end if;
  -- 0130: a un PM sus clientes se los pone un admin a mano; este espejo le borraba DiDi.
  if exists (select 1 from produccion.track_members m where m.id = p_member and m.role = 'pm') then return; end if;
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
  -- En un PM la lista es ACCESO (qué clientes abre); en los demás, equipo. Al cambiar de una
  -- cosa a la otra no se hereda: se empieza de cero.
  if tg_op = 'UPDATE' and (new.role = 'pm') is distinct from (old.role = 'pm') then
    delete from produccion.cliente_equipo where member_id = new.id;
  end if;
  perform produccion._sincronizar_equipo_didi(new.id);
  return new;
end $$;

-- ¿Esta persona es PM activa del cliente de esta tarea? El segundo candado de los RPC de abajo
-- (el primero es la acción del servidor).
create function produccion.cuentas_lleva_idea(p_member uuid, p_idea_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
      from produccion.ideas i
      join produccion.briefs b          on b.id = i.brief_id
      join produccion.cliente_equipo ce on ce.client_id = b.client_id and ce.division_id is null
      join produccion.track_members tm  on tm.id = ce.member_id
     where i.id = p_idea_id and tm.id = p_member and tm.active and tm.role = 'pm');
$$;
revoke all on function produccion.cuentas_lleva_idea(uuid, uuid) from public, anon, authenticated;
grant execute on function produccion.cuentas_lleva_idea(uuid, uuid) to service_role;

-- ── 3. Cambios a nombre del cliente ───────────────────────────────────────────
-- Un parámetro más hace OTRA función, y PostgREST no sabría cuál de las dos llamar: se quita la
-- de antes y se crea la nueva aquí mismo. Sin p_actor_member todo es igual que antes: el cambio
-- lo puso el cliente (o el Master probando el portal) y author_member_id queda null.
drop function produccion.rpc_client_add_change(uuid, text, uuid, text, text, text, text, int, int);
create function produccion.rpc_client_add_change(
  p_idea_id uuid, p_target_tabla text, p_target_fila uuid, p_target_campo text, p_target_label text,
  p_body text, p_target_quote text default null, p_target_start int default null, p_target_end int default null,
  p_actor_member uuid default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_status produccion.asset_status; v_id uuid;
begin
  if coalesce(btrim(p_body), '') = '' then
    raise exception 'Escribe qué quieres cambiar.';
  end if;
  if p_actor_member is not null and not produccion.cuentas_lleva_idea(p_actor_member, p_idea_id) then
    raise exception 'No llevas este cliente.';
  end if;
  -- Sólo sobre lo que YA se le envió al cliente y sigue en su cancha.
  select status into v_status from produccion.ideas
   where id = p_idea_id and published_at is not null;
  if v_status is null then raise exception 'Esta idea no está disponible para revisión.'; end if;
  if v_status <> 'published' then
    raise exception 'Esta idea ya no está en revisión del cliente.';
  end if;

  insert into produccion.comments
    (idea_id, body, kind, target_tabla, target_fila_id, target_campo, target_label,
     target_quote, target_start, target_end, author_member_id)
  values
    (p_idea_id, btrim(p_body), 'client_change', p_target_tabla, p_target_fila, p_target_campo,
     p_target_label, nullif(btrim(coalesce(p_target_quote, '')), ''), p_target_start, p_target_end,
     p_actor_member)
  returning id into v_id;
  return v_id;
end $$;
revoke all on function produccion.rpc_client_add_change(uuid, text, uuid, text, text, text, text, int, int, uuid) from public, anon, authenticated;
grant execute on function produccion.rpc_client_add_change(uuid, text, uuid, text, text, text, text, int, int, uuid) to service_role;

drop function produccion.rpc_client_submit_changes(uuid);
create function produccion.rpc_client_submit_changes(p_idea_id uuid, p_actor_member uuid default null)
returns produccion.asset_status language plpgsql security definer set search_path = '' as $$
declare v_status produccion.asset_status; v_n int; v_round int; v_actor text;
begin
  if p_actor_member is not null then
    if not produccion.cuentas_lleva_idea(p_actor_member, p_idea_id) then
      raise exception 'No llevas este cliente.';
    end if;
    select name into v_actor from produccion.track_members where id = p_actor_member;
  end if;

  select status into v_status from produccion.ideas
   where id = p_idea_id and published_at is not null and deleted_at is null;
  if v_status is null then raise exception 'Esta idea no está disponible para revisión.'; end if;
  if v_status <> 'published' then
    raise exception 'Esta pieza ya no está esperando tu revisión. Recarga la página.';
  end if;

  -- Cada quien envía lo SUYO: lo que el cliente dejó a medias no sale en nombre de Cuentas, ni al revés.
  select count(*) into v_n from produccion.comments
   where idea_id = p_idea_id and kind = 'client_change' and ronda is null
     and author_member_id is not distinct from p_actor_member;
  if v_n = 0 then raise exception 'No hay cambios que enviar.'; end if;

  v_round := produccion.correction_next_round(p_idea_id);
  update produccion.comments
     set ronda = v_round
   where idea_id = p_idea_id and kind = 'client_change' and ronda is null
     and author_member_id is not distinct from p_actor_member;

  perform set_config('produccion.notify_body',
    case when p_actor_member is null then 'El cliente pidió ' || v_n
         else v_actor || ' (Cuentas) pidió ' || v_n end
      || case when v_n = 1 then ' cambio' else ' cambios' end
      || case when p_actor_member is null then '' else ' a nombre del cliente' end
      || '. Hazlos tú o asígnalos a un especialista.', true);
  perform set_config('produccion.notify_to_lead', 'true', true);

  v_status := produccion.rpc_move_task(p_idea_id, 'in_corrections', false, null, null, p_actor_member);
  -- Después del movimiento (el trigger de 0077 apaga la bandera FUERA de in_corrections).
  update produccion.ideas set cambios_cliente_en_lead = true where id = p_idea_id;
  perform set_config('produccion.notify_to_lead', '', true);
  return v_status;
end $$;
revoke all on function produccion.rpc_client_submit_changes(uuid, uuid) from public, anon, authenticated;
grant execute on function produccion.rpc_client_submit_changes(uuid, uuid) to service_role;

-- La de 0086 (igual a la que está en vivo, comparada el 2026-12-17) con tres cosas nuevas: el
-- candado de Cuentas, el título que dice quién escribió a nombre del cliente, y que a quien puso un
-- cambio a su nombre le llega lo que el equipo le contesta al cliente (no la plática interna).
create or replace function produccion.rpc_responder_cambio(
  p_comment_id    uuid,
  p_idea_id       uuid,
  p_body          text,
  p_de_cliente    boolean,
  p_para_cliente  boolean,
  p_actor_member  uuid default null,
  p_actor_profile uuid default null
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_kind     text;
  v_ronda    int;
  v_autor_m  uuid;
  v_resuelto timestamptz;
  v_id       uuid;
  v_naming   text;
  v_slug     text;
  v_client   uuid;
  v_track    text;
  v_actor    text;
  v_snippet  text;
  v_type     text;
  v_title    text;
  v_url      text;
  v_portal   text;
  v_notif    uuid;
  v_avisados int := 0;
  v_ch       produccion.notify_channel;
  r          record;
begin
  if coalesce(p_de_cliente, false) and coalesce(p_para_cliente, false) then
    raise exception 'Una respuesta no puede ser del cliente y para el cliente.';
  end if;
  -- 0130: a nombre del cliente sólo escribe quien lleva ESE cliente en Cuentas.
  if p_de_cliente and p_actor_member is not null and not produccion.cuentas_lleva_idea(p_actor_member, p_idea_id) then
    raise exception 'No llevas este cliente.';
  end if;

  -- FOR UPDATE: bloquea el cambio mientras se cuenta y se inserta (tope de 100), y espera
  -- si el lead está enviando la pieza en ese momento (motivo_bloqueo_envio bloquea igual).
  select c.kind::text, c.ronda, c.author_member_id, c.resolved_at
    into v_kind, v_ronda, v_autor_m, v_resuelto
    from produccion.comments c
   where c.id = p_comment_id and c.idea_id = p_idea_id
   for update;
  if v_kind is null or v_kind not in ('correction_request', 'client_change') then
    raise exception 'Ese cambio ya no existe.';
  end if;
  if v_kind = 'client_change' and v_ronda is null then
    raise exception 'Ese cambio ya no existe.'; -- borrador del cliente: no se ve en la tarea
  end if;
  -- Nada cruza al cliente fuera de un cambio SUYO.
  if (p_de_cliente or p_para_cliente) and v_kind <> 'client_change' then
    raise exception 'Este cambio es interno: el cliente no participa.';
  end if;
  -- Al cliente sólo le llega algo de una pieza que VE en su portal; y el cliente sólo
  -- escribe desde una pieza que ve (antes sólo se revisaba en un sentido).
  if (p_para_cliente or p_de_cliente) and not exists (
    select 1 from produccion.ideas i
     where i.id = p_idea_id and i.deleted_at is null and i.published_at is not null
       and i.status::text in ('published', 'in_corrections', 'delivered')
  ) then
    raise exception 'Esta pieza ya no está en el portal del cliente.';
  end if;
  -- 4. Un cambio cerrado (aplicado o sin cambio) ya no recibe respuestas del cliente: nadie
  -- las veía (ni el letrero del lead ni el bloqueo cuentan cambios cerrados).
  if p_de_cliente and v_resuelto is not null then
    raise exception 'Este cambio ya está cerrado. Si algo sigue sin estar bien, pide un cambio nuevo cuando recibas la pieza.';
  end if;
  if (select count(*) from produccion.correccion_respuestas where comment_id = p_comment_id) >= 100 then
    raise exception 'Este cambio ya tiene demasiadas respuestas.';
  end if;

  insert into produccion.correccion_respuestas
    (comment_id, idea_id, author_member_id, author_id, body, de_cliente, para_cliente)
  values (p_comment_id, p_idea_id, p_actor_member, p_actor_profile, btrim(p_body),
          coalesce(p_de_cliente, false), coalesce(p_para_cliente, false))
  returning id into v_id;

  -- Un aviso que falla NO se lleva la respuesta: se registra y se sigue (patrón 0051).
  begin
    select coalesce(i.naming_base, i.code, 'una tarea'), cl.slug, cl.id, i.track::text,
           '/' || cl.slug || '/portal?marca=' || coalesce(i.marca_id::text, '__none__')
             || '&brief=' || i.brief_id || '&tarea=' || i.id
      into v_naming, v_slug, v_client, v_track, v_portal
      from produccion.ideas i
      join produccion.briefs b on b.id = i.brief_id
      join produccion.clients cl on cl.id = b.client_id
     where i.id = p_idea_id;
    select tm.name into v_actor from produccion.track_members tm where tm.id = p_actor_member;
    v_snippet := left(regexp_replace(btrim(p_body), '\s+', ' ', 'g'), 160);

    if p_para_cliente then
      -- El equipo → el CLIENTE: los perfiles cliente activos de ESTE cliente.
      -- 0130: y quien puso ese cambio a su nombre, mientras lleve a este cliente.
      for r in
        select p.id as profile_id, 'change_reply_client' as tipo,
               'El equipo respondió a tu cambio en ' || v_naming as titulo
          from produccion.profiles p
         where p.role = 'client' and p.active and p.client_id = v_client
        union all
        select tm.profile_id, 'change_reply',
               'El equipo respondió al cambio que pusiste a nombre del cliente en ' || v_naming
          from produccion.track_members tm
         where tm.id = v_autor_m and v_kind = 'client_change' and tm.profile_id is not null
           and produccion.cuentas_lleva_idea(tm.id, p_idea_id)
      loop
        insert into produccion.notifications (recipient_id, type, entity_type, entity_id, title, body, url)
        values (r.profile_id, r.tipo, 'idea', p_idea_id, r.titulo, v_snippet, v_portal)
        returning id into v_notif;
        foreach v_ch in array produccion.active_notify_channels() loop
          insert into produccion.notification_deliveries (notification_id, channel, status, sent_at)
          values (v_notif, v_ch, case when v_ch = 'in_app' then 'sent' else 'pending' end,
                  case when v_ch = 'in_app' then now() else null end);
        end loop;
      end loop;
    else
      v_type := 'change_reply';
      v_url  := '/' || v_slug || '/tareas/' || p_idea_id;
      -- El master puede actuar como cliente (para probar el portal): el aviso lo dice.
      v_title := case when p_de_cliente and p_actor_member is not null
                      then coalesce(v_actor, 'Cuentas') || ' (a nombre del cliente) respondió en ' || v_naming
                      when p_de_cliente and exists (
                        select 1 from produccion.profiles p where p.id = p_actor_profile and p.role = 'master')
                      then 'Master (como cliente) respondió en ' || v_naming
                      when p_de_cliente then 'El cliente respondió en ' || v_naming
                      else coalesce(v_actor, 'Alguien del equipo') || ' respondió en ' || v_naming end;
      for r in
        select distinct tm.profile_id
          from produccion.track_members tm
         where tm.active and tm.profile_id is not null
           and (p_actor_member is null or tm.id <> p_actor_member)
           and (p_actor_profile is null or tm.profile_id <> p_actor_profile)
           and tm.id in (
             -- El cliente escribió → los LEADS de la tarea + quien del equipo ya le contestó.
             select ia.member_id from produccion.idea_assignments ia
              where p_de_cliente and ia.idea_id = p_idea_id and ia.es_lead
             union
             select cr.author_member_id from produccion.correccion_respuestas cr
              where p_de_cliente and cr.comment_id = p_comment_id and cr.para_cliente
             -- Interno → los asignados + quien pidió el cambio + quien ya respondió adentro.
             union
             select ia.member_id from produccion.idea_assignments ia
              where not p_de_cliente and ia.idea_id = p_idea_id
             union
             -- (0130: no a Cuentas si lo puso a nombre del cliente: la plática interna no es para él)
             select v_autor_m where not p_de_cliente and v_kind <> 'client_change'
             union
             select cr.author_member_id from produccion.correccion_respuestas cr
              where not p_de_cliente and cr.comment_id = p_comment_id
                and not cr.de_cliente and not cr.para_cliente
           )
      loop
        insert into produccion.notifications (recipient_id, type, entity_type, entity_id, title, body, url)
        values (r.profile_id, v_type, 'idea', p_idea_id, v_title, v_snippet, v_url)
        returning id into v_notif;
        v_avisados := v_avisados + 1;
        foreach v_ch in array produccion.active_notify_channels() loop
          insert into produccion.notification_deliveries (notification_id, channel, status, sent_at)
          values (v_notif, v_ch, case when v_ch = 'in_app' then 'sent' else 'pending' end,
                  case when v_ch = 'in_app' then now() else null end);
        end loop;
      end loop;
      -- 5. El cliente escribió y en la tarea no hubo a quién avisar (sin lead asignado) →
      -- los leads y admins de su alcance (mismo criterio que "cambios pedidos", fan_out 0061).
      if p_de_cliente and v_avisados = 0 then
        for r in
          select p.id as profile_id
            from produccion.profiles p
           where p.role in ('admin', 'lead') and p.active
             and (p_actor_profile is null or p.id <> p_actor_profile)
             and (p.notify_scope = 'all'
                  or exists (select 1 from produccion.track_members tmx
                              where tmx.profile_id = p.id and tmx.active
                                and (tmx.track::text = v_track or v_track = any(tmx.tracks::text[]))))
        loop
          insert into produccion.notifications (recipient_id, type, entity_type, entity_id, title, body, url)
          values (r.profile_id, v_type, 'idea', p_idea_id, v_title, v_snippet, v_url)
          returning id into v_notif;
          foreach v_ch in array produccion.active_notify_channels() loop
            insert into produccion.notification_deliveries (notification_id, channel, status, sent_at)
            values (v_notif, v_ch, case when v_ch = 'in_app' then 'sent' else 'pending' end,
                    case when v_ch = 'in_app' then now() else null end);
          end loop;
        end loop;
      end if;
    end if;
  exception when others then
    insert into produccion.activity_log (entity_type, entity_id, verb, payload)
    values ('idea', p_idea_id, 'notify_failed', jsonb_build_object('error', sqlerrm, 'respuesta', v_id));
  end;

  return v_id;
end $$;

-- ── 4. Aviso «Paquete completo» ───────────────────────────────────────────────
-- A Cuentas no se le avisa tarea por tarea («para no saturar»), sólo cuando el paquete entero ya
-- se puede enviar: todas sus tareas vivas pasaron por Creativo (Listo para enviar, con el cliente
-- o aprobadas) y al menos una espera a que la manden. Vive en un trigger para que cuente
-- cualquier camino a Listo para enviar (Aprobar, arrastrar, «Mover»).
create function produccion.avisar_paquete_listo()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_total  int;
  v_listas int;
  v_hechas int;
  v_paq    record;
  v_notif  uuid;
  v_ch     produccion.notify_channel;
  r        record;
begin
  begin
    -- Dos tareas aprobadas al mismo tiempo: sin este candado cada una ve pendiente a la otra y
    -- nadie avisa. La segunda espera a que la primera termine y entonces sí la ve lista.
    perform pg_advisory_xact_lock(hashtext('paquete_listo:' || new.paquete_id::text));

    select count(*), count(*) filter (where status = 'completed'),
           count(*) filter (where status in ('completed', 'published', 'delivered'))
      into v_total, v_listas, v_hechas
      from produccion.ideas
     where paquete_id = new.paquete_id and deleted_at is null;
    if v_listas = 0 or v_hechas < v_total then return null; end if;

    select p.id, p.nombre, p.brief_date, p.client_id, c.slug, c.name as cliente into v_paq
      from produccion.paquetes p join produccion.clients c on c.id = p.client_id
     where p.id = new.paquete_id;

    for r in
      select distinct tm.profile_id
        from produccion.cliente_equipo ce
        join produccion.track_members tm on tm.id = ce.member_id
       where ce.client_id = v_paq.client_id and ce.division_id is null
         and tm.role = 'pm' and tm.active and tm.profile_id is not null
         -- Un brief borrado con varias pendientes dispara esto una vez por tarea: un solo aviso.
         and not exists (
           select 1 from produccion.notifications n
            where n.recipient_id = tm.profile_id and n.type = 'paquete_listo'
              and n.entity_id = new.paquete_id and n.created_at = now())
    loop
      -- Al perfil y no a su miembro: así manda su interruptor de este aviso en Mi perfil.
      insert into produccion.notifications (recipient_id, type, entity_type, entity_id, title, body, url)
      values (r.profile_id, 'paquete_listo', 'paquete', v_paq.id,
              'Paquete completo: ' || v_paq.nombre || ' está listo para enviar',
              v_paq.cliente || ' · Brief ' || to_char(v_paq.brief_date, 'DD/MM') || '. '
                || case when v_total = 1 then 'Su única tarea está en «Listo para enviar».'
                        when v_listas = v_total then 'Sus ' || v_total || ' tareas están en «Listo para enviar».'
                        else v_listas || ' de sus ' || v_total || ' tareas '
                             || case when v_listas = 1 then 'está' else 'están' end
                             || ' en «Listo para enviar»; '
                             || case when v_total - v_listas = 1 then 'la otra ya la tiene' else 'las demás ya las tiene' end
                             || ' el cliente.' end,
              '/' || v_paq.slug || '/tablero?paquete=' || v_paq.id)
      returning id into v_notif;
      foreach v_ch in array produccion.active_notify_channels() loop
        insert into produccion.notification_deliveries (notification_id, channel, status, sent_at)
        values (v_notif, v_ch,
                case when v_ch = 'in_app' then 'sent' else 'pending' end,
                case when v_ch = 'in_app' then now() else null end);
      end loop;
    end loop;
  exception when others then
    -- Un aviso que falla nunca frena una aprobación (mismo patrón que fan_out).
    insert into produccion.activity_log (entity_type, entity_id, verb, payload)
    values ('idea', new.id, 'notify_failed', jsonb_build_object('error', sqlerrm, 'aviso', 'paquete_listo'));
  end;
  return null;
end $$;
revoke all on function produccion.avisar_paquete_listo() from public, anon, authenticated;

create trigger ideas_paquete_listo_au
  after update of status, deleted_at on produccion.ideas
  for each row when (
    new.paquete_id is not null and (
      -- La tarea llega a Listo para enviar…
      (new.status = 'completed' and old.status is distinct from 'completed' and new.deleted_at is null)
      -- … o la única que faltaba se va a la Papelera.
      or (new.deleted_at is not null and old.deleted_at is null
          and new.status not in ('completed', 'published', 'delivered'))))
  execute function produccion.avisar_paquete_listo();
