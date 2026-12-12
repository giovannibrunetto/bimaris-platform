-- DS-MAI-FINAL-DELIVERY-04: one logical, atomic operation for MAI appointments.
-- * mai_approve_publish_event: pending + unpublished MAI event -> verified + published, in ONE statement
--   (no approved-but-unpublished state can result from an intermediate failure). Human action only:
--   it is callable by service_role from the authenticated admin route, never by the MAI ingestion.
-- * mai_withdraw_event: published event -> back to review (mode 'withdraw') or cancelled/rejected ('cancel').
-- Both are idempotent: a repeated call finds the guard false and returns 'stale' without writing.
-- Every transition is appended to metadata.admin_publication_log (action, at, actor).

create or replace function public.mai_approve_publish_event(p_id uuid, p_actor text)
returns text
language plpgsql
security invoker
set search_path = ''
as $$
declare n int;
begin
  update public.events e
     set verification_status = 'verified', published = true,
         metadata = e.metadata || jsonb_build_object(
           'admin_publication_log',
           (coalesce(e.metadata->'admin_publication_log', '[]'::jsonb)
             || jsonb_build_array(jsonb_build_object('action', 'approve_publish', 'at', now(), 'actor', left(coalesce(p_actor, 'admin'), 120))))
             )
   where e.id = p_id and e.source_type = 'mai' and e.verification_status = 'pending' and e.published = false;
  get diagnostics n = row_count;
  return case when n = 1 then 'published' else 'stale' end;
end $$;

create or replace function public.mai_withdraw_event(p_id uuid, p_actor text, p_mode text)
returns text
language plpgsql
security invoker
set search_path = ''
as $$
declare n int;
begin
  if p_mode not in ('withdraw', 'cancel') then raise exception 'MAI_WITHDRAW_MODE'; end if;
  update public.events e
     set published = false,
         verification_status = case when p_mode = 'cancel' then 'rejected' else 'pending' end,
         metadata = e.metadata || jsonb_build_object(
           'admin_publication_log',
           coalesce(e.metadata->'admin_publication_log', '[]'::jsonb)
             || jsonb_build_array(jsonb_build_object('action', p_mode, 'at', now(), 'actor', left(coalesce(p_actor, 'admin'), 120))))
   where e.id = p_id and e.source_type = 'mai' and e.published = true and e.verification_status = 'verified';
  get diagnostics n = row_count;
  return case when n = 1 then p_mode else 'stale' end;
end $$;

revoke all on function public.mai_approve_publish_event(uuid, text) from public, anon, authenticated;
revoke all on function public.mai_withdraw_event(uuid, text, text) from public, anon, authenticated;
grant execute on function public.mai_approve_publish_event(uuid, text) to service_role;
grant execute on function public.mai_withdraw_event(uuid, text, text) to service_role;

-- Invariant for MAI events: the only way out of review is approve+publish, reject, or withdraw/cancel.
-- A direct pending -> verified+unpublished transition (the legacy two-step flow) is refused.
create or replace function public.mai_guard_no_approved_unpublished() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.source_type = 'mai' and old.verification_status = 'pending' and new.verification_status = 'verified' and new.published = false then
    raise exception 'MAI_APPROVAL_REQUIRES_PUBLICATION';
  end if;
  return new;
end $$;
revoke all on function public.mai_guard_no_approved_unpublished() from public, anon, authenticated;
create or replace trigger mai_events_guard before update on public.events
  for each row when (new.source_type = 'mai') execute function public.mai_guard_no_approved_unpublished();
