-- MAI cross-source de-duplication (review aid, never automatic).
-- The same appointment can be published by several sources (e.g. a concert listed by two portals).
-- mai_flag_duplicates() marks pending MAI events that look like the same appointment as an event of
-- ANOTHER source: same Rome calendar day and at least one distinctive word (>= 5 letters, not a generic
-- word) in common in the title. It only writes metadata->'mai_possible_duplicates' (id, source, title,
-- url); it never merges, hides, deletes or publishes. The administrator decides.
create or replace function public.mai_flag_duplicates()
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare n integer;
begin
  -- recomputed from scratch each run, so stale flags disappear
  update public.events e set metadata = e.metadata - 'mai_possible_duplicates'
   where e.source_type = 'mai' and e.metadata ? 'mai_possible_duplicates';
  with ev as (
    select id, title, source_url, metadata->>'mai_source_id' as src,
           (starts_at at time zone 'Europe/Rome')::date as d,
           coalesce((select array_agg(distinct w) from regexp_split_to_table(lower(regexp_replace(title, '[^[:alnum:]]+', ' ', 'g')), ' ') w
                     where char_length(w) >= 5 and w <> all (array['messina','concerto','spettacolo','natale','teatro','evento','eventi','edizione','tributo','musica','musicale','stagione','mostra','festa','festival','processione','2026','2027','dicembre','gennaio','giornata','serata','presso','palacultura','duomo','cattedrale','basilica','candlelight','immacolata','natalizia','natalizie','natalizio','concezione','santa','santo','escursione','escursioni','villaggio','vergine','maria','parrocchia','chiesa'])), '{}') as toks
      from public.events
     where source_type = 'mai' and metadata ? 'mai_source_id'
  ), pairs as (
    select a.id, jsonb_agg(jsonb_build_object('id', b.id, 'source', b.src, 'title', b.title, 'url', b.source_url) order by b.title) as dups
      from ev a join ev b on a.id <> b.id and a.src <> b.src and a.d = b.d and a.toks && b.toks
     group by a.id
  ), upd as (
    update public.events e
       set metadata = e.metadata || jsonb_build_object('mai_possible_duplicates', p.dups)
      from pairs p
     where e.id = p.id
     returning 1
  )
  select count(*) into n from upd;
  return n;
end $$;
revoke all on function public.mai_flag_duplicates() from public, anon, authenticated;
grant execute on function public.mai_flag_duplicates() to service_role;
