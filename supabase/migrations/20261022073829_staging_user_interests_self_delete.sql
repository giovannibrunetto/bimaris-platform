create policy "users delete own interests" on public.user_interests for delete to authenticated using (user_id = (select auth.uid()));
