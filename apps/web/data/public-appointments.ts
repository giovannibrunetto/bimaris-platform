import "server-only";
import { createPublicClient } from "@/lib/supabase/public";
import { safeHttpUrl } from "@/lib/safe-url";
import { preparePublicEvents, type PublicEvent } from "@/lib/public-events";

type AppointmentRow = {
  id: string;
  title: string;
  description: string | null;
  starts_at: string;
  ends_at: string | null;
  location: string | null;
  source_label: string | null;
  source_url: string | null;
  metadata: { price_eur?: unknown; start_precision?: unknown; mai?: { start_precision?: unknown } | null } | null;
};

type AppointmentInput = ReturnType<typeof toInput>;
export type PublicAppointment = PublicEvent<AppointmentInput>;

const columns = "id,title,description,starts_at,ends_at,location,source_label,source_url,metadata";

function toInput(row: AppointmentRow) {
  const price = row.metadata?.price_eur;
  const precision = row.metadata?.start_precision ?? row.metadata?.mai?.start_precision;
  return {
    id: row.id,
    title: row.title.trim(),
    description: row.description?.trim() || null,
    startsAt: row.starts_at,
    endsAt: row.ends_at,
    location: row.location?.trim() || null,
    sourceLabel: row.source_label?.trim() || null,
    sourceUrl: safeHttpUrl(row.source_url),
    price: typeof price === "number" && Number.isFinite(price) && price >= 0 ? price : null,
    startPrecision: typeof precision === "string" ? precision : null,
  };
}

/**
 * Published, verified events that are still to come or under way, cleaned for visitors:
 * no administrative notices, no copies of the same event, repeated shows on one card.
 */
export async function getPublishedAppointments(): Promise<PublicAppointment[]> {
  const client = createPublicClient();
  if (!client) return [];
  const now = new Date();
  // From the start of yesterday, so that events of today with only a date are never cut by the time zone.
  const since = new Date(now.getTime() - 36 * 3_600_000).toISOString();
  const { data, error } = await client.from("events")
    .select(columns)
    .eq("verification_status", "verified")
    .eq("published", true)
    .or(`ends_at.gte.${since},and(ends_at.is.null,starts_at.gte.${since})`)
    .order("starts_at", { ascending: true })
    .limit(1000);
  if (error) {
    console.error("BIMARIS public appointment read failed", error.code);
    return [];
  }
  return preparePublicEvents(((data ?? []) as AppointmentRow[]).map(toInput), now);
}

/** One published event for its public page (RLS lets the public reader see only published rows). */
export async function getPublishedAppointment(id: string): Promise<PublicAppointment | null> {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) return null;
  const client = createPublicClient();
  if (!client) return null;
  const { data, error } = await client.from("events").select(columns)
    .eq("id", id).eq("verification_status", "verified").eq("published", true).maybeSingle();
  if (error || !data) return null;
  const input = toInput(data as AppointmentRow);
  // Prepared on its own, so that a past event still opens (with its date) from an old link.
  const [event] = preparePublicEvents([input], new Date(0));
  if (!event) return null;
  // Other performances of the same show, from the public agenda.
  const agenda = await getPublishedAppointments();
  const sameShow = agenda.find(item => item.id === id || item.otherDates.some(other => other.id === id));
  return { ...event, otherDates: sameShow ? [sameShow, ...sameShow.otherDates].filter(other => other.id !== id).map(other => ({ id: other.id, startsAt: other.startsAt, dateOnly: other.dateOnly })) : [] };
}
