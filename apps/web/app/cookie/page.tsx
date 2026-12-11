import type { ReactNode } from "react";
import { getLang } from "@/lib/i18n-server";

// Versione inglese tradotta l'11 dicembre 2026: da verificare con un legale; in caso di differenze vale l'italiano.
const italian: ReactNode = <>
  <section className="page-hero"><div className="kicker">Cookie</div><h1>Cookie e preferenze</h1><p>Informazioni sugli strumenti tecnici e di misurazione utilizzati da BIMARIS.</p></section>
  <section className="section">
    <div className="detail-panel">
      <h2>Strumenti necessari</h2>
      <p>Il sito utilizza strumenti tecnici indispensabili al corretto funzionamento e alla memorizzazione delle preferenze privacy e della lingua scelta (italiano o inglese, cookie «bimaris_lang», conservato per un anno).</p>
      <h2>Analytics</h2>
      <p>Quando autorizzati, possiamo registrare eventi di utilizzo del sito, come visualizzazioni di pagina e interazioni con alcune funzioni, per capire quali contenuti risultano più utili.</p>
      <h2>Personalizzazione e marketing</h2>
      <p>Queste categorie vengono attivate solo se l&apos;utente le autorizza espressamente nel banner delle preferenze.</p>
      <h2>Come modificare le scelte</h2>
      <p>Le preferenze vengono salvate nel browser. Cancellando i dati del sito dal browser, il banner verrà mostrato nuovamente e sarà possibile effettuare una nuova scelta.</p>
    </div>
  </section>
</>;

const english: ReactNode = <>
  <section className="page-hero"><div className="kicker">Cookies</div><h1>Cookies and preferences</h1><p>About the technical and analytics tools used by BIMARIS.</p></section>
  <section className="section">
    <div className="detail-panel">
      <p><em>This is an English translation provided for convenience. If it differs from the Italian text, the Italian version prevails.</em></p>
      <h2>Necessary tools</h2>
      <p>The site uses technical tools that it needs in order to work properly and to remember your privacy preferences and your chosen language (Italian or English, cookie «bimaris_lang», kept for one year).</p>
      <h2>Analytics</h2>
      <p>If you allow it, we may record how the site is used, such as page views and interactions with some features, to understand which content is most useful.</p>
      <h2>Personalisation and marketing</h2>
      <p>These categories are only turned on if you expressly allow them in the preferences banner.</p>
      <h2>How to change your choices</h2>
      <p>Your preferences are saved in your browser. If you clear the site&apos;s data from your browser, the banner will appear again and you can make a new choice.</p>
    </div>
  </section>
</>;

export default async function CookiePage() {
  return (await getLang()) === "en" ? english : italian;
}
