alter table public.experience_revisions drop constraint if exists experience_revisions_status_check;
alter table public.experience_revisions add constraint experience_revisions_status_check check (status = any (array['draft'::text,'pending'::text,'approved'::text,'rejected'::text,'applied'::text]));
