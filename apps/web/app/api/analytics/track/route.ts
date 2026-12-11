import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { createUserServerClient } from "@/lib/supabase/user-server";
import { checkApiRateLimit } from "@/lib/api-rate-limit";
import { cleanAnalyticsProperties } from "@/lib/analytics-properties";
import { rejectCrossSiteOperatorMutation } from "@/lib/operator-request-origin";

const allowedEvents = new Set([
  "page_view", "experience_view", "operator_view", "territory_view", "itinerary_view",
  "map_open", "map_marker_click", "search", "filter_used", "favorite_added", "favorite_removed",
  "phone_click", "whatsapp_click", "website_click", "instagram_click", "directions_click",
  "booking_click", "share_click", "operator_application_started", "operator_application_submitted",
]);

// BIMARIS è ancora in fase di sviluppo. Il tracciamento resta predisposto ma non
// registra eventi finché non viene esplicitamente attivato al lancio pubblico.
const analyticsEnabled = process.env.BIMARIS_ANALYTICS_ENABLED === "true";

export async function POST(request: NextRequest) {
  // M12: same-origin only (the site's own pages), small bodies, per-visitor rate limit.
  const crossSite = rejectCrossSiteOperatorMutation(request);
  if (crossSite) return crossSite;
  if (Number(request.headers.get("content-length") ?? 0) > 8_000) return NextResponse.json({ ok: false, error: "too_large" }, { status: 413 });
  let body: any;
  try { body = await request.json(); } catch { return NextResponse.json({ ok: false }, { status: 400 }); }
  if (!body?.event || !allowedEvents.has(body.event)) return NextResponse.json({ ok: false, error: "invalid_event" }, { status: 400 });
  if (!analyticsEnabled) return NextResponse.json({ ok: true, persisted: false, analytics: "paused" });
  const limit = await checkApiRateLimit(request, "analytics");
  if (limit === "limited") return NextResponse.json({ ok: false, error: "rate_limited" }, { status: 429 });
  if (limit === "unavailable") return NextResponse.json({ ok: true, persisted: false });
  const supabase = createServiceClient();
  if (!supabase) return NextResponse.json({ ok: true, persisted: false });
  const userClient = await createUserServerClient();
  const auth = userClient ? await userClient.auth.getUser() : null;
  const userId = auth?.data.user?.id ?? null;
  const properties = cleanAnalyticsProperties(body.properties);
  const { error } = await supabase.from("analytics_events").insert({
    event_name: body.event,
    path: typeof body.path === "string" ? body.path.slice(0, 500) : null,
    session_id: typeof body.sessionId === "string" ? body.sessionId.slice(0, 100) : null,
    anonymous_id: typeof body.anonymousId === "string" ? body.anonymousId.slice(0, 100) : null,
    user_id: userId,
    properties,
    user_agent: request.headers.get("user-agent")?.slice(0, 500) ?? null,
  });
  if (error) return NextResponse.json({ ok: false, error: "write_failed" }, { status: 500 });
  return NextResponse.json({ ok: true, persisted: true });
}
