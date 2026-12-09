CREATE OR REPLACE FUNCTION public.accept_operator_application(p_application_id uuid, p_slug text, p_why_selected text DEFAULT NULL::text, p_publish boolean DEFAULT false)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  application_row public.operator_applications%rowtype;
  created_place_id uuid;
  created_operator_id uuid;
  clean_slug text;
begin
  select * into application_row
  from public.operator_applications
  where id = p_application_id
  for update;

  if not found then
    raise exception 'operator application not found';
  end if;

  if application_row.status = 'rejected' then
    raise exception 'rejected application cannot be accepted';
  end if;

  clean_slug := lower(regexp_replace(trim(p_slug), '[^a-zA-Z0-9]+', '-', 'g'));
  clean_slug := trim(both '-' from clean_slug);

  if clean_slug = '' then
    raise exception 'invalid operator slug';
  end if;

  insert into public.places (slug, name, kind, address, google_maps_query)
  values (
    'operatore-' || clean_slug,
    application_row.business_name,
    'operator',
    coalesce(application_row.address, application_row.location),
    concat_ws(' ', application_row.business_name, application_row.location)
  )
  on conflict (slug) do update
    set name = excluded.name,
        kind = 'operator',
        address = excluded.address,
        google_maps_query = excluded.google_maps_query,
        updated_at = now()
  returning id into created_place_id;

  insert into public.operators (
    slug,
    name,
    description,
    category,
    address,
    phone,
    whatsapp,
    email,
    website,
    instagram,
    selection_status,
    why_selected,
    published,
    place_id
  ) values (
    clean_slug,
    application_row.business_name,
    application_row.description,
    application_row.category,
    coalesce(application_row.address, application_row.location),
    application_row.phone,
    application_row.whatsapp,
    application_row.email,
    application_row.website,
    application_row.instagram,
    'selected',
    p_why_selected,
    p_publish,
    created_place_id
  )
  returning id into created_operator_id;

  update public.operator_applications
  set status = 'accepted',
      reviewed_at = now(),
      review_notes = p_why_selected,
      operator_id = created_operator_id
  where id = p_application_id;

  return created_operator_id;
end;
$function$
;
CREATE OR REPLACE FUNCTION public.reject_operator_application(p_application_id uuid, p_notes text DEFAULT NULL::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  update public.operator_applications
  set status = 'rejected',
      reviewed_at = now(),
      review_notes = p_notes
  where id = p_application_id;

  if not found then
    raise exception 'operator application not found';
  end if;
end;
$function$
;
revoke all on function public.accept_operator_application(uuid,text,text,boolean) from public,anon,authenticated;
revoke all on function public.reject_operator_application(uuid,text) from public,anon,authenticated;
grant execute on function public.accept_operator_application(uuid,text,text,boolean) to service_role;
grant execute on function public.reject_operator_application(uuid,text) to service_role;
