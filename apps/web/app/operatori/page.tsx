import type { Metadata } from "next";
import Link from "next/link";
import { getPublishedOperators } from "@/data/operators";
import { bilingual } from "@/lib/i18n";
import { getLang } from "@/lib/i18n-server";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const text = bilingual({
  it: {
    metaTitle: "Operatori selezionati | BIMARIS",
    metaDescription: "Scopri operatori, produttori e realtà del territorio selezionati da BIMARIS per qualità, autenticità e legame con Messina.",
    kicker: "Selezione BIMARIS", title: "Operatori del territorio",
    lead: "Una selezione in costruzione di operatori, produttori e realtà locali scelti per qualità, autenticità e capacità di raccontare Messina attraverso ciò che fanno.",
    apply: "Presenta la tua candidatura", sectionKicker: "Realtà selezionate", sectionTitle: "Chi trovi su BIMARIS",
    sectionLead: "La presenza su BIMARIS non è automatica: ogni realtà viene valutata prima della pubblicazione.",
    fallback: "Operatore BIMARIS", area: "Messina e provincia", why: "Perché BIMARIS:", discover: "Scopri la realtà →",
    emptyTitle: "La selezione è in corso",
    emptyText: "Stiamo valutando le prime realtà da pubblicare. Preferiamo una selezione ridotta e verificata piuttosto che riempire il catalogo con contenuti non ancora validati.",
    emptyApply: "Invia una candidatura",
  },
  en: {
    metaTitle: "Selected local businesses | BIMARIS",
    metaDescription: "Discover the businesses, producers and local organisations selected by BIMARIS for their quality, authenticity and ties to Messina.",
    kicker: "BIMARIS selection", title: "Local businesses",
    lead: "A growing selection of businesses, producers and local organisations chosen for their quality, authenticity and the way their work tells the story of Messina.",
    apply: "List your business", sectionKicker: "Selected businesses", sectionTitle: "Who you'll find on BIMARIS",
    sectionLead: "Being on BIMARIS isn't automatic: every business is reviewed before it is published. Business descriptions are in Italian.",
    fallback: "BIMARIS business", area: "Messina and province", why: "Why BIMARIS:", discover: "Discover the business →",
    emptyTitle: "Selection in progress",
    emptyText: "We are reviewing the first businesses to publish. We'd rather have a small, checked selection than fill the catalogue with content that isn't verified yet.",
    emptyApply: "Apply",
  },
});

export async function generateMetadata(): Promise<Metadata> {
  const t = text[await getLang()];
  return { title: t.metaTitle, description: t.metaDescription };
}

export default async function OperatorsPage() {
  const t = text[await getLang()];
  const operators = await getPublishedOperators();

  return (
    <>
      <section className="page-hero operators-directory-hero">
        <div className="kicker">{t.kicker}</div>
        <h1>{t.title}</h1>
        <p>{t.lead}</p>
        <div className="actions">
          <Link className="button" href="/operatori/candidatura">{t.apply}</Link>
        </div>
      </section>

      <section className="section">
        <div className="section-head">
          <div>
            <div className="kicker">{t.sectionKicker}</div>
            <h2>{t.sectionTitle}</h2>
          </div>
          <p>{t.sectionLead}</p>
        </div>

        {operators.length > 0 ? (
          <div className="cards">
            {operators.map(operator => (
              <Link className="card culture-card" href={`/operatori/${operator.slug}`} key={operator.id}>
                {operator.imageUrl ? (
                  <div className="culture-card-media">
                    <img src={operator.imageUrl} alt={operator.imageAlt ?? operator.name} loading="lazy" decoding="async" />
                    <span>{operator.category ?? t.fallback}</span>
                  </div>
                ) : (
                  <div className="card-media">
                    <span>{operator.category ?? t.fallback}</span>
                  </div>
                )}
                <div className="card-body">
                  <div className="eyebrow">{operator.territoryName ?? operator.address ?? t.area}</div>
                  <h3>{operator.name}</h3>
                  <p>{operator.description}</p>
                  {operator.whySelected && <p><strong>{t.why}</strong> {operator.whySelected}</p>}
                  <span className="text-link">{t.discover}</span>
                </div>
              </Link>
            ))}
          </div>
        ) : (
          <div className="detail-panel">
            <h3>{t.emptyTitle}</h3>
            <p>{t.emptyText}</p>
            <div className="actions">
              <Link className="button" href="/operatori/candidatura">{t.emptyApply}</Link>
            </div>
          </div>
        )}
      </section>
    </>
  );
}
