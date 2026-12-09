-- Correzioni della revisione del codice (9 dicembre 2026) e MAI operativo.
-- A1  colonne delle esperienze che l'operatore non può scrivere (featured, origine, slug, copertina,
--     validazione territoriale «editorial»).
-- A3  mai_ingest_events: un appuntamento non valido non blocca più il lotto; host confrontato in
--     minuscolo, senza porta e senza «www.».
-- A5  mai_flag_duplicates: limitata agli appuntamenti futuri in attesa, confronta anche gli eventi
--     non MAI (inseriti a mano), non riscrive righe invariate.
-- M5  consume_api_rate_limit: ambiti per analytics e import calendario.
-- M11 events_expire_past_pending: archivia (scarta) gli eventi in attesa ormai passati.
-- Basso: mai_restore non fallisce più sull'indice unico events_mai_key_uidx; salute fonte con avvisi.
-- Tutte le funzioni nuove sono eseguibili solo da service_role.

-- --------------------------------------------------------------------------------------------- A1
create or replace function public.guard_experience_operator_columns()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $fn$
begin
  -- Solo le scritture dal browser (ruoli anon/authenticated) sono limitate; le route server e le
  -- funzioni security definer dell'amministrazione restano libere.
  if current_user not in ('anon', 'authenticated') then
    return new;
  end if;
  if tg_op = 'INSERT' then
    new.featured := false;
    new.experience_origin := 'operator';
    new.image_url := null;
    if new.territory_assignment_status = 'editorial' then
      new.territory_assignment_status := 'review';
    end if;
    return new;
  end if;
  if new.featured is distinct from old.featured
     or new.experience_origin is distinct from old.experience_origin
     or new.slug is distinct from old.slug
     or new.image_url is distinct from old.image_url then
    raise exception using errcode = '42501', message = 'experience-column-protected';
  end if;
  -- La validazione redazionale del territorio spetta solo all'amministrazione.
  if new.territory_assignment_status = 'editorial'
     and (old.territory_assignment_status is distinct from 'editorial' or new.territory_id is distinct from old.territory_id) then
    new.territory_assignment_status := 'review';
  end if;
  return new;
end;
$fn$;
revoke all on function public.guard_experience_operator_columns() from public, anon, authenticated;
-- Il nome «dt_guard_…» la fa scattare prima di rel_storage02_normalize_cover (ordine alfabetico).
drop trigger if exists dt_guard_experience_operator_columns on public.experiences;
create trigger dt_guard_experience_operator_columns
  before insert or update on public.experiences
  for each row execute function public.guard_experience_operator_columns();

-- --------------------------------------------------------------------------------------------- A3
create or replace function public.mai_normalize_host(p_url text)
returns text
language sql
immutable
set search_path = ''
as $fn$
  select nullif(regexp_replace(lower(split_part(split_part(regexp_replace(split_part(coalesce(p_url, ''), '://', 2), '^[^/@]*@', ''), '/', 1), ':', 1)), '^www\.', ''), '')
$fn$;
revoke all on function public.mai_normalize_host(text) from public, anon, authenticated;
grant execute on function public.mai_normalize_host(text) to service_role;

create or replace function public.mai_ingest_events(p_source text, p_run uuid, p_rows jsonb)
returns jsonb
language plpgsql
set search_path = ''
as $function$
declare
  src public.mai_sources%rowtype;
  src_host text;
  r jsonb;
  idx int := -1;
  ev record;
  k text; h text; t text; s timestamptz; e timestamptz; reason text;
  n_new int := 0; n_upd int := 0; n_same int := 0; n_flag int := 0; n_past int := 0; n_tomb int := 0; n_bad int := 0;
  bad jsonb := '[]'::jsonb;
begin
  select * into src from public.mai_sources where source_id = p_source for update;
  if not found then raise exception 'MAI_UNKNOWN_SOURCE'; end if;
  if src.authorization_status <> 'authorized' then raise exception 'MAI_SOURCE_NOT_AUTHORIZED'; end if;
  if jsonb_typeof(p_rows) <> 'array' or jsonb_array_length(p_rows) > 500 then raise exception 'MAI_BATCH_SHAPE'; end if;
  src_host := public.mai_normalize_host(src.url);

  for r in select value from jsonb_array_elements(p_rows) loop
    idx := idx + 1;
    reason := null;
    k := r->>'mai_key'; h := r->>'facts_hash'; t := btrim(r->>'title');
    -- Validazione riga per riga: una riga non valida viene saltata e segnalata, le altre proseguono.
    if jsonb_typeof(r) <> 'object' then reason := 'MAI_ROW_SHAPE';
    elsif k is null or k !~ '^[0-9a-f]{64}$' or h is null or h !~ '^[0-9a-f]{64}$' then reason := 'MAI_ROW_KEY';
    elsif t is null or char_length(t) not between 1 and 300 then reason := 'MAI_ROW_TITLE';
    elsif public.mai_normalize_host(r->>'source_url') is distinct from src_host then reason := 'MAI_ROW_ORIGIN';
    else
      begin
        s := (r->>'starts_at')::timestamptz;
        e := nullif(r->>'ends_at', '')::timestamptz;
      exception when others then
        reason := 'MAI_ROW_DATE';
      end;
      if reason is null and s is null then reason := 'MAI_ROW_START'; end if;
    end if;
    if reason is not null then
      n_bad := n_bad + 1;
      if jsonb_array_length(bad) < 50 then
        bad := bad || jsonb_build_array(jsonb_build_object('index', idx, 'reason', reason, 'title', left(coalesce(t, ''), 120)));
      end if;
      continue;
    end if;
    if e is not null and e < s then e := null; end if;

    if exists (select 1 from public.mai_discarded_events d where d.mai_key = k) then
      n_tomb := n_tomb + 1; continue;
    end if;
    select id, verification_status, published, metadata into ev
      from public.events where source_type = 'mai' and metadata->>'mai_key' = k for update;
    if not found and (case when r->>'start_precision' = 'date'
                           then (coalesce(e, s) at time zone 'Europe/Rome')::date < (now() at time zone 'Europe/Rome')::date
                           else coalesce(e, s) < now() end) then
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

  update public.mai_sources
     set last_run_at = now(), last_success_at = now(),
         last_status = case when n_bad = 0 then 'completed' else 'completed_with_warnings' end,
         last_error = case when n_bad = 0 then null
                           else left(n_bad || ' appuntamenti scartati perché incompleti o di un altro sito (primo motivo: ' || (bad->0->>'reason') || ')', 500) end
   where source_id = p_source;
  return jsonb_build_object('new', n_new, 'updated', n_upd, 'unchanged', n_same, 'flagged', n_flag,
                            'discarded_past', n_past, 'skipped_tombstone', n_tomb,
                            'rejected', n_bad, 'rejected_rows', bad);
end
$function$;
revoke all on function public.mai_ingest_events(text, uuid, jsonb) from public, anon, authenticated;
grant execute on function public.mai_ingest_events(text, uuid, jsonb) to service_role;

-- Il lavoratore registra un errore senza aggiornare a mano due tabelle (A6).
create or replace function public.mai_record_run_failure(p_source text, p_run uuid, p_error text)
returns void
language sql
set search_path = ''
as $fn$
  update public.mai_runs set status = 'stopped', finished_at = coalesce(finished_at, now()), error = left(coalesce(p_error, 'errore sconosciuto'), 500)
   where id = p_run;
  update public.mai_sources set last_run_at = now(), last_status = 'failed', last_error = left(coalesce(p_error, 'errore sconosciuto'), 500)
   where source_id = p_source;
$fn$;
revoke all on function public.mai_record_run_failure(text, uuid, text) from public, anon, authenticated;
grant execute on function public.mai_record_run_failure(text, uuid, text) to service_role;

-- La salute della fonte distingue «completata con avvisi» da «fallita».
create or replace view public.mai_source_health with (security_invoker = true) as
select s.source_id, s.name, s.enabled, s.authorization_status, s.qualification_status, s.last_run_at, s.last_status,
       s.last_error,
       case when s.last_run_at is null then 'MAI_NEVER_RUN'
            when s.last_run_at < now() - make_interval(hours => s.frequency_hours * 2) then 'MAI_STALE'
            when s.last_status = 'completed_with_warnings' then 'MAI_WARNINGS'
            when s.last_status <> 'completed' then 'MAI_LAST_RUN_FAILED' else 'MAI_OK' end as health,
       (select count(*) from public.events e where e.source_type = 'mai' and e.metadata->>'mai_source_id' = s.source_id) as events_total,
       (select count(*) from public.events e where e.source_type = 'mai' and e.metadata->>'mai_source_id' = s.source_id
          and e.verification_status = 'pending') as events_pending,
       (select count(*) from public.events e where e.source_type = 'mai' and e.metadata->>'mai_source_id' = s.source_id
          and e.published) as events_published,
       (select count(*) from public.events e where e.source_type = 'mai' and e.metadata->>'mai_source_id' = s.source_id
          and (e.metadata->>'mai_disappeared')::boolean is true) as events_disappeared
  from public.mai_sources s;
revoke all on public.mai_source_health from anon, authenticated;

-- --------------------------------------------------------------------------------------------- A5
create or replace function public.mai_title_tokens(p_title text)
returns text[]
language sql
immutable
set search_path = ''
as $fn$
  select coalesce(array_agg(distinct w), '{}')
    from regexp_split_to_table(lower(regexp_replace(coalesce(p_title, ''), '[^[:alnum:]]+', ' ', 'g')), ' ') w
   where char_length(w) >= 5
     and w <> all (array['messina','concerto','spettacolo','natale','teatro','evento','eventi','edizione','tributo','musica',
       'musicale','stagione','mostra','festa','festival','processione','2026','2027','2028','dicembre','gennaio','febbraio',
       'giornata','serata','presso','palacultura','duomo','cattedrale','basilica','candlelight','immacolata','natalizia',
       'natalizie','natalizio','concezione','santa','santo','escursione','escursioni','villaggio','vergine','maria',
       'parrocchia','chiesa'])
$fn$;
revoke all on function public.mai_title_tokens(text) from public, anon, authenticated;
grant execute on function public.mai_title_tokens(text) to service_role;

create or replace function public.mai_flag_duplicates()
returns integer
language plpgsql
set search_path = ''
as $fn$
declare n integer;
begin
  -- Solo segnalazione per l'amministratore: nessun evento viene unito, nascosto o pubblicato.
  with ev as (
    select id, title, source_url, source_type, published,
           coalesce(metadata->>'mai_source_id', 'manuale:' || coalesce(source_type, 'altro')) as src,
           (starts_at at time zone 'Europe/Rome')::date as d,
           public.mai_title_tokens(title) as toks
      from public.events
     where verification_status <> 'rejected'
       and coalesce(ends_at, starts_at) >= now() - interval '1 day'
  ), cand as (
    select ev.* from ev join public.events e on e.id = ev.id
     where e.verification_status = 'pending' and e.published = false
  ), pairs as (
    select a.id, jsonb_agg(jsonb_build_object('id', b.id, 'source', b.src, 'title', b.title, 'url', b.source_url,
                                              'published', b.published) order by b.title, b.id) as dups
      from cand a join ev b on a.id <> b.id and a.d = b.d and a.toks && b.toks
                           and (a.src <> b.src or a.source_type <> 'mai')
     group by a.id
  ), upd as (
    update public.events e
       set metadata = case when p.dups is null then e.metadata - 'mai_possible_duplicates'
                           else e.metadata || jsonb_build_object('mai_possible_duplicates', p.dups) end
      from cand c left join pairs p on p.id = c.id
     where e.id = c.id and (e.metadata->'mai_possible_duplicates') is distinct from p.dups
     returning p.dups
  )
  select count(*) filter (where dups is not null) into n from upd;
  -- Gli eventi non più in revisione non portano segnalazioni vecchie.
  update public.events set metadata = metadata - 'mai_possible_duplicates'
   where metadata ? 'mai_possible_duplicates' and (verification_status <> 'pending' or published);
  return n;
end
$fn$;
revoke all on function public.mai_flag_duplicates() from public, anon, authenticated;
grant execute on function public.mai_flag_duplicates() to service_role;

-- -------------------------------------------------------------------------------------------- M11
-- Eventi rimasti in attesa dopo la loro data: escono dalla coda come scartati, con traccia di chi
-- ha deciso. Per gli appuntamenti MAI resta un tombstone, così la fonte non li ripropone.
create or replace function public.events_expire_past_pending(p_actor text)
returns integer
language plpgsql
set search_path = ''
as $fn$
declare n integer;
begin
  with expired as (
    update public.events e
       set verification_status = 'rejected',
           metadata = e.metadata || jsonb_build_object(
             'expired_in_review_at', now(),
             'admin_publication_log', coalesce(e.metadata->'admin_publication_log', '[]'::jsonb)
               || jsonb_build_array(jsonb_build_object('action', 'expire_past', 'at', now(), 'actor', left(coalesce(p_actor, 'admin'), 120))))
     where e.verification_status = 'pending' and e.published = false
       and (coalesce(e.ends_at, e.starts_at) at time zone 'Europe/Rome')::date < (now() at time zone 'Europe/Rome')::date
     returning e.source_type, e.metadata->>'mai_key' as mai_key, e.metadata->>'mai_source_id' as source_id, e.starts_at
  ), tomb as (
    insert into public.mai_discarded_events(mai_key, source_id, starts_at, reason, actor)
      select mai_key, source_id, starts_at, 'scaduto in revisione', left(coalesce(p_actor, 'admin'), 120)
        from expired where source_type = 'mai' and mai_key ~ '^[0-9a-f]{64}$'
      on conflict do nothing
  )
  select count(*) into n from expired;
  return n;
end
$fn$;
revoke all on function public.events_expire_past_pending(text) from public, anon, authenticated;
grant execute on function public.events_expire_past_pending(text) to service_role;

-- ------------------------------------------------------------------------------------------- Basso
create or replace function public.mai_restore(p jsonb)
returns jsonb
language plpgsql
set search_path = ''
as $f$
declare a int; c int; d int;
begin
  if p->>'schema' <> 'mai-backup/1' then raise exception 'MAI_RESTORE_SCHEMA'; end if;
  insert into public.mai_sources(source_id,name,url,category,territory,family,enabled,authorization_status,qualification_status,
         frequency_hours,max_requests,origin,notes,last_run_at,last_success_at,last_status,last_error,created_at,updated_at)
    select x.source_id,x.name,x.url,x.category,x.territory,x.family,x.enabled,x.authorization_status,x.qualification_status,
           x.frequency_hours,x.max_requests,x.origin,x.notes,x.last_run_at,x.last_success_at,x.last_status,x.last_error,x.created_at,x.updated_at
      from jsonb_populate_recordset(null::public.mai_sources, p->'mai_sources') x
    on conflict (source_id) do nothing;
  get diagnostics a = row_count;
  insert into public.mai_runs select * from jsonb_populate_recordset(null::public.mai_runs, p->'mai_runs') on conflict do nothing;
  insert into public.mai_discarded_events select * from jsonb_populate_recordset(null::public.mai_discarded_events, p->'mai_discarded_events') on conflict do nothing;
  get diagnostics c = row_count;
  -- «on conflict do nothing» senza bersaglio copre sia la chiave primaria sia events_mai_key_uidx.
  insert into public.events select * from jsonb_populate_recordset(null::public.events, p->'events') on conflict do nothing;
  get diagnostics d = row_count;
  return jsonb_build_object('sources_restored', a, 'tombstones_restored', c, 'events_restored', d);
end
$f$;
revoke all on function public.mai_restore(jsonb) from public, anon, authenticated;
grant execute on function public.mai_restore(jsonb) to service_role;

-- --------------------------------------------------------------------------------------------- M5
create or replace function public.consume_api_rate_limit(p_scope text, p_actor_hash text, p_max_attempts integer, p_window_seconds integer)
returns boolean
language plpgsql
set search_path to 'public'
as $function$
declare v_attempts integer;
begin
  if p_scope not in ('admin_login','contact','operator_application','operator_interest','analytics','calendar_import')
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
