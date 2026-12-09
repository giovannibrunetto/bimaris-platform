alter table public.experiences
 add column if not exists location_kind text,
 add column if not exists google_maps_place_id text;
alter table public.experiences
 add constraint experiences_location_kind_check
 check (location_kind is null or location_kind in ('venue','departure'));
comment on column public.experiences.location_kind is 'venue luogo di svolgimento, departure punto di ritrovo o partenza';
