create policy "public read published culture" on public.culture_entries for select to anon,authenticated using (published = true);
create policy "public read published stories" on public.stories for select to anon,authenticated using (published = true);
create policy "public read published food products" on public.food_products for select to anon,authenticated using (published = true);
create policy "public read published villages" on public.villages for select to anon,authenticated using (published = true);
create policy "public read published village points" on public.village_points for select to anon,authenticated using (published = true and exists (select 1 from public.villages v where v.id = village_points.village_id and v.published = true));
