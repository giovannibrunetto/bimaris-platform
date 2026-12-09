create index if not exists staging_analytics_events_user_idx on public.analytics_events(user_id);
create index if not exists staging_user_behavior_events_user_idx on public.user_behavior_events(user_id);
