import type { Metadata } from "next";
import Link from "next/link";
import { offerText } from "@/lib/i18n";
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

export const metadata: Metadata = {
  title: "Esperienze ed eventi a Messina | BIMARIS",
  description: "Scopri le esperienze proposte dagli operatori e gli eventi verificati da BIMARIS a Messina e provincia.",
};

const views = [
  { value: "tutti", label: "Tutti", href: "/esperienze" },
  { value: "esperienze", label: "Esperienze", href: "/esperienze?tipo=esperienze" },
  { value: "appuntamenti", label: "Eventi", href: "/eventi" },
] as const;

/** Events shown here before «Vedi tutti gli eventi»: the full agenda lives on /eventi. */
const APPOINTMENT_PREVIEW = 6;

export default async function ExperiencesPage({ searchParams }: {
  searchParams?: Promise<{ categoria?: string; tipo?: string }>;
}) {
  const params = await searchParams;
  const offer = offerText[await getLang()];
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

      <nav className="section experience-catalogue-nav" aria-label="Tipo di proposta">
        {views.map(view => <Link
          key={view.value}
          href={view.href}
          aria-current={selected === view.value ? "page" : undefined}
        >{view.label}</Link>)}
      </nav>

      {showAppointments && (
        <section className={`section experience-catalogue-section${nextAppointments.length === 0 ? " experience-appointments-empty" : ""}`} aria-labelledby="public-appointments-heading">
          <div className="section-head">
            <h2 id="public-appointments-heading">Prossimi eventi</h2>
            {nextAppointments.length > 0 && <p>Concerti, teatro, feste ed escursioni dei prossimi giorni.</p>}
          </div>
          {nextAppointments.length === 0 ? <p>Nessun evento in programma.</p> : (
            <div className="cards">
              {nextAppointments.map(item => <article className="card card-hit-area" key={item.id}>
                <div className="card-body">
                  <p><strong>{dayHeadingLabel(listingDay(item, now), now)}</strong>{cardWhen(item, now) ? ` · ${cardWhen(item, now)}` : ""}</p>
                  <h3>{item.title}</h3>
                  {shortPlace(item.location) && <p>{shortPlace(item.location)}</p>}
                  <Link className="text-link card-primary-link" href={`/eventi/${item.id}`} aria-label={`Apri ${item.title}`}>Apri l&apos;evento →</Link>
                </div>
              </article>)}
            </div>
          )}
          <div className="actions"><Link className="button" href="/eventi">Vedi tutti gli eventi →</Link></div>
        </section>
      )}

      {showExperiences && <>
      <section className="section sand discovery-page-first experience-catalogue-section">
        <div className="section-head">
          <h2 className="public-discovery-section-title">Scegli una categoria</h2>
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
                <div className="kicker">{availableCategories.has(category.slug) ? "Esperienze disponibili" : "Nessuna esperienza disponibile"}</div>
                <h3 id={`experience-category-${category.slug}`}>{category.title}</h3>
                <p>{category.text}</p>
                <span className="text-link" aria-hidden="true">
                  {availableCategories.has(category.slug) ? "Vedi le proposte" : "Apri la categoria"} →
                </span>
              </div>
            </Link>
          ))}
        </div>
      </section>
        <section className="section experience-catalogue-section" id="esperienze-disponibili" aria-labelledby="public-experiences-heading">
          <div className="section-head">
            <h2 id="public-experiences-heading">Esperienze</h2>
            <p>Attività proposte dagli operatori BIMARIS. Cerca per categoria e zona.</p>
          </div>
          <ExperienceExplorer experiences={experiences} initialCategory={initialCategory} />
          {experiences.length === 0 && <div className="actions">
            <Link className="text-link" href="/operatori/candidatura">Presenta la tua candidatura →</Link>
          </div>}
        </section>
      </>}
    </>
  );
}
