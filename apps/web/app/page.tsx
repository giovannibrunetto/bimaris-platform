import Link from "next/link";
import SearchForm from "./cerca/SearchForm";
import { PrelaunchHome } from "@/components/PrelaunchHome";
import { isPrelaunchEnabled } from "@/lib/prelaunch-mode";
import { getPublishedAppointments, type PublicAppointment } from "@/data/public-appointments";
import { applyEventFilter, cardWhen, dayHeadingLabel, isLongRunning, listingDay, shortPlace, weekendDays } from "@/lib/public-events";
import "./home-journey-v2.css";
import "./home-dual-entry.css";

export const revalidate = 300;

// Home a doppio ingresso gerarchico (BP-HOME-UX-FINAL-01, DS-HOME-UX-EXECUTION-01, 7 dicembre 2026).
// 1. Ingresso primario: la ricerca «Cosa ti piacerebbe fare?».
// 2. Ingresso secondario: «Esplora Messina attraverso BIMARIS» con quattro percorsi.
// Seguono, in forma compatta, «Ti racconto la storia di Messina» e la Rete BIMARIS.
// 10 dicembre 2026: sotto la ricerca, subito qualche evento vero (questo weekend, altrimenti i prossimi),
// così chi arriva la prima volta trova qualcosa da fare senza cliccare.
const HOME_EVENTS = 4;

async function homeEvents(now: Date): Promise<{ title: string; events: PublicAppointment[] }> {
  const upcoming = (await getPublishedAppointments()).filter(event => !isLongRunning(event));
  // Prima gli eventi che cominciano proprio nel weekend; le feste già in corso da giorni solo dopo.
  const days = weekendDays(now);
  const startsInWeekend = (event: PublicAppointment) => days.includes(event.firstDay);
  const weekend = applyEventFilter(upcoming, "weekend", now)
    .sort((a, b) => Number(startsInWeekend(b)) - Number(startsInWeekend(a)));
  if (weekend.length > 0) return { title: "Questo fine settimana", events: weekend.slice(0, HOME_EVENTS) };
  return { title: "I prossimi eventi", events: upcoming.slice(0, HOME_EVENTS) };
}

function homeEventWhen(event: PublicAppointment, now: Date) {
  const day = dayHeadingLabel(listingDay(event, now), now);
  const time = cardWhen(event, now);
  if (!time) return day;
  return time.startsWith("alle ") ? `${day}, ${time}` : time;
}
const explorePaths = [
  {
    href: "/cultura",
    title: "Cultura",
    text: "Monumenti, chiese e luoghi che raccontano la città.",
  },
  {
    href: "/storie-miti-leggende",
    title: "Miti e leggende",
    text: "Storie tramandate nei secoli, tra la città e lo Stretto.",
  },
  {
    href: "/borghi",
    title: "Borghi",
    text: "Paesi e frazioni della provincia, da scoprire con calma.",
  },
  {
    href: "/mappa",
    title: "Mappa",
    text: "Tutti i luoghi di BIMARIS, uno accanto all’altro.",
  },
] as const;

export default async function Home() {
  if (isPrelaunchEnabled()) return <PrelaunchHome />;
  const now = new Date();
  const picks = await homeEvents(now);

  return (
    <>
      <section className="home-discovery" aria-labelledby="home-discovery-title">
        <div className="home-discovery-brand">
          <img src="/brand/bimaris-home-hero.jpg" alt="BIMARIS — Messina da Vivere" />
        </div>
        <div className="home-discovery-content">
          <div className="home-discovery-heading">
            <h1 id="home-discovery-title">Cosa ti piacerebbe fare?</h1>
            <p>Trova eventi, luoghi ed esperienze a Messina e provincia.</p>
          </div>
          <SearchForm placeholder="Es. concerto nel fine settimana" buttonLabel="Cerca" />
        </div>
      </section>

      {picks.events.length > 0 && <section className="home-events" aria-labelledby="home-events-title">
        <div className="home-events-inner">
          <header className="home-events-heading">
            <h2 id="home-events-title">{picks.title}</h2>
            <Link className="home-events-all" href="/eventi">Tutti gli eventi <span aria-hidden="true">→</span></Link>
          </header>
          <ul className="home-events-grid">
            {picks.events.map(event => {
              const place = shortPlace(event.location);
              return <li key={event.id}>
                <Link className="home-event-card" href={`/eventi/${event.id}`}>
                  <span className="home-event-when">{homeEventWhen(event, now)}</span>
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
            <h2 id="home-explore-title">Esplora Messina attraverso BIMARIS</h2>
            <p>Riscopri la storia, i luoghi e le tradizioni del territorio.</p>
          </header>
          <ul className="home-explore-grid">
            {explorePaths.map((path) => (
              <li key={path.href}>
                <Link className="home-explore-card" href={path.href}>
                  <h3>{path.title}</h3>
                  <p>{path.text}</p>
                  <span className="home-explore-action" aria-hidden="true">→</span>
                </Link>
              </li>
            ))}
          </ul>

          <Link className="home-story-band" href="/ti-racconto-la-storia-di-messina">
            <span className="home-story-band-label">Un percorso guidato</span>
            <span className="home-story-band-title">Ti racconto la storia di Messina</span>
            <span className="home-story-band-action">Inizia <b aria-hidden="true">→</b></span>
          </Link>
        </div>
      </section>

      <section className="section home-audience home-operators" aria-labelledby="home-network-title">
        <div className="home-operator-inner">
          <div>
            <div className="kicker">Rete BIMARIS</div>
            <h2 id="home-network-title">Porta la tua attività dentro BIMARIS.</h2>
          </div>
          <div className="home-operator-copy">
            <p>Entra nella rete di operatori, produttori e realtà locali che condividono qualità, autenticità e identità del territorio.</p>
            <div className="home-operator-actions">
              <Link className="button" href="/operatori/candidatura">Candida la tua attività</Link>
              <Link className="home-operator-more" href="/rete-bimaris">Scopri la Rete</Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
