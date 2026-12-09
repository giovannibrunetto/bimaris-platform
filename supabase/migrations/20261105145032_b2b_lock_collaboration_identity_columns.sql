create function public.b2b_guard_immutable_identity()
returns trigger language plpgsql security invoker set search_path = ''
as $$
begin
 if new.experience_id is distinct from old.experience_id
 or new.operator_id is distinct from old.operator_id
 or new.role is distinct from old.role
 or new.created_at is distinct from old.created_at
 or new.invited_by_operator_id is distinct from old.invited_by_operator_id
 then
  raise exception 'Identificativi della collaborazione non modificabili';
 end if;
 return new;
end;
$$;
create trigger b2b_immutable_identity
before update on public.experience_operators
for each row execute function public.b2b_guard_immutable_identity();
