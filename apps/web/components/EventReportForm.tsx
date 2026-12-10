"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { reportReasons } from "@/lib/public-events";

const errors: Record<string, string> = {
  missing_reason: "Scegli che cosa non va.",
  missing_note: "Scrivi il nome dell'evento o il link dove l'hai visto.",
  invalid_email: "L'indirizzo email non sembra corretto.",
  privacy_consent_required: "Se lasci la tua email, spunta la casella sulla privacy.",
  rate_limited: "Hai inviato molte segnalazioni: riprova tra un po'.",
};

/** «Segnala un errore» on an event page, or «Manca un evento?» on the agenda. */
export function EventReportForm({ eventId, kind = "wrong" }: { eventId?: string; kind?: "wrong" | "missing" }) {
  const [open, setOpen] = useState(false);
  const [sent, setSent] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [email, setEmail] = useState("");

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    setSending(true);
    const form = new FormData(e.currentTarget);
    try {
      const response = await fetch("/api/event-report", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...Object.fromEntries(form.entries()), kind, eventId }),
      });
      if (!response.ok) {
        const result: { error?: string } = await response.json().catch(() => ({}));
        setError(errors[result.error ?? ""] ?? "Non siamo riusciti a inviare la segnalazione. Riprova tra poco.");
        return;
      }
      setSent(true);
    } catch {
      setError("Non siamo riusciti a inviare la segnalazione. Controlla la connessione e riprova.");
    } finally {
      setSending(false);
    }
  }

  if (sent) return <div className="event-report event-report--sent" role="status"><h2>Grazie!</h2><p>Abbiamo ricevuto la segnalazione. La controlliamo e correggiamo l&apos;evento se serve.</p></div>;

  if (!open) return <div className="event-report">
    <h2>{kind === "wrong" ? "Qualcosa non va?" : "Manca un evento?"}</h2>
    <p>{kind === "wrong" ? "Se la data, il luogo o un'altra informazione è sbagliata, diccelo: bastano pochi secondi." : "Se conosci un evento a Messina o in provincia che qui non c'è, segnalacelo."}</p>
    <button type="button" className="button ghost" onClick={() => setOpen(true)}>{kind === "wrong" ? "Segnala un errore" : "Segnala un evento"}</button>
  </div>;

  return <form className="event-report form" onSubmit={submit}>
    <h2>{kind === "wrong" ? "Segnala un errore" : "Segnala un evento"}</h2>
    {kind === "wrong" ? <fieldset>
      <legend>Che cosa non va?</legend>
      {reportReasons.map(reason => <label key={reason.value} className="event-report__choice">
        <input type="radio" name="reason" value={reason.value} required /> {reason.label}
      </label>)}
    </fieldset> : null}
    <label>{kind === "wrong" ? "Vuoi aggiungere qualcosa? (facoltativo)" : "Nome dell'evento, data, luogo o link"}
      <textarea name="note" maxLength={2000} rows={3} required={kind === "missing"} placeholder={kind === "wrong" ? "Per esempio: l'orario giusto è 21:00" : "Per esempio: Concerto di Natale, 20 dicembre, Chiesa di San Francesco"} />
    </label>
    <label>La tua email (facoltativa, solo se vuoi una risposta)
      <input type="email" name="email" maxLength={320} autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} />
    </label>
    {email.trim() && <label className="event-report__choice"><span><input type="checkbox" name="privacy_consent" value="yes" required /> Ho letto l&apos;<Link href="/privacy">informativa privacy</Link> e acconsento all&apos;uso della mia email per ricevere una risposta.</span></label>}
    {error && <p className="event-report__error" role="alert">{error}</p>}
    <div className="event-report__actions">
      <button className="button" type="submit" disabled={sending}>{sending ? "Invio in corso…" : "Invia segnalazione"}</button>
      <button className="button ghost" type="button" onClick={() => setOpen(false)}>Annulla</button>
    </div>
  </form>;
}
