create policy "users read own saved items" on public.user_saved_items for select to authenticated using (user_id=(select auth.uid()));
