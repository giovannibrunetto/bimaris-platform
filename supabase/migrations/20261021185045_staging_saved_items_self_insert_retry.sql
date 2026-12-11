create policy "users save own items" on public.user_saved_items for insert to authenticated with check (user_id = (select auth.uid()));
