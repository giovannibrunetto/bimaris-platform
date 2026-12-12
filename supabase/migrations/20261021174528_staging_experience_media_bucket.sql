insert into storage.buckets (id,name,public) values ('experience-media','experience-media',true) on conflict (id) do nothing;
