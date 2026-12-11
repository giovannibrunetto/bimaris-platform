import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { sendExperienceRequestAlert, sendExperienceRequestMail } from "@/lib/experience-request-email";

// Delivery of a saved experience request to its operator.
// - Sent: mail_sent = true (with a hidden copy to the BIMARIS mailbox).
// - No valid operator address: immediate alert to the BIMARIS mailbox.
// - Send failed: retried by the hourly cron; after 24 hours an alert goes to the BIMARIS mailbox.

const RETRY_WINDOW_MS = 24 * 3600 * 1000;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type RequestRow = {
  id: string;
  visitor_name: string;
  visitor_email: string;
  visitor_phone: string | null;
  preferred_date: string | null;
  party_size: number | null;
  message: string;
  created_at: string;
  mail_attempts: number | null;
  experience: { name: string; slug: string } | { name: string; slug: string }[] | null;
  operator: { name: string; slug: string; email: string | null } | { name: string; slug: string; email: string | null }[] | null;
};

const SELECT = "id,visitor_name,visitor_email,visitor_phone,preferred_date,party_size,message,created_at,mail_attempts,experience:experiences(name,slug),operator:operators(name,slug,email)";

function one<T>(value: T | T[] | null): T | null {
  return Array.isArray(value) ? value[0] ?? null : value;
}

export type DeliveryOutcome = "sent" | "retry" | "alerted" | "alert-failed" | "skipped";

async function deliver(db: SupabaseClient, row: RequestRow): Promise<DeliveryOutcome> {
  const experience = one(row.experience);
  const operator = one(row.operator);
  if (!experience || !operator) return "skipped";
  const operatorEmail = operator.email?.trim() || null;
  const details = {
    operatorName: operator.name,
    operatorSlug: operator.slug,
    experienceName: experience.name,
    experienceSlug: experience.slug,
    visitorName: row.visitor_name,
    visitorEmail: row.visitor_email,
    visitorPhone: row.visitor_phone,
    preferredDate: row.preferred_date,
    partySize: row.party_size,
    message: row.message,
  };
  const now = new Date().toISOString();
  const attempts = (row.mail_attempts ?? 0) + 1;

  if (!operatorEmail || !EMAIL.test(operatorEmail)) {
    const alert = await sendExperienceRequestAlert({ ...details, operatorEmail, reason: "no-address" });
    await db.from("experience_requests").update({ mail_attempts: attempts, mail_last_attempt_at: now, mail_alerted: alert.sent }).eq("id", row.id);
    return alert.sent ? "alerted" : "alert-failed";
  }

  const mail = await sendExperienceRequestMail({ ...details, to: operatorEmail });
  if (mail.sent) {
    await db.from("experience_requests").update({ mail_sent: true, mail_attempts: attempts, mail_last_attempt_at: now }).eq("id", row.id);
    return "sent";
  }

  const expired = Date.now() - new Date(row.created_at).getTime() >= RETRY_WINDOW_MS;
  if (!expired) {
    await db.from("experience_requests").update({ mail_attempts: attempts, mail_last_attempt_at: now }).eq("id", row.id);
    return "retry";
  }
  const alert = await sendExperienceRequestAlert({ ...details, operatorEmail, reason: "failed" });
  await db.from("experience_requests").update({ mail_attempts: attempts, mail_last_attempt_at: now, mail_alerted: alert.sent }).eq("id", row.id);
  return alert.sent ? "alerted" : "alert-failed";
}

export async function deliverExperienceRequest(db: SupabaseClient, id: string): Promise<DeliveryOutcome> {
  const { data, error } = await db.from("experience_requests").select(SELECT).eq("id", id).maybeSingle();
  if (error || !data) return "skipped";
  return deliver(db, data as unknown as RequestRow);
}

export async function retryPendingExperienceRequests(db: SupabaseClient, limit = 25) {
  // Pending = not delivered and not yet reported, created in the last 3 days (older ones stay visible in the Area Operatore).
  const since = new Date(Date.now() - 3 * 24 * 3600 * 1000).toISOString();
  const { data, error } = await db
    .from("experience_requests")
    .select(SELECT)
    .eq("mail_sent", false)
    .eq("mail_alerted", false)
    .gte("created_at", since)
    .order("created_at", { ascending: true })
    .limit(limit);
  if (error) throw new Error(`experience_requests read failed: ${error.code}`);
  const outcomes: Record<DeliveryOutcome, number> = { sent: 0, retry: 0, alerted: 0, "alert-failed": 0, skipped: 0 };
  for (const row of (data ?? []) as unknown as RequestRow[]) outcomes[await deliver(db, row)] += 1;
  return { checked: data?.length ?? 0, ...outcomes };
}
