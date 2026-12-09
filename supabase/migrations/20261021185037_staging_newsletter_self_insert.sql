create policy "users create own newsletter settings" on public.newsletter_preferences for insert to authenticated with check (user_id = (select auth.uid()));
