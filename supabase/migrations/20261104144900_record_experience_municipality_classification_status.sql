alter table public.experiences
 add column if not exists territory_municipality_code text,
 add column if not exists territory_assignment_status text;
alter table public.experiences
 add constraint experiences_territory_assignment_status_check
 check (territory_assignment_status is null or territory_assignment_status in ('automatic','editorial','review','unavailable','outside'));
