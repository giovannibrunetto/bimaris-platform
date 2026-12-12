import { NextRequest, NextResponse } from "next/server";
import { checkApiRateLimit } from "@/lib/api-rate-limit";
import { createServiceClient } from "@/lib/supabase/server";
import { createPublicClient } from "@/lib/supabase/public";
import { reportReasonLabel } from "@/lib/public-events";

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const email = /^[^\s@]{1,64}@[^\s@]{1,255}\.[^\s@]{2,}$/;

function text(value: unknown, max: number) {
  return typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, max) : "";
}

/**
 * A visitor reports a wrong event, or one that is missing. Reports land in contact_messages
 * (subject «Segnalazione evento [id]» or «Evento mancante») and are shown in the admin event pages.
 * No personal data is needed: the email is optional and asks for consent only when given.
 */
export async function POST(request: NextRequest) {
  let body: Record<string, unknown>;
  try {
    const parsed = await request.json();
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("invalid");
    body = parsed as Record<string, unknown>;
  } catch {
    return NextResponse.json({ ok: false, error: "invalid_body" }, { status: 400 });
  }

  const kind = body.kind === "missing" ? "missing" : "wrong";
  const note = text(body.note, 2000);
  const contact = text(body.email, 320);
  if (contact && !email.test(contact)) return NextResponse.json({ ok: false, error: "invalid_email" }, { status: 400 });
  if (contact && body.privacy_consent !== "yes" && body.privacy_consent !== true) {
    return NextResponse.json({ ok: false, error: "privacy_consent_required" }, { status: 400 });
  }

  let subject: string;
  let message: string;
  if (kind === "wrong") {
    const eventId = text(body.eventId, 36);
    const reason = reportReasonLabel(body.reason);
    if (!uuid.test(eventId)) return NextResponse.json({ ok: false, error: "invalid_event" }, { status: 400 });
    if (!reason) return NextResponse.json({ ok: false, error: "missing_reason" }, { status: 400 });
    // Only events visitors can see can be reported.
    const reader = createPublicClient();
    const { data: event } = reader ? await reader.from("events").select("id,title").eq("id", eventId).eq("published", true).maybeSingle() : { data: null };
    if (!event) return NextResponse.json({ ok: false, error: "invalid_event" }, { status: 400 });
    subject = `Segnalazione evento [${eventId}]`;
    message = `${reason}\nEvento: ${event.title}${note ? `\nNota: ${note}` : ""}`;
  } else {
    if (note.length < 5) return NextResponse.json({ ok: false, error: "missing_note" }, { status: 400 });
    subject = "Evento mancante";
    message = note;
  }

  const rateLimit = await checkApiRateLimit(request, "contact");
  if (rateLimit === "limited") return NextResponse.json({ ok: false, error: "rate_limited" }, { status: 429, headers: { "Retry-After": "900" } });
  if (rateLimit === "unavailable") return NextResponse.json({ ok: false, error: "rate_limit_unavailable" }, { status: 503 });
  const db = createServiceClient();
  if (!db) return NextResponse.json({ ok: false, error: "service_unavailable" }, { status: 503 });

  const { error } = await db.from("contact_messages").insert({
    name: contact ? "Visitatore (segnalazione evento)" : "Visitatore anonimo (segnalazione evento)",
    email: contact,
    subject,
    message,
    status: "new",
  });
  if (error) return NextResponse.json({ ok: false, error: "write_failed" }, { status: 500 });
  return NextResponse.json({ ok: true });
}
