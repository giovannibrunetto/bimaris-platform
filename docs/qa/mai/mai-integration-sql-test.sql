\set ON_ERROR_STOP 1
begin;
insert into public.mai_sources(source_id,name,url,origin,authorization_status,enabled) values('TERR-05/v5:MAI-SRC-027','Associazione PFM','https://www.associazionepfm.it/escursioni/events/','registry_master','authorized',true) on conflict (source_id) do update set authorization_status='authorized', enabled=true;
do $$ begin
  begin insert into public.mai_sources(source_id,name,url,enabled) values('X-1','Test','https://example.org/',true); raise exception 'NO_GUARD';
  exception when check_violation then null; end;
end $$;
set local role service_role;
select public.mai_ingest_events('TERR-05/v5:MAI-SRC-027', null, '[{"mai_key":"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa","facts_hash":"1111111111111111111111111111111111111111111111111111111111111111","title":"Escursione Dinnammare","starts_at":"2026-12-13T08:30:00+01:00","source_url":"https://www.associazionepfm.it/escursioni/event/x/"}]'::jsonb) as first;
select public.mai_ingest_events('TERR-05/v5:MAI-SRC-027', null, '[{"mai_key":"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa","facts_hash":"1111111111111111111111111111111111111111111111111111111111111111","title":"Escursione Dinnammare","starts_at":"2026-12-13T08:30:00+01:00","source_url":"https://www.associazionepfm.it/escursioni/event/x/"}]'::jsonb) as replay;
select public.mai_ingest_events('TERR-05/v5:MAI-SRC-027', null, '[{"mai_key":"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa","facts_hash":"2222222222222222222222222222222222222222222222222222222222222222","title":"Escursione Dinnammare (rinviata)","starts_at":"2026-12-14T08:30:00+01:00","source_url":"https://www.associazionepfm.it/escursioni/event/x/"}]'::jsonb) as changed_pending;
reset role;
update public.events set verification_status='verified' where source_type='mai';
set local role service_role;
select public.mai_ingest_events('TERR-05/v5:MAI-SRC-027', null, '[{"mai_key":"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa","facts_hash":"3333333333333333333333333333333333333333333333333333333333333333","title":"Altro titolo","starts_at":"2026-12-15T08:30:00+01:00","source_url":"https://www.associazionepfm.it/escursioni/event/x/"}]'::jsonb) as after_review;
do $$ begin
  begin perform public.mai_ingest_events('TERR-05/v5:MAI-SRC-027', null, '[{"mai_key":"bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb","facts_hash":"1111111111111111111111111111111111111111111111111111111111111111","title":"X","starts_at":"2026-12-13T08:30:00+01:00","source_url":"https://evil.example/x"}]'::jsonb); raise exception 'NO_ORIGIN_GUARD';
  exception when raise_exception then if sqlerrm<>'MAI_ROW_ORIGIN' then raise; end if; end;
end $$;
reset role;
select title, starts_at, verification_status, published, metadata->>'mai_revision' rev, metadata ? 'mai_pending_update' flagged from public.events where source_type='mai';
select has_table_privilege('anon','public.mai_sources','select') anon_sel, has_table_privilege('authenticated','public.mai_runs','select') auth_sel, has_function_privilege('anon','public.mai_ingest_events(text,uuid,jsonb)','execute') anon_exec, has_function_privilege('authenticated','public.mai_ingest_events(text,uuid,jsonb)','execute') auth_exec;
rollback;
