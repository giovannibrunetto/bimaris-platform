create table if not exists public.story_sources (
  id uuid primary key default gen_random_uuid(),
  story_id uuid not null references public.stories(id) on delete cascade,
  label text not null,
  url text,
  source_type text,
  note text,
  sort_order smallint not null default 1,
  created_at timestamptz not null default now()
);

create index if not exists story_sources_story_id_idx on public.story_sources(story_id);

create table if not exists public.story_images (
  id uuid primary key default gen_random_uuid(),
  story_id uuid not null references public.stories(id) on delete cascade,
  image_url text not null,
  alt_text text,
  caption text,
  author text,
  license text,
  source_url text,
  license_url text,
  sort_order smallint not null default 1,
  is_primary boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists story_images_story_id_idx on public.story_images(story_id);
create unique index if not exists story_images_one_primary_idx on public.story_images(story_id) where is_primary;

create table if not exists public.story_editorial_context (
  story_id uuid primary key references public.stories(id) on delete cascade,
  origin_text text,
  documented_text text,
  tradition_text text,
  interpretations_text text,
  unverifiable_text text,
  geographic_reference text,
  period_label text,
  editorial_note text,
  relations text[] not null default '{}'::text[],
  updated_at timestamptz not null default now()
);

alter table public.story_sources enable row level security;
alter table public.story_images enable row level security;
alter table public.story_editorial_context enable row level security;

create policy "public read published story sources" on public.story_sources for select to anon, authenticated using (exists (select 1 from public.stories s where s.id = story_sources.story_id and s.published = true));
create policy "public read published story images" on public.story_images for select to anon, authenticated using (exists (select 1 from public.stories s where s.id = story_images.story_id and s.published = true));
create policy "public read published story editorial context" on public.story_editorial_context for select to anon, authenticated using (exists (select 1 from public.stories s where s.id = story_editorial_context.story_id and s.published = true));
