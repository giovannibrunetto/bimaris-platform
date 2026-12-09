import { NextRequest, NextResponse } from "next/server";
import { getVerifiedSuperAdmin } from "@/lib/admin-mfa-guard";
import { rejectCrossSiteAdminMutation } from "@/lib/admin-request-origin";
import { createServiceClient } from "@/lib/supabase/server";
import { eventTransition } from "@/lib/admin-event-transitions";

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const MAI_ONLY = new Set(["withdraw", "cancel", "mai_update_apply", "mai_update_dismiss"]);

type EventState = {
  source_type: string | null; starts_at: string | null; ends_at: string | null;
  verification_status: string; published: boolean; metadata: Record<string, unknown> | null;
};

function logEntry(action: string, actor: string) {
  return { action, at: new Date().toISOString(), actor };
}

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const crossSiteRejection = rejectCrossSiteAdminMutation(request);
  if (crossSiteRejection) return crossSiteRejection;
  const admin = await getVerifiedSuperAdmin();
  if (!admin) {
    return NextResponse.redirect(new URL("/admin/login", request.url), 303);
  }
  const { id } = await params;
  if (!uuidPattern.test(id)) {
    return NextResponse.redirect(new URL("/admin/eventi?status=invalid", request.url), 303);
  }
  const form = await request.formData();
  const rawAction = form.get("action");
  const action = typeof rawAction === "string" ? rawAction : "";
  const transition = typeof rawAction === "string" ? eventTransition(rawAction) : null;
  if (!transition && action !== "approve_publish" && !MAI_ONLY.has(action)) {
    return NextResponse.redirect(new URL("/admin/eventi?status=invalid", request.url), 303);
  }
  const db = createServiceClient();
  if (!db) return NextResponse.redirect(new URL("/admin/eventi?status=error", request.url), 303);
  const back = (status: string, toEvent = false) =>
    NextResponse.redirect(new URL(toEvent ? `/admin/eventi/${id}?status=${status}` : `/admin/eventi?status=${status}`, request.url), 303);
  // M6: the publication log records who decided, not a generic «admin».
  const actor = admin.userId;

  if (action === "approve_publish" || MAI_ONLY.has(action)) {
    const { data: current, error: readError } = await db.from("events")
      .select("source_type,starts_at,ends_at,verification_status,published,metadata").eq("id", id).maybeSingle();
    if (readError) return back("error");
    if (!current) return back("stale");
    const event = current as EventState;
    const isMai = event.source_type === "mai";

    if (action === "approve_publish") {
      // A past event needs the administrator's explicit confirmation (soft guard, not a block).
      const ref = event.ends_at ?? event.starts_at;
      if (form.get("confirm_past") !== "yes" && ref && new Date(ref).getTime() < Date.now()) return back("past_confirm_required", true);
      if (isMai) {
        // MAI: approval and publication are ONE atomic database operation (DS-MAI-FINAL-DELIVERY-04).
        const { data: result, error } = await db.rpc("mai_approve_publish_event", { p_id: id, p_actor: actor });
        return back(error ? "error" : result === "published" ? "published_now" : "stale");
      }
      // Other sources (manual, operator, calendar): same single step, guarded by the state in the UPDATE.
      const log = Array.isArray(event.metadata?.admin_publication_log) ? event.metadata!.admin_publication_log as unknown[] : [];
      const { data, error } = await db.from("events")
        .update({ verification_status: "verified", published: true, metadata: { ...(event.metadata ?? {}), admin_publication_log: [...log, logEntry("approve_publish", actor)] } })
        .eq("id", id).eq("verification_status", "pending").eq("published", false).select("id");
      return back(error ? "error" : !data?.length ? "stale" : "published_now");
    }

    if (!isMai) return back("invalid");
    if (action === "withdraw" || action === "cancel") {
      const { data: result, error } = await db.rpc("mai_withdraw_event", { p_id: id, p_actor: actor, p_mode: action });
      return back(error ? "error" : result === "withdraw" ? "withdrawn" : result === "cancel" ? "cancelled" : "stale");
    }

    // The source changed an appointment after review: apply the new facts or keep the reviewed ones.
    const pending = event.metadata?.mai_pending_update as Record<string, unknown> | undefined;
    if (!event.metadata?.mai_update_flag || !pending) return back("stale", true);
    const metadata: Record<string, unknown> = { ...(event.metadata ?? {}) };
    delete metadata.mai_pending_update;
    metadata.mai_update_flag = false;
    const log = Array.isArray(metadata.admin_publication_log) ? metadata.admin_publication_log as unknown[] : [];
    metadata.admin_publication_log = [...log, logEntry(action, actor)];
    const update: Record<string, unknown> = { metadata };
    if (action === "mai_update_apply") {
      const title = typeof pending.title === "string" ? pending.title.trim().slice(0, 300) : "";
      const starts = typeof pending.starts_at === "string" && !Number.isNaN(Date.parse(pending.starts_at)) ? new Date(pending.starts_at).toISOString() : null;
      const ends = typeof pending.ends_at === "string" && !Number.isNaN(Date.parse(pending.ends_at)) ? new Date(pending.ends_at).toISOString() : null;
      if (!title || !starts) return back("invalid", true);
      Object.assign(update, { title, starts_at: starts, ends_at: ends && ends >= starts ? ends : null,
        location: typeof pending.location === "string" && pending.location.trim() ? pending.location.trim().slice(0, 300) : null });
      metadata.mai = pending;
      if (typeof pending.facts_hash === "string") metadata.facts_hash = pending.facts_hash;
    }
    const { data, error } = await db.from("events").update(update)
      .eq("id", id).eq("verification_status", event.verification_status).eq("published", event.published).select("id");
    return back(error ? "error" : !data?.length ? "stale" : action === "mai_update_apply" ? "update_applied" : "update_dismissed", true);
  }

  if (!transition) return NextResponse.redirect(new URL("/admin/eventi?status=invalid", request.url), 303);
  // State guards are checked atomically with the write, also for repeated requests.
  const { data, error } = await db.from("events").update(transition.update)
    .eq("id", id)
    .eq("verification_status", transition.expectedStatus)
    .eq("published", transition.expectedPublished)
    .select("id");
  const status = error ? "error" : !data?.length ? "stale" : transition.successStatus;
  return NextResponse.redirect(new URL(`/admin/eventi?status=${status}`, request.url), 303);
}
