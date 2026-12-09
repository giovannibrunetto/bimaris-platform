create policy "users read own profile" on public.user_profiles for select to authenticated using (user_id=(select auth.uid()));
create policy "users insert own profile" on public.user_profiles for insert to authenticated with check (user_id=(select auth.uid()));
create policy "users update own profile" on public.user_profiles for update to authenticated using (user_id=(select auth.uid())) with check (user_id=(select auth.uid()));
create policy "users read own interests" on public.user_interests for select to authenticated using (user_id=(select auth.uid()));
create policy "users insert own interests" on public.user_interests for insert to authenticated with check (user_id=(select auth.uid()));
create policy "users update own interests" on public.user_interests for update to authenticated using (user_id=(select auth.uid())) with check (user_id=(select auth.uid()));
