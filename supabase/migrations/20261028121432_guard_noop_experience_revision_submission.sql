create or replace function public.guard_noop_experience_revision_submission()
returns trigger
language plpgsql
set search_path = 'public'
as $function$
declare
  v_experience public.experiences%rowtype;
  v_content_same boolean;
  v_media_same boolean;
begin
  if new.status <> 'pending' or old.status = 'pending' then
    return new;
  end if;

  select * into v_experience
  from public.experiences
  where id = new.experience_id;

  if not found then
    return new;
  end if;

  v_content_same :=
    coalesce(new.content->>'name','') = coalesce(v_experience.name,'') and
    coalesce(new.content->>'excerpt','') = coalesce(v_experience.excerpt,'') and
    coalesce(new.content->>'description','') = coalesce(v_experience.description,'') and
    coalesce(new.content->>'duration_minutes','') = coalesce(v_experience.duration_minutes::text,'') and
    coalesce(new.content->>'price_from','') = coalesce(v_experience.price_from::text,'') and
    coalesce(new.content->>'territory_id','') = coalesce(v_experience.territory_id::text,'');

  select not exists (
    (select storage_path, sort_order, is_cover from public.experience_revision_media where revision_id = new.id
     except
     select storage_path, sort_order, is_cover from public.experience_media where experience_id = new.experience_id)
    union all
    (select storage_path, sort_order, is_cover from public.experience_media where experience_id = new.experience_id
     except
     select storage_path, sort_order, is_cover from public.experience_revision_media where revision_id = new.id)
  ) into v_media_same;

  if v_content_same and v_media_same then
    raise exception 'La proposta non contiene modifiche rispetto alla versione online';
  end if;

  return new;
end;
$function$;

drop trigger if exists guard_noop_experience_revision_submission on public.experience_revisions;
create trigger guard_noop_experience_revision_submission
before update of status on public.experience_revisions
for each row execute function public.guard_noop_experience_revision_submission();
