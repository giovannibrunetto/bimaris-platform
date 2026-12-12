import { NextRequest, NextResponse } from "next/server";
import { isAuthorizedAdmin } from "@/lib/admin-access";
import { rejectCrossSiteAdminMutation } from "@/lib/admin-request-origin";
import { createServiceClient } from "@/lib/supabase/server";
import { parseMaiSourceForm } from "@/lib/mai-sources";

export async function POST(request: NextRequest) {
  const crossSite = rejectCrossSiteAdminMutation(request);
  if (crossSite) return crossSite;
  if (!(await isAuthorizedAdmin())) return NextResponse.redirect(new URL("/admin/login", request.url), 303);
  const parsed = parseMaiSourceForm(await request.formData());
  if (!parsed.ok) return NextResponse.redirect(new URL(`/admin/fonti-mai?status=invalid&field=${parsed.error}`, request.url), 303);
  const db = createServiceClient();
  if (!db) return NextResponse.redirect(new URL("/admin/fonti-mai?status=error", request.url), 303);
  const { error } = await db.from("mai_sources").insert({ ...parsed.value, origin: "admin" });
  const status = !error ? "created" : error.code === "23505" ? "duplicate" : "error";
  const target = status === "created" ? `/admin/fonti-mai/${encodeURIComponent(parsed.value.source_id)}?status=created` : `/admin/fonti-mai?status=${status}`;
  return NextResponse.redirect(new URL(target, request.url), 303);
}
