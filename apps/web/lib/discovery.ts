import { createPublicClient } from "@/lib/supabase/public";
import { romeLocalToIso } from "@/lib/rome-time";
export const DISCOVERY_INTENTS = [
  "culture",
  "food-wine",
  "nature",
  "sea",
  "adventure",
  "relax",
  "stories-places",
] as const;
export const DISCOVERY_AUDIENCES = ["solo", "couple", "friends", "family"] as const;
export const DISCOVERY_SPENDING = ["up-to-25", "25-50", "50-100", "over-100", "any"] as const;
export type DiscoveryIntent = (typeof DISCOVERY_INTENTS)[number];
export type DiscoveryAudience = (typeof DISCOVERY_AUDIENCES)[number];
export type DiscoverySpending = (typeof DISCOVERY_SPENDING)[number];
export type DiscoveryOrigin = { latitude: number; longitude: number };
export type DiscoveryTravelMode = "walking" | "driving";
export type WeatherSnapshot = {
  condition?: "sunny" | "partly-cloudy" | "cloudy" | "rain" | "storm" | "windy";
  temperatureC?: number;
  rain?: boolean;
  strongWind?: boolean;
  extremeHeat?: boolean;
  roughSea?: boolean;
  provider?: string;
  observedAt?: Date;
};
export type WeatherDisplay = {
  condition: "sunny" | "partly-cloudy" | "cloudy" | "rain" | "storm" | "windy";
  temperatureC: number | null;
  label: string;
};
export type DiscoveryQuery = {
  intents: DiscoveryIntent[];
  audience: DiscoveryAudience;
  spending?: DiscoverySpending;
  at?: Date;
  availableMinutes?: number;
  limit?: number;
  weather?: WeatherSnapshot;
  origin?: DiscoveryOrigin;
  travelMode?: DiscoveryTravelMode;
};
export type DiscoveryResult = {
  id: string;
  slug: string;
  name: string;
  excerpt: string | null;
  durationMinutes: number | null;
  priceFrom: number | null;
  imageUrl: string | null;
  environment: string | null;
  bookingRequirement: string;
  bookingNoticeHours: number;
  score: number;
  travelMinutes: number | null;
  totalMinutes: number | null;
  availability: "now" | "today";
  weatherFit: "neutral" | "good" | "caution";
  weather: WeatherDisplay | null;
};
type ExperienceRow = {
  id: string;
  slug: string;
  name: string;
  excerpt: string | null;
  duration_minutes: number | null;
  price_from: number | string | null;
  image_url: string | null;
  latitude: number | string | null;
  longitude: number | string | null;
};
type ProfileRow = {
  experience_id: string;
  audiences: string[];
  environment: string | null;
  booking_requirement: string;
  booking_notice_hours: number;
  booking_cutoff_day_offset: number;
  booking_cutoff_time: string | null;
  weather_dependency: "none" | "partial" | "required";
  weather_constraints: string[];
  editorial_weight: number;
};
type IntentRow = { experience_id: string; intent_key: string; weight: number | string };
type AvailabilityRow = {
  experience_id: string;
  start_time: string;
  end_time: string;
  valid_from: string | null;
  valid_until: string | null;
};
function travelMinutes(
  origin: DiscoveryOrigin,
  latitude: number,
  longitude: number,
  mode: DiscoveryTravelMode,
): number {
  // Conservative approximate round trip, not a road-routing result. No implicit 0-minute trips.
  const rad = Math.PI / 180,
    dLat = (latitude - origin.latitude) * rad,
    dLon = (longitude - origin.longitude) * rad;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(origin.latitude * rad) * Math.cos(latitude * rad) * Math.sin(dLon / 2) ** 2;
  const km = 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(Math.max(0, 1 - a)));
  const roadKm = km * (mode === "walking" ? 1.5 : 1.9);
  const oneWay = (roadKm / (mode === "walking" ? 4 : 30)) * 60 + (mode === "walking" ? 5 : 12);
  return Math.ceil(oneWay * 2);
}
// M14: availability windows are Rome wall-clock times, whatever the server time zone (Vercel runs in UTC).
const romeFmt = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Europe/Rome",
  hourCycle: "h23",
  weekday: "short",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
});
function rome(d: Date) {
  const p = romeFmt.formatToParts(d),
    g = (t: string) => p.find((x) => x.type === t)?.value ?? "";
  return {
    weekday: g("weekday"),
    date: `${g("year")}-${g("month")}-${g("day")}`,
    time: `${g("hour")}:${g("minute")}`,
  };
}
function isoDay(d: Date) {
  return (
    ({ Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7 } as Record<string, number>)[rome(d).weekday] ??
    1
  );
}
function localTime(d: Date) {
  return `${rome(d).time}:00`;
}
function localDate(d: Date) {
  return rome(d).date;
}
function romeAt(date: string, hhmm: string) {
  return new Date(romeLocalToIso(`${date}T${hhmm}`) ?? `${date}T${hhmm}:00Z`);
}
function shiftDate(date: string, days: number) {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
function spendingScore(p: number | null, s?: DiscoverySpending) {
  if (!s || s === "any" || p == null) return s === "any" ? 10 : 5;
  if (s === "up-to-25") return p <= 25 ? 10 : Math.max(0, 10 - (p - 25) * 0.5);
  if (s === "25-50") return p >= 25 && p <= 50 ? 10 : p < 25 ? 8 : Math.max(0, 10 - (p - 50) * 0.35);
  if (s === "50-100") return p >= 50 && p <= 100 ? 10 : p < 50 ? 7 : Math.max(0, 10 - (p - 100) * 0.2);
  return p >= 100 ? 10 : 7;
}
function durationFitScore(d: number | null, a?: number) {
  if (!a || !d) return 6;
  if (d > a) return 0;
  const r = d / a;
  return r >= 0.55 ? 10 : r >= 0.3 ? 8 : r >= 0.15 ? 6 : 4;
}
function signal(s: WeatherSnapshot | undefined, k: string) {
  return k === "rain"
    ? !!s?.rain
    : k === "strong_wind"
      ? !!s?.strongWind
      : k === "extreme_heat"
        ? !!s?.extremeHeat
        : k === "rough_sea"
          ? !!s?.roughSea
          : false;
}
function weatherCompatibility(p: ProfileRow, s?: WeatherSnapshot) {
  if (p.weather_dependency === "none" || !s) return { fit: "neutral" as const, score: 0 };
  const conflict = (p.weather_constraints ?? []).some((k) => signal(s, k));
  return conflict
    ? { fit: "caution" as const, score: p.weather_dependency === "required" ? -6 : -3 }
    : { fit: "good" as const, score: 4 };
}
function weatherDisplay(s?: WeatherSnapshot): WeatherDisplay | null {
  if (!s) return null;
  let c = s.condition;
  if (!c) c = s.strongWind ? "windy" : s.rain ? "rain" : "partly-cloudy";
  const l = {
    sunny: "Sereno",
    "partly-cloudy": "Poco nuvoloso",
    cloudy: "Nuvoloso",
    rain: "Possibili piogge",
    storm: "Temporali",
    windy: "Ventoso",
  } as const;
  return {
    condition: c,
    temperatureC: Number.isFinite(s.temperatureC) ? Math.round(s.temperatureC!) : null,
    label: l[c],
  };
}
function bookingPossible(p: ProfileRow, target: Date, now: Date) {
  if (p.booking_requirement === "none") return true;
  const days = Math.max(0, p.booking_cutoff_day_offset ?? Math.ceil((p.booking_notice_hours ?? 0) / 24));
  if (!days) return now <= target;
  const [h, m] = String(p.booking_cutoff_time ?? "23:59")
    .split(":")
    .map(Number);
  const cutoff = romeAt(
    shiftDate(localDate(target), -days),
    `${String(Number.isFinite(h) ? h : 23).padStart(2, "0")}:${String(Number.isFinite(m) ? m : 59).padStart(2, "0")}`,
  );
  return now <= cutoff;
}
export async function discoverExperiences(q: DiscoveryQuery): Promise<DiscoveryResult[]> {
  const s = createPublicClient();
  if (!s || !q.intents.length) return [];
  const now = new Date(),
    at = q.at ?? now,
    day = isoDay(at),
    time = localTime(at),
    date = localDate(at),
    limit = Math.max(1, Math.min(q.limit ?? 3, 5));
  const [{ data: experiences }, { data: profiles }, { data: intents }, { data: availability }] =
    await Promise.all([
      s
        .from("experiences")
        .select("id,slug,name,excerpt,duration_minutes,price_from,image_url,latitude,longitude")
        .eq("published", true)
        .eq("review_status", "approved"),
      s
        .from("experience_discovery_profiles")
        .select(
          "experience_id,audiences,environment,booking_requirement,booking_notice_hours,booking_cutoff_day_offset,booking_cutoff_time,weather_dependency,weather_constraints,editorial_weight",
        )
        .eq("discovery_active", true),
      s
        .from("experience_discovery_intents")
        .select("experience_id,intent_key,weight")
        .in("intent_key", q.intents),
      s
        .from("experience_availability")
        .select("experience_id,start_time,end_time,valid_from,valid_until")
        .eq("day_of_week", day)
        .eq("active", true),
    ]);
  const pm = new Map(((profiles as ProfileRow[] | null) ?? []).map((r) => [r.experience_id, r])),
    im = new Map<string, number[]>(),
    am = new Map<string, AvailabilityRow[]>();
  for (const r of (intents as IntentRow[] | null) ?? []) {
    const x = im.get(r.experience_id) ?? [];
    x.push(Number(r.weight));
    im.set(r.experience_id, x);
  }
  for (const r of (availability as AvailabilityRow[] | null) ?? []) {
    const x = am.get(r.experience_id) ?? [];
    x.push(r);
    am.set(r.experience_id, x);
  }
  const out: DiscoveryResult[] = [];
  for (const e of (experiences as ExperienceRow[] | null) ?? []) {
    const p = pm.get(e.id),
      weights = (im.get(e.id) ?? []).sort((a, b) => b - a);
    if (!p || !weights.length || !p.audiences.includes(q.audience)) continue;
    const lat = e.latitude == null ? NaN : Number(e.latitude),
      lon = e.longitude == null ? NaN : Number(e.longitude);
    const travel =
      q.origin && Number.isFinite(lat) && Number.isFinite(lon)
        ? travelMinutes(q.origin, lat, lon, q.travelMode ?? "driving")
        : null;
    // Without verified coordinates we cannot assert that an experience fits the user's total time.
    if (q.origin && travel === null) continue;
    const total = e.duration_minutes == null ? null : e.duration_minutes + (travel ?? 0);
    if (q.availableMinutes && (total === null || total > q.availableMinutes)) continue;
    const windows = (am.get(e.id) ?? []).filter(
        (x) => (!x.valid_from || x.valid_from <= date) && (!x.valid_until || x.valid_until >= date),
      ),
      current = windows.find((x) => x.start_time <= time && x.end_time >= time),
      later = windows.find((x) => x.start_time > time);
    if (!current && !later) continue;
    const target = current ?? later!,
      start = romeAt(date, target.start_time.slice(0, 5));
    if (!bookingPossible(p, start, now)) continue;
    const w = weatherCompatibility(p, q.weather),
      best = Math.max(0, Math.min(weights[0] ?? 0, 1)),
      extras = weights.slice(1).reduce((a, b) => a + Math.max(0, Math.min(b, 1)), 0),
      price = e.price_from == null ? null : Number(e.price_from),
      score =
        Math.round(
          (30 * best +
            14 * extras +
            18 +
            durationFitScore(e.duration_minutes, q.availableMinutes) +
            spendingScore(price, q.spending) +
            (current ? 4 : 0) +
            Math.max(0, Math.min(p.editorial_weight, 5)) +
            w.score +
            (travel === null ? 0 : Math.max(0, 10 - travel / 15))) *
            100,
        ) / 100;
    out.push({
      id: e.id,
      slug: e.slug,
      name: e.name,
      excerpt: e.excerpt,
      durationMinutes: e.duration_minutes,
      priceFrom: price,
      imageUrl: e.image_url,
      environment: p.environment,
      bookingRequirement: p.booking_requirement,
      bookingNoticeHours: p.booking_notice_hours,
      score,
      travelMinutes: travel,
      totalMinutes: total,
      availability: current ? "now" : "today",
      weatherFit: w.fit,
      weather: weatherDisplay(q.weather),
    });
  }
  return out
    .sort(
      (a, b) =>
        b.score - a.score ||
        Number(b.availability === "now") - Number(a.availability === "now") ||
        (a.durationMinutes ?? Infinity) - (b.durationMinutes ?? Infinity),
    )
    .slice(0, limit);
}
