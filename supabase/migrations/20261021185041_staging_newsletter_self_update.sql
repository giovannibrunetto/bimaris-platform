create policy "users update own newsletter settings" on public.newsletter_preferences for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
