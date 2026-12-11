-- Area Operatore: statistiche a persone uniche, con visualizzazioni.
--
-- 1. «Ultimi 30 giorni» = i 30 giorni prima di adesso. La versione precedente
--    contava a ritroso dall'ultimo evento dell'intera tabella, quindi con gli
--    analytics in pausa mostrava clic vecchi come recenti.
-- 2. Ogni persona conta una volta per azione (chi preme WhatsApp 5 volte vale 1).
--    «Persona» = stesso browser (anonymous_id); in mancanza, utente o sessione.
-- 3. Visualizzazioni: scheda operatore (operator_view) e pagine delle sue
--    esperienze (experience_view attribuita all'operatore).
--
-- Il tipo di ritorno cambia, quindi la funzione va ricreata. Resta solo per service_role.
drop function if exists public.get_operator_action_metrics(text[], integer);

create function public.get_operator_action_metrics(p_operator_slugs text[], p_window_days integer default 30)
returns table(
  operator_slug text,
  viewers bigint,
  views bigint,
  contacts bigint,
  whatsapp bigint,
  booking bigint,
  phone bigint,
  email bigint,
  directions bigint,
  website bigint,
  instagram bigint
)
language sql
stable
security invoker
set search_path = ''
as $$
  with filtered as (
    select
      case
        when a.event_name = 'operator_view' then coalesce(nullif(a.properties->>'operator_id', ''), a.properties->>'slug')
        else a.properties->>'operator_id'
      end as operator_slug,
      coalesce(nullif(a.anonymous_id, ''), a.user_id::text, nullif(a.session_id, ''), 'event:' || a.id::text) as visitor,
      case
        when a.event_name in ('operator_view', 'experience_view') then 'view'
        else coalesce(
          nullif(a.properties->>'action_type', ''),
          case a.event_name
            when 'whatsapp_click' then 'whatsapp'
            when 'phone_click' then 'phone'
            when 'directions_click' then 'directions'
            when 'website_click' then 'website'
            when 'instagram_click' then 'instagram'
            when 'booking_click' then 'booking'
          end
        )
      end as action
    from public.analytics_events a
    where a.created_at >= now() - make_interval(days => greatest(1, least(coalesce(p_window_days, 30), 90)))
      and a.event_name = any(array['operator_view','experience_view','whatsapp_click','phone_click','directions_click','website_click','instagram_click','booking_click']::text[])
  )
  select
    f.operator_slug,
    count(distinct f.visitor) filter (where f.action = 'view')::bigint as viewers,
    count(*) filter (where f.action = 'view')::bigint as views,
    count(distinct f.visitor) filter (where f.action is not null and f.action <> 'view')::bigint as contacts,
    count(distinct f.visitor) filter (where f.action = 'whatsapp')::bigint as whatsapp,
    count(distinct f.visitor) filter (where f.action = 'booking')::bigint as booking,
    count(distinct f.visitor) filter (where f.action = 'phone')::bigint as phone,
    count(distinct f.visitor) filter (where f.action = 'email')::bigint as email,
    count(distinct f.visitor) filter (where f.action = 'directions')::bigint as directions,
    count(distinct f.visitor) filter (where f.action = 'website')::bigint as website,
    count(distinct f.visitor) filter (where f.action = 'instagram')::bigint as instagram
  from filtered f
  where f.operator_slug = any(coalesce(p_operator_slugs, array[]::text[]))
  group by f.operator_slug;
$$;

revoke execute on function public.get_operator_action_metrics(text[], integer) from public, anon, authenticated;
grant execute on function public.get_operator_action_metrics(text[], integer) to service_role;
