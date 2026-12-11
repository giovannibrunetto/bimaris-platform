-- Ruoli che esistono su Staging/Produzione ma non vengono creati da nessuna migrazione.
-- Servono solo per ricostruire un database locale da zero (supabase db start/reset li applica prima delle migrazioni).
-- Non viene mai eseguito su Staging o Produzione.
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'bimaris_rel_r01_backup') THEN
    CREATE ROLE bimaris_rel_r01_backup NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;
  END IF;
END $$;
