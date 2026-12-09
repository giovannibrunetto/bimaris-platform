-- Staging only; restore exact original SELECT predicate after backup.
DROP POLICY IF EXISTS rel_r01_private_storage_temp ON storage.objects;
ALTER POLICY rel_storage02_private_read ON storage.objects USING (((bucket_id IS DISTINCT FROM 'experience-media'::text) OR (EXISTS ( SELECT 1 FROM operator_memberships m WHERE ((m.user_id = ( SELECT auth.uid() AS uid)) AND (m.role = ANY (ARRAY['owner'::text, 'manager'::text])) AND ((m.operator_id)::text = split_part(objects.name, '/'::text, 1)))))));
