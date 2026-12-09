create policy "b2b collaboration inserts start pending"
on public.experience_operators as restrictive for insert to authenticated
with check (
  role = 'participant'
  and approval_status = 'pending'
  and approved_at is null
  and invited_by_operator_id is not null
  and exists (
    select 1 from public.experiences e
    where e.id = experience_id
      and e.operator_id = invited_by_operator_id
      and e.published = false
      and e.review_status in ('draft','rejected')
  )
);
