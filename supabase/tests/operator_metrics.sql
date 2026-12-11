-- Prove delle statistiche dell'Area Operatore (get_operator_action_metrics).
-- Da eseguire SOLO su un database di prova ricostruito dalle migrazioni.
-- Tutto avviene in una transazione annullata alla fine.
begin;

create function pg_temp.check(p_name text, p_ok boolean) returns void language plpgsql as $$
begin
  if p_ok is distinct from true then raise exception 'test fallito: %', p_name; end if;
end $$;

insert into public.analytics_events(event_name, anonymous_id, properties, created_at) values
  -- Persona A: 3 clic WhatsApp, 1 Prenota, vede la scheda 2 volte e un'esperienza.
  ('whatsapp_click', 'test-a', '{"operator_id":"test-op","action_type":"whatsapp"}', now() - interval '1 day'),
  ('whatsapp_click', 'test-a', '{"operator_id":"test-op","action_type":"whatsapp"}', now() - interval '1 day'),
  ('whatsapp_click', 'test-a', '{"operator_id":"test-op","action_type":"whatsapp"}', now() - interval '2 days'),
  ('booking_click',  'test-a', '{"operator_id":"test-op","action_type":"booking"}',  now() - interval '2 days'),
  ('operator_view',  'test-a', '{"slug":"test-op"}', now() - interval '1 day'),
  ('operator_view',  'test-a', '{"slug":"test-op","operator_id":"test-op"}', now() - interval '1 day'),
  ('experience_view','test-a', '{"operator_id":"test-op","action_type":"view"}', now() - interval '1 day'),
  -- Persona B: un'email e una telefonata.
  ('phone_click', 'test-b', '{"operator_id":"test-op","action_type":"email"}', now() - interval '3 days'),
  ('phone_click', 'test-b', '{"operator_id":"test-op","action_type":"phone"}', now() - interval '3 days'),
  -- Persona C: clic vecchio (fuori dai 30 giorni) e clic per un altro operatore.
  ('whatsapp_click', 'test-c', '{"operator_id":"test-op","action_type":"whatsapp"}', now() - interval '40 days'),
  ('whatsapp_click', 'test-c', '{"operator_id":"altro-op","action_type":"whatsapp"}', now() - interval '1 day'),
  -- Un evento recentissimo di un altro operatore non deve spostare la finestra.
  ('page_view', 'test-d', '{}', now());

create temp table m as select * from public.get_operator_action_metrics(array['test-op'], 30);

select pg_temp.check('una sola riga, solo per l''operatore richiesto', (select count(*) = 1 and bool_and(operator_slug = 'test-op') from m));
select pg_temp.check('WhatsApp a persone uniche (3 clic di A = 1)', (select whatsapp = 1 from m));
select pg_temp.check('clic fuori dai 30 giorni esclusi', (select whatsapp = 1 from m));
select pg_temp.check('Prenota', (select booking = 1 from m));
select pg_temp.check('Chiama ed Email separati', (select phone = 1 and email = 1 from m));
select pg_temp.check('persone che hanno contattato = A e B', (select contacts = 2 from m));
select pg_temp.check('persone che hanno visto = 1, visualizzazioni = 3', (select viewers = 1 and views = 3 from m));
select pg_temp.check('nessun dato di un altro operatore', not exists (select 1 from public.get_operator_action_metrics(array['test-op'], 30) where operator_slug = 'altro-op'));
select pg_temp.check('non eseguibile da anon e authenticated',
  not has_function_privilege('anon', 'public.get_operator_action_metrics(text[], integer)', 'EXECUTE')
  and not has_function_privilege('authenticated', 'public.get_operator_action_metrics(text[], integer)', 'EXECUTE'));

rollback;
