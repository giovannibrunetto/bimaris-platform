create or replace function public.guard_experience_collaboration_update()
returns trigger language plpgsql set search_path = '' as $$
declare v_uid uuid := (select auth.uid()); v_editor boolean; v_partner boolean;
begin
 if current_user in ('postgres','service_role') then return new; end if;
 if v_uid is null then raise exception 'collaboration_auth_required' using errcode='42501'; end if;
 if (new.experience_id,new.operator_id,new.role,new.created_at,new.invited_by_operator_id) is distinct from (old.experience_id,old.operator_id,old.role,old.created_at,old.invited_by_operator_id) then
 raise exception 'collaboration_identity_immutable' using errcode='42501'; end if;
 select exists(select 1 from public.experiences e join public.operator_memberships m on m.operator_id=e.operator_id where e.id=old.experience_id and m.user_id=v_uid and m.role in ('owner','manager') and e.published=false and e.review_status in ('draft','rejected')) into v_editor;
 select exists(select 1 from public.operator_memberships m where m.operator_id=old.operator_id and m.user_id=v_uid and m.role in ('owner','manager')) into v_partner;
 if new.approval_status is distinct from old.approval_status or new.approved_at is distinct from old.approved_at then
   if not v_partner or old.role <> 'participant' or old.approval_status <> 'pending' or new.approval_status not in ('accepted','rejected') or (new.approval_status='accepted' and new.approved_at is null) or (new.approval_status='rejected' and new.approved_at is not null) or new.activity_label is distinct from old.activity_label then
   raise exception 'collaboration_decision_forbidden' using errcode='42501'; end if;
 else
   if not v_editor then raise exception 'collaboration_edit_forbidden' using errcode='42501'; end if;
 end if;
 return new;
end $$;
drop trigger if exists guard_experience_collaboration_update on public.experience_operators;
create trigger guard_experience_collaboration_update before update on public.experience_operators for each row execute function public.guard_experience_collaboration_update();
