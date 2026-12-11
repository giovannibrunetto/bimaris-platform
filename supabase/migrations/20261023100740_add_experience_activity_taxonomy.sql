create table if not exists public.experience_activities (
  key text primary key,
  label text not null unique,
  active boolean not null default true,
  sort_order integer not null default 100,
  created_at timestamptz not null default now()
);

create table if not exists public.experience_activity_links (
  experience_id uuid not null references public.experiences(id) on delete cascade,
  activity_key text not null references public.experience_activities(key),
  operator_id uuid references public.operators(id) on delete set null,
  created_at timestamptz not null default now(),
  primary key (experience_id, activity_key, operator_id)
);

create index if not exists experience_activity_links_activity_idx on public.experience_activity_links(activity_key);
create index if not exists experience_activity_links_operator_idx on public.experience_activity_links(operator_id);

alter table public.experience_activities enable row level security;
alter table public.experience_activity_links enable row level security;

grant select on public.experience_activities to anon, authenticated;
grant select, insert, delete on public.experience_activity_links to authenticated;
grant select on public.experience_activity_links to anon;

create policy "public read active experience activities" on public.experience_activities for select to anon, authenticated using (active = true);

create policy "public read published experience activity links" on public.experience_activity_links for select to anon, authenticated using (
  exists (select 1 from public.experiences e where e.id = experience_id and e.published = true and e.review_status = 'approved')
  or exists (select 1 from public.experiences e join public.operator_memberships m on m.operator_id=e.operator_id where e.id=experience_id and m.user_id=(select auth.uid()))
  or exists (select 1 from public.operator_memberships m where m.operator_id=operator_id and m.user_id=(select auth.uid()))
);

create policy "editor manages experience activity links" on public.experience_activity_links for insert to authenticated with check (
  exists (select 1 from public.experiences e join public.operator_memberships m on m.operator_id=e.operator_id where e.id=experience_id and m.user_id=(select auth.uid()))
);
create policy "editor removes experience activity links" on public.experience_activity_links for delete to authenticated using (
  exists (select 1 from public.experiences e join public.operator_memberships m on m.operator_id=e.operator_id where e.id=experience_id and m.user_id=(select auth.uid()))
);

insert into public.experience_activities(key,label,sort_order) values
 ('trekking','Trekking',10),
 ('yoga','Yoga',20),
 ('wine-tasting','Degustazione vini',30),
 ('food-tasting','Degustazione gastronomica',40),
 ('cooking','Cucina',50),
 ('guided-visit','Visita guidata',60),
 ('workshop','Laboratorio',70),
 ('boat','Escursione in barca',80),
 ('cycling','Ciclismo',90),
 ('horse-riding','Equitazione',100)
on conflict (key) do update set label=excluded.label, sort_order=excluded.sort_order, active=true;
