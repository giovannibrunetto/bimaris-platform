import type { Metadata } from "next";
import Link from "next/link";
import { getPublishedOperators } from "@/data/operators";
import { getPublishedExperiences } from "@/data/live";
import { bilingual } from "@/lib/i18n";
import { getLang } from "@/lib/i18n-server";
import { experienceCategoryLabel, isExperienceCategory } from "@/lib/experience-categories";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const text = bilingual({
  it: {
    metaTitle: "Rete BIMARIS | Operatori ed esperienze a Messina",
    metaDescription: "Esplora le attività del territorio e le esperienze pubblicate nella rete BIMARIS a Messina e provincia.",
    eyebrow: "SCOPRI IL TERRITORIO · BIMARIS", title: "La rete BIMARIS", lead: "Persone, attività ed esperienze da scoprire a Messina e provincia.",
    jump: "Esplora la rete", operators: "Operatori", experiences: "Esperienze",
    operatorsEyebrow: "LE REALTÀ DEL TERRITORIO", operatorsTitle: "Operatori BIMARIS", operatorsLead: "Conosci le attività presenti nella rete.", allOperators: "Tutti gli operatori",
    operatorFallback: "Operatore BIMARIS", discoverBusiness: "Scopri l'attività",
    operatorsEmpty: "Stiamo preparando le prime schede degli operatori selezionati.", operatorsEmptyLink: "Esplora la sezione operatori →",
    experiencesEyebrow: "PROPOSTE DA VIVERE", experiencesLead: "Scopri cosa propongono gli operatori della rete.", allExperiences: "Tutte le esperienze",
    discoverExperience: "Scopri l'esperienza",
    experiencesEmpty: "Le prossime esperienze saranno disponibili qui dopo la pubblicazione.", experiencesEmptyLink: "Esplora la sezione esperienze →",
    businessLabel: "Per chi ha un'attività", businessQuestion: "Hai un'attività a Messina?", businessText: "Presentaci la tua realtà: la valuteremo per farla entrare nella rete BIMARIS.",
    join: "Unisciti alla rete BIMARIS →",
  },
  en: {
    metaTitle: "BIMARIS Network | Local businesses and experiences in Messina",
    metaDescription: "Explore local businesses and the experiences published in the BIMARIS Network in Messina and its province.",
    eyebrow: "DISCOVER THE AREA · BIMARIS", title: "The BIMARIS Network", lead: "People, businesses and experiences to discover in Messina and its province.",
    jump: "Explore the network", operators: "Businesses", experiences: "Experiences",
    operatorsEyebrow: "LOCAL BUSINESSES", operatorsTitle: "BIMARIS businesses", operatorsLead: "Get to know the businesses in the network.", allOperators: "All businesses",
    operatorFallback: "BIMARIS business", discoverBusiness: "Discover the business",
    operatorsEmpty: "We are preparing the first pages of the selected businesses.", operatorsEmptyLink: "Explore the businesses section →",
    experiencesEyebrow: "THINGS TO DO", experiencesLead: "See what the businesses in the network offer.", allExperiences: "All experiences",
    discoverExperience: "See the experience",
    experiencesEmpty: "New experiences will appear here once they are published.", experiencesEmptyLink: "Explore the experiences section →",
    businessLabel: "For business owners", businessQuestion: "Do you run a business in Messina?", businessText: "Tell us about it: we'll review it for the BIMARIS Network.",
    join: "Join the BIMARIS Network →",
  },
});

export async function generateMetadata(): Promise<Metadata> {
  const t = text[await getLang()];
  return { title: t.metaTitle, description: t.metaDescription };
}

export default async function ReteBimarisPage() {
  const lang = await getLang();
  const t = text[lang];
  const [operators, experiences] = await Promise.all([getPublishedOperators(), getPublishedExperiences()]);
  const visibleOperators = operators.slice(0, 6);
  const visibleExperiences = experiences.slice(0, 6);

  return (
    <main className="bimaris-network-page">
      <div className="bimaris-network-shell">
        <header className="bimaris-network-hero">
          <div className="bimaris-network-eyebrow">{t.eyebrow}</div>
          <h1>{t.title}</h1>
          <p>{t.lead}</p>
          <nav className="bimaris-network-jump" aria-label={t.jump}>
            <a href="#operatori-bimaris">{t.operators} <span aria-hidden="true">↓</span></a>
            <a href="#esperienze-bimaris">{t.experiences} <span aria-hidden="true">↓</span></a>
          </nav>
        </header>

        <section className="bimaris-network-section" id="operatori-bimaris" aria-labelledby="bimaris-network-operators-title">
          <div className="bimaris-network-section-head">
            <div>
              <div className="bimaris-network-eyebrow">{t.operatorsEyebrow}</div>
              <h2 id="bimaris-network-operators-title">{t.operatorsTitle}</h2>
              <p>{t.operatorsLead}</p>
            </div>
            <Link href="/operatori" className="bimaris-network-more">{t.allOperators} <span aria-hidden="true">→</span></Link>
          </div>
          {visibleOperators.length ? (
            <div className="bimaris-network-grid">
              {visibleOperators.map(operator => (
                <Link key={operator.id} href={`/operatori/${operator.slug}`} className="bimaris-network-card">
                  {operator.imageUrl ? <div className="bimaris-network-card-media"><img src={operator.imageUrl} alt={operator.imageAlt ?? operator.name} loading="lazy" decoding="async" /></div> : <div className="bimaris-network-card-media bimaris-network-card-media--empty" aria-hidden="true">✦</div>}
                  <div className="bimaris-network-card-copy">
                    <div className="bimaris-network-card-kicker">{operator.category ?? t.operatorFallback}{operator.territoryName ? ` · ${operator.territoryName}` : ""}</div>
                    <h3>{operator.name}</h3>
                    <p>{operator.description}</p>
                    <span className="bimaris-network-card-cta">{t.discoverBusiness} <span aria-hidden="true">→</span></span>
                  </div>
                </Link>
              ))}
            </div>
          ) : (
            <div className="bimaris-network-empty">
              <p>{t.operatorsEmpty}</p>
              <Link href="/operatori">{t.operatorsEmptyLink}</Link>
            </div>
          )}
        </section>

        <section className="bimaris-network-section" id="esperienze-bimaris" aria-labelledby="bimaris-network-experiences-title">
          <div className="bimaris-network-section-head">
            <div>
              <div className="bimaris-network-eyebrow">{t.experiencesEyebrow}</div>
              <h2 id="bimaris-network-experiences-title">{t.experiences}</h2>
              <p>{t.experiencesLead}</p>
            </div>
            <Link href="/esperienze?tipo=esperienze" className="bimaris-network-more">{t.allExperiences} <span aria-hidden="true">→</span></Link>
          </div>
          {visibleExperiences.length ? (
            <div className="bimaris-network-grid">
              {visibleExperiences.map(experience => (
                <Link key={experience.id} href={`/esperienze/${experience.slug}`} className="bimaris-network-card">
                  {experience.imageUrl ? <div className="bimaris-network-card-media"><img src={experience.imageUrl} alt={experience.imageAlt ?? experience.name} loading="lazy" decoding="async" /></div> : <div className="bimaris-network-card-media bimaris-network-card-media--empty" aria-hidden="true">✦</div>}
                  <div className="bimaris-network-card-copy">
                    <div className="bimaris-network-card-kicker">{lang === "en" && isExperienceCategory(experience.category) ? experienceCategoryLabel(experience.category, "en") : experience.categoryName} · {experience.location}</div>
                    <h3>{experience.name}</h3>
                    <p>{experience.excerpt}</p>
                    <span className="bimaris-network-card-cta">{t.discoverExperience} <span aria-hidden="true">→</span></span>
                  </div>
                </Link>
              ))}
            </div>
          ) : (
            <div className="bimaris-network-empty">
              <p>{t.experiencesEmpty}</p>
              <Link href="/esperienze?tipo=esperienze">{t.experiencesEmptyLink}</Link>
            </div>
          )}
        </section>

        <section className="bimaris-network-empty" style={{ marginTop: 32 }} aria-label={t.businessLabel}>
          <p><strong>{t.businessQuestion}</strong> {t.businessText}</p>
          <Link href="/operatori/candidatura">{t.join}</Link>
        </section>
      </div>
    </main>
  );
}
