create or replace function public.limit_experience_discovery_interests()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if (select count(*) from public.experience_discovery_intents edi where edi.experience_id = new.experience_id) >= 3 then
    raise exception 'Ogni esperienza può avere al massimo 3 interessi';
  end if;
  return new;
end;
$$;

drop trigger if exists limit_experience_discovery_interests on public.experience_discovery_intents;
create trigger limit_experience_discovery_interests
before insert on public.experience_discovery_intents
for each row
execute function public.limit_experience_discovery_interests();

create index if not exists experience_discovery_intents_intent_idx on public.experience_discovery_intents(intent_key);
