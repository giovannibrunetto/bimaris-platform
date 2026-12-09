create policy "users remove own saved items" on public.user_saved_items for delete to authenticated using (user_id = (select auth.uid()));
