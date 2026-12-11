import { NextRequest, NextResponse } from "next/server";
import { checkApiRateLimit } from "@/lib/api-rate-limit";
import { sendExperienceRequestConfirmation, sendExperienceRequestMail } from "@/lib/experience-request-email";
import { createServiceClient } from "@/lib/supabase/server";

function text(value: unknown, max: number) {
  return typeof value === "string" ? value.trim().replace(/[ \t]+/g, " ").slice(0, max) : "";
}
function oneLine(value: unknown, max: number) {
  return text(value, max).replace(/\s+/g, " ");
}
function phone(value: unknown) {
  const raw = oneLine(value, 40);
  if (!raw) return null;
  const digits = raw.replace(/\D/g, "");
  return digits.length >= 6 ? `${raw.startsWith("+") ? "+" : ""}${digits}` : undefined;
}
function futureDate(value: unknown) {
  const raw = oneLine(value, 10);
  if (!raw) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(raw)) return undefined;
  const date = new Date(`${raw}T12:00:00Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== raw) return undefined;
  const today = new Date(Date.now() - 24 * 3600 * 1000).toISOString().slice(0, 10);
  const limit = new Date(Date.now() + 2 * 365 * 24 * 3600 * 1000).toISOString().slice(0, 10);
  return raw >= today && raw <= limit ? raw : undefined;
}
function partySize(value: unknown) {
  if (value === null || value === undefined || value === "") return null;
  const n = typeof value === "number" ? value : Number(value);
  return Number.isInteger(n) && n >= 1 && n <= 200 ? n : undefined;
}

type ExperienceRow = {
  id: string; slug: string; name: string; published: boolean | null;
  operator: { id: string; slug: string; name: string; email: string | null; published: boolean | null; selection_status: string | null } | null;
};

export async function POST(request: NextRequest) {
  let body: Record<string, unknown>;
  try { body = await request.json(); } catch { return NextResponse.json({ ok: false, error: "invalid_body" }, { status: 400 }); }
  if (!body || typeof body !== "object" || Array.isArray(body)) return NextResponse.json({ ok: false, error: "invalid_body" }, { status: 400 });

  // Honeypot: real people never fill this hidden field.
  if (text(body.website, 200)) return NextResponse.json({ ok: true });

  const slug = oneLine(body.experience_slug, 200);
  const visitorName = oneLine(body.name, 120);
  const visitorEmail = oneLine(body.email, 320).toLowerCase();
  const visitorPhone = phone(body.phone);
  const preferredDate = futureDate(body.preferred_date);
  const people = partySize(body.party_size);
  const message = text(body.message, 2000);
  const consent = body.privacy_consent === true;

  if (!slug || !visitorName || !visitorEmail || !message || !consent) return NextResponse.json({ ok: false, error: "missing_fields" }, { status: 400 });
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(visitorEmail)) return NextResponse.json({ ok: false, error: "invalid_email" }, { status: 400 });
  if (visitorPhone === undefined) return NextResponse.json({ ok: false, error: "invalid_phone" }, { status: 400 });
  if (preferredDate === undefined) return NextResponse.json({ ok: false, error: "invalid_date" }, { status: 400 });
  if (people === undefined) return NextResponse.json({ ok: false, error: "invalid_party_size" }, { status: 400 });

  const rateLimit = await checkApiRateLimit(request, "experience_request");
  if (rateLimit === "limited") return NextResponse.json({ ok: false, error: "rate_limited" }, { status: 429, headers: { "Retry-After": "3600" } });
  if (rateLimit === "unavailable") return NextResponse.json({ ok: false, error: "rate_limit_unavailable" }, { status: 503 });

  const db = createServiceClient();
  if (!db) return NextResponse.json({ ok: false, error: "service_unavailable" }, { status: 503 });

  const { data, error: readError } = await db
    .from("experiences")
    .select("id,slug,name,published,operator:operators!experiences_operator_id_fkey(id,slug,name,email,published,selection_status)")
    .eq("slug", slug)
    .maybeSingle();
  const experience = data as unknown as ExperienceRow | null;
  if (readError) return NextResponse.json({ ok: false, error: "read_failed" }, { status: 500 });
  const operator = experience?.operator;
  if (!experience || experience.published !== true || !operator || operator.published !== true || operator.selection_status !== "selected") {
    return NextResponse.json({ ok: false, error: "experience_not_found" }, { status: 404 });
  }

  const { data: inserted, error: insertError } = await db
    .from("experience_requests")
    .insert({
      experience_id: experience.id,
      operator_id: operator.id,
      visitor_name: visitorName,
      visitor_email: visitorEmail,
      visitor_phone: visitorPhone,
      preferred_date: preferredDate,
      party_size: people,
      message,
      privacy_consent: true,
    })
    .select("id")
    .single();
  if (insertError || !inserted) return NextResponse.json({ ok: false, error: "write_failed" }, { status: 500 });

  const operatorEmail = operator.email?.trim();
  if (operatorEmail && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(operatorEmail)) {
    const mail = await sendExperienceRequestMail({
      to: operatorEmail,
      operatorName: operator.name,
      operatorSlug: operator.slug,
      experienceName: experience.name,
      experienceSlug: experience.slug,
      visitorName,
      visitorEmail,
      visitorPhone,
      preferredDate,
      partySize: people,
      message,
    });
    if (mail.sent) await db.from("experience_requests").update({ mail_sent: true }).eq("id", inserted.id);
  }

  // Short receipt to the person who asked; a failure here never blocks the request.
  await sendExperienceRequestConfirmation({
    to: visitorEmail,
    visitorName,
    operatorName: operator.name,
    experienceName: experience.name,
    experienceSlug: experience.slug,
    preferredDate,
    partySize: people,
  });

  // The request is saved even if the mail fails: the operator always finds it in the Area Operatore.
  return NextResponse.json({ ok: true });
}
