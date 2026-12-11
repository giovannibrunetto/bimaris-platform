/** Local "YYYY-MM-DDTHH:mm" from <input type=datetime-local>, interpreted in Europe/Rome. */
export function romeLocalToIso(value: string): string | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value);
  if (!m) return null;
  const [y, mo, d, h, mi] = m.slice(1).map(Number);
  const guess = Date.UTC(y, mo - 1, d, h, mi);
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Rome", hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).formatToParts(new Date(guess));
  const get = (t: string) => Number(parts.find(p => p.type === t)?.value);
  const offset = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute")) - guess;
  const result = new Date(guess - offset);
  return Number.isNaN(result.getTime()) ? null : result.toISOString();
}


/** True when the instant falls at 00:00 in Europe/Rome. Prefer eventIsDateOnly, which also reads the stored precision. */
export function isRomeMidnight(value: string | Date): boolean {
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return false;
  return new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Rome", hourCycle: "h23", hour: "2-digit", minute: "2-digit" }).format(d) === "00:00";
}

/** Formats an event instant in Europe/Rome, leaving out the time when the event has only a day (00:00). */
export function formatRomeWhen(value: string | Date, options: Intl.DateTimeFormatOptions): string {
  const d = value instanceof Date ? value : new Date(value);
  const opts: Intl.DateTimeFormatOptions = { ...options, timeZone: "Europe/Rome" };
  if (isRomeMidnight(d)) {
    for (const key of ["timeStyle", "hour", "minute", "second", "hour12", "hourCycle"] as const) delete opts[key];
  }
  return new Intl.DateTimeFormat("it-IT", opts).format(d);
}

type EventPrecisionMetadata = { start_precision?: unknown; mai?: { start_precision?: unknown } | null } | null | undefined;

/**
 * Whether an event has only a day and no time. The precision recorded at acquisition wins
 * (metadata.start_precision for manual events, metadata.mai.start_precision for MAI); only events
 * without it fall back to the 00:00 heuristic, so a real event at midnight keeps its time.
 */
export function eventIsDateOnly(startsAt: string | Date, metadata?: EventPrecisionMetadata): boolean {
  const precision = metadata?.start_precision ?? metadata?.mai?.start_precision;
  if (precision === "date") return true;
  if (precision === "datetime") return false;
  return isRomeMidnight(startsAt);
}

const dayFormat = new Intl.DateTimeFormat("it-IT", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Rome" });
const timeFormat = new Intl.DateTimeFormat("it-IT", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Europe/Rome" });

/**
 * One wording for every page: «sabato 12 dicembre 2026 alle 21:00», «sabato 12 dicembre 2026» (solo data),
 * «da sabato 12 dicembre 2026 a domenica 13 dicembre 2026» (più giorni).
 */
const dayFormatEn = new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Rome" });

export function formatEventSpan(startsAt: string, endsAt?: string | null, metadata?: EventPrecisionMetadata, lang: "it" | "en" = "it"): string {
  const en = lang === "en";
  const days = en ? dayFormatEn : dayFormat;
  const start = new Date(startsAt);
  if (Number.isNaN(start.getTime())) return en ? "Date to be confirmed" : "Data da verificare";
  const end = endsAt ? new Date(endsAt) : null;
  const startDay = days.format(start);
  if (end && !Number.isNaN(end.getTime()) && days.format(end) !== startDay) return en ? `from ${startDay} to ${days.format(end)}` : `da ${startDay} a ${days.format(end)}`;
  if (eventIsDateOnly(start, metadata)) return startDay;
  const endTime = end && !Number.isNaN(end.getTime()) && end.getTime() > start.getTime() ? `–${timeFormat.format(end)}` : "";
  return `${startDay} ${en ? "at" : "alle"} ${timeFormat.format(start)}${endTime}`;
}

/** Today's calendar day in Europe/Rome as YYYY-MM-DD. */
export function romeToday(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Rome", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

/** "YYYY-MM-DD" interpreted as the start of that day in Europe/Rome. */
export function romeDayToIso(value: string): string | null {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) ? romeLocalToIso(`${value}T00:00`) : null;
}

/** PostgREST `or` filter: events not yet over (ending, or starting when no end is set, from the start of today in Rome). */
export function notEndedEventsFilter(now: Date = new Date()): string {
  const today = romeDayToIso(romeToday(now)) ?? now.toISOString();
  return `ends_at.gte.${today},and(ends_at.is.null,starts_at.gte.${today})`;
}
