"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { reportReasons } from "@/lib/public-events";
import { useLang } from "@/components/LanguageSwitcher";
import { bilingual } from "@/lib/i18n";

const text = bilingual({
  it: {
    errors: {
      missing_reason: "Scegli che cosa non va.",
      missing_note: "Scrivi il nome dell'evento o il link dove l'hai visto.",
      invalid_email: "L'indirizzo email non sembra corretto.",
      privacy_consent_required: "Se lasci la tua email, spunta la casella sulla privacy.",
      rate_limited: "Hai inviato molte segnalazioni: riprova tra un po'.",
    } as Record<string, string>,
    failed: "Non siamo riusciti a inviare la segnalazione. Riprova tra poco.",
    offline: "Non siamo riusciti a inviare la segnalazione. Controlla la connessione e riprova.",
    thanks: "Grazie!",
    received: "Abbiamo ricevuto la segnalazione. La controlliamo e correggiamo l'evento se serve.",
    wrongTitle: "Qualcosa non va?",
    missingTitle: "Manca un evento?",
    wrongLead: "Se la data, il luogo o un'altra informazione è sbagliata, diccelo: bastano pochi secondi.",
    missingLead: "Se conosci un evento a Messina o in provincia che qui non c'è, segnalacelo.",
    reportError: "Segnala un errore",
    reportEvent: "Segnala un evento",
    whatsWrong: "Che cosa non va?",
    addSomething: "Vuoi aggiungere qualcosa? (facoltativo)",
    eventDetails: "Nome dell'evento, data, luogo o link",
    wrongPlaceholder: "Per esempio: l'orario giusto è 21:00",
    missingPlaceholder: "Per esempio: Concerto di Natale, 20 dicembre, Chiesa di San Francesco",
    email: "La tua email (facoltativa, solo se vuoi una risposta)",
    consentBefore: "Ho letto l'",
    privacy: "informativa privacy",
    consentAfter: " e acconsento all'uso della mia email per ricevere una risposta.",
    sending: "Invio in corso…",
    send: "Invia segnalazione",
    cancel: "Annulla",
  },
  en: {
    errors: {
      missing_reason: "Choose what is wrong.",
      missing_note: "Write the name of the event or the link where you saw it.",
      invalid_email: "The email address doesn't look right.",
      privacy_consent_required: "If you leave your email, tick the privacy box.",
      rate_limited: "You have sent a lot of reports: please try again later.",
    },
    failed: "We couldn't send your report. Please try again shortly.",
    offline: "We couldn't send your report. Check your connection and try again.",
    thanks: "Thank you!",
    received: "We have received your report. We'll check it and correct the event if needed.",
    wrongTitle: "Something wrong?",
    missingTitle: "Is an event missing?",
    wrongLead: "If the date, the place or any other detail is wrong, let us know: it only takes a few seconds.",
    missingLead: "If you know of an event in Messina or the province that isn't listed here, tell us.",
    reportError: "Report a mistake",
    reportEvent: "Suggest an event",
    whatsWrong: "What is wrong?",
    addSomething: "Anything to add? (optional)",
    eventDetails: "Event name, date, place or link",
    wrongPlaceholder: "For example: the right time is 9 pm",
    missingPlaceholder: "For example: Christmas concert, 20 December, Church of San Francesco",
    email: "Your email (optional, only if you want a reply)",
    consentBefore: "I have read the ",
    privacy: "privacy notice",
    consentAfter: " and agree to my email being used to send me a reply.",
    sending: "Sending…",
    send: "Send report",
    cancel: "Cancel",
  },
});

/** «Segnala un errore» on an event page, or «Manca un evento?» on the agenda. */
export function EventReportForm({ eventId, kind = "wrong" }: { eventId?: string; kind?: "wrong" | "missing" }) {
  const [open, setOpen] = useState(false);
  const [sent, setSent] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [email, setEmail] = useState("");
  const lang = useLang();
  const t = text[lang];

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
        setError(t.errors[result.error ?? ""] ?? t.failed);
        return;
      }
      setSent(true);
    } catch {
      setError(t.offline);
    } finally {
      setSending(false);
    }
  }

  if (sent) return <div className="event-report event-report--sent" role="status"><h2>{t.thanks}</h2><p>{t.received}</p></div>;

  if (!open) return <div className="event-report">
    <h2>{kind === "wrong" ? t.wrongTitle : t.missingTitle}</h2>
    <p>{kind === "wrong" ? t.wrongLead : t.missingLead}</p>
    <button type="button" className="button ghost" onClick={() => setOpen(true)}>{kind === "wrong" ? t.reportError : t.reportEvent}</button>
  </div>;

  return <form className="event-report form" onSubmit={submit}>
    <h2>{kind === "wrong" ? t.reportError : t.reportEvent}</h2>
    {kind === "wrong" ? <fieldset>
      <legend>{t.whatsWrong}</legend>
      {reportReasons.map(reason => <label key={reason.value} className="event-report__choice">
        <input type="radio" name="reason" value={reason.value} required /> {lang === "en" ? reason.labelEn : reason.label}
      </label>)}
    </fieldset> : null}
    <label>{kind === "wrong" ? t.addSomething : t.eventDetails}
      <textarea name="note" maxLength={2000} rows={3} required={kind === "missing"} placeholder={kind === "wrong" ? t.wrongPlaceholder : t.missingPlaceholder} />
    </label>
    <label>{t.email}
      <input type="email" name="email" maxLength={320} autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} />
    </label>
    {email.trim() && <label className="event-report__choice"><span><input type="checkbox" name="privacy_consent" value="yes" required /> {t.consentBefore}<Link href="/privacy">{t.privacy}</Link>{t.consentAfter}</span></label>}
    {error && <p className="event-report__error" role="alert">{error}</p>}
    <div className="event-report__actions">
      <button className="button" type="submit" disabled={sending}>{sending ? t.sending : t.send}</button>
      <button className="button ghost" type="button" onClick={() => setOpen(false)}>{t.cancel}</button>
    </div>
  </form>;
}
