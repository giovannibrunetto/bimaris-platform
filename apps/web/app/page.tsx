import Link from "next/link";
import SearchForm from "./cerca/SearchForm";
import { PrelaunchHome } from "@/components/PrelaunchHome";
import { isPrelaunchEnabled } from "@/lib/prelaunch-mode";
import { getPublishedAppointments, type PublicAppointment } from "@/data/public-appointments";
import { applyEventFilter, cardWhen, dayHeadingLabel, isLongRunning, listingDay, shortPlace, weekendDays } from "@/lib/public-events";
import { getLang } from "@/lib/i18n-server";
import { homeText, offerText, type Lang } from "@/lib/i18n";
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

export default async function Home() {
  if (isPrelaunchEnabled()) return <PrelaunchHome />;
  const now = new Date();
  const lang = await getLang();
  const t = homeText[lang];
  const o = offerText[lang];
  const picks = await homeEvents(now, lang);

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
          {t.todayCta && <Link className="home-discovery-today" href="/cosa-faccio-oggi">{t.todayCta} <span aria-hidden="true">→</span></Link>}
        </div>
      </section>

      <section className="home-explore home-offer" aria-labelledby="home-offer-title">
        <div className="home-explore-inner">
          <header className="home-explore-heading">
            <h2 id="home-offer-title">{o.chooseTitle}</h2>
          </header>
          <ul className="home-explore-grid home-offer-grid">
            <li>
              <Link className="home-explore-card" href="/eventi">
                <h3>{o.eventsTitle}</h3>
                <p>{o.eventsLead}</p>
                <span className="home-explore-action">{o.allEvents} <span aria-hidden="true">→</span></span>
              </Link>
            </li>
            <li>
              <Link className="home-explore-card" href="/esperienze?tipo=esperienze">
                <h3>{o.experiencesTitle}</h3>
                <p>{o.experiencesLead}</p>
                <span className="home-explore-action">{o.allExperiences} <span aria-hidden="true">→</span></span>
              </Link>
            </li>
          </ul>
        </div>
      </section>

      {picks.events.length > 0 && <section className="home-events" aria-labelledby="home-events-title">
        <div className="home-events-inner">
          <header className="home-events-heading">
            <h2 id="home-events-title">{picks.title}</h2>
            <Link className="home-events-all" href="/eventi">{t.allEvents} <span aria-hidden="true">→</span></Link>
          </header>
          <ul className="home-events-grid">
            {picks.events.map(event => {
              const place = shortPlace(event.location);
              return <li key={event.id}>
                <Link className="home-event-card" href={`/eventi/${event.id}`}>
                  <span className="home-event-when">{homeEventWhen(event, now, lang)}</span>
                  <span className="home-event-title">{event.title}</span>
                  {place && <span className="home-event-place">{place}</span>}
                </Link>
              </li>;
            })}
          </ul>
        </div>
      </section>}

      <section className="home-explore" id="esplora" aria-labelledby="home-explore-title">
        <div className="home-explore-inner">
          <header className="home-explore-heading">
            <h2 id="home-explore-title">{t.exploreTitle}</h2>
            <p>{t.exploreLead}</p>
          </header>
          <ul className="home-explore-grid">
            {explorePaths.map((href) => (
              <li key={href}>
                <Link className="home-explore-card" href={href}>
                  <h3>{t.paths[href][0]}</h3>
                  <p>{t.paths[href][1]}</p>
                  <span className="home-explore-action" aria-hidden="true">→</span>
                </Link>
              </li>
            ))}
          </ul>

          <Link className="home-story-band" href="/ti-racconto-la-storia-di-messina">
            <span className="home-story-band-label">{t.storyLabel}</span>
            <span className="home-story-band-title">{t.storyTitle}</span>
            <span className="home-story-band-action">{t.storyAction} <b aria-hidden="true">→</b></span>
          </Link>
        </div>
      </section>

      <section className="section home-audience home-operators" aria-labelledby="home-network-title">
        <div className="home-operator-inner">
          <div>
            <div className="kicker">{t.networkKicker}</div>
            <h2 id="home-network-title">{t.networkTitle}</h2>
          </div>
          <div className="home-operator-copy">
            <p>{t.networkText}</p>
            <div className="home-operator-actions">
              <Link className="button" href="/operatori/candidatura">{t.networkApply}</Link>
              <Link className="home-operator-more" href="/rete-bimaris">{t.networkMore}</Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
