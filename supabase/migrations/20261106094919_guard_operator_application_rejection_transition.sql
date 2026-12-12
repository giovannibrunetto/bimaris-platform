create or replace function public.reject_operator_application(p_application_id uuid, p_notes text default null)
returns void
language plpgsql
security definer
set search_path to 'public'
as $function$
begin
  update public.operator_applications
  set status = 'rejected',
      reviewed_at = now(),
      review_notes = p_notes
  where id = p_application_id
    and status in ('new', 'reviewing')
    and operator_id is null;
  if not found then
    raise exception 'application not found or transition not permitted';
  end if;
end;
$function$;
