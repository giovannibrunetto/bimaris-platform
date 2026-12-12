create table if not exists public.event_import_batches (
  id uuid primary key default gen_random_uuid(),
  operator_id uuid not null references public.operators(id) on delete cascade,
  submitted_by uuid not null,
  source_type text not null default 'whatsapp',
  raw_text text not null,
  status text not null default 'pending' check (status in ('pending','parsed','reviewed','rejected')),
  parsed_count integer not null default 0,
  created_at timestamptz not null default now()
);

alter table public.event_import_batches enable row level security;

alter table public.events
  add column if not exists source_type text,
  add column if not exists source_label text,
  add column if not exists source_url text,
  add column if not exists verification_status text not null default 'verified' check (verification_status in ('pending','verified','rejected')),
  add column if not exists import_batch_id uuid references public.event_import_batches(id) on delete set null,
  add column if not exists metadata jsonb not null default '{}'::jsonb;

create index if not exists event_import_batches_operator_created_idx on public.event_import_batches(operator_id, created_at desc);
create index if not exists events_import_batch_idx on public.events(import_batch_id);
create index if not exists events_verification_starts_idx on public.events(verification_status, starts_at);
