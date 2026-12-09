-- Approved experiences may be temporarily unpublished while their content remains editable.
-- Revision creation and application therefore depend on approval state, not publication visibility.
drop policy if exists "operator owners create own experience revisions" on public.experience_revisions;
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
      and experience.review_status = 'approved'
  )
);
