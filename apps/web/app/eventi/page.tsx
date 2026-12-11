import type { Metadata } from "next";
import Link from "next/link";
import { offerText } from "@/lib/i18n";
import { getLang } from "@/lib/i18n-server";
import { getPublishedAppointments, type PublicAppointment } from "@/data/public-appointments";
import { EventReportForm } from "@/components/EventReportForm";
import {
  applyEventFilter, cardWhen, dayHeadingLabel, eventFilters, isEventFilter, isForChildren, isFree,
  isLongRunning, isUnderWay, listingDay, otherDateLabel, shortPlace, type EventFilter,
} from "@/lib/public-events";
import "./events.css";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export const metadata: Metadata = {
  title: "Eventi a Messina e provincia | BIMARIS",
  description: "Concerti, teatro, feste, mostre ed escursioni a Messina e provincia, giorno per giorno. Filtra per oggi, weekend, gratis e con bambini.",
};

/** Cards shown before «Mostra altri eventi»: the list stays short on a phone. */
const FIRST_PAGE = 20;

const emptyText: Record<EventFilter, { title: string; text: string }> = {
  tutti: { title: "Nessun evento in programma", text: "Stiamo raccogliendo i prossimi eventi. Torna a trovarci presto." },
  oggi: { title: "Oggi non abbiamo eventi in agenda", text: "Guarda cosa c'è nel weekend o prova le idee di «Cosa faccio oggi»." },
  weekend: { title: "Nessun evento per questo weekend", text: "Guarda tutti i prossimi eventi: ogni giorno se ne aggiungono di nuovi." },
  gratis: { title: "Per ora nessun evento è segnato come gratuito", text: "Molte fonti non indicano il prezzo: controlla sulla scheda di ogni evento." },
  bambini: { title: "Per ora nessun evento è segnato per bambini", text: "Guarda tutti i prossimi eventi o le esperienze per famiglie." },
};

function filterHref(filter: EventFilter) {
  return filter === "tutti" ? "/eventi" : `/eventi?filtro=${filter}`;
}

function EventRow({ event, now }: { event: PublicAppointment; now: Date }) {
  const when = cardWhen(event, now);
  const place = shortPlace(event.location);
  const free = isFree(event);
  const children = isForChildren(event);
  return <li className="event-row">
    {when && <p className="event-row__when">{when}</p>}
    <h3><Link href={`/eventi/${event.id}`}>{event.title}</Link></h3>
    {place && <p className="event-row__place">{place}</p>}
    {event.otherDates.length > 0 && <p className="event-row__more">Anche {event.otherDates.slice(0, 3).map(otherDateLabel).join(", ")}{event.otherDates.length > 3 ? ` e altre ${event.otherDates.length - 3} date` : ""}</p>}
    {(free || children) && <div className="event-tags">{free && <span className="event-tag">Gratis</span>}{children && <span className="event-tag">Per bambini</span>}</div>}
  </li>;
}

export default async function EventsPage({ searchParams }: { searchParams?: Promise<{ filtro?: string; mostra?: string }> }) {
  const offer = offerText[await getLang()];
  const params = await searchParams;
  const filter: EventFilter = isEventFilter(params?.filtro) ? params.filtro : "tutti";
  const showAll = params?.mostra === "tutti";
  const now = new Date();
  const all = await getPublishedAppointments();
  const filtered = applyEventFilter(all, filter, now);
  // Three blocks: dated appointments day by day, festivals already under way, long seasons.
  const seasons = filtered.filter(isLongRunning);
  const underWay = filtered.filter(event => !isLongRunning(event) && isUnderWay(event, now));
  const agenda = filtered.filter(event => !isLongRunning(event) && !isUnderWay(event, now));
  const visible = showAll ? agenda : agenda.slice(0, FIRST_PAGE);

  const days: { day: string; events: PublicAppointment[] }[] = [];
  for (const event of visible) {
    const day = listingDay(event, now);
    const last = days[days.length - 1];
    if (last?.day === day) last.events.push(event);
    else days.push({ day, events: [event] });
  }
  const moreHref = `${filterHref(filter)}${filter === "tutti" ? "?" : "&"}mostra=tutti`;

  return <>
    <section className="ux-brand-05-hero ux-brand-05-hero--compact">
      <h1>{offer.eventsTitle}</h1>
      <p>{offer.eventsLead}</p>
    </section>
    <div className="events-page">
      <nav className="events-filters" aria-label="Filtra gli eventi">
        {eventFilters.map(item => <Link key={item.value} href={filterHref(item.value)} aria-current={item.value === filter ? "page" : undefined}>{item.label}</Link>)}
      </nav>
      {filtered.length > 0 && <p className="events-count" aria-live="polite">{filtered.length === 1 ? "1 evento" : `${filtered.length} eventi`}</p>}

      {underWay.length > 0 && <details className="events-season events-underway" open={filter === "oggi" || filter === "weekend" || agenda.length === 0}>
        <summary>Feste, mercatini e mostre già in corso ({underWay.length})</summary>
        <ul className="events-list">{underWay.map(event => <EventRow key={event.id} event={event} now={now} />)}</ul>
      </details>}

      {filtered.length === 0 && <div className="events-empty">
        <h2>{emptyText[filter].title}</h2>
        <p>{emptyText[filter].text}</p>
        {filter !== "tutti" ? <Link className="text-link" href="/eventi">Vedi tutti gli eventi →</Link> : <Link className="text-link" href="/cosa-faccio-oggi">Cosa faccio oggi? →</Link>}
      </div>}

      {days.map(group => <section key={group.day} aria-labelledby={`giorno-${group.day}`}>
        <h2 className="events-day" id={`giorno-${group.day}`}>{dayHeadingLabel(group.day, now)}</h2>
        <ul className="events-list">{group.events.map(event => <EventRow key={event.id} event={event} now={now} />)}</ul>
      </section>)}

      {!showAll && agenda.length > FIRST_PAGE && <p className="events-more"><Link href={moreHref}>Mostra altri {agenda.length - FIRST_PAGE} eventi</Link></p>}

      {seasons.length > 0 && <details className="events-season">
        <summary>Stagioni, corsi e mostre di più mesi ({seasons.length})</summary>
        <p>Eventi che durano settimane o mesi.</p>
        <ul className="events-list">{seasons.map(event => <EventRow key={event.id} event={event} now={now} />)}</ul>
      </details>}

      <EventReportForm kind="missing" />
    </div>
  </>;
}
