create or replace function public.sync_experience_bookable_from_discovery_profile()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
begin
  update public.experiences
  set bookable = (new.booking_requirement <> 'none'),
      updated_at = now()
  where id = new.experience_id
    and bookable is distinct from (new.booking_requirement <> 'none');
  return new;
end;
$$;

drop trigger if exists trg_sync_experience_bookable_from_discovery_profile on public.experience_discovery_profiles;
create trigger trg_sync_experience_bookable_from_discovery_profile
after insert or update of booking_requirement on public.experience_discovery_profiles
for each row
execute function public.sync_experience_bookable_from_discovery_profile();

update public.experiences e
set bookable = (p.booking_requirement <> 'none'),
    updated_at = now()
from public.experience_discovery_profiles p
where p.experience_id = e.id
  and e.bookable is distinct from (p.booking_requirement <> 'none');
