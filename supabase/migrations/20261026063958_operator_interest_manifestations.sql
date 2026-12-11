create table if not exists public.operator_interest_manifestations (
  id uuid primary key default gen_random_uuid(),
  business_name text not null check (char_length(business_name) between 2 and 200),
  contact_name text not null check (char_length(contact_name) between 2 and 200),
  email text not null check (char_length(email) between 3 and 320),
  phone text,
  category text,
  location text,
  interest text not null check (interest in ('b2c','b2b','both')),
  message text,
  privacy_consent boolean not null default false check (privacy_consent = true),
  privacy_consented_at timestamptz not null default now(),
  source text not null default 'public_prelaunch',
  status text not null default 'new' check (status in ('new','reviewed','contacted','archived')),
  created_at timestamptz not null default now()
);

alter table public.operator_interest_manifestations enable row level security;
revoke all on table public.operator_interest_manifestations from anon, authenticated;
create index if not exists operator_interest_manifestations_created_at_idx on public.operator_interest_manifestations(created_at desc);
create index if not exists operator_interest_manifestations_interest_idx on public.operator_interest_manifestations(interest);
create index if not exists operator_interest_manifestations_email_idx on public.operator_interest_manifestations(lower(email));
