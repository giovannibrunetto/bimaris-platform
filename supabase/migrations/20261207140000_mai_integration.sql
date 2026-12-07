-- MAI (Motore di Acquisizione Intelligente) integration, DT-MAI-FINAL-DELIVERY-02.
-- * mai_sources: Registro Master + sources added by the administrator (no code change).
-- * mai_runs / mai_manual_requests: monitoring and controlled manual acquisitions.
-- * mai_ingest_events(): idempotent hand-off of reader-verified appointments into
--   public.events as verification_status='pending', published=false (Centro Operativo
--   «Da esaminare»). It never publishes, never deletes, never overwrites an event
--   that an administrator already approved, rejected or edited.
-- Service role only: no anon/authenticated privilege, RLS enabled without policies.

create table if not exists public.mai_sources (
  source_id text primary key check (source_id ~ '^[A-Za-z0-9/:._-]{3,80}$'),
  name text not null check (char_length(name) between 2 and 200),
  url text not null check (char_length(url) <= 500 and url ~ '^https?://[A-Za-z0-9.-]+(:443)?(/[^[:space:]]*)?$'),
  host text generated always as (lower(split_part(split_part(split_part(url, '://', 2), '/', 1), ':', 1))) stored,
  category text check (category is null or char_length(category) <= 120),
  territory text check (territory is null or char_length(territory) <= 120),
  family text not null default 'auto'
    check (family in ('auto','ics','jsonld','rss','html-structured','html-ordinary','the-events-calendar','wp-event-manager','pdf')),
  enabled boolean not null default false,
  authorization_status text not null default 'not_authorized'
    check (authorization_status in ('not_authorized','authorized','suspended','blocked_external')),
  qualification_status text not null default 'not_qualified'
    check (qualification_status in ('not_qualified','qualified_offline','qualified_real','not_usable')),
  frequency_hours integer not null default 24 check (frequency_hours between 6 and 720),
  max_requests integer not null default 12 check (max_requests between 1 and 12),
  origin text not null default 'admin' check (origin in ('registry_master','admin')),
  notes text check (notes is null or char_length(notes) <= 2000),
  last_run_at timestamptz,
  last_success_at timestamptz,
  last_status text,
  last_error text check (last_error is null or char_length(last_error) <= 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- an enabled source must be authorized; enabling never bypasses authorization
  constraint mai_sources_enabled_requires_authorization check (not enabled or authorization_status = 'authorized'),
  -- plain-HTTP registry entries are kept for traceability but can never be enabled
  constraint mai_sources_enabled_requires_https check (not enabled or url like 'https://%')
);

create table if not exists public.mai_runs (
  id uuid primary key default gen_random_uuid(),
  source_id text not null references public.mai_sources(source_id) on delete restrict,
  trigger text not null check (trigger in ('scheduled','manual','pilot')),
  started_at timestamptz not null,
  finished_at timestamptz,
  status text not null check (status in ('running','completed','stopped')),
  classification text check (classification is null or char_length(classification) <= 80),
  requests integer not null default 0 check (requests between 0 and 100),
  bytes bigint not null default 0 check (bytes >= 0),
  appointments_new integer not null default 0,
  appointments_updated integer not null default 0,
  appointments_unchanged integer not null default 0,
  appointments_flagged integer not null default 0,
  error text check (error is null or char_length(error) <= 500),
  evidence jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists mai_runs_source_started_idx on public.mai_runs(source_id, started_at desc);

create table if not exists public.mai_manual_requests (
  id uuid primary key default gen_random_uuid(),
  source_id text not null references public.mai_sources(source_id) on delete cascade,
  requested_by uuid,
  requested_at timestamptz not null default now(),
  status text not null default 'queued' check (status in ('queued','taken','done','refused')),
  run_id uuid references public.mai_runs(id) on delete set null,
  note text check (note is null or char_length(note) <= 500)
);
create unique index if not exists mai_manual_requests_one_open
  on public.mai_manual_requests(source_id) where status in ('queued','taken');

-- One events row per MAI occurrence key.
create unique index if not exists events_mai_key_uidx
  on public.events ((metadata->>'mai_key')) where source_type = 'mai';

alter table public.mai_sources enable row level security;
alter table public.mai_runs enable row level security;
alter table public.mai_manual_requests enable row level security;
revoke all on public.mai_sources, public.mai_runs, public.mai_manual_requests from anon, authenticated;

create or replace function public.mai_touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin new.updated_at := now(); return new; end $$;
drop trigger if exists mai_sources_touch on public.mai_sources;
create trigger mai_sources_touch before update on public.mai_sources
  for each row execute function public.mai_touch_updated_at();

-- Idempotent ingestion. p_rows: array of objects produced by the MAI review queue
-- (contract bimaris-mai-review/1): mai_key, facts_hash, title, starts_at, ends_at,
-- location, source_url, lifecycle, missing_fields, explicit_fields, provenance.
create or replace function public.mai_ingest_events(p_source text, p_run uuid, p_rows jsonb)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  src public.mai_sources%rowtype;
  r jsonb;
  ev record;
  k text; h text; t text; s timestamptz; e timestamptz;
  n_new int := 0; n_upd int := 0; n_same int := 0; n_flag int := 0;
begin
  select * into src from public.mai_sources where source_id = p_source for update;
  if not found then raise exception 'MAI_UNKNOWN_SOURCE'; end if;
  if src.authorization_status <> 'authorized' then raise exception 'MAI_SOURCE_NOT_AUTHORIZED'; end if;
  if jsonb_typeof(p_rows) <> 'array' or jsonb_array_length(p_rows) > 500 then raise exception 'MAI_BATCH_SHAPE'; end if;
  for r in select value from jsonb_array_elements(p_rows) loop
    k := r->>'mai_key'; h := r->>'facts_hash'; t := btrim(r->>'title');
    if k is null or k !~ '^[0-9a-f]{64}$' or h is null or h !~ '^[0-9a-f]{64}$' then raise exception 'MAI_ROW_KEY'; end if;
    if t is null or char_length(t) not between 1 and 300 then raise exception 'MAI_ROW_TITLE'; end if;
    s := (r->>'starts_at')::timestamptz;  -- explicit start required, never guessed
    if s is null then raise exception 'MAI_ROW_START'; end if;
    e := nullif(r->>'ends_at', '')::timestamptz;
    if e is not null and e < s then e := null; end if;
    if (r->>'source_url') is null or split_part(split_part(r->>'source_url', '://', 2), '/', 1) <> src.host then
      raise exception 'MAI_ROW_ORIGIN';
    end if;

    select id, verification_status, published, metadata into ev
      from public.events where source_type = 'mai' and metadata->>'mai_key' = k for update;
    if not found then
      insert into public.events(title, description, starts_at, ends_at, location, published, verification_status,
                                source_type, source_label, source_url, metadata)
      values (t, null, s, e, nullif(btrim(r->>'location'), ''), false, 'pending', 'mai', src.name, r->>'source_url',
              jsonb_build_object('mai_key', k, 'facts_hash', h, 'mai_source_id', src.source_id, 'mai_revision', 1,
                                 'mai_run', p_run, 'mai', r, 'mai_first_seen', now(), 'mai_last_seen', now()));
      n_new := n_new + 1;
    elsif ev.metadata->>'facts_hash' = h then
      update public.events set metadata = metadata || jsonb_build_object('mai_last_seen', now(), 'mai_run', p_run)
        where id = ev.id;
      n_same := n_same + 1;
    elsif ev.verification_status = 'pending' and not ev.published and coalesce((ev.metadata->>'admin_edited')::boolean, false) = false then
      update public.events set title = t, starts_at = s, ends_at = e, location = nullif(btrim(r->>'location'), ''),
             source_url = r->>'source_url',
             metadata = metadata || jsonb_build_object('facts_hash', h, 'mai', r, 'mai_run', p_run, 'mai_last_seen', now(),
                         'mai_revision', coalesce((metadata->>'mai_revision')::int, 1) + 1,
                         'mai_previous_facts_hash', metadata->>'facts_hash')
        where id = ev.id;
      n_upd := n_upd + 1;
    else
      -- Reviewed, edited or published: keep the validated data, flag the change for the administrator.
      update public.events set metadata = metadata || jsonb_build_object('mai_pending_update', r, 'mai_update_flag', true,
                         'mai_last_seen', now(), 'mai_run', p_run)
        where id = ev.id;
      n_flag := n_flag + 1;
    end if;
  end loop;
  update public.mai_sources set last_run_at = now(), last_success_at = now(), last_status = 'completed', last_error = null
    where source_id = p_source;
  return jsonb_build_object('new', n_new, 'updated', n_upd, 'unchanged', n_same, 'flagged', n_flag);
end $$;

revoke all on function public.mai_ingest_events(text, uuid, jsonb) from public, anon, authenticated;
grant execute on function public.mai_ingest_events(text, uuid, jsonb) to service_role;
revoke all on function public.mai_touch_updated_at() from public, anon, authenticated;
