create or replace function public.ensure_first_experience_media_cover()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if not exists (
    select 1 from public.experience_media
    where experience_id = new.experience_id and is_cover = true
  ) then
    new.is_cover := true;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_ensure_first_experience_media_cover on public.experience_media;
create trigger trg_ensure_first_experience_media_cover
before insert on public.experience_media
for each row execute function public.ensure_first_experience_media_cover();

create or replace function public.validate_experience_submission_media()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.review_status = 'pending'
     and old.review_status is distinct from 'pending' then
    if not exists (
      select 1 from public.experience_media
      where experience_id = new.id
    ) then
      raise exception using
        errcode = 'P0001',
        message = 'Aggiungi almeno una fotografia prima di inviare l''esperienza a BIMARIS.';
    end if;

    if not exists (
      select 1 from public.experience_media
      where experience_id = new.id and is_cover = true
    ) then
      raise exception using
        errcode = 'P0001',
        message = 'Seleziona una fotografia di copertina prima di inviare l''esperienza a BIMARIS.';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_validate_experience_submission_media on public.experiences;
create trigger trg_validate_experience_submission_media
before update of review_status on public.experiences
for each row execute function public.validate_experience_submission_media();
