-- Prove della migrazione 20261209160000_review_fixes_mai_operational.sql.
-- Da eseguire su un database di prova (mai su Staging o Produzione), dentro una transazione annullata:
--   psql -v ON_ERROR_STOP=1 -1 -f supabase/tests/review_fixes_mai.sql
-- Ogni controllo fallito solleva un'eccezione con il nome del caso.
begin;

insert into public.mai_sources(source_id, name, url, enabled, authorization_status)
values ('TEST:esempio', 'Fonte di prova', 'https://www.esempio.it/eventi', true, 'authorized');

-- A3: un lotto con righe non valide prosegue; l'host è confrontato senza www, maiuscole e porta.
do $t$
declare res jsonb; good text := repeat('a', 64); good2 text := repeat('b', 64); h text := repeat('c', 64);
begin
  res := public.mai_ingest_events('TEST:esempio', gen_random_uuid(), jsonb_build_array(
    jsonb_build_object('mai_key', good, 'facts_hash', h, 'title', 'Concerto di prova', 'starts_at', (now() + interval '3 days')::text,
                       'source_url', 'https://ESEMPIO.it:443/eventi/1'),
    jsonb_build_object('mai_key', good2, 'facts_hash', h, 'title', 'Altro sito', 'starts_at', (now() + interval '3 days')::text,
                       'source_url', 'https://altro.it/x'),
    jsonb_build_object('mai_key', repeat('d', 64), 'facts_hash', h, 'title', 'Data rotta', 'starts_at', 'domani sera',
                       'source_url', 'https://www.esempio.it/eventi/2'),
    jsonb_build_object('mai_key', 'corta', 'facts_hash', h, 'title', 'Chiave rotta', 'starts_at', (now() + interval '3 days')::text,
                       'source_url', 'https://www.esempio.it/eventi/3')));
  if (res->>'new')::int <> 1 then raise exception 'A3 nuovo atteso 1: %', res; end if;
  if (res->>'rejected')::int <> 3 then raise exception 'A3 scartati attesi 3: %', res; end if;
  if (select last_status from public.mai_sources where source_id = 'TEST:esempio') <> 'completed_with_warnings' then
    raise exception 'A3 stato fonte con avvisi atteso';
  end if;
  if (select health from public.mai_source_health where source_id = 'TEST:esempio') <> 'MAI_WARNINGS' then
    raise exception 'A3 salute MAI_WARNINGS attesa';
  end if;
end $t$;

-- A5: lo stesso appuntamento inserito a mano viene segnalato; una seconda esecuzione non riscrive nulla.
do $t$
declare n int;
begin
  insert into public.events(title, starts_at, published, verification_status, source_type, metadata)
  values ('Concerto di prova al Vittorio', (select starts_at from public.events where metadata->>'mai_key' = repeat('a', 64)),
          false, 'pending', 'admin', '{}'::jsonb);
  n := public.mai_flag_duplicates();
  if n <> 2 then raise exception 'A5 attese 2 segnalazioni, trovate %', n; end if;
  n := public.mai_flag_duplicates();
  if n <> 0 then raise exception 'A5 seconda esecuzione non deve riscrivere, trovate %', n; end if;
end $t$;

-- M11: un evento in attesa già passato esce dalla coda; un MAI lascia il tombstone.
do $t$
declare n int;
begin
  insert into public.events(title, starts_at, published, verification_status, source_type, metadata)
  values ('Evento passato', now() - interval '5 days', false, 'pending', 'mai',
          jsonb_build_object('mai_key', repeat('e', 64), 'mai_source_id', 'TEST:esempio'));
  n := public.events_expire_past_pending('test');
  if n <> 1 then raise exception 'M11 atteso 1 evento scaduto, trovati %', n; end if;
  if not exists (select 1 from public.mai_discarded_events where mai_key = repeat('e', 64)) then
    raise exception 'M11 tombstone atteso';
  end if;
end $t$;

-- Ripristino: un backup che contiene un evento già presente non fallisce.
do $t$
declare b jsonb; res jsonb;
begin
  b := public.mai_backup();
  res := public.mai_restore(b);
  if (res->>'events_restored')::int <> 0 then raise exception 'ripristino: nessun evento nuovo atteso %', res; end if;
end $t$;

-- A1: l'operatore non può cambiare colonne riservate.
do $t$
declare op uuid := gen_random_uuid(); u uuid := gen_random_uuid(); x uuid; blocked boolean := false;
begin
  insert into auth.users(id, email) values (u, 'operatore@example.invalid');
  insert into public.operators(id, slug, name) values (op, 'operatore-prova', 'Operatore prova');
  insert into public.operator_memberships(operator_id, user_id, role) values (op, u, 'owner');
  perform set_config('request.jwt.claim.sub', u::text, true);
  perform set_config('request.jwt.claim.role', 'authenticated', true);
  set local role authenticated;
  insert into public.experiences(operator_id, slug, name, featured, experience_origin, territory_assignment_status, review_status, published)
  values (op, 'prova-a1', 'Prova A1', true, 'bimaris', 'editorial', 'draft', false) returning id into x;
  reset role;
  if (select featured or experience_origin <> 'operator' or territory_assignment_status <> 'review' from public.experiences where id = x) then
    raise exception 'A1 inserimento: colonne riservate non normalizzate';
  end if;
  set local role authenticated;
  begin
    update public.experiences set featured = true where id = x;
  exception when insufficient_privilege then blocked := true;
  end;
  update public.experiences set name = 'Prova A1 modificata' where id = x;
  reset role;
  if not blocked then raise exception 'A1 aggiornamento di featured non bloccato'; end if;
  if (select name from public.experiences where id = x) <> 'Prova A1 modificata' then
    raise exception 'A1 le colonne ordinarie devono restare modificabili';
  end if;
end $t$;

select 'review_fixes_mai: tutte le prove superate' as esito;
rollback;
