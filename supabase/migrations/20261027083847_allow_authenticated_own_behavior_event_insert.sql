create policy "authenticated insert own behavior events"
on public.user_behavior_events
for insert
to authenticated
with check (user_id = (select auth.uid()));
