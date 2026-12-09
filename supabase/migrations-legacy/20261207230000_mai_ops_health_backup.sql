-- MAI operations: source health (monitoring), disappeared-event detection, backup/restore of MAI data.
-- All functions are service-role only (no execute for anon/authenticated).

create or replace view public.mai_source_health with (security_invoker = true) as
select s.source_id, s.name, s.enabled, s.authorization_status, s.qualification_status, s.last_run_at, s.last_status,
       s.last_error,
       case when s.last_run_at is null then 'MAI_NEVER_RUN'
            when s.last_run_at < now() - make_interval(hours => s.frequency_hours * 2) then 'MAI_STALE'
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

-- After a COMPLETE successful run of a source: future events of that source that the run did not see are flagged
-- (never unpublished or edited automatically; the administrator decides).
create or replace function public.mai_flag_disappeared(p_source text, p_run uuid)
returns int language plpgsql set search_path = '' as $f$
declare n int;
begin
  update public.events e
     set metadata = e.metadata || jsonb_build_object('mai_disappeared', true, 'mai_disappeared_at', now())
   where e.source_type = 'mai' and e.metadata->>'mai_source_id' = p_source
     and coalesce(e.metadata->>'mai_run', '') <> p_run::text
     and coalesce(e.ends_at, e.starts_at) >= now()
     and coalesce((e.metadata->>'mai_disappeared')::boolean, false) = false;
  get diagnostics n = row_count;
  -- events seen again clear the flag
  update public.events e set metadata = e.metadata - 'mai_disappeared' - 'mai_disappeared_at'
   where e.source_type = 'mai' and e.metadata->>'mai_source_id' = p_source and e.metadata->>'mai_run' = p_run::text
     and e.metadata ? 'mai_disappeared';
  return n;
end $f$;

create or replace function public.mai_backup()
returns jsonb language sql stable set search_path = '' as $f$
  select jsonb_build_object(
    'schema', 'mai-backup/1', 'taken_at', now(),
    'mai_sources', coalesce((select jsonb_agg(to_jsonb(s) - 'host') from public.mai_sources s), '[]'::jsonb),
    'mai_runs', coalesce((select jsonb_agg(to_jsonb(r)) from public.mai_runs r), '[]'::jsonb),
    'mai_discarded_events', coalesce((select jsonb_agg(to_jsonb(d)) from public.mai_discarded_events d), '[]'::jsonb),
    'events', coalesce((select jsonb_agg(to_jsonb(e)) from public.events e where e.source_type = 'mai'), '[]'::jsonb));
$f$;

create or replace function public.mai_restore(p jsonb)
returns jsonb language plpgsql set search_path = '' as $f$
declare a int; b int; c int; d int;
begin
  if p->>'schema' <> 'mai-backup/1' then raise exception 'MAI_RESTORE_SCHEMA'; end if;
  insert into public.mai_sources(source_id,name,url,category,territory,family,enabled,authorization_status,qualification_status,
         frequency_hours,max_requests,origin,notes,last_run_at,last_success_at,last_status,last_error,created_at,updated_at)
    select x.source_id,x.name,x.url,x.category,x.territory,x.family,x.enabled,x.authorization_status,x.qualification_status,
           x.frequency_hours,x.max_requests,x.origin,x.notes,x.last_run_at,x.last_success_at,x.last_status,x.last_error,x.created_at,x.updated_at
      from jsonb_populate_recordset(null::public.mai_sources, p->'mai_sources') x
    on conflict (source_id) do nothing;
  get diagnostics a = row_count;
  insert into public.mai_runs select * from jsonb_populate_recordset(null::public.mai_runs, p->'mai_runs') on conflict (id) do nothing;
  insert into public.mai_discarded_events select * from jsonb_populate_recordset(null::public.mai_discarded_events, p->'mai_discarded_events') on conflict do nothing;
  get diagnostics c = row_count;
  insert into public.events select * from jsonb_populate_recordset(null::public.events, p->'events') on conflict (id) do nothing;
  get diagnostics d = row_count;
  return jsonb_build_object('sources_restored', a, 'tombstones_restored', c, 'events_restored', d);
end $f$;

revoke all on function public.mai_flag_disappeared(text, uuid), public.mai_backup(), public.mai_restore(jsonb) from public, anon, authenticated;
grant execute on function public.mai_flag_disappeared(text, uuid), public.mai_backup(), public.mai_restore(jsonb) to service_role;
