import type { ReactNode } from "react";
import { getLang } from "@/lib/i18n-server";

// Versione inglese tradotta l'11 dicembre 2026: da verificare con un legale; in caso di differenze vale l'italiano.
const italian: ReactNode = <>
  <section className="page-hero"><div className="kicker">Informazioni</div><h1>Note legali</h1><p>Informazioni generali sull&apos;utilizzo dei contenuti BIMARIS.</p></section>
  <section className="section">
    <div className="detail-panel">
      <h2>Contenuti</h2>
      <p>I contenuti pubblicati da BIMARIS hanno finalità informative, promozionali ed editoriali. Informazioni, disponibilità, prezzi e condizioni delle esperienze potranno essere aggiornati nel tempo.</p>
      <h2>Operatori e candidature</h2>
      <p>L&apos;invio di una candidatura non comporta l&apos;inserimento automatico nel progetto. BIMARIS si riserva di valutare le realtà proposte secondo i propri criteri editoriali e qualitativi.</p>
      <h2>Marchi e materiali</h2>
      <p>Il nome BIMARIS, il logo e i materiali originali del progetto non possono essere riprodotti o utilizzati senza autorizzazione.</p>
      <h2>Fase del progetto</h2>
      <p>BIMARIS è attualmente in fase di sviluppo e costruzione della propria rete di operatori e contenuti.</p>
    </div>
  </section>
</>;

const english: ReactNode = <>
  <section className="page-hero"><div className="kicker">Information</div><h1>Legal notice</h1><p>General information on the use of BIMARIS content.</p></section>
  <section className="section">
    <div className="detail-panel">
      <p><em>This is an English translation provided for convenience. If it differs from the Italian text, the Italian version prevails.</em></p>
      <h2>Content</h2>
      <p>Content published by BIMARIS is for information, promotional and editorial purposes. Information, availability, prices and conditions of experiences may be updated over time.</p>
      <h2>Businesses and applications</h2>
      <p>Sending an application does not mean automatic inclusion in the project. BIMARIS reserves the right to review the businesses put forward according to its own editorial and quality criteria.</p>
      <h2>Trademarks and materials</h2>
      <p>The BIMARIS name, logo and original project materials may not be reproduced or used without permission.</p>
      <h2>Project stage</h2>
      <p>BIMARIS is currently being developed and is building its network of businesses and content.</p>
    </div>
  </section>
</>;

export default async function LegalPage() {
  return (await getLang()) === "en" ? english : italian;
}
