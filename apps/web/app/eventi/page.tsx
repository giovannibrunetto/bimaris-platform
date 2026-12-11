import type { Metadata } from "next";
import Link from "next/link";
import { bilingual, offerText, type Lang } from "@/lib/i18n";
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

const meta = bilingual<Metadata>({
  it: {
    title: "Eventi a Messina e provincia | BIMARIS",
    description: "Concerti, teatro, feste, mostre ed escursioni a Messina e provincia, giorno per giorno. Filtra per oggi, weekend, gratis e con bambini.",
  },
  en: {
    title: "Events in Messina and its province | BIMARIS",
    description: "Concerts, theatre, festivals, exhibitions and excursions in Messina and its province, day by day. Filter by today, weekend, free and with children.",
  },
});

export async function generateMetadata(): Promise<Metadata> {
  return meta[await getLang()];
}

/** Cards shown before «Mostra altri eventi»: the list stays short on a phone. */
const FIRST_PAGE = 20;

const text = bilingual({
  it: {
    empty: {
      tutti: { title: "Nessun evento in programma", text: "Stiamo raccogliendo i prossimi eventi. Torna a trovarci presto." },
      oggi: { title: "Oggi non abbiamo eventi in agenda", text: "Guarda cosa c'è nel weekend o prova le idee di «Cosa faccio oggi»." },
      weekend: { title: "Nessun evento per questo weekend", text: "Guarda tutti i prossimi eventi: ogni giorno se ne aggiungono di nuovi." },
      gratis: { title: "Per ora nessun evento è segnato come gratuito", text: "Molte fonti non indicano il prezzo: controlla sulla scheda di ogni evento." },
      bambini: { title: "Per ora nessun evento è segnato per bambini", text: "Guarda tutti i prossimi eventi o le esperienze per famiglie." },
    } as Record<EventFilter, { title: string; text: string }>,
    also: "Anche",
    moreDates: (n: number) => ` e altre ${n} date`,
    free: "Gratis",
    children: "Per bambini",
    filterLabel: "Filtra gli eventi",
    count: (n: number) => n === 1 ? "1 evento" : `${n} eventi`,
    underWay: "Feste, mercatini e mostre già in corso",
    seeAll: "Vedi tutti gli eventi →",
    today: "Cosa faccio oggi? →",
    showMore: (n: number) => `Mostra altri ${n} eventi`,
    seasons: "Stagioni, corsi e mostre di più mesi",
    seasonsLead: "Eventi che durano settimane o mesi.",
  },
  en: {
    empty: {
      tutti: { title: "No events scheduled", text: "We are gathering the next events. Come back soon." },
      oggi: { title: "No events on our list for today", text: "See what's on at the weekend or try the ideas in «Plan your day»." },
      weekend: { title: "No events this weekend", text: "See all upcoming events: new ones are added every day." },
      gratis: { title: "No event is marked as free yet", text: "Many sources don't give a price: check each event's page." },
      bambini: { title: "No event is marked as suitable for children yet", text: "See all upcoming events or the family experiences." },
    },
    also: "Also",
    moreDates: (n: number) => ` and ${n} more dates`,
    free: "Free",
    children: "For children",
    filterLabel: "Filter events",
    count: (n: number) => n === 1 ? "1 event" : `${n} events`,
    underWay: "Festivals, markets and exhibitions already on",
    seeAll: "See all events →",
    today: "What can I do today? →",
    showMore: (n: number) => `Show ${n} more events`,
    seasons: "Seasons, courses and exhibitions lasting months",
    seasonsLead: "Events that last for weeks or months.",
  },
});

function filterHref(filter: EventFilter) {
  return filter === "tutti" ? "/eventi" : `/eventi?filtro=${filter}`;
}

function EventRow({ event, now, lang }: { event: PublicAppointment; now: Date; lang: Lang }) {
  const t = text[lang];
  const when = cardWhen(event, now, lang);
  const place = shortPlace(event.location);
  const free = isFree(event);
  const children = isForChildren(event);
  return <li className="event-row">
    {when && <p className="event-row__when">{when}</p>}
    <h3><Link href={`/eventi/${event.id}`}>{event.title}</Link></h3>
    {place && <p className="event-row__place">{place}</p>}
    {event.otherDates.length > 0 && <p className="event-row__more">{t.also} {event.otherDates.slice(0, 3).map(other => otherDateLabel(other, lang)).join(", ")}{event.otherDates.length > 3 ? t.moreDates(event.otherDates.length - 3) : ""}</p>}
    {(free || children) && <div className="event-tags">{free && <span className="event-tag">{t.free}</span>}{children && <span className="event-tag">{t.children}</span>}</div>}
  </li>;
}

export default async function EventsPage({ searchParams }: { searchParams?: Promise<{ filtro?: string; mostra?: string }> }) {
  const lang = await getLang();
  const offer = offerText[lang];
  const t = text[lang];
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
      <nav className="events-filters" aria-label={t.filterLabel}>
        {eventFilters.map(item => <Link key={item.value} href={filterHref(item.value)} aria-current={item.value === filter ? "page" : undefined}>{lang === "en" ? item.labelEn : item.label}</Link>)}
      </nav>
      {filtered.length > 0 && <p className="events-count" aria-live="polite">{t.count(filtered.length)}</p>}

      {underWay.length > 0 && <details className="events-season events-underway" open={filter === "oggi" || filter === "weekend" || agenda.length === 0}>
        <summary>{t.underWay} ({underWay.length})</summary>
        <ul className="events-list">{underWay.map(event => <EventRow key={event.id} event={event} now={now} lang={lang} />)}</ul>
      </details>}

      {filtered.length === 0 && <div className="events-empty">
        <h2>{t.empty[filter].title}</h2>
        <p>{t.empty[filter].text}</p>
        {filter !== "tutti" ? <Link className="text-link" href="/eventi">{t.seeAll}</Link> : <Link className="text-link" href="/cosa-faccio-oggi">{t.today}</Link>}
      </div>}

      {days.map(group => <section key={group.day} aria-labelledby={`giorno-${group.day}`}>
        <h2 className="events-day" id={`giorno-${group.day}`}>{dayHeadingLabel(group.day, now, lang)}</h2>
        <ul className="events-list">{group.events.map(event => <EventRow key={event.id} event={event} now={now} lang={lang} />)}</ul>
      </section>)}

      {!showAll && agenda.length > FIRST_PAGE && <p className="events-more"><Link href={moreHref}>{t.showMore(agenda.length - FIRST_PAGE)}</Link></p>}

      {seasons.length > 0 && <details className="events-season">
        <summary>{t.seasons} ({seasons.length})</summary>
        <p>{t.seasonsLead}</p>
        <ul className="events-list">{seasons.map(event => <EventRow key={event.id} event={event} now={now} lang={lang} />)}</ul>
      </details>}

      <EventReportForm kind="missing" />
    </div>
  </>;
}
