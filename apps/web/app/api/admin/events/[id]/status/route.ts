import { NextRequest, NextResponse } from "next/server";
import { isAuthorizedAdmin } from "@/lib/admin-access";
import { rejectCrossSiteAdminMutation } from "@/lib/admin-request-origin";
import { createServiceClient } from "@/lib/supabase/server";
import { eventTransition } from "@/lib/admin-event-transitions";

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const crossSiteRejection = rejectCrossSiteAdminMutation(request);
  if (crossSiteRejection) return crossSiteRejection;
  if (!(await isAuthorizedAdmin())) {
    return NextResponse.redirect(new URL("/admin/login", request.url), 303);
  }
  const { id } = await params;
  if (!uuidPattern.test(id)) {
    return NextResponse.redirect(new URL("/admin/eventi?status=invalid", request.url), 303);
  }
  const form = await request.formData();
  const rawAction = form.get("action");
  const transition = typeof rawAction === "string" ? eventTransition(rawAction) : null;
  const maiOnly = rawAction === "approve_publish" || rawAction === "withdraw" || rawAction === "cancel";
  if (!transition && !maiOnly) {
    return NextResponse.redirect(new URL("/admin/eventi?status=invalid", request.url), 303);
  }
  const db = createServiceClient();
  if (!db) return NextResponse.redirect(new URL("/admin/eventi?status=error", request.url), 303);

  // MAI appointments: approval and publication are ONE atomic database operation (DS-MAI-FINAL-DELIVERY-04).
  // There is never an approved-but-unpublished MAI event; withdrawal/cancellation are separate human actions.
  const actor = "admin";
  const maiAction = rawAction === "approve_publish" || rawAction === "withdraw" || rawAction === "cancel";
  // The database also rejects the legacy approve-only transition for MAI events (trigger), so no code path can leave one.
  if (maiAction) {
    const { data: result, error: rpcError } = rawAction === "approve_publish"
      ? await db.rpc("mai_approve_publish_event", { p_id: id, p_actor: actor })
      : await db.rpc("mai_withdraw_event", { p_id: id, p_actor: actor, p_mode: rawAction });
    const outcome = rpcError ? "error" : result === "published" ? "published_now" : result === "withdraw" ? "withdrawn" : result === "cancel" ? "cancelled" : "stale";
    return NextResponse.redirect(new URL(`/admin/eventi?status=${outcome}`, request.url), 303);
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
