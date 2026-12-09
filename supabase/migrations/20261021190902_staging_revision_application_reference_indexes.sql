create index if not exists staging_experience_revision_media_source_idx on public.experience_revision_media(source_media_id);
create index if not exists staging_operator_revisions_proposer_idx on public.operator_revisions(proposed_by);
create index if not exists staging_operator_applications_operator_idx on public.operator_applications(operator_id);
