create table if not exists public.discovery_intents (
  key text primary key,
  label text not null,
  active boolean not null default true,
  sort_order smallint not null default 0
);

insert into public.discovery_intents (key, label, sort_order) values
  ('culture','Cultura',10),
  ('food-wine','Sapori',20),
  ('nature','Natura',30),
  ('sea','Mare',40),
  ('adventure','Avventura',50),
  ('relax','Relax',60),
  ('stories-places','Storie e luoghi',70)
on conflict (key) do update set label = excluded.label, sort_order = excluded.sort_order;

alter table public.discovery_intents enable row level security;
create policy "public read active discovery intents"
on public.discovery_intents for select
to anon, authenticated
using (active = true);

create table if not exists public.experience_discovery_profiles (
  experience_id uuid primary key references public.experiences(id) on delete cascade,
  audiences text[] not null default '{}'::text[],
  children_allowed boolean,
  minimum_age smallint,
  environment text,
  booking_requirement text not null default 'none',
  booking_notice_hours integer not null default 0,
  discovery_active boolean not null default false,
  editorial_weight smallint not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint experience_discovery_audiences_check check (audiences <@ array['solo','couple','friends','family']::text[]),
  constraint experience_discovery_environment_check check (environment is null or environment in ('indoor','outdoor','mixed')),
  constraint experience_discovery_booking_check check (booking_requirement in ('none','recommended','required')),
  constraint experience_discovery_notice_check check (booking_notice_hours >= 0),
  constraint experience_discovery_min_age_check check (minimum_age is null or minimum_age >= 0),
  constraint experience_discovery_editorial_weight_check check (editorial_weight between 0 and 5)
);

alter table public.experience_discovery_profiles enable row level security;
create policy "public read active experience discovery profiles"
on public.experience_discovery_profiles for select
to anon, authenticated
using (discovery_active = true);

create table if not exists public.experience_discovery_intents (
  experience_id uuid not null references public.experiences(id) on delete cascade,
  intent_key text not null references public.discovery_intents(key) on update cascade on delete restrict,
  weight numeric(3,2) not null default 1.00,
  primary key (experience_id, intent_key),
  constraint experience_discovery_intent_weight_check check (weight > 0 and weight <= 1)
);

alter table public.experience_discovery_intents enable row level security;
create policy "public read experience discovery intents"
on public.experience_discovery_intents for select
to anon, authenticated
using (
  exists (
    select 1 from public.experience_discovery_profiles p
    where p.experience_id = experience_discovery_intents.experience_id
      and p.discovery_active = true
  )
);

create table if not exists public.experience_availability (
  id uuid primary key default gen_random_uuid(),
  experience_id uuid not null references public.experiences(id) on delete cascade,
  day_of_week smallint not null,
  start_time time not null,
  end_time time not null,
  valid_from date,
  valid_until date,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint experience_availability_day_check check (day_of_week between 1 and 7),
  constraint experience_availability_time_check check (end_time > start_time),
  constraint experience_availability_dates_check check (valid_until is null or valid_from is null or valid_until >= valid_from)
);

create index if not exists experience_availability_lookup_idx
on public.experience_availability (experience_id, day_of_week, active);

alter table public.experience_availability enable row level security;
create policy "public read active experience availability"
on public.experience_availability for select
to anon, authenticated
using (
  active = true and exists (
    select 1 from public.experience_discovery_profiles p
    where p.experience_id = experience_availability.experience_id
      and p.discovery_active = true
  )
);
