import type { ReactNode } from "react";
import { getLang } from "@/lib/i18n-server";

// 11 dicembre 2026: versione inglese tradotta per i visitatori stranieri.
// Va verificata da un legale insieme al testo italiano; in caso di differenze vale l'italiano.
const italian: ReactNode = <>
  <section className="page-hero"><div className="kicker">Privacy</div><h1>Informativa privacy</h1><p>Informazioni sul trattamento dei dati inviati a BIMARIS.</p></section>
  <section className="section">
    <div className="detail-panel">
      <p><strong>Versione pre-lancio.</strong> Il presente testo è predisposto tecnicamente per la fase di test e dovrà essere verificato sotto il profilo giuridico prima della pubblicazione definitiva e dell&apos;attivazione della raccolta in Production.</p>
      <h2>Titolare del trattamento proposto</h2>
      <p>Jessica Lucchesi, persona fisica. Recapito per le questioni relative alla privacy: <a href="mailto:info@bimarisnet.it">info@bimarisnet.it</a>.</p>
      <h2>Finalità</h2>
      <p>I dati inviati attraverso il modulo di manifestazione d&apos;interesse degli operatori sono trattati esclusivamente per ricevere, esaminare e gestire la manifestazione d&apos;interesse e per le comunicazioni strettamente collegate alla stessa.</p>
      <p>I dati raccolti con questo modulo non vengono utilizzati automaticamente per newsletter, marketing o comunicazioni promozionali.</p>
      <h2>Dati trattati</h2>
      <p>Per la manifestazione d&apos;interesse vengono richiesti nome dell&apos;attività, categoria, comune o località, nome del referente, indirizzo email e interesse dichiarato verso BIMARIS. Non è necessario indicare l&apos;indirizzo completo dell&apos;attività. Il modulo non richiede coordinate geografiche, Google Place ID, numero di telefono o sito/social.</p>
      <h2>Richieste agli operatori</h2>
      <p>Quando chiedi informazioni o disponibilità dalla scheda di un’esperienza, BIMARIS registra nome, email, eventuale telefono, data, numero di persone e messaggio e li inoltra all’operatore che propone l’esperienza, solo perché possa risponderti. All’indirizzo indicato inviamo una sola email di conferma dell’inoltro. L’operatore li vede anche nella propria area riservata. Queste richieste sono cancellate automaticamente dopo dodici mesi e non vengono usate per newsletter o comunicazioni promozionali.</p>
      <h2>Base giuridica</h2>
      <p>La base giuridica applicabile al trattamento sarà indicata nella versione definitiva dell&apos;informativa dopo la verifica giuridica richiesta prima del lancio pubblico. La presa visione dell&apos;informativa nel modulo non costituisce consenso a finalità di marketing.</p>
      <h2>Fornitori tecnici e trasferimenti</h2>
      <p>BIMARIS utilizza fornitori tecnici per l&apos;hosting dell&apos;applicazione e la persistenza dei dati. Il database del progetto di staging è configurato in una regione europea. Alcuni fornitori o loro sub-responsabili possono effettuare trattamenti anche al di fuori dello Spazio Economico Europeo secondo i meccanismi contrattuali e le garanzie previste dai rispettivi accordi sul trattamento dei dati. L&apos;elenco e l&apos;assetto definitivo dei fornitori dovranno essere validati prima della pubblicazione in Production.</p>
      <h2>Conservazione</h2>
      <p>Le manifestazioni d&apos;interesse sono conservate per un massimo di sei mesi dall&apos;ultima interazione pertinente. Decorso tale periodo, i dati devono essere cancellati secondo la procedura di conservazione prevista da BIMARIS, salvo eventuali obblighi di legge da valutare nella versione giuridicamente validata dell&apos;informativa.</p>
      <h2>Diritti e richieste</h2>
      <p>Per richiedere accesso, rettifica, cancellazione o per formulare altre richieste relative ai dati inviati è possibile scrivere a <a href="mailto:info@bimarisnet.it">info@bimarisnet.it</a>. Le richieste vengono gestite mediante procedura controllata e previa verifica dell&apos;identità del richiedente quando necessaria.</p>
    </div>
  </section>
</>;

const english: ReactNode = <>
  <section className="page-hero"><div className="kicker">Privacy</div><h1>Privacy notice</h1><p>How the data you send to BIMARIS is handled.</p></section>
  <section className="section">
    <div className="detail-panel">
      <p><em>This is an English translation provided for convenience. If it differs from the Italian text, the Italian version prevails.</em></p>
      <p><strong>Pre-launch version.</strong> This text has been prepared for the testing phase and must be legally reviewed before final publication and before data collection is switched on in Production.</p>
      <h2>Proposed data controller</h2>
      <p>Jessica Lucchesi, private individual. Contact for privacy matters: <a href="mailto:info@bimarisnet.it">info@bimarisnet.it</a>.</p>
      <h2>Purposes</h2>
      <p>Data sent through the businesses&apos; expression-of-interest form is processed only to receive, review and manage that expression of interest and for communications closely related to it.</p>
      <p>Data collected with this form is not automatically used for newsletters, marketing or promotional communications.</p>
      <h2>Data processed</h2>
      <p>For the expression of interest we ask for the business name, category, town or locality, contact person&apos;s name, email address and the declared interest in BIMARIS. The full business address is not required. The form does not ask for geographic coordinates, a Google Place ID, a phone number or a website/social profile.</p>
      <h2>Requests to businesses</h2>
      <p>When you ask for information or availability from an experience page, BIMARIS records your name, email, phone (if given), date, number of people and message, and forwards them to the business offering the experience, only so that it can reply to you. We send a single email to the address you gave, confirming that the request was forwarded. The business can also see the request in its private area. These requests are deleted automatically after twelve months and are not used for newsletters or promotional communications.</p>
      <h2>Legal basis</h2>
      <p>The legal basis for processing will be stated in the final version of this notice, after the legal review required before the public launch. Acknowledging this notice in a form does not amount to consent for marketing purposes.</p>
      <h2>Technical providers and transfers</h2>
      <p>BIMARIS uses technical providers to host the application and store data. The staging project&apos;s database is set up in a European region. Some providers or their sub-processors may also process data outside the European Economic Area, under the contractual mechanisms and safeguards set out in their data processing agreements. The final list and set-up of providers must be validated before publication in Production.</p>
      <h2>Retention</h2>
      <p>Expressions of interest are kept for up to six months from the last relevant interaction. After that period, the data must be deleted under the BIMARIS retention procedure, subject to any legal obligations to be assessed in the legally validated version of this notice.</p>
      <h2>Your rights and requests</h2>
      <p>To ask for access, correction or deletion, or to make any other request about the data you sent, write to <a href="mailto:info@bimarisnet.it">info@bimarisnet.it</a>. Requests are handled through a controlled procedure and, where necessary, after verifying the identity of the person making the request.</p>
    </div>
  </section>
</>;

export default async function PrivacyPage() {
  return (await getLang()) === "en" ? english : italian;
}
