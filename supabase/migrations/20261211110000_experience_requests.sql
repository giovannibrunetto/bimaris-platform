-- Richieste di informazioni/disponibilità inviate dagli utenti dalla scheda esperienza.
-- Le scrive solo il sito (service_role) dopo validazione e limite di frequenza.
-- Le leggono solo i membri dell'attività destinataria; possono cambiare solo lo stato.
-- Conservazione: 12 mesi dall'invio, poi cancellazione automatica.

create table if not exists public.experience_requests (
  id uuid primary key default gen_random_uuid(),
  experience_id uuid not null references public.experiences(id) on delete cascade,
  operator_id uuid not null references public.operators(id) on delete cascade,
  visitor_name text not null check (char_length(visitor_name) between 1 and 120),
  visitor_email text not null check (char_length(visitor_email) between 3 and 320),
  visitor_phone text check (visitor_phone is null or char_length(visitor_phone) <= 40),
  preferred_date date,
  party_size integer check (party_size is null or party_size between 1 and 200),
  message text not null check (char_length(message) between 1 and 2000),
  privacy_consent boolean not null check (privacy_consent),
  status text not null default 'new' check (status in ('new', 'answered', 'closed')),
  mail_sent boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists experience_requests_operator_created_idx
  on public.experience_requests (operator_id, created_at desc);
create index if not exists experience_requests_experience_idx
  on public.experience_requests (experience_id);

alter table public.experience_requests enable row level security;

revoke all on table public.experience_requests from public, anon, authenticated;
grant select on table public.experience_requests to authenticated;
grant update (status) on table public.experience_requests to authenticated;
grant all on table public.experience_requests to service_role;

drop policy if exists "operator members read their requests" on public.experience_requests;
create policy "operator members read their requests" on public.experience_requests
  for select to authenticated
  using (exists (
    select 1 from public.operator_memberships m
    where m.operator_id = experience_requests.operator_id
      and m.user_id = (select auth.uid())
  ));

drop policy if exists "operator managers update request status" on public.experience_requests;
create policy "operator managers update request status" on public.experience_requests
  for update to authenticated
  using (exists (
    select 1 from public.operator_memberships m
    where m.operator_id = experience_requests.operator_id
      and m.user_id = (select auth.uid())
      and m.role in ('owner', 'manager')
  ))
  with check (exists (
    select 1 from public.operator_memberships m
    where m.operator_id = experience_requests.operator_id
      and m.user_id = (select auth.uid())
      and m.role in ('owner', 'manager')
  ));

create or replace function public.touch_experience_request()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists experience_requests_touch on public.experience_requests;
create trigger experience_requests_touch
  before update on public.experience_requests
  for each row execute function public.touch_experience_request();

-- Cancellazione automatica dopo 12 mesi.
create or replace function public.delete_expired_experience_requests()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  deleted_count integer;
begin
  delete from public.experience_requests where created_at < now() - interval '12 months';
  get diagnostics deleted_count = row_count;
  return deleted_count;
end;
$$;
revoke all on function public.delete_expired_experience_requests() from public, anon, authenticated;
grant execute on function public.delete_expired_experience_requests() to service_role;

do $do$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.unschedule(jobname) from cron.job where jobname = 'experience-requests-retention';
    perform cron.schedule('experience-requests-retention', '41 2 * * *', 'select public.delete_expired_experience_requests()');
  end if;
end
$do$;

-- Nuovo ambito per il limite di frequenza del modulo pubblico.
create or replace function public.consume_api_rate_limit(p_scope text, p_actor_hash text, p_max_attempts integer, p_window_seconds integer)
returns boolean
language plpgsql
set search_path to 'public'
as $function$
declare v_attempts integer;
begin
  if p_scope not in ('admin_login','contact','operator_application','operator_interest','analytics','calendar_import','experience_request')
    or length(p_actor_hash) <> 64
    or p_max_attempts < 1 or p_max_attempts > 1000
    or p_window_seconds < 60 or p_window_seconds > 86400 then
    raise exception 'invalid rate limit parameters';
  end if;
  insert into public.api_rate_limits(scope, actor_hash, window_start, attempts)
  values(p_scope, p_actor_hash, now(), 1)
  on conflict (scope, actor_hash) do update
  set window_start = case
      when public.api_rate_limits.window_start <= now() - (p_window_seconds * interval '1 second')
      then now() else public.api_rate_limits.window_start end,
      attempts = case
      when public.api_rate_limits.window_start <= now() - (p_window_seconds * interval '1 second')
      then 1 else public.api_rate_limits.attempts + 1 end
  returning attempts into v_attempts;
  return v_attempts <= p_max_attempts;
end;
$function$;
