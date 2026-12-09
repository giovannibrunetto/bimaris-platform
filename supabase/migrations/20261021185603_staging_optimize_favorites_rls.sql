alter policy "users manage own favorites" on public.favorites using ((select auth.uid())=user_id) with check ((select auth.uid())=user_id);
