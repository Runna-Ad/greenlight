-- 0117 · Revisor del cliente POR PAQUETE (Pedro 2026-12-11).
--
-- En la vista de briefs, cada paquete tiene «Asignar revisor»: un usuario del portal de ese
-- cliente revisa el paquete Y todas sus tareas. Poner (o quitar) el revisor del paquete lo pone
-- (o lo quita) en cada tarea viva del paquete, en la MISMA transacción (rpc_revisor_paquete).
-- Una tarea que entra después al paquete (alta o cambio de paquete) toma el revisor del paquete
-- (trigger ideas_revisor_de_paquete). Cada tarea se puede cambiar sola después, como en 0099.
--
-- Quién: admin y master, en CUALQUIER estado (Pedro 2026-12-11: «admins can use it anytime»).
-- La regla vive en la acción (src/app/(app)/[cliente]/briefs/actions.ts); esta función sólo la
-- llama el servidor con la llave de servicio.
--
-- Sólo agrega: columnas vacías en paquetes, una función y un trigger. Ninguna fila cambia al
-- aplicarla.

alter table produccion.paquetes
  add column if not exists revisor_cliente_id  uuid null references produccion.profiles(id) on delete set null,
  add column if not exists revisor_cliente_por uuid null references produccion.profiles(id) on delete set null,
  add column if not exists revisor_cliente_at  timestamptz null;

-- ── Una tarea que entra a un paquete con revisor lo toma ──
-- Alta: sólo si la tarea no trae revisor propio. Cambio de paquete: toma el del paquete nuevo
-- (si el nuevo no tiene, se queda con el que tenía). Sólo si el paquete es del MISMO cliente
-- que el brief de la tarea (segundo candado; la app nunca los cruza).
create or replace function produccion.ideas_revisor_de_paquete()
returns trigger
language plpgsql
security invoker
set search_path to ''
as $$
declare
  v_rev uuid;
  v_por uuid;
begin
  if new.paquete_id is null then
    return new;
  end if;
  if tg_op = 'INSERT' and new.revisor_cliente_id is not null then
    return new;
  end if;
  if tg_op = 'UPDATE' and new.paquete_id is not distinct from old.paquete_id then
    return new;
  end if;
  select p.revisor_cliente_id, p.revisor_cliente_por into v_rev, v_por
    from produccion.paquetes p
    join produccion.briefs b on b.id = new.brief_id and b.client_id = p.client_id
   where p.id = new.paquete_id;
  if v_rev is not null then
    new.revisor_cliente_id  := v_rev;
    new.revisor_cliente_por := v_por;
    new.revisor_cliente_at  := now();
  end if;
  return new;
end $$;

revoke all on function produccion.ideas_revisor_de_paquete() from public, anon, authenticated;

drop trigger if exists ideas_revisor_de_paquete on produccion.ideas;
create trigger ideas_revisor_de_paquete
  before insert or update of paquete_id on produccion.ideas
  for each row execute function produccion.ideas_revisor_de_paquete();

-- ── Poner / cambiar / quitar el revisor de un paquete y de todas sus tareas vivas ──
-- p_revisor null = quitar. Devuelve cuántas tareas quedaron con ese revisor; null si el
-- paquete no es de ese cliente («Paquete no encontrado»); -1 si p_revisor no es un usuario
-- activo del portal de ese cliente (la acción ya lo revisó; esto es el segundo candado).
-- Elegir el MISMO revisor vuelve a ponerlo en las tareas que alguien cambió a mano, sin
-- tocar quién ni cuándo del paquete.
create or replace function produccion.rpc_revisor_paquete(
  p_paquete uuid,
  p_client  uuid,
  p_revisor uuid,
  p_por     uuid
)
returns int
language plpgsql
security definer
set search_path to ''
as $$
declare
  v_n int;
begin
  if p_revisor is not null and not exists (
    select 1 from produccion.profiles pr
     where pr.id = p_revisor and pr.role = 'client' and pr.active and pr.client_id = p_client
  ) then
    return -1;
  end if;

  update produccion.paquetes
     set revisor_cliente_id  = p_revisor,
         revisor_cliente_por = case when p_revisor is null then null
                                    when revisor_cliente_id is not distinct from p_revisor then revisor_cliente_por
                                    else p_por end,
         revisor_cliente_at  = case when p_revisor is null then null
                                    when revisor_cliente_id is not distinct from p_revisor then revisor_cliente_at
                                    else now() end
   where id = p_paquete and client_id = p_client;
  if not found then
    return null;
  end if;

  -- Sólo tareas vivas de ESE cliente (por su brief).
  update produccion.ideas i
     set revisor_cliente_id  = p_revisor,
         revisor_cliente_por = case when p_revisor is null then null else p_por end,
         revisor_cliente_at  = case when p_revisor is null then null else now() end
   where i.paquete_id = p_paquete
     and i.deleted_at is null
     and i.revisor_cliente_id is distinct from p_revisor
     and exists (select 1 from produccion.briefs b where b.id = i.brief_id and b.client_id = p_client);

  select count(*) into v_n from produccion.ideas i
   where i.paquete_id = p_paquete and i.deleted_at is null
     and i.revisor_cliente_id is not distinct from p_revisor
     and exists (select 1 from produccion.briefs b where b.id = i.brief_id and b.client_id = p_client);
  return v_n;
end $$;

revoke all on function produccion.rpc_revisor_paquete(uuid, uuid, uuid, uuid) from public, anon, authenticated;
grant execute on function produccion.rpc_revisor_paquete(uuid, uuid, uuid, uuid) to service_role;
