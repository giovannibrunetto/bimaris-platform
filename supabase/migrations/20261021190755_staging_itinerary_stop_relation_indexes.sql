create index if not exists staging_itinerary_stops_culture_idx on public.itinerary_stops(culture_entry_id);
create index if not exists staging_itinerary_stops_experience_idx on public.itinerary_stops(experience_id);
create index if not exists staging_itinerary_stops_itinerary_idx on public.itinerary_stops(itinerary_id);
create index if not exists staging_itinerary_stops_operator_idx on public.itinerary_stops(operator_id);
create index if not exists staging_itinerary_stops_story_idx on public.itinerary_stops(story_id);
