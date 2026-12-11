-- Prove delle regole di accesso (RLS) sulle tabelle principali.
-- Da eseguire SOLO su un database di prova ricostruito dalle migrazioni (mai su Staging o Produzione).
-- Tutto avviene in una transazione annullata alla fine:
--   psql -X -v ON_ERROR_STOP=1 -f supabase/tests/access_rules.sql
-- Ogni controllo fallito solleva un'eccezione con il nome del caso.
begin;

create temp table access_checks(name text);
grant all on access_checks to anon, authenticated;

create function pg_temp.check_access(p_name text, p_ok boolean) returns void language plpgsql as $$
begin
  if p_ok is distinct from true then raise exception 'test fallito: %', p_name; end if;
  insert into access_checks values (p_name);
end $$;
grant execute on function pg_temp.check_access(text, boolean) to anon, authenticated;

-- 1. Controlli strutturali: valgono per ogni tabella e funzione, anche quelle aggiunte in futuro.
select pg_temp.check_access('RLS attiva su ogni tabella di public, security, survey_private, mai_private',
  not exists (
    select 1 from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where c.relkind in ('r', 'p') and not c.relrowsecurity
      and n.nspname in ('public', 'security', 'survey_private', 'mai_private')
      -- Registro interno della sveglia MAI: schema non esposto, nessun permesso ad anon e authenticated (vedi sotto).
      and (n.nspname, c.relname) <> ('mai_private', 'dispatch_log')));

select pg_temp.check_access('schemi privati non raggiungibili da anon e authenticated',
  not exists (
    select 1 from unnest(array['security', 'survey_private', 'mai_private']) s(nsp)
    where exists (select 1 from pg_namespace where nspname = s.nsp)
      and (has_schema_privilege('anon', s.nsp, 'USAGE') or has_schema_privilege('authenticated', s.nsp, 'USAGE'))));

select pg_temp.check_access('le viste di public rispettano le regole di chi legge (security_invoker)',
  not exists (
    select 1 from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind = 'v'
      and not coalesce('security_invoker=true' = any(c.reloptions), false)
      and (has_table_privilege('anon', c.oid, 'SELECT') or has_table_privilege('authenticated', c.oid, 'SELECT'))));

select pg_temp.check_access('nessuna funzione SECURITY DEFINER di public eseguibile da anon',
  not exists (
    select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.prosecdef and has_function_privilege('anon', p.oid, 'EXECUTE')));

select pg_temp.check_access('ogni funzione SECURITY DEFINER fissa il search_path',
  not exists (
    select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname in ('public', 'security', 'survey_private', 'mai_private') and p.prosecdef
      and not exists (select 1 from unnest(coalesce(p.proconfig, '{}')) c where c like 'search_path=%')));

-- 2. Dati di prova sintetici.
insert into auth.users (id, email, aud, role)
values ('00000000-0000-4000-a000-0000000000a1', 'titolare-a@example.invalid', 'authenticated', 'authenticated'),
       ('00000000-0000-4000-a000-0000000000b1', 'titolare-b@example.invalid', 'authenticated', 'authenticated'),
       ('00000000-0000-4000-a000-0000000000c1', 'visitatore@example.invalid', 'authenticated', 'authenticated');

insert into public.operators (id, slug, name, selection_status, published)
values ('00000000-0000-4000-b000-00000000000a', 'test-operatore-a', 'Operatore A', 'selected', true),
       ('00000000-0000-4000-b000-00000000000b', 'test-operatore-b', 'Operatore B', 'draft', false);

insert into public.operator_memberships (operator_id, user_id, role)
values ('00000000-0000-4000-b000-00000000000a', '00000000-0000-4000-a000-0000000000a1', 'owner'),
       ('00000000-0000-4000-b000-00000000000b', '00000000-0000-4000-a000-0000000000b1', 'owner');

insert into public.experiences (id, operator_id, slug, name, review_status, published)
values ('00000000-0000-4000-c000-00000000000a', '00000000-0000-4000-b000-00000000000a', 'test-esperienza-pubblica', 'Pubblica', 'approved', true),
       ('00000000-0000-4000-c000-00000000000b', '00000000-0000-4000-b000-00000000000a', 'test-bozza-a', 'Bozza di A', 'draft', false),
       ('00000000-0000-4000-c000-00000000000c', '00000000-0000-4000-b000-00000000000b', 'test-bozza-b', 'Bozza di B', 'draft', false);

-- 3. Visitatore anonimo.
set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);

select pg_temp.check_access('anon vede l''esperienza pubblicata e approvata',
  exists (select 1 from public.experiences where slug = 'test-esperienza-pubblica'));
select pg_temp.check_access('anon non vede le bozze',
  not exists (select 1 from public.experiences where slug in ('test-bozza-a', 'test-bozza-b')));
select pg_temp.check_access('anon vede solo gli operatori selezionati e pubblicati',
  (select array_agg(slug order by slug) from public.operators where slug like 'test-operatore-%') = array['test-operatore-a']);
select pg_temp.check_access('anon non legge le iscrizioni degli operatori',
  not exists (select 1 from public.operator_memberships));

do $$
declare blocked boolean := false;
begin
  begin
    insert into public.experiences (slug, name) values ('test-intrusa', 'Intrusa');
  exception when insufficient_privilege then blocked := true;
  end;
  perform pg_temp.check_access('anon non può creare esperienze', blocked);
end $$;

update public.experiences set name = 'Modificata da anon' where slug like 'test-%';
delete from public.experiences where slug like 'test-%';

reset role;
select pg_temp.check_access('anon non modifica né cancella esperienze',
  (select count(*) from public.experiences where slug like 'test-%' and name not like 'Modificata%') = 3);

-- 4. Titolare dell'operatore A.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-0000000000a1","role":"authenticated"}', true);

select pg_temp.check_access('il titolare A vede la propria bozza',
  exists (select 1 from public.experiences where slug = 'test-bozza-a'));
select pg_temp.check_access('il titolare A non vede la bozza di B',
  not exists (select 1 from public.experiences where slug = 'test-bozza-b'));
select pg_temp.check_access('il titolare A non vede l''operatore B non pubblicato',
  not exists (select 1 from public.operators where slug = 'test-operatore-b'));
select pg_temp.check_access('il titolare A vede solo la propria iscrizione',
  (select count(*) from public.operator_memberships) = 1);

update public.experiences set name = 'Modificata da A' where slug = 'test-bozza-b';
update public.experiences set name = 'Modificata da A' where slug = 'test-esperienza-pubblica';
delete from public.experiences where slug = 'test-bozza-b';

do $$
declare blocked boolean := false;
begin
  begin
    insert into public.experiences (operator_id, slug, name, review_status, published)
    values ('00000000-0000-4000-b000-00000000000b', 'test-per-conto-di-b', 'Per conto di B', 'draft', false);
  exception when insufficient_privilege or check_violation then blocked := true;
  end;
  perform pg_temp.check_access('il titolare A non crea esperienze per l''operatore B', blocked);
end $$;

do $$
declare blocked boolean := false;
begin
  begin
    insert into public.experiences (operator_id, slug, name, review_status, published)
    values ('00000000-0000-4000-b000-00000000000a', 'test-auto-pubblicata', 'Auto-pubblicata', 'approved', true);
  exception when insufficient_privilege or check_violation then blocked := true;
  end;
  perform pg_temp.check_access('il titolare A non si auto-pubblica un''esperienza', blocked);
end $$;

do $$
declare blocked boolean := false;
begin
  begin
    insert into public.operator_memberships (operator_id, user_id, role)
    values ('00000000-0000-4000-b000-00000000000b', '00000000-0000-4000-a000-0000000000a1', 'owner');
  exception when insufficient_privilege then blocked := true;
  end;
  perform pg_temp.check_access('il titolare A non si iscrive da solo all''operatore B', blocked);
end $$;

reset role;
select pg_temp.check_access('il titolare A non modifica la bozza di B né l''esperienza già pubblicata',
  (select count(*) from public.experiences where slug like 'test-%' and name like 'Modificata%') = 0);
select pg_temp.check_access('il titolare A non cancella la bozza di B',
  exists (select 1 from public.experiences where slug = 'test-bozza-b'));

-- 5. Utente registrato senza operatore.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-0000000000c1","role":"authenticated"}', true);

select pg_temp.check_access('un utente qualsiasi non vede bozze di nessuno',
  not exists (select 1 from public.experiences where slug in ('test-bozza-a', 'test-bozza-b')));
select pg_temp.check_access('un utente qualsiasi non vede profili altrui',
  not exists (select 1 from public.user_profiles where user_id <> '00000000-0000-4000-a000-0000000000c1'));

do $$
declare blocked boolean := false;
begin
  begin
    insert into public.favorites (user_id, experience_id)
    values ('00000000-0000-4000-a000-0000000000a1', '00000000-0000-4000-c000-00000000000a');
  exception when insufficient_privilege then blocked := true;
  end;
  perform pg_temp.check_access('un utente non salva preferiti a nome di un altro', blocked);
end $$;

reset role;
select 'access_rules: ' || count(*) || ' prove superate' as esito from access_checks;
rollback;
