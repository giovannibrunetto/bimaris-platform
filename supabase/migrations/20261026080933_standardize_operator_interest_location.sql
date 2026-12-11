alter table public.operator_interest_manifestations
  add column if not exists category_code text,
  add column if not exists physical_address text,
  add column if not exists physical_city text,
  add column if not exists physical_province text,
  add column if not exists physical_postal_code text,
  add column if not exists physical_country_code text,
  add column if not exists physical_latitude double precision,
  add column if not exists physical_longitude double precision,
  add column if not exists google_place_id text,
  add column if not exists location_source text not null default 'manual';

alter table public.operator_interest_manifestations
  add constraint operator_interest_category_code_check
  check (category_code is null or category_code in ('hospitality','food_beverage','producer','experience','guide','artisan','culture','other'));

alter table public.operator_interest_manifestations
  add constraint operator_interest_location_source_check
  check (location_source in ('google_places','manual'));

comment on column public.operator_interest_manifestations.category_code is 'Stable BIMARIS product-controlled operator category code; independent from provider taxonomies.';
comment on column public.operator_interest_manifestations.physical_address is 'Normalized physical location display address; distinct from future operational territory.';
comment on column public.operator_interest_manifestations.google_place_id is 'Google Places identifier when location was selected from Google Places; nullable for manual fallback.';
comment on column public.operator_interest_manifestations.location_source is 'How the physical location was supplied: google_places or manual.';
