-- 0132 · Avisos del cliente: cada pieza o el paquete completo (F5, equipo 2026-12-20).
--
-- Cada persona del cliente elige, por canal (correo y Slack), cómo le avisamos que tiene algo
-- por revisar. No hace falta ninguna columna nueva:
--   · Apagado            → profiles.notify_email / notify_slack = false (el interruptor de siempre,
--                          el mismo que ve Admin › Notificaciones). Apaga todo ese canal.
--   · Cada pieza (hoy)   → notification_prefs 'ready_for_review' encendido, 'paquete_para_revisar' apagado.
--   · Paquete completo   → al revés: 'ready_for_review' apagado y 'paquete_para_revisar' encendido.
-- La columna `email` de notification_prefs es la del correo y `slack` la de Slack. La campana
-- sigue avisando cada pieza a todos.
--
-- REVERTIR (en una migración nueva, no a mano): 1) quitar el trigger y la función;
-- 2) a quien eligió «Paquete completo», encender otra vez 'ready_for_review' (email y slack) y
-- borrar sus filas 'paquete_para_revisar'; 3) marcar 'skipped' las entregas pendientes de ese
-- tipo. La copia de datos y la semilla pueden quedarse: el código viejo no lee `slack`.
--
-- Sólo agrega: una función, su trigger y una copia de datos. El código en vivo no lee
-- 'paquete_para_revisar' (sólo quien elige «Paquete completo» lo recibe, y nadie puede elegirlo
-- hasta que salga el código nuevo).

set local lock_timeout = '5s';

-- Hasta hoy el Slack de un cliente seguía la columna `email` de sus preferencias (la de Slack no
-- se usaba). El código nuevo lee `slack` para los avisos de cara al cliente: se copia para que nadie
-- cambie de comportamiento. Hoy ningún cliente tiene Slack conectado.
update produccion.notification_prefs np
   set slack = np.email, updated_at = now()
  from produccion.profiles p
 where p.id = np.profile_id and p.role = 'client'
   and np.event_type in ('ready_for_review', 'change_reply_client')
   and np.slack is distinct from np.email;

-- Y una persona del cliente nueva nace con «cada pieza» en los dos canales. Igual que la versión
-- en vivo (leída con pg_get_functiondef el 2026-12-21); sólo cambia que su fila lleva `slack`.
create or replace function produccion.seed_notification_defaults()
returns trigger
language plpgsql
security definer
set search_path to ''
as $$
begin
  update produccion.profiles set notify_scope =
    case when new.role in ('admin','master') then 'all'
         when new.role = 'lead' then 'my_track'
         else 'only_mine' end
   where id = new.id;

  if new.role = 'client' then
    insert into produccion.notification_prefs (profile_id, event_type, email, slack)
    values (new.id, 'ready_for_review', true, true)
    on conflict (profile_id, event_type) do nothing;
  elsif new.role in ('admin','master','lead','creative') then
    insert into produccion.notification_prefs (profile_id, event_type, email)
    select new.id, ev.event_type,
      case
        when new.role = 'lead' and ev.event_type in
          ('task_submitted','task_changes_requested','task_approved','task_published','brief_created') then true
        when new.role = 'creative' and ev.event_type in ('task_assigned','task_changes_requested') then true
        else false
      end
    from (values
      ('task_assigned'), ('task_submitted'), ('task_changes_requested'),
      ('task_approved'), ('task_published'), ('brief_created')
    ) as ev(event_type)
    on conflict (profile_id, event_type) do nothing;
  end if;
  return new;
end $$;

-- «Paquete completo para tu revisión»: cuando sale al cliente la última pieza viva del paquete
-- (todas las demás ya las tiene: por revisar o aprobadas), o cuando la única que faltaba se va a
-- la Papelera. Si alguna regresa con cambios, avisa otra vez cuando todas vuelven a estar con él.
-- Una pieza sin paquete cuenta como paquete de una.
create or replace function produccion.avisar_cliente_paquete()
returns trigger
language plpgsql
security definer
set search_path to ''
as $$
declare
  v_client  uuid;
  v_slug    text;
  v_total   int := 1;
  v_fuera   int := 0;
  v_revisar int := 1;
  v_titulo  text;
  v_body    text;
  v_entidad text;
  v_id      uuid;
  v_notif   uuid;
  v_ch      produccion.notify_channel;
  r         record;
begin
  begin
    select b.client_id, c.slug into v_client, v_slug
      from produccion.briefs b join produccion.clients c on c.id = b.client_id
     where b.id = new.brief_id;
    if v_client is null then return null; end if;

    if new.paquete_id is not null then
      -- Varias piezas enviadas a la vez: cada una espera a la anterior y sólo la última ve el paquete completo.
      perform pg_advisory_xact_lock(hashtext('paquete_cliente:' || new.paquete_id::text));
      select count(*),
             count(*) filter (where status not in ('published', 'delivered') or published_at is null),
             count(*) filter (where status = 'published')
        into v_total, v_fuera, v_revisar
        from produccion.ideas
       where paquete_id = new.paquete_id and deleted_at is null;
      if v_fuera > 0 or v_revisar = 0 then return null; end if;

      select 'Paquete completo para tu revisión: ' || p.nombre,
             coalesce('Brief ' || to_char(p.brief_date, 'DD/MM') || '. ', '')
               || case when v_total = 1 then 'La pieza ya está en tu portal.'
                       when v_revisar = v_total then 'Las ' || v_total || ' piezas ya están en tu portal.'
                       else v_revisar || ' de las ' || v_total || ' piezas '
                            || case when v_revisar = 1 then 'espera' else 'esperan' end
                            || ' tu revisión; '
                            || case when v_total - v_revisar = 1 then 'la otra ya la aprobaste.' else 'las demás ya las aprobaste.' end
                  end
        into v_titulo, v_body
        from produccion.paquetes p where p.id = new.paquete_id and p.client_id = v_client;
      -- Un paquete de otra empresa (dato roto): no se avisa nada.
      if v_titulo is null then return null; end if;
      v_entidad := 'paquete';
      v_id := new.paquete_id;
    else
      v_titulo := coalesce(new.naming_base, new.code, 'Una pieza') || ' está lista para tu revisión';
      v_body := null;
      v_entidad := 'idea';
      v_id := new.id;
    end if;

    for r in
      select p.id as profile_id
        from produccion.profiles p
       where p.role = 'client' and p.active and p.client_id = v_client
         -- Sólo quien eligió «Paquete completo» en algún canal que tiene encendido.
         and exists (select 1 from produccion.notification_prefs np
                      where np.profile_id = p.id and np.event_type = 'paquete_para_revisar'
                        and ((np.email and p.notify_email) or (np.slack and p.notify_slack)))
         -- Varias piezas enviadas en la misma operación: un solo aviso.
         and not exists (select 1 from produccion.notifications n
                          where n.recipient_id = p.id and n.type = 'paquete_para_revisar'
                            and n.entity_id = v_id and n.created_at = now())
    loop
      insert into produccion.notifications (recipient_id, type, entity_type, entity_id, title, body, url)
      values (r.profile_id, 'paquete_para_revisar', v_entidad, v_id, v_titulo, v_body, '/' || v_slug || '/portal')
      returning id into v_notif;
      foreach v_ch in array produccion.active_notify_channels() loop
        insert into produccion.notification_deliveries (notification_id, channel, status, sent_at)
        values (v_notif, v_ch,
                case when v_ch = 'in_app' then 'sent' else 'pending' end,
                case when v_ch = 'in_app' then now() else null end);
      end loop;
    end loop;
  exception when others then
    -- Un aviso que falla nunca frena un envío al cliente (mismo patrón que fan_out).
    insert into produccion.activity_log (entity_type, entity_id, verb, payload)
    values ('idea', new.id, 'notify_failed', jsonb_build_object('error', sqlerrm, 'aviso', 'paquete_para_revisar'));
  end;
  return null;
end $$;
revoke all on function produccion.avisar_cliente_paquete() from public, anon, authenticated;

drop trigger if exists ideas_cliente_paquete_au on produccion.ideas;
create trigger ideas_cliente_paquete_au
  after update of status, deleted_at on produccion.ideas
  for each row when (
    -- La pieza sale al cliente…
    (new.status = 'published' and old.status is distinct from 'published' and new.deleted_at is null)
    -- … o la única que faltaba del paquete se va a la Papelera.
    or (new.paquete_id is not null and new.deleted_at is not null and old.deleted_at is null
        and new.status not in ('published', 'delivered')))
  execute function produccion.avisar_cliente_paquete();
