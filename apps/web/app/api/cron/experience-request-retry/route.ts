import { NextRequest, NextResponse } from "next/server";
import { retryPendingExperienceRequests } from "@/lib/experience-request-delivery";
import { createServiceClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Hourly (vercel.json): retries experience requests whose mail to the operator did not go out,
// and alerts the BIMARIS mailbox after 24 hours of failures.
export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const db = createServiceClient();
  if (!db) return NextResponse.json({ error: "service_unavailable" }, { status: 503 });
  try {
    return NextResponse.json({ ok: true, ...(await retryPendingExperienceRequests(db)) });
  } catch (error) {
    console.error("Experience request retry failed", error);
    return NextResponse.json({ error: "Retry failed" }, { status: 500 });
  }
}
