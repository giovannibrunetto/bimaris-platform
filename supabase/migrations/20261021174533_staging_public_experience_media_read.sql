create policy "staging public experience media read" on storage.objects for select to anon, authenticated using (bucket_id = 'experience-media');
