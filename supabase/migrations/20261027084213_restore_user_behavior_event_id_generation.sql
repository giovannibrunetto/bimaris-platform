create sequence if not exists public.user_behavior_events_id_seq;
alter sequence public.user_behavior_events_id_seq owned by public.user_behavior_events.id;
alter table public.user_behavior_events alter column id set default nextval('public.user_behavior_events_id_seq'::regclass);
