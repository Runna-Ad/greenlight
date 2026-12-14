-- ─────────────────────────────────────────────────────────────
-- 0121 · EL RELOJ de Frame.io — se corre UNA vez, después de que /api/frameio/revisar esté EN
-- VIVO (si no, la llamada da 404). Paso 6 del plan, 2026-12-14.
--
-- Qué hace: cada hora (minuto 17) despierta a la app (POST /api/frameio/revisar) con el MISMO
-- secreto de los otros relojes (greenlight_cron_secret en Vault = CRON_SECRET en Vercel). La app
-- relee cada cuenta de Frame.io conectada: corrige lo que un aviso perdido no trajo y enlaza
-- piezas nuevas por nombre.
--
-- Por qué no es una migración: usa cron/net/vault (fuera de `produccion`); igual que 0084 y 0094.
-- Correr: `supabase db query --linked --project-ref ybbrpqzbedaxsmotgtkh -f supabase/manual/0121_reloj_frameio.sql`
-- (o pegarlo en el SQL Editor). Para apagarlo: select cron.unschedule('greenlight-frameio-revisar');
-- ─────────────────────────────────────────────────────────────

create schema if not exists greenlight_privado;
revoke all on schema greenlight_privado from public, anon, authenticated, service_role;

create or replace function greenlight_privado.tick_frameio()
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_secret text;
begin
  select s.decrypted_secret into v_secret
    from vault.decrypted_secrets s
   where s.name = 'greenlight_cron_secret';
  if v_secret is null then
    raise warning 'greenlight: falta el secreto greenlight_cron_secret en Vault; Frame.io no se revisa';
    return;
  end if;
  perform net.http_post(
    url := 'https://greenlight.runna.agency/api/frameio/revisar',
    headers := jsonb_build_object('Authorization', 'Bearer ' || v_secret, 'Content-Type', 'application/json'),
    body := '{}'::jsonb,
    timeout_milliseconds := 280000
  );
end $$;

revoke all on function greenlight_privado.tick_frameio() from public, anon, authenticated, service_role;

select cron.unschedule(jobid) from cron.job where jobname = 'greenlight-frameio-revisar';
select cron.schedule('greenlight-frameio-revisar', '17 * * * *', $$select greenlight_privado.tick_frameio()$$);
