import type { Metadata } from "next";
import Link from "next/link";
import { bilingual } from "@/lib/i18n";
import { getLang } from "@/lib/i18n-server";
import "./culture-compact.css";

const text = bilingual({
  it: {
    metaTitle: "Cultura a Messina | BIMARIS",
    metaDescription: "Lasciati raccontare Messina attraverso epoche e storie collegate, oppure esplora liberamente monumenti, musei e luoghi culturali selezionati da BIMARIS.",
    title: "Cultura",
    lead: "Scopri la storia di Messina attraverso i racconti o esplora i suoi monumenti, musei e architetture.",
    storyKicker: "L'esperienza editoriale BIMARIS",
    storyTitle: "Ti racconto la storia di Messina",
    storyText: "Segui le epoche della città attraverso i luoghi che raccontano come Messina è cambiata nel tempo.",
    storyCta: "Inizia il racconto →",
    placesKicker: "Esplorazione libera",
    placesTitle: "Esplora i monumenti",
    placesText: "Scegli un luogo e scopri la sua storia nella scheda dedicata.",
    placesCta: "Esplora i luoghi →",
  },
  en: {
    metaTitle: "Culture in Messina | BIMARIS",
    metaDescription: "Let Messina tell its story through connected periods and tales, or explore the monuments, museums and cultural sites selected by BIMARIS.",
    title: "Culture",
    lead: "Discover the history of Messina through its stories, or explore its monuments, museums and architecture.",
    storyKicker: "A BIMARIS guided story",
    storyTitle: "The story of Messina, told for you",
    storyText: "Follow the city's history through the places that show how Messina changed over time.",
    storyCta: "Start the story →",
    placesKicker: "Explore freely",
    placesTitle: "Explore the monuments",
    placesText: "Choose a place and discover its history on its own page.",
    placesCta: "Explore the places →",
  },
});

export async function generateMetadata(): Promise<Metadata> {
  const t = text[await getLang()];
  return { title: t.metaTitle, description: t.metaDescription, alternates: { canonical: "/cultura" } };
}

export default async function CulturePage() {
  const t = text[await getLang()];
  return (
    <div className="culture-page culture-landing-page">
      <section className="page-hero discovery-page-hero ux-brand-05-hero ux-brand-05-hero--standard">
        <h1>{t.title}</h1>
        <p>{t.lead}</p>
      </section>

      <div className="culture-entry-zone">
        <section className="section culture-entry-section discovery-page-first">
          <div className="culture-entry-grid">
            <Link className="culture-entry-card culture-entry-card-story public-discovery-card" href="/ti-racconto-la-storia-di-messina">
              <div className="kicker">{t.storyKicker}</div>
              <h2>{t.storyTitle}</h2>
              <p>{t.storyText}</p>
              <span className="button">{t.storyCta}</span>
            </Link>

            <Link className="culture-entry-card culture-entry-card-places public-discovery-card" href="/cultura/monumenti">
              <div className="kicker">{t.placesKicker}</div>
              <h2>{t.placesTitle}</h2>
              <p>{t.placesText}</p>
              <span className="button">{t.placesCta}</span>
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}