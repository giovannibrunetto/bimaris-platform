update public.territories
set name = 'Messina', slug = 'messina',
    description = 'Messina e il suo ambito urbano, con le località dello Stretto da identificare puntualmente.'
where slug = 'messina-stretto';

update public.territories
set name = 'Area Tirrenica', slug = 'area-tirrenica',
    description = 'Fascia tirrenica della provincia di Messina, inclusa Milazzo; indicare sempre la località specifica.'
where slug = 'milazzo-tirrenica';

insert into public.territories (slug,name,description,active)
values ('area-ionica','Area Ionica','Fascia ionica della provincia di Messina; indicare sempre la località specifica.',true)
on conflict (slug) do nothing;
