-- MAI: minimal tombstones for discarded events (past-dated or physically removed), so that the same
-- event is never re-delivered to review, without keeping the heavy evidence payload.
create table if not exists public.mai_discarded_events (
  mai_key text primary key check (mai_key ~ '^[0-9a-f]{64}$'),
  source_id text,
  starts_at timestamptz,
  reason text not null,
  actor text not null default 'mai',
  discarded_at timestamptz not null default now()
);
alter table public.mai_discarded_events enable row level security;
revoke all on public.mai_discarded_events from anon, authenticated;

create or replace function public.mai_ingest_events(p_source text, p_run uuid, p_rows jsonb)
returns jsonb language plpgsql set search_path = '' as $function$
declare
  src public.mai_sources%rowtype;
  r jsonb;
  ev record;
  k text; h text; t text; s timestamptz; e timestamptz;
  n_new int := 0; n_upd int := 0; n_same int := 0; n_flag int := 0; n_past int := 0; n_tomb int := 0;
begin
  select * into src from public.mai_sources where source_id = p_source for update;
  if not found then raise exception 'MAI_UNKNOWN_SOURCE'; end if;
  if src.authorization_status <> 'authorized' then raise exception 'MAI_SOURCE_NOT_AUTHORIZED'; end if;
  if jsonb_typeof(p_rows) <> 'array' or jsonb_array_length(p_rows) > 500 then raise exception 'MAI_BATCH_SHAPE'; end if;
  for r in select value from jsonb_array_elements(p_rows) loop
    k := r->>'mai_key'; h := r->>'facts_hash'; t := btrim(r->>'title');
    if k is null or k !~ '^[0-9a-f]{64}$' or h is null or h !~ '^[0-9a-f]{64}$' then raise exception 'MAI_ROW_KEY'; end if;
    if t is null or char_length(t) not between 1 and 300 then raise exception 'MAI_ROW_TITLE'; end if;
    s := (r->>'starts_at')::timestamptz;
    if s is null then raise exception 'MAI_ROW_START'; end if;
    e := nullif(r->>'ends_at', '')::timestamptz;
    if e is not null and e < s then e := null; end if;
    if (r->>'source_url') is null or split_part(split_part(r->>'source_url', '://', 2), '/', 1) <> src.host then
      raise exception 'MAI_ROW_ORIGIN';
    end if;

    if exists (select 1 from public.mai_discarded_events d where d.mai_key = k) then
      n_tomb := n_tomb + 1; continue;
    end if;
    select id, verification_status, published, metadata into ev
      from public.events where source_type = 'mai' and metadata->>'mai_key' = k for update;
    if not found and coalesce(e, s) < now() then
      insert into public.mai_discarded_events(mai_key, source_id, starts_at, reason)
        values (k, src.source_id, s, 'scartato: data passata') on conflict do nothing;
      n_past := n_past + 1; continue;
    end if;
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
      update public.events set metadata = metadata || jsonb_build_object('mai_pending_update', r, 'mai_update_flag', true,
                         'mai_last_seen', now(), 'mai_run', p_run)
        where id = ev.id;
      n_flag := n_flag + 1;
    end if;
  end loop;
  update public.mai_sources set last_run_at = now(), last_success_at = now(), last_status = 'completed', last_error = null
    where source_id = p_source;
  return jsonb_build_object('new', n_new, 'updated', n_upd, 'unchanged', n_same, 'flagged', n_flag,
                            'discarded_past', n_past, 'skipped_tombstone', n_tomb);
end $function$;
