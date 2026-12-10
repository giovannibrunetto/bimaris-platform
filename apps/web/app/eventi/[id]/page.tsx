import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getPublishedAppointment } from "@/data/public-appointments";
import { EventReportForm } from "@/components/EventReportForm";
import { eventWhen, isForChildren, isFree, otherDateLabel } from "@/lib/public-events";
import { romeToday } from "@/lib/rome-time";
import "../events.css";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const price = new Intl.NumberFormat("it-IT", { style: "currency", currency: "EUR" });

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const event = await getPublishedAppointment((await params).id);
  if (!event) return { title: "Evento non trovato | BIMARIS" };
  return { title: `${event.title} | Eventi BIMARIS`, description: `${eventWhen(event)}${event.location ? ` · ${event.location}` : ""}` };
}

export default async function EventPage({ params }: { params: Promise<{ id: string }> }) {
  const event = await getPublishedAppointment((await params).id);
  if (!event) notFound();
  const now = new Date();
  const past = event.lastDay < romeToday(now);
  const free = isFree(event);
  const mapsUrl = event.location ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(event.location)}` : null;
  const priceText = event.price !== null ? (event.price === 0 ? "Gratis" : price.format(event.price)) : free ? "Gratis" : null;

  return <article className="event-detail">
    <Link className="event-detail__back" href="/eventi">← Tutti gli eventi</Link>
    <h1>{event.title}</h1>
    {past && <p className="event-detail__past">Questo evento è già passato.</p>}
    <dl className="event-facts">
      <div><dt>Quando</dt><dd>{eventWhen(event, now)}{event.dateOnly && event.firstDay === event.lastDay && <><br /><span className="event-detail__note">Orario non indicato dalla fonte</span></>}
        {event.otherDates.length > 0 && <><br />Altre date:<ul>{event.otherDates.map(other => <li key={other.id}><Link href={`/eventi/${other.id}`}>{otherDateLabel(other)}</Link></li>)}</ul></>}
      </dd></div>
      {event.location && <div><dt>Dove</dt><dd>{event.location}{mapsUrl && <><br /><a href={mapsUrl} target="_blank" rel="noopener noreferrer">Apri nella mappa ↗</a></>}</dd></div>}
      {priceText && <div><dt>Prezzo</dt><dd>{priceText}</dd></div>}
      {isForChildren(event) && <div><dt>Per chi</dt><dd>Adatto anche ai bambini</dd></div>}
    </dl>
    {event.description && <p className="event-detail__description">{event.description}</p>}
    {event.sourceUrl && <div className="event-detail__source">
      <a href={event.sourceUrl} target="_blank" rel="noopener noreferrer">Vedi sul sito {event.sourceLabel ? `di ${event.sourceLabel.split(" - ")[0]}` : "della fonte"} ↗</a>
    </div>}
    <p className="event-detail__note">Prima di partire controlla orari e biglietti sul sito della fonte: possono cambiare.</p>
    {!past && <EventReportForm eventId={event.id} />}
  </article>;
}
