create unique index if not exists experience_revisions_one_active_per_experience
  on public.experience_revisions(experience_id)
  where status in ('draft','pending','rejected','approved');

create index if not exists experience_revisions_operator_idx
  on public.experience_revisions(operator_id, updated_at desc);

alter table public.experience_revisions enable row level security;

create policy "operator members read own experience revisions"
on public.experience_revisions for select
to authenticated
using (
  exists (
    select 1 from public.operator_memberships membership
    where membership.operator_id = experience_revisions.operator_id
      and membership.user_id = auth.uid()
  )
);

create policy "operator owners create own experience revisions"
on public.experience_revisions for insert
to authenticated
with check (
  status = 'draft'
  and exists (
    select 1 from public.operator_memberships membership
    where membership.operator_id = experience_revisions.operator_id
      and membership.user_id = auth.uid()
      and membership.role in ('owner','manager')
  )
  and exists (
    select 1 from public.experiences experience
    where experience.id = experience_revisions.experience_id
      and experience.operator_id = experience_revisions.operator_id
      and experience.published = true
      and experience.review_status = 'approved'
  )
);

create policy "operator owners update editable experience revisions"
on public.experience_revisions for update
to authenticated
using (
  status in ('draft','rejected')
  and exists (
    select 1 from public.operator_memberships membership
    where membership.operator_id = experience_revisions.operator_id
      and membership.user_id = auth.uid()
      and membership.role in ('owner','manager')
  )
)
with check (
  status in ('draft','pending')
  and exists (
    select 1 from public.operator_memberships membership
    where membership.operator_id = experience_revisions.operator_id
      and membership.user_id = auth.uid()
      and membership.role in ('owner','manager')
  )
);

comment on table public.experience_revisions is
  'Proposed changes to a published experience. The approved public experience remains untouched until a revision is approved and applied.';
