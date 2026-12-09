import { NextRequest, NextResponse } from "next/server";
import { getVerifiedSuperAdmin } from "@/lib/admin-mfa-guard";
import { rejectCrossSiteAdminMutation } from "@/lib/admin-request-origin";
import { createServiceClient } from "@/lib/supabase/server";

/** M11: archive (reject) the events that ended before anyone reviewed them. Human action, logged with the admin id. */
export async function POST(request: NextRequest) {
  const crossSite = rejectCrossSiteAdminMutation(request);
  if (crossSite) return crossSite;
  const admin = await getVerifiedSuperAdmin();
  if (!admin) return NextResponse.redirect(new URL("/admin/login", request.url), 303);
  const db = createServiceClient();
  if (!db) return NextResponse.redirect(new URL("/admin/eventi?status=error", request.url), 303);
  const { data, error } = await db.rpc("events_expire_past_pending", { p_actor: admin.userId });
  if (error || typeof data !== "number") return NextResponse.redirect(new URL("/admin/eventi?status=error", request.url), 303);
  return NextResponse.redirect(new URL(`/admin/eventi?archiviati=${data}#pending-events`, request.url), 303);
}
