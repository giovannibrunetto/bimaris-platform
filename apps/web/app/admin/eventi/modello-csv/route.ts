import { NextResponse } from "next/server";
import { isAuthorizedAdmin } from "@/lib/admin-access";
import { MANUAL_CSV_TEMPLATE } from "@/lib/manual-events";

/** Modello CSV da aprire con Excel, Numbers o Fogli Google (separatore «;», codifica UTF-8 con BOM). */
export async function GET(request: Request) {
  if (!(await isAuthorizedAdmin())) return NextResponse.redirect(new URL("/admin/login", request.url), 303);
  return new NextResponse("﻿" + MANUAL_CSV_TEMPLATE, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="bimaris-modello-appuntamenti.csv"',
      "Cache-Control": "no-store",
    },
  });
}
