import { NextRequest, NextResponse } from "next/server";
import { isAuthorizedAdmin } from "@/lib/admin-access";
import { rejectCrossSiteAdminMutation } from "@/lib/admin-request-origin";
import { createServiceClient } from "@/lib/supabase/server";
import { romeLocalToIso } from "@/lib/rome-time";

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/** Administrator correction of an event still under review. Never publishes. */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const crossSite = rejectCrossSiteAdminMutation(request);
  if (crossSite) return crossSite;
  if (!(await isAuthorizedAdmin())) return NextResponse.redirect(new URL("/admin/login", request.url), 303);
  const { id } = await params;
  if (!uuidPattern.test(id)) return NextResponse.redirect(new URL("/admin/eventi?status=invalid", request.url), 303);
  const back = (s: string) => NextResponse.redirect(new URL(`/admin/eventi/${id}?status=${s}`, request.url), 303);
  const form = await request.formData();
  const title = String(form.get("title") ?? "").trim();
  const starts = romeLocalToIso(String(form.get("starts_at") ?? ""));
  const endsRaw = String(form.get("ends_at") ?? "").trim();
  const ends = endsRaw ? romeLocalToIso(endsRaw) : null;
  const location = String(form.get("location") ?? "").trim() || null;
  const description = String(form.get("description") ?? "").trim() || null;
  const organizer = String(form.get("organizer") ?? "").trim().replace(/\s+/g, " ") || null;
  if (!title || title.length > 300 || !starts || (endsRaw && !ends) || (ends && ends < starts) || (location && location.length > 300) || (description && description.length > 4000) || (organizer && organizer.length > 120)) return back("invalid");
  const db = createServiceClient();
  if (!db) return back("error");
  const { data: current } = await db.from("events").select("metadata,published,verification_status,source_type").eq("id", id).maybeSingle();
  // Pending events (any source) or published MAI events can be corrected; editing never changes publication state.
  const editable = !!current && ((current.verification_status === "pending" && current.published === false) || (current.source_type === "mai" && current.published === true && current.verification_status === "verified"));
  if (!current || !editable) return back("stale");
  const now = new Date().toISOString();
  const metadata: Record<string, unknown> = { ...(current.metadata ?? {}), admin_edited: true, admin_edited_at: now };
  // Organizer typed by the administrator is recorded as such, never as data acquired by the MAI.
  if (current.published) metadata.admin_edit_after_publication_at = now;
  if (organizer) { metadata.admin_organizer = organizer; metadata.admin_organizer_at = now; }
  else { delete metadata.admin_organizer; delete metadata.admin_organizer_at; }
  const { data, error } = await db.from("events").update({ title, starts_at: starts, ends_at: ends, location, description, metadata })
    .eq("id", id).eq("verification_status", current.verification_status).eq("published", current.published).select("id");
  return back(error ? "error" : !data?.length ? "stale" : "edited");
}
