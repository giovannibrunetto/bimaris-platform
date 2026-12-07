import { NextRequest, NextResponse } from "next/server";
import { isAuthorizedAdmin } from "@/lib/admin-access";
import { rejectCrossSiteAdminMutation } from "@/lib/admin-request-origin";
import { createServiceClient } from "@/lib/supabase/server";

/** Queue one controlled manual acquisition; the MAI worker executes it within the source budget. */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const crossSite = rejectCrossSiteAdminMutation(request);
  if (crossSite) return crossSite;
  if (!(await isAuthorizedAdmin())) return NextResponse.redirect(new URL("/admin/login", request.url), 303);
  const id = decodeURIComponent((await params).id);
  const back = (s: string) => NextResponse.redirect(new URL(`/admin/fonti-mai/${encodeURIComponent(id)}?status=${s}`, request.url), 303);
  const db = createServiceClient();
  if (!db) return back("error");
  const { data: source } = await db.from("mai_sources").select("enabled,authorization_status").eq("source_id", id).maybeSingle();
  if (!source) return back("error");
  if (!source.enabled || source.authorization_status !== "authorized") return back("run_refused");
  const { error } = await db.from("mai_manual_requests").insert({ source_id: id, status: "queued" });
  return back(!error ? "queued" : error.code === "23505" ? "already_queued" : "error");
}
