import Link from "next/link";
import SearchForm from "./cerca/SearchForm";
import { PrelaunchHome } from "@/components/PrelaunchHome";
import { isPrelaunchEnabled } from "@/lib/prelaunch-mode";
import { getPublishedAppointments, type PublicAppointment } from "@/data/public-appointments";
import { applyEventFilter, cardWhen, dayHeadingLabel, isLongRunning, listingDay, shortPlace, weekendDays } from "@/lib/public-events";
import { getLang } from "@/lib/i18n-server";
import { homeText, type Lang } from "@/lib/i18n";
import { getPublishedExperiences } from "@/data/live";
import type { Experience } from "@/lib/types";
import "./home-journey-v2.css";
import "./home-dual-entry.css";

// La home legge il cookie della lingua, quindi è generata a ogni visita
// (prima era rigenerata ogni 5 minuti): gli eventi restano letti da Supabase con la stessa query.

// Home a doppio ingresso gerarchico (BP-HOME-UX-FINAL-01, DS-HOME-UX-EXECUTION-01, 7 dicembre 2026).
// 1. Ingresso primario: la ricerca «Cosa ti piacerebbe fare?».
// 2. Ingresso secondario: «Esplora Messina attraverso BIMARIS» con quattro percorsi.
// Seguono, in forma compatta, «Ti racconto la storia di Messina» e la Rete BIMARIS.
// 10 dicembre 2026: sotto la ricerca, subito qualche evento vero (questo weekend, altrimenti i prossimi),
// così chi arriva la prima volta trova qualcosa da fare senza cliccare.
const HOME_EVENTS = 4;

async function homeEvents(now: Date, lang: Lang): Promise<{ title: string; events: PublicAppointment[] }> {
  const upcoming = (await getPublishedAppointments()).filter(event => !isLongRunning(event));
  // Prima gli eventi che cominciano proprio nel weekend; le feste già in corso da giorni solo dopo.
  const days = weekendDays(now);
  const startsInWeekend = (event: PublicAppointment) => days.includes(event.firstDay);
  const weekend = applyEventFilter(upcoming, "weekend", now)
    .sort((a, b) => Number(startsInWeekend(b)) - Number(startsInWeekend(a)));
  if (weekend.length > 0) return { title: homeText[lang].weekend, events: weekend.slice(0, HOME_EVENTS) };
  return { title: homeText[lang].upcoming, events: upcoming.slice(0, HOME_EVENTS) };
}

function homeEventWhen(event: PublicAppointment, now: Date, lang: Lang) {
  const day = dayHeadingLabel(listingDay(event, now), now, lang);
  const time = cardWhen(event, now, lang);
  if (!time) return day;
  return time.startsWith(lang === "en" ? "at " : "alle ") ? `${day}, ${time}` : time;
}
const explorePaths = ["/cultura", "/storie-miti-leggende", "/borghi", "/mappa"] as const;

// 11 dicembre 2026: una sola sezione «Cosa fare» che mescola eventi ed esperienze da prenotare,
// con l'etichetta su ogni scheda e un filtro Tutti / Eventi / Esperienze (link, senza JavaScript).
const HOME_EXPERIENCES = 4;
type FeedFilter = "tutti" | "eventi" | "esperienze";
type FeedItem = { kind: "event"; event: PublicAppointment } | { kind: "experience"; experience: Experience };

function mixFeed(events: PublicAppointment[], experiences: Experience[], filter: FeedFilter): FeedItem[] {
  const e: FeedItem[] = filter === "esperienze" ? [] : events.map(event => ({ kind: "event", event }));
  const x: FeedItem[] = filter === "eventi" ? [] : experiences.map(experience => ({ kind: "experience", experience }));
  const mixed: FeedItem[] = [];
  for (let i = 0; i < Math.max(e.length, x.length); i += 1) {
    if (e[i]) mixed.push(e[i]);
    if (x[i]) mixed.push(x[i]);
  }
  return mixed;
}

function experienceLine(experience: Experience, lang: Lang) {
  const parts = [experience.duration, experience.priceFrom != null ? `${lang === "en" ? "From" : "Da"} € ${experience.priceFrom}` : null].filter(Boolean);
  return parts.join(" · ");
}

export default async function Home({ searchParams }: { searchParams?: Promise<{ cosa?: string }> }) {
  if (isPrelaunchEnabled()) return <PrelaunchHome />;
  const now = new Date();
  const lang = await getLang();
  const t = homeText[lang];
  const requested = (await searchParams)?.cosa;
  const [picks, experiences] = await Promise.all([homeEvents(now, lang), getPublishedExperiences()]);
  // Experiences links, filter and labels appear only once at least one experience is public.
  const hasExperiences = experiences.length > 0;
  const filter: FeedFilter = requested === "eventi" || (requested === "esperienze" && hasExperiences) ? requested : "tutti";
  const feed = mixFeed(picks.events, experiences.slice(0, HOME_EXPERIENCES), filter);
  const filters: [FeedFilter, string][] = [["tutti", t.feedAll], ["eventi", t.feedEvents], ["esperienze", t.feedExperiences]];

  return (
    <>
      <section className="home-discovery" aria-labelledby="home-discovery-title">
        <div className="home-discovery-brand">
          <img src="/brand/bimaris-home-hero.jpg" alt={lang === "en" ? "BIMARIS — Live Messina" : "BIMARIS — Messina da Vivere"} />
        </div>
        <div className="home-discovery-content">
          <div className="home-discovery-heading">
            <h1 id="home-discovery-title">{t.title}</h1>
            <p>{t.lead}</p>
            {t.intro && <p className="home-discovery-intro">{t.intro}</p>}
          </div>
          <SearchForm placeholder={t.searchPlaceholder} buttonLabel={t.searchButton} label={t.searchLabel} />
          <nav className="home-discovery-quick" aria-label={t.quickLabel}>
            <Link href="/eventi">{t.allEvents}</Link>
            {hasExperiences && <Link href="/esperienze?tipo=esperienze">{t.bookableExperiences}</Link>}
            {t.todayCta && <Link href="/cosa-faccio-oggi">{t.todayCta}</Link>}
          </nav>
        </div>
      </section>

      {(feed.length > 0 || filter !== "tutti") && <section className="home-events" id="cosa-fare" aria-labelledby="home-events-title">
        <div className="home-events-inner">
          <header className="home-events-heading">
            <h2 id="home-events-title">{t.feedTitle}</h2>
            {hasExperiences && <nav className="home-feed-filters" aria-label={t.feedFilterLabel}>
              {filters.map(([value, label]) => <Link key={value} href={value === "tutti" ? "/#cosa-fare" : `/?cosa=${value}#cosa-fare`} aria-current={filter === value ? "page" : undefined}>{label}</Link>)}
            </nav>}
          </header>
          {feed.length > 0 ? <ul className="home-events-grid">
            {feed.map(item => {
              if (item.kind === "event") {
                const event = item.event;
                const place = shortPlace(event.location);
                return <li key={`event-${event.id}`}>
                  <Link className="home-event-card" href={`/eventi/${event.id}`}>
                    {hasExperiences && <span className="home-feed-badge">{t.badgeEvent}</span>}
                    <span className="home-event-when">{homeEventWhen(event, now, lang)}</span>
                    <span className="home-event-title">{event.title}</span>
                    {place && <span className="home-event-place">{place}</span>}
                  </Link>
                </li>;
              }
              const experience = item.experience;
              const line = experienceLine(experience, lang);
              return <li key={`experience-${experience.id}`}>
                <Link className="home-event-card home-event-card--experience" href={`/esperienze/${experience.slug}`}>
                  <span className="home-feed-badge home-feed-badge--experience">{t.badgeExperience}</span>
                  {line && <span className="home-event-when">{line}</span>}
                  <span className="home-event-title">{experience.name}</span>
                  {experience.operatorName && <span className="home-event-place">{experience.operatorName} · {experience.location}</span>}
                </Link>
              </li>;
            })}
          </ul> : <p className="home-feed-empty">{t.feedEmpty}</p>}
        </div>
      </section>}

      <nav className="home-explore-links" id="esplora" aria-label={t.exploreTitle}>
        <span className="home-explore-links-title">{t.exploreShort}</span>
        {explorePaths.map(href => <Link key={href} href={href}>{t.paths[href][0]}</Link>)}
        <Link href="/ti-racconto-la-storia-di-messina">{t.storyTitle}</Link>
      </nav>
    </>
  );
}
