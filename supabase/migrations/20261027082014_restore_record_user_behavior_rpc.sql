create or replace function public.record_user_behavior(
  p_event_type text,
  p_content_type text default null,
  p_content_id text default null,
  p_interest_key text default null,
  p_weight numeric default 1,
  p_operator_id text default null,
  p_operator_name text default null,
  p_source_type text default null,
  p_source_id text default null,
  p_action_type text default null
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user_id uuid := auth.uid();
  v_weight numeric := greatest(-10, least(coalesce(p_weight, 1), 10));
  v_interest_key text := nullif(btrim(p_interest_key), '');
begin
  if v_user_id is null then
    raise exception 'authentication required' using errcode = '42501';
  end if;

  if nullif(btrim(p_event_type), '') is null or length(p_event_type) > 64 then
    raise exception 'invalid event type' using errcode = '22023';
  end if;

  insert into public.user_behavior_events (
    user_id, event_type, content_type, content_id, interest_key, weight,
    operator_id, operator_name, source_type, source_id, action_type
  ) values (
    v_user_id,
    left(btrim(p_event_type), 64),
    nullif(left(btrim(p_content_type), 64), ''),
    nullif(left(btrim(p_content_id), 200), ''),
    v_interest_key,
    v_weight,
    nullif(left(btrim(p_operator_id), 200), ''),
    nullif(left(btrim(p_operator_name), 200), ''),
    nullif(left(btrim(p_source_type), 64), ''),
    nullif(left(btrim(p_source_id), 200), ''),
    nullif(left(btrim(p_action_type), 64), '')
  );

  if v_interest_key is not null then
    insert into public.user_interests (user_id, interest_key, explicit_score, behavioral_score, updated_at)
    values (v_user_id, v_interest_key, 0, v_weight, now())
    on conflict (user_id, interest_key) do update
      set behavioral_score = public.user_interests.behavioral_score + excluded.behavioral_score,
          updated_at = now();
  end if;
end;
$$;

revoke all on function public.record_user_behavior(text,text,text,text,numeric,text,text,text,text,text) from public;
revoke all on function public.record_user_behavior(text,text,text,text,numeric,text,text,text,text,text) from anon;
grant execute on function public.record_user_behavior(text,text,text,text,numeric,text,text,text,text,text) to authenticated;
grant execute on function public.record_user_behavior(text,text,text,text,numeric,text,text,text,text,text) to service_role;
