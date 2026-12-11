import type { Metadata } from "next";
import Link from "next/link";
import HistoricalStoryCard from "@/components/HistoricalStoryCard";
import { getPublishedCultureEntries } from "@/data/live";
import { getPublishedHistoricalStories } from "@/data/historical-editorial";
import { bilingual } from "@/lib/i18n";
import { getLang } from "@/lib/i18n-server";
import "./storytelling.css";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const text = bilingual({
  it: {
    metaTitle: "Ti racconto la storia di Messina | BIMARIS",
    metaDescription: "Racconti per conoscere Messina attraverso i luoghi del catalogo Cultura BIMARIS.",
    title: "Ti racconto la storia di Messina",
    lead: "Non scegliere soltanto cosa vedere. Scegli quale Messina vuoi conoscere: BIMARIS collega eventi, epoche e luoghi per accompagnarti dentro la storia della città.",
    startKicker: "Da dove vuoi cominciare?", startTitle: "Scegli un racconto",
    startLead: "Scegli l’epoca che vuoi conoscere. I luoghi e i capitoli ti accompagneranno dentro il racconto.",
    exitKicker: "Esplora liberamente", exitTitle: "Preferisci scegliere tu?", exitLead: "Vai ai monumenti o apri la mappa.",
    monuments: "Monumenti", map: "Mappa BIMARIS",
  },
  en: {
    metaTitle: "The story of Messina | BIMARIS",
    metaDescription: "Stories to get to know Messina through the places in the BIMARIS Culture catalogue.",
    title: "The story of Messina, told for you",
    lead: "Don't just choose what to see. Choose which Messina you want to know: BIMARIS links events, periods and places to take you inside the city's history.",
    startKicker: "Where would you like to start?", startTitle: "Choose a story",
    startLead: "Choose the period you want to discover. The places and chapters will guide you through the story. The stories are written in Italian.",
    exitKicker: "Explore freely", exitTitle: "Would you rather choose yourself?", exitLead: "Go to the monuments or open the map.",
    monuments: "Monuments", map: "BIMARIS map",
  },
});

export async function generateMetadata(): Promise<Metadata> {
  const t = text[await getLang()];
  return { title: t.metaTitle, description: t.metaDescription };
}

export default async function HistoricalMapPage() {
  const lang = await getLang();
  const t = text[lang];
  const [entries, definitions] = await Promise.all([getPublishedCultureEntries(), getPublishedHistoricalStories()]);
  const bySlug = new Map(entries.map(entry => [entry.slug, entry]));
  const stories = definitions.map(story => {
    const resolvedChapters = story.chapters.map(chapter => ({ chapter, place: chapter.slug ? bySlug.get(chapter.slug) : undefined }));
    const hasInvalidSlug = resolvedChapters.some(({ chapter, place }) => chapter.slug && !place);
    return {
      ...story,
      hasInvalidSlug,
      places: resolvedChapters.map(item => item.place).filter((entry): entry is NonNullable<typeof entry> => Boolean(entry)),
    };
  }).filter(story => !story.hasInvalidSlug);

  return (
    <div className="storytelling-page">
      <section className="ux-brand-05-hero ux-brand-05-hero--compact">
        <h1>{t.title}</h1>
        <p>{t.lead}</p>
      </section>

      <section className="section bimaris-ambient-section storytelling-intro">
        <div className="storytelling-intro-copy">
          <div><div className="kicker">{t.startKicker}</div><h2 className="public-discovery-section-title">{t.startTitle}</h2></div>
          <p>{t.startLead}</p>
        </div>

        <div className="storytelling-grid">
          {stories.map((story, index) => <HistoricalStoryCard key={story.key} story={story} index={index} lang={lang}
            href={`/ti-racconto-la-storia-di-messina/${story.key}`} />)}
        </div>
      </section>

      <section className="section dark storytelling-exit">
        <div className="storytelling-exit-copy">
          <div><div className="kicker">{t.exitKicker}</div><h2>{t.exitTitle}</h2></div>
          <p>{t.exitLead}</p>
        </div>
        <div className="actions"><Link className="button" href="/cultura/monumenti">{t.monuments}</Link><Link className="button ghost" href="/mappa">{t.map}</Link></div>
      </section>
    </div>
  );
}
