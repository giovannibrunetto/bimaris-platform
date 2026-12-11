CREATE OR REPLACE FUNCTION public.archive_completed_experience_review()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_revision_id uuid;
begin
  if old.review_status = 'pending' and new.review_status = 'approved' then
    select id into v_revision_id
    from public.experience_revisions
    where experience_id = new.id and status = 'pending'
    order by coalesce(submitted_at, created_at) desc
    limit 1;

    if v_revision_id is not null then
      update public.experience_revisions
      set status = 'applied',
          reviewed_at = coalesce(new.reviewed_at, now()),
          applied_at = now(),
          review_notes = coalesce(old.review_notes, review_notes),
          review_sections = case when old.review_sections is not null and old.review_sections <> '{}'::jsonb then old.review_sections else review_sections end,
          content = jsonb_strip_nulls(jsonb_build_object(
            'name', new.name,
            'excerpt', new.excerpt,
            'description', new.description,
            'duration_minutes', new.duration_minutes,
            'price_from', new.price_from,
            'bookable', new.bookable,
            'meeting_point', new.meeting_point,
            'territory_id', new.territory_id,
            'category_id', new.category_id,
            'review_snapshot', coalesce(old.review_snapshot, '{}'::jsonb)
          )),
          updated_at = now()
      where id = v_revision_id;
    else
      insert into public.experience_revisions (
        experience_id, operator_id, status, draft_step, content, media,
        review_notes, review_sections, submitted_at, reviewed_at, applied_at,
        created_at, updated_at
      ) values (
        new.id, new.operator_id, 'applied',
        greatest(0, least(coalesce(old.draft_step, 0), 4)),
        jsonb_strip_nulls(jsonb_build_object(
          'name', new.name,
          'excerpt', new.excerpt,
          'description', new.description,
          'duration_minutes', new.duration_minutes,
          'price_from', new.price_from,
          'bookable', new.bookable,
          'meeting_point', new.meeting_point,
          'territory_id', new.territory_id,
          'category_id', new.category_id,
          'review_snapshot', coalesce(old.review_snapshot, '{}'::jsonb)
        )),
        '[]'::jsonb, old.review_notes, coalesce(old.review_sections, '{}'::jsonb),
        old.updated_at, coalesce(new.reviewed_at, now()), now(), now(), now()
      );
    end if;
  end if;
  return new;
end;
$function$
;
revoke all on function public.archive_completed_experience_review() from public,anon,authenticated;
grant execute on function public.archive_completed_experience_review() to service_role;
create trigger trg_archive_completed_experience_review after update on public.experiences for each row execute function public.archive_completed_experience_review();
