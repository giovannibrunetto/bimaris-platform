create index if not exists staging_experiences_category_idx on public.experiences(category_id);
create index if not exists staging_experiences_territory_idx on public.experiences(territory_id);
create index if not exists staging_operators_place_idx on public.operators(place_id);
create index if not exists staging_operators_territory_idx on public.operators(territory_id);
