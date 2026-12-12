-- Existing guard_partner_collaboration_update enforces immutable fields and decision transitions.
create policy partner_response_pending on public.experience_operators
for update to authenticated
using (role='participant' and approval_status='pending' and exists (
 select 1 from public.operator_memberships m where m.operator_id=experience_operators.operator_id
 and m.user_id=(select auth.uid()) and m.role in ('owner','manager')))
with check (role='participant' and approval_status in ('accepted','rejected') and exists (
 select 1 from public.operator_memberships m where m.operator_id=experience_operators.operator_id
 and m.user_id=(select auth.uid()) and m.role in ('owner','manager')));
