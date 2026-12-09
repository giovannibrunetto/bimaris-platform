create index if not exists staging_experiences_operator_id_idx on public.experiences(operator_id);
create index if not exists staging_experiences_place_id_idx on public.experiences(place_id);
create index if not exists staging_experience_media_experience_id_idx on public.experience_media(experience_id);
create index if not exists staging_experience_operators_operator_id_idx on public.experience_operators(operator_id);
create index if not exists staging_experience_revision_media_operator_id_idx on public.experience_revision_media(operator_id);
create index if not exists staging_operator_memberships_user_id_idx on public.operator_memberships(user_id);
