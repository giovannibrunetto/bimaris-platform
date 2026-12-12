"use client";
import Link from "next/link";
import { FormEvent, useState } from "react";
import { useLang } from "@/components/LanguageSwitcher";
import { bilingual } from "@/lib/i18n";

const text = bilingual({
  it: {
    failed: "Non è stato possibile inviare il messaggio. Riprova tra poco.",
    title: "Parla con BIMARIS", lead: "Per informazioni sul progetto, collaborazioni o segnalazioni puoi scriverci direttamente da qui.",
    sentTitle: "Messaggio inviato", sentText: "Abbiamo ricevuto il tuo messaggio.",
    name: "Nome", email: "Email", subject: "Oggetto", message: "Messaggio",
    consentBefore: "Ho letto l'", privacy: "informativa privacy", consentAfter: " e acconsento al trattamento dei dati necessari a rispondere alla richiesta.",
    sending: "Invio in corso...", send: "Invia messaggio",
  },
  en: {
    failed: "We couldn't send your message. Please try again shortly.",
    title: "Talk to BIMARIS", lead: "For information about the project, partnerships or to report something, you can write to us right here. We may reply in Italian.",
    sentTitle: "Message sent", sentText: "We have received your message.",
    name: "Name", email: "Email", subject: "Subject", message: "Message",
    consentBefore: "I have read the ", privacy: "privacy notice", consentAfter: " and agree to the processing of the data needed to answer my request.",
    sending: "Sending...", send: "Send message",
  },
});

export default function ContactPage(){
  const t = text[useLang()];
  const [sent,setSent]=useState(false);
  const [error,setError]=useState("");
  const [sending,setSending]=useState(false);

  async function submit(e:FormEvent<HTMLFormElement>){
    e.preventDefault();
    setError("");
    setSending(true);
    const form = new FormData(e.currentTarget);
    const payload = Object.fromEntries(form.entries());
    try {
      const response = await fetch("/api/contact", {
        method:"POST",
        headers:{"Content-Type":"application/json"},
        body:JSON.stringify(payload),
      });
      if(!response.ok) throw new Error("submit_failed");
      setSent(true);
    } catch {
      setError(t.failed);
    } finally {
      setSending(false);
    }
  }

  return <>
    <section className="page-hero ux-brand-05-hero ux-brand-05-hero--standard"><h1>{t.title}</h1><p>{t.lead}</p></section>
    <section className="section contact-section">
      {sent ? <div className="detail-panel"><h3>{t.sentTitle}</h3><p>{t.sentText}</p></div> :
      <form className="form contact-form" onSubmit={submit}>
        <label>{t.name}<input required name="name" /></label>
        <label>{t.email}<input required type="email" name="email" /></label>
        <label className="wide">{t.subject}<input name="subject" /></label>
        <label className="wide">{t.message}<textarea required name="message" /></label>
        <label className="wide contact-consent"><span><input required type="checkbox" name="privacy_consent" value="yes" /> {t.consentBefore}<Link href="/privacy">{t.privacy}</Link>{t.consentAfter}</span></label>
        {error && <div className="wide detail-panel"><p>{error}</p></div>}
        <div className="wide"><button className="button" type="submit" disabled={sending}>{sending ? t.sending : t.send}</button></div>
      </form>}
    </section>
  </>;
}
