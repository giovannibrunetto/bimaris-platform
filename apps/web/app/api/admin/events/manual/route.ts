import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { getVerifiedSuperAdmin } from "@/lib/admin-mfa-guard";
import { rejectCrossSiteAdminMutation } from "@/lib/admin-request-origin";
import { createServiceClient } from "@/lib/supabase/server";
import { romeToday } from "@/lib/rome-time";
import {
  MANUAL_EVENTS_MAX_ROWS, duplicateWarning, possibleDuplicates, readManualEventsCsv, validateManualEvent,
  type ExistingEvent, type ManualEventRaw, type ManualEventValue,
} from "@/lib/manual-events";

type Body = { mode?: unknown; rows?: unknown; csv?: unknown; skip?: unknown };
export type ManualRowReport = {
  index: number; title: string; ok: boolean; errors: string[]; warnings: string[]; duplicate: boolean;
  value?: ManualEventValue;
};

const json = (body: unknown, status = 200) => NextResponse.json(body, { status });
const FIELDS = ["titolo", "data_inizio", "ora_inizio", "data_fine", "ora_fine", "luogo", "comune", "organizzatore", "prezzo", "link", "descrizione"] as const;

function rowsFromBody(body: Body): { rows: ManualEventRaw[]; ignoredColumns: string[] } | { error: string } {
  if (typeof body.csv === "string") {
    const read = readManualEventsCsv(body.csv);
    return read.ok ? { rows: read.rows, ignoredColumns: read.ignoredColumns } : { error: read.error };
  }
  if (!Array.isArray(body.rows) || body.rows.length === 0) return { error: "Nessun appuntamento da controllare." };
  if (body.rows.length > MANUAL_EVENTS_MAX_ROWS) return { error: `Al massimo ${MANUAL_EVENTS_MAX_ROWS} appuntamenti per volta.` };
  const rows = body.rows.map(r => {
    const raw: ManualEventRaw = {};
    if (r && typeof r === "object") for (const f of FIELDS) { const v = (r as Record<string, unknown>)[f]; if (typeof v === "string") raw[f] = v; }
    return raw;
  });
  return { rows, ignoredColumns: [] };
}

/** Admin-only: check (mode «preview») or save (mode «save») appointments typed by hand or read from a CSV. */
export async function POST(request: NextRequest) {
  const crossSite = rejectCrossSiteAdminMutation(request);
  if (crossSite) return crossSite;
  const admin = await getVerifiedSuperAdmin();
  if (!admin) return json({ ok: false, error: "La sessione di amministrazione è scaduta: accedi di nuovo." }, 401);
  if (Number(request.headers.get("content-length") ?? 0) > 1_500_000) return json({ ok: false, error: "Il file è troppo grande (massimo 1 MB)." }, 413);
  let body: Body;
  try { body = await request.json() as Body; } catch { return json({ ok: false, error: "Richiesta non leggibile. Ricarica la pagina e riprova." }, 400); }
  const mode = body.mode === "save" ? "save" : "preview";
  const parsed = rowsFromBody(body);
  if ("error" in parsed) return json({ ok: false, error: parsed.error }, 400);
  const db = createServiceClient();
  if (!db) return json({ ok: false, error: "Database non raggiungibile in questo momento. Riprova tra poco." }, 503);

  const today = romeToday();
  const reports: ManualRowReport[] = parsed.rows.map((raw, index) => {
    const r = validateManualEvent(raw, today);
    return { index, title: (raw.titolo ?? "").trim().slice(0, 300) || `Riga ${index + 1}`, ok: r.ok,
      errors: r.ok ? [] : r.errors, warnings: [...r.warnings], duplicate: false, value: r.ok ? r.value : undefined };
  });

  // Possible duplicates against events already in BIMARIS (not rejected) and within the same batch.
  const valid = reports.filter(r => r.ok && r.value);
  if (valid.length) {
    const times = valid.map(r => Date.parse(r.value!.starts_at));
    const from = new Date(Math.min(...times) - 36 * 3600_000).toISOString();
    const to = new Date(Math.max(...times) + 36 * 3600_000).toISOString();
    const { data: existing, error } = await db.from("events").select("id,title,starts_at,verification_status,published,source_label")
      .neq("verification_status", "rejected").gte("starts_at", from).lte("starts_at", to).limit(2000);
    if (error) return json({ ok: false, error: "Impossibile controllare i doppioni in questo momento. Riprova tra poco." }, 503);
    const seen: ExistingEvent[] = [];
    for (const r of valid) {
      const dups = possibleDuplicates(r.value!, (existing ?? []) as ExistingEvent[]);
      const inBatch = possibleDuplicates(r.value!, seen);
      for (const d of dups.slice(0, 3)) r.warnings.push(duplicateWarning(d));
      for (const d of inBatch.slice(0, 1)) r.warnings.push(`Possibile doppione di un'altra riga di questo elenco: «${d.title}».`);
      r.duplicate = dups.length + inBatch.length > 0;
      seen.push({ id: `riga-${r.index + 1}`, title: r.value!.title, starts_at: r.value!.starts_at, verification_status: "pending", published: false, source_label: null });
    }
  }

  if (mode === "preview") {
    return json({ ok: true, mode, ignoredColumns: parsed.ignoredColumns, rows: reports,
      summary: { total: reports.length, valid: valid.length, invalid: reports.length - valid.length, duplicates: reports.filter(r => r.duplicate).length } });
  }

  const skip = new Set(Array.isArray(body.skip) ? body.skip.filter((n): n is number => Number.isInteger(n)) : []);
  const toInsert = valid.filter(r => !skip.has(r.index));
  if (!toInsert.length) return json({ ok: false, error: "Nessun appuntamento valido da salvare: correggi gli errori indicati oppure seleziona almeno un appuntamento." }, 400);
  const batch = randomUUID(), now = new Date().toISOString();
  const { data: created, error } = await db.from("events").insert(toInsert.map(r => ({
    title: r.value!.title, description: r.value!.description, starts_at: r.value!.starts_at, ends_at: r.value!.ends_at,
    location: r.value!.location, source_url: r.value!.source_url, published: false, verification_status: "pending",
    source_type: "admin", source_label: "Inserito dall'amministrazione",
    metadata: {
      manual: true, manual_batch: batch, start_precision: r.value!.start_precision, admin_created_by: admin.userId, admin_created_at: now,
      ...(r.value!.organizer ? { admin_organizer: r.value!.organizer, admin_organizer_at: now } : {}),
      ...(r.value!.price_eur !== null ? { price_eur: r.value!.price_eur } : {}),
      ...(r.value!.municipality ? { municipality: r.value!.municipality } : {}),
    },
  }))).select("id,title");
  if (error || !created) return json({ ok: false, error: "Salvataggio non riuscito: nessun appuntamento è stato inserito. Riprova; se succede ancora, scarica l'elenco e segnala il problema." }, 500);
  // Duplicate hints for the review queue (best effort: a failure here never undoes the insert).
  await db.rpc("mai_flag_duplicates").then(() => undefined, () => undefined);
  return json({ ok: true, mode, batch, created: created.length, skipped: reports.length - created.length,
    createdRows: created.map(c => ({ id: c.id as string, title: c.title as string })) });
}
