/**
 * MAI source administration: pure validation shared by admin routes and tests.
 * Adding a source of a supported technological family needs no code change:
 * the MAI worker reads public.mai_sources at every scheduled run.
 */
export const MAI_FAMILIES = ["auto", "ics", "jsonld", "rss", "html-structured", "html-ordinary", "the-events-calendar", "wp-event-manager", "pdf"] as const;
export const MAI_AUTHORIZATION = ["not_authorized", "authorized", "suspended", "blocked_external"] as const;
export type MaiFamily = (typeof MAI_FAMILIES)[number];
export type MaiAuthorization = (typeof MAI_AUTHORIZATION)[number];

export type MaiSourceInput = {
  source_id: string; name: string; url: string; category: string | null; territory: string | null;
  family: MaiFamily; frequency_hours: number; authorization_status: MaiAuthorization; enabled: boolean; notes: string | null;
};

const ID = /^[A-Za-z0-9/:._-]{3,80}$/;
const text = (v: FormDataEntryValue | null, max: number) => {
  if (typeof v !== "string") return null;
  const t = v.trim();
  return t ? (t.length <= max ? t : undefined) : null;
};

/** Only public HTTPS origins; no credentials, ports other than 443, or private hosts. */
export function validMaiUrl(value: string): string | null {
  let u: URL;
  try { u = new URL(value); } catch { return null; }
  if (u.protocol !== "https:" || u.username || u.password || (u.port && u.port !== "443") || u.hash) return null;
  const host = u.hostname.toLowerCase();
  if (!/^[a-z0-9.-]+\.[a-z]{2,}$/.test(host) || host === "localhost" || host.endsWith(".local") || host.endsWith(".internal") || host.endsWith(".invalid")) return null;
  if (u.href.length > 500) return null;
  return u.href;
}

export function newMaiSourceId(url: string): string {
  const host = new URL(url).hostname.toLowerCase().replace(/^www\./, "");
  return ("ADMIN:" + host).slice(0, 80);
}

export function parseMaiSourceForm(form: FormData, existingId?: string): { ok: true; value: MaiSourceInput } | { ok: false; error: string } {
  const name = text(form.get("name"), 200);
  const rawUrl = text(form.get("url"), 500);
  const url = rawUrl ? validMaiUrl(rawUrl) : null;
  if (!name || name.length < 2) return { ok: false, error: "name" };
  if (!url) return { ok: false, error: "url" };
  const family = String(form.get("family") ?? "auto") as MaiFamily;
  if (!MAI_FAMILIES.includes(family)) return { ok: false, error: "family" };
  const authorization = String(form.get("authorization_status") ?? "not_authorized") as MaiAuthorization;
  if (!MAI_AUTHORIZATION.includes(authorization)) return { ok: false, error: "authorization" };
  const frequency = Number(form.get("frequency_hours") ?? 24);
  if (!Number.isInteger(frequency) || frequency < 6 || frequency > 720) return { ok: false, error: "frequency" };
  const enabled = form.get("enabled") === "on" || form.get("enabled") === "true";
  if (enabled && authorization !== "authorized") return { ok: false, error: "enabled_requires_authorization" };
  const category = text(form.get("category"), 120), territory = text(form.get("territory"), 120), notes = text(form.get("notes"), 2000);
  if (category === undefined || territory === undefined || notes === undefined) return { ok: false, error: "length" };
  const source_id = existingId ?? newMaiSourceId(url);
  if (!ID.test(source_id)) return { ok: false, error: "id" };
  return { ok: true, value: { source_id, name, url, category, territory, family, frequency_hours: frequency, authorization_status: authorization, enabled, notes } };
}

export const maiFamilyLabel: Record<MaiFamily, string> = {
  auto: "Automatica (scelta dal motore)", ics: "Calendario iCal/ICS", jsonld: "JSON-LD / Schema.org Event", rss: "RSS / Atom",
  "html-structured": "HTML strutturato (schede)", "html-ordinary": "HTML ordinario", "the-events-calendar": "WordPress · The Events Calendar",
  "wp-event-manager": "WordPress · WP Event Manager", pdf: "Documento PDF",
};
export const maiAuthorizationLabel: Record<MaiAuthorization, string> = {
  not_authorized: "Non autorizzata", authorized: "Autorizzata", suspended: "Sospesa", blocked_external: "Bloccata da impedimento esterno",
};

export const maiQualificationLabel: Record<string, string> = {
  not_qualified: "Non ancora verificata", qualified_offline: "Verificata su copia locale", qualified_real: "Verificata con acquisizione reale", not_usable: "Non utilizzabile",
};
export const maiRunStatusLabel: Record<string, string> = { running: "in corso", completed: "completata", stopped: "interrotta" };
export const maiTriggerLabel: Record<string, string> = { scheduled: "pianificata", manual: "su richiesta", pilot: "pilota" };
export const maiRequestStatusLabel: Record<string, string> = { queued: "in attesa", taken: "in esecuzione", done: "eseguita", refused: "non eseguita" };
export const maiLastStatusLabel: Record<string, string> = { completed: "riuscita", completed_with_warnings: "riuscita con avvisi", failed: "fallita" };

/** One plain-language health line for the administrator. */
export function maiHealth(s: { enabled: boolean; authorization_status: string; last_run_at: string | null; last_status: string | null; frequency_hours: number }, now = Date.now()) {
  if (s.authorization_status === "blocked_external") return { tone: "danger" as const, text: "Bloccata da un impedimento esterno (es. accesso negato dal sito)." };
  if (!s.enabled) return { tone: "info" as const, text: s.authorization_status === "authorized" ? "Autorizzata ma non attiva: attivala per includerla nelle acquisizioni." : "Non attiva: per attivarla serve prima l'autorizzazione." };
  if (!s.last_run_at) return { tone: "warn" as const, text: "Attiva, ma non è ancora stata letta." };
  if (now - Date.parse(s.last_run_at) > s.frequency_hours * 2 * 3600_000) return { tone: "warn" as const, text: "In ritardo: l'ultima lettura è più vecchia del doppio della frequenza prevista." };
  if (s.last_status === "failed") return { tone: "danger" as const, text: "L'ultima lettura è fallita: guarda l'errore qui sotto." };
  if (s.last_status === "completed_with_warnings") return { tone: "warn" as const, text: "Funziona, ma alcuni appuntamenti sono stati scartati perché incompleti." };
  return { tone: "ok" as const, text: "Funziona regolarmente." };
}
