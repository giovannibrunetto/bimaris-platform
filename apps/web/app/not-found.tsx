import Link from "next/link";
import { bilingual } from "@/lib/i18n";
import { getLang } from "@/lib/i18n-server";

// Pagina «non trovata» (404) del sito pubblico, in italiano o in inglese secondo la scelta IT | EN.
const text = bilingual({
  it: {
    kicker: "Errore 404",
    title: "Pagina non trovata",
    lead: "La pagina che cerchi non esiste più o l'indirizzo è sbagliato.",
    home: "Torna alla home",
    events: "Vedi gli eventi",
    map: "Apri la mappa",
  },
  en: {
    kicker: "Error 404",
    title: "Page not found",
    lead: "The page you are looking for no longer exists or the address is wrong.",
    home: "Back to the home page",
    events: "See the events",
    map: "Open the map",
  },
});

export default async function NotFound() {
  const t = text[await getLang()];
  return <>
    <section className="page-hero"><div className="kicker">{t.kicker}</div><h1>{t.title}</h1><p>{t.lead}</p></section>
    <section className="section">
      <div className="actions">
        <Link className="button" href="/">{t.home}</Link>
        <Link className="button ghost" href="/eventi">{t.events}</Link>
        <Link className="button ghost" href="/mappa">{t.map}</Link>
      </div>
    </section>
  </>;
}
