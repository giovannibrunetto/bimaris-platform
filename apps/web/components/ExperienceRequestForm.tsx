"use client";

import Link from "next/link";
import { useState, type CSSProperties, type FormEvent } from "react";
import type { Experience } from "@/lib/types";
import { useLang } from "@/components/LanguageSwitcher";
import { bilingual } from "@/lib/i18n";

const field: CSSProperties = { display: "grid", gap: 6, fontSize: 14, fontWeight: 700, color: "#24323b" };
const input: CSSProperties = { minHeight: 44, padding: "10px 12px", border: "1px solid #d8cdbd", borderRadius: 10, font: "inherit", fontWeight: 400, background: "#fff" };

const text = bilingual({
  it: {
    errors: {
      missing_fields: "Compila nome, email, messaggio e conferma l’informativa privacy.",
      invalid_email: "Controlla l’indirizzo email.",
      invalid_phone: "Controlla il numero di telefono.",
      invalid_date: "Scegli una data a partire da oggi.",
      invalid_party_size: "Indica un numero di persone tra 1 e 200.",
      rate_limited: "Hai inviato diverse richieste in poco tempo. Riprova tra un’ora.",
      experience_not_found: "Questa esperienza non è più disponibile.",
    } as Record<string, string>,
    failed: "Non è stato possibile inviare la richiesta. Riprova tra qualche minuto.",
    offline: "Connessione non riuscita. Riprova tra qualche minuto.",
    sentTitle: "Richiesta inviata",
    sentText: (operator: string) => `${operator} riceverà la tua richiesta e ti risponderà all’indirizzo email che hai indicato. Ti abbiamo mandato una breve conferma.`,
    open: "Chiedi informazioni o disponibilità",
    writeTo: (operator: string) => `Scrivi a ${operator}`,
    how: "La richiesta arriva all’operatore, che ti risponde via email.",
    name: "Nome", email: "Email", phone: "Telefono", date: "Data", people: "Persone", message: "Messaggio",
    optionalM: "(facoltativo)", optionalF: "(facoltativa)",
    defaultMessage: (experience: string) => `Buongiorno, sono interessato all’esperienza “${experience}”. `,
    consentBefore: "Ho letto l’", privacy: "informativa privacy",
    consentAfter: (operator: string) => ` e accetto che i miei dati siano inviati a ${operator} solo per rispondere a questa richiesta.`,
    sending: "Invio in corso…", send: "Invia richiesta", cancel: "Annulla",
  },
  en: {
    errors: {
      missing_fields: "Fill in your name, email and message, and confirm the privacy notice.",
      invalid_email: "Please check your email address.",
      invalid_phone: "Please check your phone number.",
      invalid_date: "Choose a date from today onwards.",
      invalid_party_size: "Enter a number of people between 1 and 200.",
      rate_limited: "You have sent several requests in a short time. Please try again in an hour.",
      experience_not_found: "This experience is no longer available.",
    },
    failed: "We couldn't send your request. Please try again in a few minutes.",
    offline: "Connection failed. Please try again in a few minutes.",
    sentTitle: "Request sent",
    sentText: (operator: string) => `${operator} will receive your request and reply to the email address you gave. We have sent you a short confirmation.`,
    open: "Ask for information or availability",
    writeTo: (operator: string) => `Write to ${operator}`,
    how: "Your request goes to the business, who will reply by email.",
    name: "Name", email: "Email", phone: "Phone", date: "Date", people: "People", message: "Message",
    optionalM: "(optional)", optionalF: "(optional)",
    defaultMessage: (experience: string) => `Hello, I'm interested in the experience “${experience}”. `,
    consentBefore: "I have read the ", privacy: "privacy notice",
    consentAfter: (operator: string) => ` and agree that my details are sent to ${operator} only to answer this request.`,
    sending: "Sending…", send: "Send request", cancel: "Cancel",
  },
});

function todayInRome() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Rome" }).format(new Date());
}

export function ExperienceRequestForm({ experience }: { experience: Experience }) {
  const t = text[useLang()];
  const [open, setOpen] = useState(false);
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending) return;
    const form = new FormData(event.currentTarget);
    setSending(true);
    setError(null);
    try {
      const response = await fetch("/api/experience-requests", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          experience_slug: experience.slug,
          name: form.get("name"),
          email: form.get("email"),
          phone: form.get("phone"),
          preferred_date: form.get("preferred_date"),
          party_size: form.get("party_size"),
          message: form.get("message"),
          privacy_consent: form.get("privacy_consent") === "yes",
          website: form.get("website"),
        }),
      });
      const result = (await response.json().catch(() => null)) as { ok?: boolean; error?: string } | null;
      if (!response.ok || !result?.ok) {
        setError(t.errors[result?.error ?? ""] ?? t.failed);
        return;
      }
      setSent(true);
    } catch {
      setError(t.offline);
    } finally {
      setSending(false);
    }
  }

  if (sent) {
    return <div className="experience-request experience-request--sent" role="status">
      <strong>{t.sentTitle}</strong>
      <p>{t.sentText(experience.operatorName ?? "")}</p>
    </div>;
  }

  if (!open) {
    return <button type="button" className="button experience-request__open" onClick={() => setOpen(true)} style={{ marginTop: 14, width: "100%" }}>
      {t.open}
    </button>;
  }

  return <form className="experience-request" onSubmit={submit} style={{ display: "grid", gap: 14, marginTop: 18, paddingTop: 18, borderTop: "1px solid var(--line)" }}>
    <div>
      <strong style={{ fontSize: 17 }}>{t.writeTo(experience.operatorName ?? "")}</strong>
      <p className="muted" style={{ margin: "4px 0 0", fontSize: 13 }}>{t.how}</p>
    </div>
    <label style={field}>{t.name}<input required name="name" maxLength={120} autoComplete="name" style={input} /></label>
    <label style={field}>{t.email}<input required type="email" name="email" maxLength={320} autoComplete="email" style={input} /></label>
    <label style={field}>{t.phone} <span style={{ fontWeight: 400, color: "#6e7680" }}>{t.optionalM}</span><input type="tel" name="phone" maxLength={40} autoComplete="tel" style={input} /></label>
    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
      <label style={field}>{t.date} <span style={{ fontWeight: 400, color: "#6e7680" }}>{t.optionalF}</span><input type="date" name="preferred_date" min={todayInRome()} style={input} /></label>
      <label style={field}>{t.people} <span style={{ fontWeight: 400, color: "#6e7680" }}>{t.optionalM}</span><input type="number" name="party_size" min={1} max={200} inputMode="numeric" style={input} /></label>
    </div>
    <label style={field}>{t.message}<textarea required name="message" maxLength={2000} rows={4} defaultValue={t.defaultMessage(experience.name)} style={{ ...input, resize: "vertical" }} /></label>
    <div aria-hidden="true" style={{ position: "absolute", left: -10000, width: 1, height: 1, overflow: "hidden" }}><label>Website<input name="website" tabIndex={-1} autoComplete="off" /></label></div>
    <label style={{ display: "flex", gap: 10, alignItems: "flex-start", fontSize: 13, color: "#53606a", lineHeight: 1.5 }}>
      <input required type="checkbox" name="privacy_consent" value="yes" style={{ marginTop: 2, width: 18, height: 18, flex: "0 0 auto" }} />
      <span>{t.consentBefore}<Link href="/privacy" style={{ textDecoration: "underline" }}>{t.privacy}</Link>{t.consentAfter(experience.operatorName ?? "")}</span>
    </label>
    {error && <p role="alert" style={{ margin: 0, color: "#9b2c2c", fontSize: 14 }}>{error}</p>}
    <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
      <button className="button" type="submit" disabled={sending}>{sending ? t.sending : t.send}</button>
      <button className="button ghost" type="button" onClick={() => setOpen(false)} disabled={sending}>{t.cancel}</button>
    </div>
  </form>;
}
