import { NextRequest, NextResponse } from "next/server";
import { getVerifiedSuperAdmin } from "@/lib/admin-mfa-guard";
import { rejectCrossSiteAdminMutation } from "@/lib/admin-request-origin";
import { createServiceClient } from "@/lib/supabase/server";
import { maiSourceIdParam } from "@/lib/mai-sources";
import { dispatchAdminSiteRun, dispatchInstagramRun, instagramAccount, maiRunChannel } from "@/lib/mai-run";

/**
 * «Esegui ora»: records the request (mai_manual_requests, one open per source) and, for Instagram
 * sources and sites added from the admin panel, starts the worker at once when the GitHub dispatch token is configured. Without the token
 * the request is served by the next daily run, and the page says so.
 */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const crossSite = rejectCrossSiteAdminMutation(request);
  if (crossSite) return crossSite;
  const admin = await getVerifiedSuperAdmin();
  if (!admin) return NextResponse.redirect(new URL("/admin/login", request.url), 303);
  const id = maiSourceIdParam((await params).id); // «%3A» may arrive still encoded
  const back = (s: string) => NextResponse.redirect(new URL(`/admin/fonti-mai/${encodeURIComponent(id)}?status=${s}`, request.url), 303);
  const db = createServiceClient();
  if (!db) return back("error");
  const { data: source } = await db.from("mai_sources").select("enabled,authorization_status,origin").eq("source_id", id).maybeSingle();
  if (!source) return back("error");
  if (!source.enabled || source.authorization_status !== "authorized") return back("run_refused");
  const channel = maiRunChannel(id, source.origin);
  if (channel === "web") return back("run_web_scheduled");
  const account = channel === "instagram" ? instagramAccount(id) : null;
  if (channel === "instagram" && !account) return back("error");
  // A request left open by an interrupted run must not block the button forever.
  await db.from("mai_manual_requests").update({ status: "refused", note: "scaduta: nessuna esecuzione entro 6 ore" })
    .eq("source_id", id).in("status", ["queued", "taken"]).lt("requested_at", new Date(Date.now() - 6 * 3600_000).toISOString());
  const { error } = await db.from("mai_manual_requests").insert({ source_id: id, status: "queued", requested_by: admin.userId });
  if (error && error.code !== "23505") return back("error");
  const started = account ? await dispatchInstagramRun(account) : await dispatchAdminSiteRun(id);
  if (started) await db.from("mai_manual_requests").update({ status: "taken", note: "avviata dal pannello" }).eq("source_id", id).eq("status", "queued");
  return back(started ? "started" : error ? "already_queued" : "queued");
}
