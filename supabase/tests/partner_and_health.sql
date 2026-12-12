begin;
insert into auth.users (id, email, aud, role)
values ('00000000-0000-4000-a000-0000000000a1', 'titolare-a@example.invalid', 'authenticated', 'authenticated'),
       ('00000000-0000-4000-a000-0000000000b1', 'titolare-b@example.invalid', 'authenticated', 'authenticated'),
       ('00000000-0000-4000-a000-0000000000c1', 'visitatore@example.invalid', 'authenticated', 'authenticated');

insert into public.operators (id, slug, name, selection_status, published)
values ('00000000-0000-4000-b000-00000000000a', 'test-operatore-a', 'Operatore A', 'selected', true),
       ('00000000-0000-4000-b000-00000000000b', 'test-operatore-b', 'Operatore B', 'draft', false);

insert into public.operator_memberships (operator_id, user_id, role)
values ('00000000-0000-4000-b000-00000000000a', '00000000-0000-4000-a000-0000000000a1', 'owner'),
       ('00000000-0000-4000-b000-00000000000b', '00000000-0000-4000-a000-0000000000b1', 'owner');

insert into public.experiences (id, operator_id, slug, name, review_status, published)
values ('00000000-0000-4000-c000-00000000000a', '00000000-0000-4000-b000-00000000000a', 'test-esperienza-pubblica', 'Pubblica', 'approved', true),
       ('00000000-0000-4000-c000-00000000000b', '00000000-0000-4000-b000-00000000000a', 'test-bozza-a', 'Bozza di A', 'draft', false),
       ('00000000-0000-4000-c000-00000000000c', '00000000-0000-4000-b000-00000000000b', 'test-bozza-b', 'Bozza di B', 'draft', false);


insert into public.experience_operators(experience_id,operator_id,role,approval_status,activity_label,invited_by_operator_id)
values ('00000000-0000-4000-c000-00000000000b','00000000-0000-4000-b000-00000000000b','participant','pending','QA93 guida','00000000-0000-4000-b000-00000000000a');
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-a000-0000000000c1',true);
do $$ begin
 begin
 perform public.respond_to_experience_collaboration('00000000-0000-4000-c000-00000000000b','00000000-0000-4000-b000-00000000000b','accepted');
 exception when others then return;
 end;
 raise exception 'unrelated user accepted';
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-a000-0000000000b1',true);
savepoint answer;
do $$ declare result public.experience_operators; begin
 result:=public.respond_to_experience_collaboration('00000000-0000-4000-c000-00000000000b','00000000-0000-4000-b000-00000000000b','accepted');
 if result.approval_status is distinct from 'accepted' or result.approved_at is null then raise exception 'bad decision'; end if;
end $$;
rollback to answer;
savepoint answer;
do $$ declare result public.experience_operators; begin
 result:=public.respond_to_experience_collaboration('00000000-0000-4000-c000-00000000000b','00000000-0000-4000-b000-00000000000b','rejected');
 if result.approval_status is distinct from 'rejected' or result.approved_at is not null then raise exception 'bad decision'; end if;
end $$;
rollback to answer;
reset role;
insert into public.mai_sources(source_id,name,url,enabled) values ('qa93-test','QA93','https://example.invalid/',false);
insert into public.mai_runs(source_id,trigger,started_at,finished_at,status) values ('qa93-test','manual',now()-interval '1 minute',now(),'completed');

do $$ begin if (select health from public.mai_source_health where source_id='qa93-test') is distinct from 'MAI_OK' then raise exception 'expected MAI_OK'; end if; end $$;
update public.mai_runs set status='stopped',error='QA' where source_id='qa93-test';
do $$ begin if (select health from public.mai_source_health where source_id='qa93-test') is distinct from 'MAI_LAST_RUN_FAILED' then raise exception 'expected MAI_LAST_RUN_FAILED'; end if; end $$;
update public.mai_sources set last_run_at=now(),last_status='completed_with_warnings' where source_id='qa93-test';
do $$ begin if (select health from public.mai_source_health where source_id='qa93-test') is distinct from 'MAI_WARNINGS' then raise exception 'expected MAI_WARNINGS'; end if; end $$;
rollback;
