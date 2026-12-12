import { NextRequest, NextResponse } from "next/server";
import { getVerifiedSuperAdmin } from "@/lib/admin-mfa-guard";
import { rejectCrossSiteAdminMutation } from "@/lib/admin-request-origin";
import { createServiceClient } from "@/lib/supabase/server";
import { romeLocalToIso } from "@/lib/rome-time";
import { parseItalianPrice } from "@/lib/manual-events";
import { safeHttpUrl } from "@/lib/safe-url";

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const DAY = /^\d{4}-\d{2}-\d{2}$/, TIME = /^\d{2}:\d{2}$/;
const field = (form: FormData, name: string) => String(form.get(name) ?? "").trim();

/** Administrator correction of an event under review (any source) or of a published MAI/manual event. Never changes publication. */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const crossSite = rejectCrossSiteAdminMutation(request);
  if (crossSite) return crossSite;
  const admin = await getVerifiedSuperAdmin();
  if (!admin) return NextResponse.redirect(new URL("/admin/login", request.url), 303);
  const { id } = await params;
  if (!uuidPattern.test(id)) return NextResponse.redirect(new URL("/admin/eventi?status=invalid", request.url), 303);
  const back = (s: string, f?: string) => NextResponse.redirect(new URL(`/admin/eventi/${id}?status=${s}${f ? `&campo=${f}` : ""}#modifica`, request.url), 303);
  const form = await request.formData();
  const title = field(form, "title").replace(/\s+/g, " ");
  const startDay = field(form, "start_date"), startTime = field(form, "start_time");
  const endDay = field(form, "end_date"), endTime = field(form, "end_time");
  if (!title || title.length > 300) return back("invalid", "titolo");
  if (!DAY.test(startDay) || (startTime && !TIME.test(startTime))) return back("invalid", "data");
  if ((endDay && !DAY.test(endDay)) || (endTime && !TIME.test(endTime))) return back("invalid", "fine");
  const starts = romeLocalToIso(`${startDay}T${startTime || "00:00"}`);
  const ends = endDay || endTime ? romeLocalToIso(`${endDay || startDay}T${endTime || (endDay ? "23:59" : "00:00")}`) : null;
  if (!starts || ((endDay || endTime) && !ends)) return back("invalid", "data");
  if (ends && ends < starts) return back("invalid", "fine");
  const location = field(form, "location").replace(/\s+/g, " ") || null;
  const description = field(form, "description") || null;
  const organizer = field(form, "organizer").replace(/\s+/g, " ") || null;
  const linkRaw = field(form, "source_url");
  const link = linkRaw ? safeHttpUrl(linkRaw, { addScheme: true }) : null;
  const price = parseItalianPrice(field(form, "price"));
  if ((location && location.length > 300) || (organizer && organizer.length > 120)) return back("invalid", "luogo");
  if (description && description.length > 4000) return back("invalid", "descrizione");
  if (linkRaw && !link) return back("invalid", "link");
  if (price === undefined) return back("invalid", "prezzo");
  const db = createServiceClient();
  if (!db) return back("error");
  const { data: current } = await db.from("events").select("metadata,published,verification_status,source_type,source_url").eq("id", id).maybeSingle();
  // Pending events (any source) or published MAI/manual events can be corrected; editing never changes publication state.
  const editable = !!current && ((current.verification_status === "pending" && current.published === false)
    || ((current.source_type === "mai" || current.source_type === "admin") && current.published === true && current.verification_status === "verified"));
  if (!current || !editable) return back("stale");
  const now = new Date().toISOString();
  const metadata: Record<string, unknown> = { ...(current.metadata ?? {}), admin_edited: true, admin_edited_at: now, admin_edited_by: admin.userId, start_precision: startTime ? "datetime" : "date" };
  if (current.published) metadata.admin_edit_after_publication_at = now;
  // Organizer typed by the administrator is recorded as such, never as data acquired by the MAI.
  if (organizer) { metadata.admin_organizer = organizer; metadata.admin_organizer_at = now; }
  else { delete metadata.admin_organizer; delete metadata.admin_organizer_at; }
  if (price === null) delete metadata.price_eur; else metadata.price_eur = price;
  // The MAI source link proves provenance: only manual and operator events take a typed link.
  const update: Record<string, unknown> = { title, starts_at: starts, ends_at: ends, location, description, metadata };
  if (current.source_type !== "mai") update.source_url = link;
  const { data, error } = await db.from("events").update(update)
    .eq("id", id).eq("verification_status", current.verification_status).eq("published", current.published).select("id");
  return back(error ? "error" : !data?.length ? "stale" : "edited");
}
