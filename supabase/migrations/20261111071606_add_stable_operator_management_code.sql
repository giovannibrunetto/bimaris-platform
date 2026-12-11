create sequence if not exists public.bimaris_operator_code_seq;
alter table public.operators add column if not exists operator_code text;
alter table public.operators alter column operator_code set default ('BIM-OP-' || lpad(nextval('public.bimaris_operator_code_seq')::text,6,'0'));
update public.operators set operator_code=default where operator_code is null;
create unique index if not exists operators_operator_code_unique on public.operators(operator_code);
comment on column public.operators.operator_code is 'Codice gestionale stabile BIMARIS; UUID rimane chiave tecnica';
