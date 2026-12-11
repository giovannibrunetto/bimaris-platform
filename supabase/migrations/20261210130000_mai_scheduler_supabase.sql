-- MAI scheduler on Supabase (Staging), requested by Giovanni on 10/12/2026.
-- The MAI worker keeps running on GitHub Actions; the alarm clock moves here: pg_cron starts the
-- workflows through the GitHub API (workflow_dispatch) at fixed times, UTC.
-- The GitHub token is NOT in this file: an administrator stores it in Supabase Vault as
-- 'mai_github_dispatch_token' (fine-grained, repository bimaris-mai-lab, Actions: read and write).
-- Without the secret every call is a no-op recorded in mai_private.dispatch_log.
create extension if not exists pg_net;
create schema if not exists mai_private;
revoke all on schema mai_private from public, anon, authenticated;

create table if not exists mai_private.dispatch_log (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  workflow text not null,
  ref text not null,
  request_id bigint,
  note text
);

create or replace function mai_private.dispatch_workflow(p_workflow text, p_ref text, p_inputs jsonb default '{}'::jsonb)
returns bigint language plpgsql security definer set search_path = '' as $$
declare
  token text;
  req bigint;
begin
  select decrypted_secret into token from vault.decrypted_secrets where name = 'mai_github_dispatch_token' limit 1;
  if token is null or btrim(token) = '' then
    insert into mai_private.dispatch_log(workflow, ref, note) values (p_workflow, p_ref, 'token mancante in Vault: nessun avvio');
    return null;
  end if;
  select net.http_post(
    url := 'https://api.github.com/repos/giovannibrunetto/bimaris-mai-lab/actions/workflows/' || p_workflow || '/dispatches',
    body := jsonb_build_object('ref', p_ref, 'inputs', coalesce(p_inputs, '{}'::jsonb)),
    headers := jsonb_build_object('Authorization', 'Bearer ' || token, 'Accept', 'application/vnd.github+json',
                                  'X-GitHub-Api-Version', '2022-11-28', 'User-Agent', 'bimaris-mai-scheduler', 'Content-Type', 'application/json'),
    timeout_milliseconds := 10000) into req;
  insert into mai_private.dispatch_log(workflow, ref, request_id, note) values (p_workflow, p_ref, req, 'richiesta inviata');
  return req;
end $$;
revoke all on function mai_private.dispatch_workflow(text, text, jsonb) from public, anon, authenticated;

-- Websites: every day 03:17 UTC (04:17 Rome). Instagram: 04:23 and 16:23 UTC (05:23 and 17:23 Rome).
select cron.unschedule(jobname) from cron.job where jobname in ('mai-sites-daily', 'mai-instagram-morning', 'mai-instagram-afternoon');
select cron.schedule('mai-sites-daily', '17 3 * * *',
  $$select mai_private.dispatch_workflow('mai-a10-acquire.yml', 'dt/mai-as-b02-03-a06', '{"mandate":"weekly","ingest":"true"}'::jsonb)$$);
select cron.schedule('mai-instagram-morning', '23 4 * * *',
  $$select mai_private.dispatch_workflow('mai-instagram-daily.yml', 'main')$$);
select cron.schedule('mai-instagram-afternoon', '23 16 * * *',
  $$select mai_private.dispatch_workflow('mai-instagram-daily.yml', 'main')$$);
