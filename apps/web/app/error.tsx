"use client";

import Link from "next/link";
import { useLang } from "@/components/LanguageSwitcher";
import { bilingual } from "@/lib/i18n";

// Pagina mostrata quando una pagina pubblica va in errore, in italiano o in inglese secondo la scelta IT | EN.
const text = bilingual({
  it: {
    kicker: "Errore",
    title: "Qualcosa non ha funzionato",
    lead: "Non siamo riusciti a caricare questa pagina. Riprova tra qualche istante.",
    retry: "Riprova",
    home: "Torna alla home",
  },
  en: {
    kicker: "Error",
    title: "Something went wrong",
    lead: "We couldn't load this page. Please try again in a moment.",
    retry: "Try again",
    home: "Back to the home page",
  },
});

export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const t = text[useLang()];
  return <>
    <section className="page-hero"><div className="kicker">{t.kicker}</div><h1>{t.title}</h1><p>{t.lead}</p></section>
    <section className="section">
      <div className="actions">
        <button className="button" type="button" onClick={() => reset()}>{t.retry}</button>
        <Link className="button ghost" href="/">{t.home}</Link>
      </div>
    </section>
  </>;
}
