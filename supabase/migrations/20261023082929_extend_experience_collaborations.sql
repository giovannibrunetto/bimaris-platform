alter table public.experience_operators
  add column if not exists activity_label text,
  add column if not exists approval_status text not null default 'pending',
  add column if not exists approved_at timestamptz,
  add column if not exists invited_by_operator_id uuid references public.operators(id) on delete set null,
  add column if not exists updated_at timestamptz not null default now();

alter table public.experience_operators
  drop constraint if exists experience_operators_role_check;
alter table public.experience_operators
  add constraint experience_operators_role_check check (role in ('editor','participant'));

alter table public.experience_operators
  drop constraint if exists experience_operators_approval_status_check;
alter table public.experience_operators
  add constraint experience_operators_approval_status_check check (approval_status in ('pending','accepted','rejected'));

create index if not exists experience_operators_operator_status_idx
  on public.experience_operators(operator_id, approval_status);

alter table public.experience_operators enable row level security;

drop policy if exists "published participants or operator members read" on public.experience_operators;
drop policy if exists "experience editor manages collaborators" on public.experience_operators;
drop policy if exists "participant responds to collaboration" on public.experience_operators;
drop policy if exists "collaboration participants read" on public.experience_operators;

create policy "collaboration participants read"
on public.experience_operators for select
to anon, authenticated
using (
  exists (
    select 1 from public.experiences e
    where e.id = experience_operators.experience_id
      and e.published = true and e.review_status = 'approved'
  )
  or exists (
    select 1 from public.operator_memberships m
    where m.operator_id = experience_operators.operator_id
      and m.user_id = (select auth.uid())
  )
  or exists (
    select 1 from public.experiences e
    join public.operator_memberships m on m.operator_id = e.operator_id
    where e.id = experience_operators.experience_id
      and m.user_id = (select auth.uid())
      and m.role in ('owner','manager')
  )
);

create policy "experience editor manages collaborators"
on public.experience_operators for insert
to authenticated
with check (
  exists (
    select 1 from public.experiences e
    join public.operator_memberships m on m.operator_id = e.operator_id
    where e.id = experience_operators.experience_id
      and m.user_id = (select auth.uid())
      and m.role in ('owner','manager')
      and e.published = false
      and e.review_status in ('draft','rejected')
  )
);

create policy "experience editor removes collaborators"
on public.experience_operators for delete
to authenticated
using (
  exists (
    select 1 from public.experiences e
    join public.operator_memberships m on m.operator_id = e.operator_id
    where e.id = experience_operators.experience_id
      and m.user_id = (select auth.uid())
      and m.role in ('owner','manager')
      and e.published = false
      and e.review_status in ('draft','rejected')
  )
);

create policy "experience editor updates collaborators"
on public.experience_operators for update
to authenticated
using (
  exists (
    select 1 from public.experiences e
    join public.operator_memberships m on m.operator_id = e.operator_id
    where e.id = experience_operators.experience_id
      and m.user_id = (select auth.uid())
      and m.role in ('owner','manager')
      and e.published = false
      and e.review_status in ('draft','rejected')
  )
)
with check (
  exists (
    select 1 from public.experiences e
    join public.operator_memberships m on m.operator_id = e.operator_id
    where e.id = experience_operators.experience_id
      and m.user_id = (select auth.uid())
      and m.role in ('owner','manager')
      and e.published = false
      and e.review_status in ('draft','rejected')
  )
);

grant select, insert, update, delete on public.experience_operators to authenticated;
grant select on public.experience_operators to anon;
