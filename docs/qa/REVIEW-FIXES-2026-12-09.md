# Correzioni della revisione e MAI operativo · 9 dicembre 2026

Riferimento: relazione di revisione (A1–A6, M1–M14, minori). Nessun dato di Produzione toccato.

## Cosa cambia
- **Sicurezza (A1, M3, M4, M5, M7, M12, M13):** colonne protette delle esperienze per gli operatori (trigger),
  URL validati, guardia d'origine anche sulle rotte operatore, limiti di frequenza su analytics e import calendario,
  niente filtri `.or()` costruiti con input, immagini editoriali solo se pubblicate.
- **Storico migrazioni (A2):** `supabase/migrations/` = storico reale di Staging (vedi `supabase/migrations-legacy/README.md`).
- **MAI (A3, A5, M11):** una riga non valida non blocca più tutto il lotto (viene scartata e segnalata);
  controllo doppioni anche contro eventi non MAI; archiviazione degli eventi passati mai esaminati.
- **Pagine pubbliche (M1, M2, M14):** solo eventi pubblicati (client pubblico, RLS), eventi in corso visibili, orari di Roma.
- **Amministrazione:** `/admin/eventi/nuovo` per inserire appuntamenti a mano o da file CSV (modello scaricabile),
  con anteprima, errori in italiano e avviso doppioni. Gli appuntamenti entrano in coda e si pubblicano solo
  con «Approva e pubblica» dalla loro scheda. Nessuna pubblicazione automatica.
- **Fonti MAI:** «Leggi ora» per le fonti Instagram autorizzate; per le fonti web la pagina spiega che la lettura
  avviene nel mandato settimanale.
- **CSP:** intestazione `Content-Security-Policy-Report-Only` (solo segnalazione, non blocca nulla).

## Serve l'approvazione di Giovanni
1. Applicare `supabase/migrations/20261209160000_review_fixes_mai_operational.sql` su **Staging**
   (testata in locale; senza, l'archiviazione eventi passati e la nuova ingestione non sono attive).
2. `supabase migration repair --status applied` su Staging per le 9 versioni editoriali 20261123225000…20261124113000.
3. Variabili d'ambiente Vercel (Preview):
   - `MAI_GITHUB_DISPATCH_TOKEN` (token GitHub con permesso Actions: write solo su bimaris-mai-lab) e `MAI_GITHUB_REPO`;
     senza, «Leggi ora» mette la richiesta in coda per la lettura giornaliera.
   - `BIMARIS_ADMIN_RECOVERY_EMAILS` (elenco email ammesse al recupero password admin, al posto dell'email scritta nel codice).
   - `BIMARIS_OPERATOR_ACCESS_VIA_SMTP=1` solo se si vuole l'invio accessi operatore via SMTP in anteprima.

## Restano aperti (documentati, non bloccanti)
- `search_path` delle funzioni security definer: da sistemare funzione per funzione con test.
- CSP da rendere vincolante dopo la verifica di tutte le pagine.
- Prestazioni: ricalcolo notifiche B2B, tabelle admin non paginate.
- Backup in bimaris-rel-r01: aggiungere le tabelle `mai_*`.
