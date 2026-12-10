import { NextRequest, NextResponse } from "next/server";
import { isAuthorizedAdmin } from "@/lib/admin-access";
import { rejectCrossSiteAdminMutation } from "@/lib/admin-request-origin";
import { createServiceClient } from "@/lib/supabase/server";
import { maiSourceIdParam, parseMaiSourceForm } from "@/lib/mai-sources";

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const crossSite = rejectCrossSiteAdminMutation(request);
  if (crossSite) return crossSite;
  if (!(await isAuthorizedAdmin())) return NextResponse.redirect(new URL("/admin/login", request.url), 303);
  const id = maiSourceIdParam((await params).id); // «%3A» may arrive still encoded
  const back = (s: string) => NextResponse.redirect(new URL(`/admin/fonti-mai/${encodeURIComponent(id)}?status=${s}`, request.url), 303);
  const db = createServiceClient();
  if (!db) return back("error");
  const form = await request.formData();
  const { data: current } = await db.from("mai_sources").select("source_id,origin,url").eq("source_id", id).maybeSingle();
  if (!current) return NextResponse.redirect(new URL("/admin/fonti-mai?status=missing", request.url), 303);
  if (form.get("action") === "toggle") {
    const enable = form.get("enabled") === "true";
    // Enabling is refused by the database unless the source is authorized.
    const { error } = await db.from("mai_sources").update({ enabled: enable }).eq("source_id", id);
    return back(error ? "enable_refused" : enable ? "enabled" : "disabled");
  }
  const parsed = parseMaiSourceForm(form, id);
  if (!parsed.ok) return NextResponse.redirect(new URL(`/admin/fonti-mai/${encodeURIComponent(id)}?status=invalid&field=${parsed.error}`, request.url), 303);
  // Registry Master identity and URL are kept: change them only through a new source.
  const value = current.origin === "registry_master" ? { ...parsed.value, url: current.url } : parsed.value;
  const { error } = await db.from("mai_sources").update(value).eq("source_id", id);
  return back(error ? "error" : "saved");
}
