import { NextRequest, NextResponse } from "next/server";
import { getVerifiedSuperAdmin } from "@/lib/admin-mfa-guard";
import { rejectCrossSiteAdminMutation } from "@/lib/admin-request-origin";
import { createServiceClient } from "@/lib/supabase/server";
import { newMaiSourceId, normalizeSiteAddress } from "@/lib/mai-sources";
import { checkSiteHost } from "@/lib/mai-site-check";
import { dispatchAdminSiteRun } from "@/lib/mai-run";

/**
 * «Aggiungi un sito»: only the address. Decision of the Direzione (10/12/2026): a super
 * administrator (MFA) adding a site authorizes the MAI to read it, within the usual limits
 * (robots.txt, at most 15 pages per reading, no redirects). The source starts «in prova»
 * (qualification not_qualified) and becomes verified after a reading that gives events.
 * Events always go to «Da esaminare»: nothing is published automatically.
 */
export async function POST(request: NextRequest) {
  const crossSite = rejectCrossSiteAdminMutation(request);
  if (crossSite) return crossSite;
  const admin = await getVerifiedSuperAdmin();
  if (!admin) return NextResponse.redirect(new URL("/admin/login", request.url), 303);
  const list = (s: string, extra = "") => NextResponse.redirect(new URL(`/admin/fonti-mai?sito=${s}${extra}#mai-add-site`, request.url), 303);
  const form = await request.formData();
  const raw = form.get("url");
  const url = typeof raw === "string" ? normalizeSiteAddress(raw) : null;
  if (!url) return list("invalid");
  const u = new URL(url);
  const host = u.hostname.toLowerCase();
  if (host === "instagram.com" || host.endsWith(".instagram.com") || host.endsWith("facebook.com")) return list("social");
  const dns = await checkSiteHost(host);
  if (dns !== "ok") return list(dns);
  const db = createServiceClient();
  if (!db) return list("error");
  const bare = host.replace(/^www\./, "");
  const { data: same } = await db.from("mai_sources").select("source_id,host").in("host", [bare, `www.${bare}`]).limit(1);
  if (same?.length) return list("duplicate", `&id=${encodeURIComponent(same[0].source_id)}`);
  const sourceId = newMaiSourceId(url);
  const when = new Intl.DateTimeFormat("it-IT", { dateStyle: "short", timeStyle: "short", timeZone: "Europe/Rome" }).format(new Date());
  const { error } = await db.from("mai_sources").insert({
    source_id: sourceId, name: bare, url, family: "auto", frequency_hours: 24, origin: "admin",
    authorization_status: "authorized", enabled: true, qualification_status: "not_qualified",
    notes: `Aggiunto dal pannello il ${when} (solo indirizzo). Lettura autorizzata dall'amministratore; robots.txt sempre rispettato.`,
  });
  if (error) return list(error.code === "23505" ? "duplicate" : "error", error.code === "23505" ? `&id=${encodeURIComponent(sourceId)}` : "");
  await db.from("mai_manual_requests").insert({ source_id: sourceId, status: "queued", requested_by: admin.userId });
  const started = await dispatchAdminSiteRun(sourceId);
  if (started) await db.from("mai_manual_requests").update({ status: "taken", note: "avviata all'aggiunta del sito" }).eq("source_id", sourceId).eq("status", "queued");
  return NextResponse.redirect(new URL(`/admin/fonti-mai/${encodeURIComponent(sourceId)}?status=${started ? "site_started" : "site_added"}`, request.url), 303);
}
