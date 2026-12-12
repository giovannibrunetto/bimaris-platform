-- Consegna delle richieste: tentativi e avviso a BIMARIS dopo 24 ore senza consegna.
alter table public.experience_requests
  add column if not exists mail_attempts integer not null default 0,
  add column if not exists mail_last_attempt_at timestamptz,
  add column if not exists mail_alerted boolean not null default false;

create index if not exists experience_requests_pending_idx
  on public.experience_requests (created_at)
  where mail_sent = false and mail_alerted = false;
