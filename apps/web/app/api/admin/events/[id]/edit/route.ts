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
  if (!title || title.length > 300 || !starts || (endsRaw && !ends) || (ends && ends < starts) || (location && location.length > 300) || (description && description.length > 4000)) return back("invalid");
  const db = createServiceClient();
  if (!db) return back("error");
  const { data: current } = await db.from("events").select("metadata").eq("id", id).eq("verification_status", "pending").eq("published", false).maybeSingle();
  if (!current) return back("stale");
  const metadata = { ...(current.metadata ?? {}), admin_edited: true, admin_edited_at: new Date().toISOString() };
  const { data, error } = await db.from("events").update({ title, starts_at: starts, ends_at: ends, location, description, metadata })
    .eq("id", id).eq("verification_status", "pending").eq("published", false).select("id");
  return back(error ? "error" : !data?.length ? "stale" : "edited");
}
