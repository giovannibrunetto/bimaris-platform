create policy "members read own memberships" on public.operator_memberships for select to authenticated using (user_id=(select auth.uid()));
