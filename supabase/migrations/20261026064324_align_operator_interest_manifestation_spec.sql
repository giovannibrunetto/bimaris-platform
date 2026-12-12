alter table public.operator_interest_manifestations add column if not exists site_social text;
alter table public.operator_interest_manifestations alter column category set not null;
alter table public.operator_interest_manifestations alter column location set not null;
comment on column public.operator_interest_manifestations.interest is 'Structured prelaunch interest: b2c, b2b, both';
comment on column public.operator_interest_manifestations.site_social is 'Optional operator website or social profile supplied during prelaunch';
