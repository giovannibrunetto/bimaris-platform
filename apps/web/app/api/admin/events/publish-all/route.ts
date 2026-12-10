import { NextRequest, NextResponse } from "next/server";
import { getVerifiedSuperAdmin } from "@/lib/admin-mfa-guard";
import { rejectCrossSiteAdminMutation } from "@/lib/admin-request-origin";
import { createServiceClient } from "@/lib/supabase/server";

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const MAX_EVENTS = 100;

type EventState = {
  id: string; source_type: string | null; starts_at: string | null; ends_at: string | null;
  verification_status: string; published: boolean; metadata: Record<string, unknown> | null;
};

/** Events the administrator should look at one by one: never published in bulk. */
function needsAttention(metadata: Record<string, unknown> | null) {
  const dups = metadata?.mai_possible_duplicates;
  return (Array.isArray(dups) && dups.length > 0) || metadata?.mai_disappeared === true || metadata?.mai_update_flag === true;
}

/**
 * «Pubblica tutti»: approves and publishes in one action the events the administrator saw in the queue.
 * Only the ids sent by the confirmation form are touched, each one with the same guards as «Approva e pubblica»:
 * still pending and unpublished, not already over, and not flagged (possible duplicate, gone from the source, changed by the source).
 */
export async function POST(request: NextRequest) {
  const crossSite = rejectCrossSiteAdminMutation(request);
  if (crossSite) return crossSite;
  const admin = await getVerifiedSuperAdmin();
  if (!admin) return NextResponse.redirect(new URL("/admin/login", request.url), 303);
  const form = await request.formData();
  const back = (query: string) => NextResponse.redirect(new URL(`/admin/eventi?${query}#pending-events`, request.url), 303);
  const ids = [...new Set(form.getAll("id").filter((v): v is string => typeof v === "string" && uuidPattern.test(v)))].slice(0, MAX_EVENTS);
  if (ids.length === 0) return back("status=invalid");
  const db = createServiceClient();
  if (!db) return back("status=error");

  const { data, error } = await db.from("events")
    .select("id,source_type,starts_at,ends_at,verification_status,published,metadata").in("id", ids);
  if (error) return back("status=error");
  const now = Date.now();
  let published = 0;
  let skipped = ids.length - (data?.length ?? 0);
  let failed = 0;
  for (const event of (data ?? []) as EventState[]) {
    const ref = event.ends_at ?? event.starts_at;
    if (event.verification_status !== "pending" || event.published || needsAttention(event.metadata) || (ref && new Date(ref).getTime() < now)) {
      skipped++;
      continue;
    }
    if (event.source_type === "mai") {
      // MAI: approval and publication stay one atomic database operation, as for the single button.
      const { data: result, error: rpcError } = await db.rpc("mai_approve_publish_event", { p_id: event.id, p_actor: admin.userId });
      if (rpcError) failed++; else if (result === "published") published++; else skipped++;
      continue;
    }
    const log = Array.isArray(event.metadata?.admin_publication_log) ? event.metadata!.admin_publication_log as unknown[] : [];
    const { data: updated, error: updateError } = await db.from("events")
      .update({ verification_status: "verified", published: true, metadata: { ...(event.metadata ?? {}), admin_publication_log: [...log, { action: "approve_publish_bulk", at: new Date().toISOString(), actor: admin.userId }] } })
      .eq("id", event.id).eq("verification_status", "pending").eq("published", false).select("id");
    if (updateError) failed++; else if (updated?.length) published++; else skipped++;
  }
  return back(`pubblicati=${published}&saltati=${skipped}&errori=${failed}`);
}
