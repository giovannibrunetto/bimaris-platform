create or replace function public.initialize_experience_revision_from_live_source()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_experience public.experiences%rowtype;
begin
  if new.status <> 'draft' then
    return new;
  end if;

  select * into v_experience
  from public.experiences
  where id = new.experience_id;

  if not found or v_experience.operator_id <> new.operator_id then
    return new;
  end if;

  if v_experience.published is true and v_experience.review_status = 'approved' then
    new.content := jsonb_build_object(
      'name', v_experience.name,
      'excerpt', v_experience.excerpt,
      'description', v_experience.description,
      'duration_minutes', v_experience.duration_minutes,
      'price_from', v_experience.price_from,
      'territory_id', v_experience.territory_id
    );
  end if;

  return new;
end;
$$;

drop trigger if exists initialize_experience_revision_from_live_source on public.experience_revisions;
create trigger initialize_experience_revision_from_live_source
before insert on public.experience_revisions
for each row
execute function public.initialize_experience_revision_from_live_source();
