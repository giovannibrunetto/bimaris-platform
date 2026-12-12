import type { Metadata } from "next";
import Link from "next/link";
import { bilingual, offerText } from "@/lib/i18n";
import { getLang } from "@/lib/i18n-server";
import { redirect } from "next/navigation";
import { ExperienceExplorer } from "@/components/ExperienceExplorer";
import { getPublishedExperiences } from "@/data/live";
import { getPublishedAppointments } from "@/data/public-appointments";
import { experienceCategories, isExperienceCategory } from "@/lib/experience-categories";
import { cardWhen, dayHeadingLabel, isLongRunning, listingDay, shortPlace } from "@/lib/public-events";
import "./experience-categories.css";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const meta = bilingual<Metadata>({
  it: {
    title: "Esperienze ed eventi a Messina | BIMARIS",
    description: "Scopri le esperienze proposte dagli operatori e gli eventi verificati da BIMARIS a Messina e provincia.",
  },
  en: {
    title: "Experiences and events in Messina | BIMARIS",
    description: "Discover the experiences offered by local businesses and the events checked by BIMARIS in Messina and its province.",
  },
});

export async function generateMetadata(): Promise<Metadata> {
  return meta[await getLang()];
}

const views = [
  { value: "tutti", href: "/esperienze" },
  { value: "esperienze", href: "/esperienze?tipo=esperienze" },
  { value: "appuntamenti", href: "/eventi" },
] as const;

const text = bilingual({
  it: {
    views: { tutti: "Tutti", esperienze: "Esperienze", appuntamenti: "Eventi" },
    viewsLabel: "Tipo di proposta",
    nextEvents: "Prossimi eventi",
    nextEventsLead: "Concerti, teatro, feste ed escursioni dei prossimi giorni.",
    noEvents: "Nessun evento in programma.",
    open: "Apri",
    openEvent: "Apri l'evento →",
    allEvents: "Vedi tutti gli eventi →",
    chooseCategory: "Scegli una categoria",
    available: "Esperienze disponibili",
    noneAvailable: "Nessuna esperienza disponibile",
    seeOffers: "Vedi le proposte",
    openCategory: "Apri la categoria",
    experiences: "Esperienze",
    experiencesLead: "Attività proposte dagli operatori BIMARIS. Cerca per categoria e zona.",
    apply: "Presenta la tua candidatura →",
  },
  en: {
    views: { tutti: "All", esperienze: "Experiences", appuntamenti: "Events" },
    viewsLabel: "Type of listing",
    nextEvents: "Upcoming events",
    nextEventsLead: "Concerts, theatre, festivals and excursions in the coming days.",
    noEvents: "No events scheduled.",
    open: "Open",
    openEvent: "Open the event →",
    allEvents: "See all events →",
    chooseCategory: "Choose a category",
    available: "Experiences available",
    noneAvailable: "No experiences available",
    seeOffers: "See what's on offer",
    openCategory: "Open the category",
    experiences: "Experiences",
    experiencesLead: "Activities offered by BIMARIS businesses. Search by category and area.",
    apply: "List your business →",
  },
});

/** Events shown here before «Vedi tutti gli eventi»: the full agenda lives on /eventi. */
const APPOINTMENT_PREVIEW = 6;

export default async function ExperiencesPage({ searchParams }: {
  searchParams?: Promise<{ categoria?: string; tipo?: string }>;
}) {
  const params = await searchParams;
  const lang = await getLang();
  const offer = offerText[lang];
  const t = text[lang];
  // The events agenda has its own page, with quick filters.
  if (params?.tipo === "appuntamenti") redirect("/eventi");
  const initialCategory = isExperienceCategory(params?.categoria) ? params.categoria : "all";
  const selected = views.find(view => view.value === params?.tipo)?.value
    ?? (initialCategory === "all" ? "tutti" : "esperienze");
  const showExperiences = selected !== "appuntamenti";
  const showAppointments = selected !== "esperienze";
  const [experiences, appointments] = await Promise.all([
    showExperiences ? getPublishedExperiences() : Promise.resolve([]),
    showAppointments ? getPublishedAppointments() : Promise.resolve([]),
  ]);
  const now = new Date();
  const nextAppointments = appointments.filter(item => !isLongRunning(item)).slice(0, APPOINTMENT_PREVIEW);
  const availableCategories = new Set(experiences.map(experience => experience.category));

  return (
    <>
      <section className="ux-brand-05-hero ux-brand-05-hero--compact">
        <h1>{selected === "esperienze" ? offer.experiencesTitle : offer.bothTitle}</h1>
        <p>{offer.experiencesLead}</p>
        {selected !== "esperienze" && <p>{offer.eventsLead}</p>}
      </section>

      <nav className="section experience-catalogue-nav" aria-label={t.viewsLabel}>
        {views.map(view => <Link
          key={view.value}
          href={view.href}
          aria-current={selected === view.value ? "page" : undefined}
        >{t.views[view.value]}</Link>)}
      </nav>

      {showAppointments && (
        <section className={`section experience-catalogue-section${nextAppointments.length === 0 ? " experience-appointments-empty" : ""}`} aria-labelledby="public-appointments-heading">
          <div className="section-head">
            <h2 id="public-appointments-heading">{t.nextEvents}</h2>
            {nextAppointments.length > 0 && <p>{t.nextEventsLead}</p>}
          </div>
          {nextAppointments.length === 0 ? <p>{t.noEvents}</p> : (
            <div className="cards">
              {nextAppointments.map(item => <article className="card card-hit-area" key={item.id}>
                <div className="card-body">
                  <p><strong>{dayHeadingLabel(listingDay(item, now), now, lang)}</strong>{cardWhen(item, now, lang) ? ` · ${cardWhen(item, now, lang)}` : ""}</p>
                  <h3>{item.title}</h3>
                  {shortPlace(item.location) && <p>{shortPlace(item.location)}</p>}
                  <Link className="text-link card-primary-link" href={`/eventi/${item.id}`} aria-label={`${t.open} ${item.title}`}>{t.openEvent}</Link>
                </div>
              </article>)}
            </div>
          )}
          <div className="actions"><Link className="button" href="/eventi">{t.allEvents}</Link></div>
        </section>
      )}

      {showExperiences && <>
      <section className="section sand discovery-page-first experience-catalogue-section">
        <div className="section-head">
          <h2 className="public-discovery-section-title">{t.chooseCategory}</h2>
        </div>

        <div className="cards">
          {experienceCategories.map(category => (
            <Link
              className="card experience-category-card public-discovery-card"
              href={`/esperienze?tipo=esperienze&categoria=${encodeURIComponent(category.slug)}#esperienze-disponibili`}
              key={category.slug}
              aria-labelledby={`experience-category-${category.slug}`}
            >
              <div className="card-body">
                <div className="kicker">{availableCategories.has(category.slug) ? t.available : t.noneAvailable}</div>
                <h3 id={`experience-category-${category.slug}`}>{lang === "en" ? category.titleEn : category.title}</h3>
                <p>{lang === "en" ? category.textEn : category.text}</p>
                <span className="text-link" aria-hidden="true">
                  {availableCategories.has(category.slug) ? t.seeOffers : t.openCategory} →
                </span>
              </div>
            </Link>
          ))}
        </div>
      </section>
        <section className="section experience-catalogue-section" id="esperienze-disponibili" aria-labelledby="public-experiences-heading">
          <div className="section-head">
            <h2 id="public-experiences-heading">{t.experiences}</h2>
            <p>{t.experiencesLead}</p>
          </div>
          <ExperienceExplorer experiences={experiences} initialCategory={initialCategory} />
          {experiences.length === 0 && <div className="actions">
            <Link className="text-link" href="/operatori/candidatura">{t.apply}</Link>
          </div>}
        </section>
      </>}
    </>
  );
}
