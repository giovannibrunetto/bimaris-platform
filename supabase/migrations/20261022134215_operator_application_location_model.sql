alter table public.operator_applications
  add column if not exists operating_mode text,
  add column if not exists google_place_id text,
  add column if not exists latitude double precision,
  add column if not exists longitude double precision;

alter table public.operator_applications
  drop constraint if exists operator_applications_operating_mode_check;

alter table public.operator_applications
  add constraint operator_applications_operating_mode_check
  check (operating_mode is null or operating_mode in ('fixed','itinerant','both'));
