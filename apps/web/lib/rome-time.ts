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


/** True when the instant falls at 00:00 in Europe/Rome: imported events store a date-only day that way. */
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
