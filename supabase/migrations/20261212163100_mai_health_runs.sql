-- Retain source warnings for the same run. Ignore unfinished runs.
create or replace view public.mai_source_health with (security_invoker=true) as
select s.source_id,s.name,s.enabled,s.authorization_status,s.qualification_status,
coalesce(r.finished_at,s.last_run_at) as last_run_at,
coalesce(r.status,s.last_status) as last_status,
case when r.finished_at is null then s.last_error else r.error end as last_error,
case when coalesce(r.finished_at,s.last_run_at) is null then 'MAI_NEVER_RUN'
when coalesce(r.finished_at,s.last_run_at)<now()-make_interval(hours=>s.frequency_hours*2) then 'MAI_STALE'
when coalesce(r.status,s.last_status)='completed_with_warnings' then 'MAI_WARNINGS'
when coalesce(r.status,s.last_status) is distinct from 'completed' then 'MAI_LAST_RUN_FAILED' else 'MAI_OK' end as health,
e.events_total,e.events_pending,e.events_published,e.events_disappeared
from public.mai_sources s left join lateral (
 select finished_at,case when status='stopped' then 'failed' when error is not null then 'completed_with_warnings' else status end as status,error
 from public.mai_runs where source_id=s.source_id and status in ('completed','stopped') and finished_at is not null and (s.last_run_at is null or started_at>s.last_run_at)
 order by finished_at desc,started_at desc,id desc limit 1
) r on true cross join lateral (
 select count(*) events_total,count(*) filter(where verification_status='pending') events_pending,
 count(*) filter(where published) events_published,count(*) filter(where (metadata->>'mai_disappeared')::boolean is true) events_disappeared
 from public.events where source_type='mai' and metadata->>'mai_source_id'=s.source_id
) e;
