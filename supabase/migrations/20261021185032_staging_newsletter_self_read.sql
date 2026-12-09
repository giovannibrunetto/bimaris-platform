create policy "users read own newsletter settings" on public.newsletter_preferences for select to authenticated using (user_id = (select auth.uid()));
