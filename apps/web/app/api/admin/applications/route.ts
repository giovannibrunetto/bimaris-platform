import { rejectCrossSiteAdminMutation } from "@/lib/admin-request-origin";
import { NextRequest, NextResponse } from "next/server";
import { isAuthorizedAdmin } from "@/lib/admin-access";
import { sendCandidatureAccessEmail } from "@/lib/candidature-email";
import { createServiceClient } from "@/lib/supabase/server";

function text(value: FormDataEntryValue | null, max: number) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function slugify(value: string) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 120);
}

function isSlugTaken(error: { code?: string; message?: string; details?: string } | null) {
  if (!error || error.code !== "23505") return false;
  return `${error.message ?? ""} ${error.details ?? ""}`.includes("slug");
}

function back(request: NextRequest, state: string) {
  return NextResponse.redirect(new URL(`/admin/candidature?state=${encodeURIComponent(state)}`, request.url), 303);
}

function operatorAccessRedirect(request: NextRequest) {
  return new URL(`/auth/callback?operator=1&next=${encodeURIComponent("/area-operatore")}`, request.url).toString();
}

type ServiceClient = NonNullable<ReturnType<typeof createServiceClient>>;

async function findUserByEmail(supabase: ServiceClient, email: string) {
  const perPage = 200;
  for (let page = 1; page <= 50; page += 1) {
    const { data, error } = await supabase.auth.admin.listUsers({ page, perPage });
    if (error) throw error;
    const user = data.users.find((item) => item.email?.toLowerCase() === email);
    if (user) return user;
    if (data.users.length < perPage) return null;
  }
  throw new Error("Limite ricerca utenti Supabase raggiunto");
}

async function linkOperatorMembership(supabase: ServiceClient, operatorId: string, userId: string) {
  const { error } = await supabase.from("operator_memberships").upsert(
    { operator_id: operatorId, user_id: userId, role: "owner" },
    { onConflict: "operator_id,user_id", ignoreDuplicates: true }
  );
  if (error) throw error;
}

async function sendOperatorAccess(supabase: ServiceClient, applicationId: string, operatorId: string, request: NextRequest) {
  const { data: application, error: applicationError } = await supabase
    .from("operator_applications")
    .select("email,business_name,operator_id,status")
    .eq("id", applicationId)
    .single();
  if (applicationError) throw applicationError;
  if (application?.status !== "accepted" || application.operator_id !== operatorId) {
    throw new Error("Application is not accepted for the requested operator");
  }
  const email = application?.email?.trim().toLowerCase();
  if (!email) return "account-required" as const;

  let user = await findUserByEmail(supabase, email);
  // M10: the SMTP access path is chosen by configuration (BIMARIS_OPERATOR_ACCESS_VIA_SMTP=1 on a preview),
  // not by the name of one Git branch.
  if (process.env.VERCEL_ENV === "preview" && process.env.BIMARIS_OPERATOR_ACCESS_VIA_SMTP === "1") {
    const smtpPassword = process.env.BIMARIS_CANDIDATURE_SMTP_PASSWORD;
    if (!smtpPassword) throw new Error("SMTP candidature non configurato sulla preview");
    const type = user ? "magiclink" : "invite";
    const { data, error } = await supabase.auth.admin.generateLink({ type, email });
    if (error || !data.user || !data.properties.hashed_token) {
      throw new Error("Impossibile generare il link di accesso operatore");
    }
    await linkOperatorMembership(supabase, operatorId, data.user.id);

    const accessUrl = new URL("/auth/confirm", operatorAccessRedirect(request));
    accessUrl.searchParams.set("token_hash", data.properties.hashed_token);
    accessUrl.searchParams.set("type", type);
    accessUrl.searchParams.set("operator", "1");
    await sendCandidatureAccessEmail(email, application.business_name, accessUrl, smtpPassword);
    return type === "invite" ? "invited" as const : "access-sent" as const;
  }

  if (!user) {
    const { data: inviteData, error: inviteError } = await supabase.auth.admin.inviteUserByEmail(email, {
      redirectTo: operatorAccessRedirect(request),
      data: { bimaris_operator: true, business_name: application?.business_name ?? undefined },
    });
    if (inviteError) throw inviteError;
    user = inviteData.user;
    if (!user) return "account-required" as const;
    await linkOperatorMembership(supabase, operatorId, user.id);
    return "invited" as const;
  }

  await linkOperatorMembership(supabase, operatorId, user.id);
  const { error: otpError } = await supabase.auth.signInWithOtp({
    email,
    options: { emailRedirectTo: operatorAccessRedirect(request), shouldCreateUser: false },
  });
  if (otpError) throw otpError;
  return "access-sent" as const;
}

export async function POST(request: NextRequest) {
  const crossSiteRejection = rejectCrossSiteAdminMutation(request);
  if (crossSiteRejection) return crossSiteRejection;
  const origin=request.headers.get("origin");
  const fetchSite = request.headers.get("sec-fetch-site");
  if (fetchSite && fetchSite !== "same-origin" && fetchSite !== "none") return NextResponse.json({ok:false,error:"invalid_site"},{status:403});
  if(origin){
    try{if(new URL(origin).origin!==new URL(request.url).origin)return NextResponse.json({ok:false,error:"invalid_origin"},{status:403});}
    catch{return NextResponse.json({ok:false,error:"invalid_origin"},{status:403});}
  }
  if (!(await isAuthorizedAdmin())) return NextResponse.redirect(new URL("/admin/login", request.url), 303);

  const form = await request.formData();
  const action = text(form.get("action"), 40);
  const applicationId = text(form.get("application_id"), 80);
  const operatorId = text(form.get("operator_id"), 80);
  const notes = text(form.get("notes"), 2000) || null;
  const businessName = text(form.get("business_name"), 200);
  const requestedSlug = text(form.get("slug"), 150);
  const supabase = createServiceClient();
  if (!supabase) return back(request, "service-error");

  try {
    if (["reviewing", "reject", "accept", "accept_publish"].includes(action) && applicationId) {
      const { data: current, error: statusError } = await supabase.from("operator_applications")
        .select("status,operator_id").eq("id",applicationId).maybeSingle();
      if (statusError) throw statusError;
      if (!current || !["new","reviewing"].includes(current.status) || current.operator_id) {
        return back(request,"invalid-transition");
      }
    }
    if (action === "reviewing" && applicationId) {
      const { error } = await supabase.from("operator_applications").update({ status: "reviewing", reviewed_at: new Date().toISOString(), review_notes: notes }).eq("id", applicationId).in("status", ["new", "reviewing"]);
      if (error) throw error;
      return back(request, "reviewing");
    }
    if (action === "reject" && applicationId) {
      const { error } = await supabase.rpc("reject_operator_application", { p_application_id: applicationId, p_notes: notes });
      if (error) throw error;
      return back(request, "rejected");
    }
    if ((action === "accept" || action === "accept_publish") && applicationId) {
      const slug = slugify(requestedSlug || businessName);
      if (!slug) return back(request, "invalid-slug");
      // If the address is already taken by another operator, try slug-2, slug-3, ... instead of failing.
      let acceptedOperatorId: unknown = null;
      for (let attempt = 1; ; attempt += 1) {
        const candidate = attempt === 1 ? slug : `${slug.slice(0, 115)}-${attempt}`;
        const { data, error } = await supabase.rpc("accept_operator_application", { p_application_id: applicationId, p_slug: candidate, p_why_selected: notes, p_publish: action === "accept_publish" });
        if (!error) { acceptedOperatorId = data; break; }
        if (!isSlugTaken(error) || attempt >= 20) throw error;
      }
      if (typeof acceptedOperatorId !== "string" || !acceptedOperatorId) throw new Error("Missing approved operator id");
      const base = action === "accept_publish" ? "published" : "accepted";
      try {
        const access = await sendOperatorAccess(supabase, applicationId, acceptedOperatorId, request);
        return back(request, access === "invited" ? `${base}-access-invited` : access === "access-sent" ? `${base}-access-sent` : `${base}-account-required`);
      } catch (accessError) {
        console.error("BIMARIS operator approved but access email failed", accessError);
        return back(request, `${base}-access-email-failed`);
      }
    }
    if (action === "send_operator_access" && operatorId && applicationId) {
      try {
        const access = await sendOperatorAccess(supabase, applicationId, operatorId, request);
        return back(request, access === "invited" ? "access-invited" : access === "access-sent" ? "access-sent" : "account-required");
      } catch (accessError) {
        console.error("BIMARIS operator access resend failed", accessError);
        return back(request, "access-email-failed");
      }
    }
    if (action === "publish_operator" && operatorId) {
      const { data: operator, error: readError } = await supabase.from("operators").select("selection_status").eq("id", operatorId).maybeSingle();
      if (readError) throw readError;
      if (!operator || operator.selection_status !== "selected") return back(request, "publish-requires-selection");
      const { error } = await supabase.from("operators").update({ published: true, updated_at: new Date().toISOString() }).eq("id", operatorId).eq("selection_status", "selected");
      if (error) throw error;
      return back(request, "published");
    }
    if (action === "unpublish_operator" && operatorId) {
      const { error } = await supabase.from("operators").update({ published: false, updated_at: new Date().toISOString() }).eq("id", operatorId);
      if (error) throw error;
      return back(request, "unpublished");
    }
  } catch (error) {
    console.error("BIMARIS admin application action failed", error);
    return back(request, "action-error");
  }
  return back(request, "invalid-action");
}
