/**
 * Public agenda: how published events are cleaned, grouped and described for visitors.
 * Pure functions (no server-only imports) so they can be tested with node --test.
 */
import { isRomeMidnight, romeToday } from "./rome-time.ts";
import { eventDateText, type Lang } from "./i18n.ts";

export type PublicEventInput = {
  id: string;
  title: string;
  description?: string | null;
  startsAt: string;
  endsAt?: string | null;
  location?: string | null;
  sourceUrl?: string | null;
  sourceLabel?: string | null;
  price?: number | null;
  startPrecision?: string | null;
};

export type PublicEventExtras = {
  /** Only the day is known: never show «00:00». */
  dateOnly: boolean;
  /** First and last calendar day (Europe/Rome, YYYY-MM-DD). */
  firstDay: string;
  lastDay: string;
  /** Other performances of the same show (same title and place), in date order. */
  otherDates: { id: string; startsAt: string; dateOnly: boolean }[];
};
export type PublicEvent<T extends PublicEventInput = PublicEventInput> = T & PublicEventExtras;

export type EventFilter = "tutti" | "oggi" | "weekend" | "gratis" | "bambini";

export const eventFilters: { value: EventFilter; label: string; labelEn: string }[] = [
  { value: "tutti", label: "Tutti", labelEn: "All" },
  { value: "oggi", label: "Oggi", labelEn: "Today" },
  { value: "weekend", label: "Weekend", labelEn: "Weekend" },
  { value: "gratis", label: "Gratis", labelEn: "Free" },
  { value: "bambini", label: "Con bambini", labelEn: "With children" },
];

export function isEventFilter(value: unknown): value is EventFilter {
  return typeof value === "string" && eventFilters.some(filter => filter.value === value);
}

/** Events that last longer than this are seasons, exhibitions or markets, not single appointments. */
export const LONG_RUNNING_DAYS = 60;

const romeDay = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Rome", year: "numeric", month: "2-digit", day: "2-digit" });
const dayLong = new Intl.DateTimeFormat("it-IT", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Rome" });
const dayShort = new Intl.DateTimeFormat("it-IT", { weekday: "short", day: "numeric", month: "short", timeZone: "Europe/Rome" });
const dayLongEn = new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Rome" });
const dayHeading = new Intl.DateTimeFormat("it-IT", { weekday: "long", day: "numeric", month: "long", timeZone: "Europe/Rome" });
const timeFormat = new Intl.DateTimeFormat("it-IT", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Europe/Rome" });
const dayShortEn = new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "Europe/Rome" });
const dayHeadingEn = new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "Europe/Rome" });

function dayOf(value: string) {
  return romeDay.format(new Date(value));
}

function addDays(day: string, days: number) {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function daysBetween(a: string, b: string) {
  return Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 86_400_000);
}

/**
 * Day-only events are stored at midnight. A precision of «datetime» keeps a real midnight start;
 * a time other than 00:00 is always shown, even when an older precision says «date».
 */
export function isDateOnly(startsAt: string, precision?: string | null) {
  return precision !== "datetime" && isRomeMidnight(startsAt);
}

/** Administrative notices that sources publish next to events (permits, calls, ordinances). */
const notAnEvent = /^(autorizzazion|avviso|bando|ordinanz|graduatori|delibera|determin|comunicato|modulistic|domanda di )/i;
export function looksLikeAnEvent(title: string) {
  return !notAnEvent.test(title.trim());
}

const stopWords = new Set([
  "messina", "concerto", "teatro", "festa", "natale", "sala", "grande", "via", "viale", "piazza", "della", "delle", "degli",
  "dello", "dei", "del", "con", "per", "tra", "edizione", "evento", "eventi", "live", "tour", "world", "sicilia", "spettacolo",
  "stadio", "chiesa", "museo", "auditorium", "2025", "2026", "2027", "2028", "giugno", "luglio",
]);
function keyWords(value: string | null | undefined) {
  return new Set((value ?? "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "")
    .split(/[^a-z0-9]+/).filter(word => word.length >= 4 && !stopWords.has(word)));
}
function shareWord(a: Set<string>, b: Set<string>) {
  for (const word of a) if (b.has(word)) return true;
  return false;
}
function normalTitle(value: string) {
  return value.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
}

/**
 * The same concert published by two sources on the same day: one with only the date, one with the time.
 * Same day + a shared word in the title + a shared word in the place. The copy with the time is kept.
 */
export function isSameEventFromAnotherSource(a: PublicEvent<PublicEventInput>, b: PublicEvent<PublicEventInput>) {
  if (a.firstDay !== b.firstDay || a.lastDay !== b.lastDay) return false;
  if (normalTitle(a.title) === normalTitle(b.title) && a.dateOnly === b.dateOnly && a.startsAt !== b.startsAt) return false;
  if (!a.location || !b.location) return normalTitle(a.title) === normalTitle(b.title);
  return shareWord(keyWords(a.title), keyWords(b.title)) && shareWord(keyWords(a.location), keyWords(b.location));
}

/**
 * Cleans the published rows for the public agenda: only what is still to come (or under way),
 * no administrative notices, no copies of the same event, repeated performances on one card.
 */
export function preparePublicEvents<T extends PublicEventInput>(rows: T[], now: Date = new Date()): PublicEvent<T>[] {
  const today = romeToday(now);
  const events: PublicEvent<T>[] = [];
  for (const row of rows) {
    if (!Number.isFinite(Date.parse(row.startsAt)) || !row.title?.trim() || !looksLikeAnEvent(row.title)) continue;
    const firstDay = dayOf(row.startsAt);
    const end = row.endsAt && Number.isFinite(Date.parse(row.endsAt)) ? row.endsAt : null;
    const lastDay = end && dayOf(end) > firstDay ? dayOf(end) : firstDay;
    if (lastDay < today) continue;
    // A single appointment already over today (it had a time and an end before now).
    if (!end && !isDateOnly(row.startsAt, row.startPrecision) && firstDay === today && Date.parse(row.startsAt) < now.getTime() - 3 * 3_600_000) continue;
    events.push({ ...row, endsAt: end, dateOnly: isDateOnly(row.startsAt, row.startPrecision), firstDay, lastDay, otherDates: [] });
  }
  events.sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt) || Number(a.dateOnly) - Number(b.dateOnly));

  const kept: PublicEvent<T>[] = [];
  for (const event of events) {
    const copy = kept.find(other => isSameEventFromAnotherSource(other, event));
    if (copy) {
      // Keep the version that has the time.
      if (copy.dateOnly && !event.dateOnly) kept[kept.indexOf(copy)] = { ...event, otherDates: copy.otherDates };
      continue;
    }
    kept.push(event);
  }

  // Same show on several evenings: one card, with the other dates listed.
  const shows = new Map<string, PublicEvent<T>>();
  const result: PublicEvent<T>[] = [];
  for (const event of kept) {
    const single = event.firstDay === event.lastDay;
    const key = single ? `${normalTitle(event.title)}|${normalTitle(event.location ?? "")}` : "";
    const first = key ? shows.get(key) : undefined;
    if (first) {
      first.otherDates.push({ id: event.id, startsAt: event.startsAt, dateOnly: event.dateOnly });
      continue;
    }
    if (key) shows.set(key, event);
    result.push(event);
  }
  return result;
}

/** Started before today and lasting several days: festivals, markets, short exhibitions. */
export function isUnderWay(event: Pick<PublicEvent, "firstDay" | "lastDay">, now: Date = new Date()) {
  return event.firstDay < romeToday(now) && event.lastDay !== event.firstDay;
}

export function isLongRunning(event: Pick<PublicEvent, "firstDay" | "lastDay">) {
  return daysBetween(event.firstDay, event.lastDay) > LONG_RUNNING_DAYS;
}

function occursOn(event: PublicEventExtras, day: string) {
  if (event.firstDay <= day && day <= event.lastDay) return true;
  return event.otherDates.some(other => dayOf(other.startsAt) === day);
}

/** Saturday and Sunday of this weekend (only the remaining days when it has already started). */
export function weekendDays(now: Date = new Date()): string[] {
  const today = romeToday(now);
  const weekday = new Date(`${today}T12:00:00Z`).getUTCDay(); // 0 = Sunday
  if (weekday === 0) return [today];
  const saturday = addDays(today, 6 - weekday);
  return [saturday, addDays(saturday, 1)];
}

const freeWords = /\b(gratis|gratuit[aoie]|ingresso libero|ingresso gratuito|free entry|offerta libera)\b/i;
const childWords = /(bambin|famigli|ragazz|kids|bimb|piccol|giostr|burattin|pupi|fiab|animazione|ludic|presepe vivente)/i;

export function isFree(event: Pick<PublicEvent, "price" | "title" | "description">) {
  return event.price === 0 || freeWords.test(`${event.title} ${event.description ?? ""}`);
}

export function isForChildren(event: Pick<PublicEvent, "title" | "description">) {
  return childWords.test(`${event.title} ${event.description ?? ""}`);
}

export function applyEventFilter<E extends PublicEvent>(events: E[], filter: EventFilter, now: Date = new Date()): E[] {
  if (filter === "oggi") {
    const today = romeToday(now);
    return events.filter(event => occursOn(event, today));
  }
  if (filter === "weekend") {
    const days = weekendDays(now);
    return events.filter(event => days.some(day => occursOn(event, day)));
  }
  if (filter === "gratis") return events.filter(isFree);
  if (filter === "bambini") return events.filter(isForChildren);
  return events;
}

/** «sabato 12 dicembre 2026 alle 21:00», «sabato 12 dicembre 2026», «da … a …», «fino a …» when under way. */
export function eventWhen(event: Pick<PublicEvent, "startsAt" | "endsAt" | "dateOnly" | "firstDay" | "lastDay">, now: Date = new Date(), lang: Lang = "it") {
  const start = new Date(event.startsAt);
  const today = romeToday(now);
  const long = lang === "en" ? dayLongEn : dayLong;
  if (event.lastDay !== event.firstDay) {
    const end = new Date(event.endsAt as string);
    if (lang === "en") return event.firstDay < today ? `on now, until ${long.format(end)}` : `from ${long.format(start)} to ${long.format(end)}`;
    return event.firstDay < today ? `in corso, fino a ${long.format(end)}` : `da ${long.format(start)} a ${long.format(end)}`;
  }
  if (event.dateOnly) return long.format(start);
  const end = event.endsAt ? new Date(event.endsAt) : null;
  const endTime = end && end.getTime() > start.getTime() ? `–${timeFormat.format(end)}` : "";
  return `${long.format(start)} ${lang === "en" ? "at" : "alle"} ${timeFormat.format(start)}${endTime}`;
}

/** «ven 11 dic alle 20:30» for the list of other performances. */
export function otherDateLabel(other: { startsAt: string; dateOnly: boolean }, lang: Lang = "it") {
  const day = (lang === "en" ? dayShortEn : dayShort).format(new Date(other.startsAt));
  return other.dateOnly ? day : `${day} ${lang === "en" ? "at" : "alle"} ${timeFormat.format(new Date(other.startsAt))}`;
}

/** Day the event is listed under: today for events already under way. */
export function listingDay(event: Pick<PublicEvent, "firstDay">, now: Date = new Date()) {
  const today = romeToday(now);
  return event.firstDay < today ? today : event.firstDay;
}

/** «Oggi», «Domani», «sabato 12 dicembre» (in English: «Today», «Tomorrow», «Saturday 12 December»). */
export function dayHeadingLabel(day: string, now: Date = new Date(), lang: Lang = "it") {
  const today = romeToday(now);
  const words = eventDateText[lang];
  if (day === today) return words.today;
  if (day === addDays(today, 1)) return words.tomorrow;
  const label = (lang === "en" ? dayHeadingEn : dayHeading).format(new Date(`${day}T12:00:00Z`));
  return day.slice(0, 4) === today.slice(0, 4) ? label : `${label} ${day.slice(0, 4)}`;
}

/** Short place for cards: the first part of the address, without the province. */
export function shortPlace(location: string | null | undefined) {
  if (!location) return null;
  const first = location.split(/,|•/)[0]?.trim() ?? "";
  return first.length > 3 ? first : location.trim();
}

/** Short time line for a card listed under its day heading: «alle 20:30», «fino a dom 13 dic», or nothing. */
export function cardWhen(event: Pick<PublicEvent, "startsAt" | "endsAt" | "dateOnly" | "firstDay" | "lastDay">, now: Date = new Date(), lang: Lang = "it") {
  const words = eventDateText[lang];
  const short = lang === "en" ? dayShortEn : dayShort;
  if (event.lastDay !== event.firstDay) {
    const today = romeToday(now);
    const end = short.format(new Date(event.endsAt as string));
    if (event.lastDay === today) return words.lastDay;
    return event.firstDay < today ? words.ongoing(end) : words.range(short.format(new Date(event.startsAt)), end);
  }
  if (event.dateOnly) return "";
  const start = new Date(event.startsAt);
  const end = event.endsAt ? new Date(event.endsAt) : null;
  return `${words.at}${timeFormat.format(start)}${end && end.getTime() > start.getTime() ? `–${timeFormat.format(end)}` : ""}`;
}

/** Report reasons offered on the event page, in plain words. */
export const reportReasons = [
  { value: "data", label: "La data o l'orario sono sbagliati", labelEn: "The date or time is wrong" },
  { value: "luogo", label: "Il luogo è sbagliato", labelEn: "The place is wrong" },
  { value: "annullato", label: "L'evento è stato annullato o rinviato", labelEn: "The event was cancelled or postponed" },
  { value: "non-evento", label: "Non è un evento", labelEn: "It isn't an event" },
  { value: "doppione", label: "È ripetuto più volte", labelEn: "It is listed more than once" },
  { value: "altro", label: "Altro", labelEn: "Something else" },
] as const;
export type ReportReason = (typeof reportReasons)[number]["value"];
export function reportReasonLabel(value: unknown) {
  return reportReasons.find(reason => reason.value === value)?.label ?? null;
}
