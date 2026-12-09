import { NextResponse } from "next/server";
import { createUserServerClient } from "@/lib/supabase/user-server";

/**
 * M10: which accounts may use the temporary Staging recovery page is server configuration
 * (BIMARIS_ADMIN_RECOVERY_EMAILS, comma separated), never an address written in the client bundle.
 */
export async function GET() {
  const allowedList = (process.env.BIMARIS_ADMIN_RECOVERY_EMAILS ?? "").split(",").map(v => v.trim().toLowerCase()).filter(Boolean);
  const client = await createUserServerClient();
  if (!client || !allowedList.length) return NextResponse.json({ allowed: false }, { headers: { "Cache-Control": "no-store" } });
  const { data, error } = await client.auth.getUser();
  const email = data.user?.email?.toLowerCase();
  return NextResponse.json({ allowed: !error && !!email && allowedList.includes(email) }, { headers: { "Cache-Control": "no-store" } });
}
