alter table public.experiences add constraint experiences_review_status_check check (review_status in ('draft','pending','approved','rejected'));
alter table public.experience_revisions add constraint experience_revisions_status_check check (status in ('draft','pending','approved','rejected'));
alter table public.operator_revisions add constraint operator_revisions_status_check check (status in ('pending','approved','rejected'));
alter table public.operator_memberships add constraint operator_memberships_role_check check (role in ('owner','manager','editor'));
alter table public.operators add constraint operators_published_requires_selection check ((published = false) or (selection_status = 'selected'));
