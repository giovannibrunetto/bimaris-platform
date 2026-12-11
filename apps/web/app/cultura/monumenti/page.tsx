import type { Metadata } from "next";
import Link from "next/link";
import { getPublishedCultureEntries } from "@/data/live";
import { historicalPeriodLabel } from "@/lib/historical-periods";
import CultureMonumentCard from "@/components/CultureMonumentCard";
import { bilingual } from "@/lib/i18n";
import { getLang } from "@/lib/i18n-server";
import "../culture-compact.css";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const text = bilingual({
  it: {
    metaTitle: "Monumenti e luoghi culturali di Messina | BIMARIS",
    metaDescription: "Esplora liberamente monumenti, musei, architetture e luoghi culturali di Messina selezionati da BIMARIS.",
    title: "Esplora i monumenti",
    lead: "Scegli liberamente un luogo culturale di Messina. Ogni scheda ne racconta la storia e ti permette di continuare l'esplorazione nella città.",
    back: "← Torna a Cultura",
  },
  en: {
    metaTitle: "Monuments and cultural sites in Messina | BIMARIS",
    metaDescription: "Explore the monuments, museums, architecture and cultural sites of Messina selected by BIMARIS.",
    title: "Explore the monuments",
    lead: "Pick any cultural site in Messina. Each page tells its story and helps you keep exploring the city. Descriptions are in Italian.",
    back: "← Back to Culture",
  },
});

export async function generateMetadata(): Promise<Metadata> {
  const t = text[await getLang()];
  return { title: t.metaTitle, description: t.metaDescription, alternates: { canonical: "/cultura/monumenti" } };
}

export default async function CultureMonumentsPage() {
  const lang = await getLang();
  const t = text[lang];
  const entries = await getPublishedCultureEntries();
  const orderedEntries = [...entries].sort((a, b) => {
    const yearA = a.historicalSortYear ?? 9999;
    const yearB = b.historicalSortYear ?? 9999;
    if (yearA !== yearB) return yearA - yearB;
    return a.title.localeCompare(b.title, "it");
  });

  return (
    <div className="culture-page culture-monuments-page">
      <section className="page-hero discovery-page-hero">
        <h1>{t.title}</h1>
        <p>{t.lead}</p>
        <Link className="text-link" href="/cultura">{t.back}</Link>
      </section>

      <div className="culture-entry-zone">
        <section className="section culture-places-section">
          <div className="cards">
            {orderedEntries.map(entry => (
              <CultureMonumentCard key={entry.id} lang={lang} href={`/cultura/${entry.slug}`} card={{
                ...entry,
                period: historicalPeriodLabel(entry.primaryHistoricalPeriod, lang),
              }} />
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}