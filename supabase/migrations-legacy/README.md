# Migrazioni storiche (non canoniche)

Questa cartella conserva i file che stavano in `supabase/migrations/` fino al 9 dicembre 2026.
Non sono più la sorgente canonica: molti nomi e versioni non corrispondevano a quanto registrato
nel database di Staging, e alcuni file non erano mai stati applicati.

La cartella `supabase/migrations/` ora contiene lo storico **esportato così com'è** da Staging
(`supabase_migrations.schema_migrations`), più le nove migrazioni editoriali del 23–24/11 che erano
state applicate senza registrazione, e la nuova migrazione di revisione `20261209160000`.
Riprodotta su Postgres pulito, la sequenza dà uno schema identico a Staging (61 tabelle, colonne identiche).

Non cancellare questa cartella: serve come riferimento per i test storici e per le relazioni di collaudo.
