import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getPublishedAppointment } from "@/data/public-appointments";
import { EventReportForm } from "@/components/EventReportForm";
import { eventWhen, isForChildren, isFree, otherDateLabel } from "@/lib/public-events";
import { romeToday } from "@/lib/rome-time";
import { bilingual, intlLocale } from "@/lib/i18n";
import { getLang } from "@/lib/i18n-server";
import "../events.css";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const text = bilingual({
  it: {
    notFound: "Evento non trovato | BIMARIS",
    titleSuffix: "Eventi BIMARIS",
    free: "Gratis",
    allEvents: "← Tutti gli eventi",
    past: "Questo evento è già passato.",
    when: "Quando",
    noTime: "Orario non indicato dalla fonte",
    otherDates: "Altre date:",
    where: "Dove",
    openMap: "Apri nella mappa ↗",
    price: "Prezzo",
    forWho: "Per chi",
    children: "Adatto anche ai bambini",
    source: (label: string | null) => `Vedi sul sito ${label ? `di ${label}` : "della fonte"} ↗`,
    check: "Prima di partire controlla orari e biglietti sul sito della fonte: possono cambiare.",
  },
  en: {
    notFound: "Event not found | BIMARIS",
    titleSuffix: "BIMARIS Events",
    free: "Free",
    allEvents: "← All events",
    past: "This event has already taken place.",
    when: "When",
    noTime: "Time not given by the source",
    otherDates: "Other dates:",
    where: "Where",
    openMap: "Open in the map ↗",
    price: "Price",
    forWho: "Who for",
    children: "Suitable for children too",
    source: (label: string | null) => `See on ${label ? `the ${label} website` : "the source website"} ↗`,
    check: "Before you go, check times and tickets on the source website: they may change.",
  },
});

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const lang = await getLang();
  const event = await getPublishedAppointment((await params).id);
  if (!event) return { title: text[lang].notFound };
  return { title: `${event.title} | ${text[lang].titleSuffix}`, description: `${eventWhen(event, new Date(), lang)}${event.location ? ` · ${event.location}` : ""}` };
}

export default async function EventPage({ params }: { params: Promise<{ id: string }> }) {
  const event = await getPublishedAppointment((await params).id);
  if (!event) notFound();
  const lang = await getLang();
  const t = text[lang];
  const price = new Intl.NumberFormat(intlLocale(lang), { style: "currency", currency: "EUR" });
  const now = new Date();
  const past = event.lastDay < romeToday(now);
  const free = isFree(event);
  const mapsUrl = event.location ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(event.location)}` : null;
  const priceText = event.price !== null ? (event.price === 0 ? t.free : price.format(event.price)) : free ? t.free : null;

  return <article className="event-detail">
    <Link className="event-detail__back" href="/eventi">{t.allEvents}</Link>
    <h1>{event.title}</h1>
    {past && <p className="event-detail__past">{t.past}</p>}
    <dl className="event-facts">
      <div><dt>{t.when}</dt><dd>{eventWhen(event, now, lang)}{event.dateOnly && event.firstDay === event.lastDay && <><br /><span className="event-detail__note">{t.noTime}</span></>}
        {event.otherDates.length > 0 && <><br />{t.otherDates}<ul>{event.otherDates.map(other => <li key={other.id}><Link href={`/eventi/${other.id}`}>{otherDateLabel(other, lang)}</Link></li>)}</ul></>}
      </dd></div>
      {event.location && <div><dt>{t.where}</dt><dd>{event.location}{mapsUrl && <><br /><a href={mapsUrl} target="_blank" rel="noopener noreferrer">{t.openMap}</a></>}</dd></div>}
      {priceText && <div><dt>{t.price}</dt><dd>{priceText}</dd></div>}
      {isForChildren(event) && <div><dt>{t.forWho}</dt><dd>{t.children}</dd></div>}
    </dl>
    {event.description && <p className="event-detail__description">{event.description}</p>}
    {event.sourceUrl && <div className="event-detail__source">
      <a href={event.sourceUrl} target="_blank" rel="noopener noreferrer">{t.source(event.sourceLabel ? event.sourceLabel.split(" - ")[0] : null)}</a>
    </div>}
    <p className="event-detail__note">{t.check}</p>
    {!past && <EventReportForm eventId={event.id} />}
  </article>;
}
