create policy "operator owners can read own experience interests"
on public.experience_discovery_intents
for select
to authenticated
using (
  exists (
    select 1
    from public.experiences e
    join public.operator_memberships m on m.operator_id = e.operator_id
    where e.id = experience_discovery_intents.experience_id
      and m.user_id = (select auth.uid())
      and m.role = any (array['owner'::text,'manager'::text])
  )
);

create policy "operator owners can add own experience interests"
on public.experience_discovery_intents
for insert
to authenticated
with check (
  exists (
    select 1
    from public.experiences e
    join public.operator_memberships m on m.operator_id = e.operator_id
    where e.id = experience_discovery_intents.experience_id
      and e.published = false
      and e.review_status = any (array['draft'::text,'rejected'::text])
      and m.user_id = (select auth.uid())
      and m.role = any (array['owner'::text,'manager'::text])
  )
);

create policy "operator owners can remove own experience interests"
on public.experience_discovery_intents
for delete
to authenticated
using (
  exists (
    select 1
    from public.experiences e
    join public.operator_memberships m on m.operator_id = e.operator_id
    where e.id = experience_discovery_intents.experience_id
      and e.published = false
      and e.review_status = any (array['draft'::text,'rejected'::text])
      and m.user_id = (select auth.uid())
      and m.role = any (array['owner'::text,'manager'::text])
  )
);
