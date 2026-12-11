create table if not exists public.culture_relations (
  id uuid primary key default gen_random_uuid(),
  source_entry_id uuid not null references public.culture_entries(id) on delete cascade,
  target_entry_id uuid not null references public.culture_entries(id) on delete cascade,
  relation_type text not null,
  relation_label text not null,
  reason text not null,
  sort_order integer not null default 0,
  published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint culture_relations_distinct_entries check (source_entry_id <> target_entry_id),
  constraint culture_relations_unique_pair unique (source_entry_id, target_entry_id)
);
create index if not exists culture_relations_source_published_idx on public.culture_relations(source_entry_id, published, sort_order);
alter table public.culture_relations enable row level security;
drop policy if exists "Public can read published culture relations" on public.culture_relations;
create policy "Public can read published culture relations" on public.culture_relations for select using (published = true);
