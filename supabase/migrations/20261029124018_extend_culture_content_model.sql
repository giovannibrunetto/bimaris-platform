create table if not exists public.culture_sources (
  id uuid primary key default gen_random_uuid(),
  culture_entry_id uuid not null references public.culture_entries(id) on delete cascade,
  label text not null,
  url text not null,
  source_type text,
  note text,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  unique (culture_entry_id, url)
);

create index if not exists culture_sources_entry_idx on public.culture_sources(culture_entry_id, sort_order);

create table if not exists public.culture_images (
  id uuid primary key default gen_random_uuid(),
  culture_entry_id uuid not null references public.culture_entries(id) on delete cascade,
  image_url text not null,
  alt_text text,
  caption text,
  author text,
  license text,
  source_url text,
  license_url text,
  is_primary boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  unique (culture_entry_id, image_url)
);

create index if not exists culture_images_entry_idx on public.culture_images(culture_entry_id, sort_order);
create unique index if not exists culture_images_one_primary_per_entry_idx on public.culture_images(culture_entry_id) where is_primary;

alter table public.culture_sources enable row level security;
alter table public.culture_images enable row level security;

create policy "public read sources of published culture entries"
on public.culture_sources for select
to anon, authenticated
using (exists (
  select 1 from public.culture_entries ce
  where ce.id = culture_sources.culture_entry_id and ce.published = true
));

create policy "public read images of published culture entries"
on public.culture_images for select
to anon, authenticated
using (exists (
  select 1 from public.culture_entries ce
  where ce.id = culture_images.culture_entry_id and ce.published = true
));

insert into public.culture_sources (culture_entry_id, label, url, sort_order)
select id, source_label, source_url, 0
from public.culture_entries
where nullif(trim(source_label), '') is not null
  and nullif(trim(source_url), '') is not null
on conflict (culture_entry_id, url) do nothing;

insert into public.culture_images (
  culture_entry_id, image_url, alt_text, author, license, source_url, license_url, is_primary, sort_order
)
select id, image_url, image_alt, image_author, image_license, image_source_url, image_license_url, true, 0
from public.culture_entries
where nullif(trim(image_url), '') is not null
on conflict (culture_entry_id, image_url) do nothing;
