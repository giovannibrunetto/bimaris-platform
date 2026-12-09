/**
 * Appuntamenti inseriti a mano dall'amministratore (modulo singolo o file CSV).
 * Funzioni pure, condivise dalla route e dai test: validazione con messaggi in italiano,
 * lettura CSV (separatore «;» di Excel italiano oppure «,»), possibili doppioni.
 * Gli appuntamenti validi entrano come events(pending, non pubblicati): seguono la stessa
 * revisione «Da esaminare» degli appuntamenti MAI.
 */
import { romeLocalToIso } from "./rome-time.ts";
import { safeHttpUrl } from "./safe-url.ts";

export const MANUAL_EVENTS_MAX_ROWS = 300;

export type ManualEventRaw = Partial<Record<ManualField, string>>;
export type ManualField =
  | "titolo" | "data_inizio" | "ora_inizio" | "data_fine" | "ora_fine" | "luogo" | "comune"
  | "organizzatore" | "prezzo" | "link" | "descrizione";

export type ManualEventValue = {
  title: string; starts_at: string; ends_at: string | null; start_precision: "date" | "datetime";
  location: string | null; description: string | null; source_url: string | null;
  organizer: string | null; municipality: string | null; price_eur: number | null;
};

export type ManualRowResult =
  | { ok: true; value: ManualEventValue; warnings: string[] }
  | { ok: false; errors: string[]; warnings: string[] };

/** Column headers accepted in the CSV (Italian, case/accents/spaces ignored) → field. */
const HEADER_ALIASES: Record<string, ManualField> = {
  titolo: "titolo", title: "titolo", nome: "titolo", evento: "titolo", appuntamento: "titolo",
  data: "data_inizio", datainizio: "data_inizio", giorno: "data_inizio", date: "data_inizio", inizio: "data_inizio",
  ora: "ora_inizio", orainizio: "ora_inizio", orario: "ora_inizio", time: "ora_inizio",
  datafine: "data_fine", fine: "data_fine", oraFine: "ora_fine", orafine: "ora_fine",
  luogo: "luogo", location: "luogo", dove: "luogo", indirizzo: "luogo",
  comune: "comune", citta: "comune", localita: "comune",
  organizzatore: "organizzatore", organizer: "organizzatore", ente: "organizzatore",
  prezzo: "prezzo", costo: "prezzo", price: "prezzo", biglietto: "prezzo",
  link: "link", url: "link", fonte: "link", sito: "link", linkfonte: "link",
  descrizione: "descrizione", description: "descrizione", note: "descrizione", dettagli: "descrizione",
};

export const MANUAL_CSV_TEMPLATE =
  "titolo;data_inizio;ora_inizio;data_fine;ora_fine;luogo;comune;organizzatore;prezzo;link;descrizione\r\n" +
  "Concerto di Natale;20/12/2026;21:00;;;Teatro Vittorio Emanuele;Messina;Associazione Esempio;10;https://www.esempio.it/concerto;Breve descrizione redazionale\r\n" +
  "Mercatino artigiano;19/12/2026;;20/12/2026;;Piazza Duomo;Messina;;gratuito;;\r\n";

const fold = (v: string) => v.normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");
const clean = (v: unknown, max: number) => typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max + 1) : "";

/** «20/12/2026», «20-12-2026», «20.12.2026» or «2026-12-20» → «2026-12-20». */
export function parseItalianDate(value: string): string | null {
  const v = value.trim();
  let y: number, m: number, d: number;
  let match = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(v);
  if (match) { y = +match[1]; m = +match[2]; d = +match[3]; }
  else {
    match = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2}|\d{4})$/.exec(v);
    if (!match) return null;
    d = +match[1]; m = +match[2]; y = +match[3] < 100 ? 2000 + +match[3] : +match[3];
  }
  const date = new Date(Date.UTC(y, m - 1, d));
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d) return null;
  return `${String(y).padStart(4, "0")}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

/** «21:00», «21.00», «21», «9:30» → «21:00». */
export function parseItalianTime(value: string): string | null {
  const match = /^(\d{1,2})(?:[:.](\d{2}))?$/.exec(value.trim().replace(/^ore\s*/i, ""));
  if (!match) return null;
  const h = +match[1], mi = match[2] ? +match[2] : 0;
  if (h > 23 || mi > 59) return null;
  return `${String(h).padStart(2, "0")}:${String(mi).padStart(2, "0")}`;
}

/** «10», «10,50», «€ 10», «gratuito», «gratis», «ingresso libero» → number of euro. */
export function parseItalianPrice(value: string): number | null | undefined {
  const v = value.trim().toLowerCase();
  if (!v) return null;
  if (/^(gratis|gratuito|gratuita|ingresso libero|libero|0)$/.test(v)) return 0;
  const match = /^(?:€\s*)?(\d{1,5})(?:[,.](\d{1,2}))?\s*(?:€|euro)?$/.exec(v);
  if (!match) return undefined;
  return Number(`${match[1]}.${match[2] ?? "0"}`);
}

/** Validates one appointment. `today` is the Rome calendar day «YYYY-MM-DD». */
export function validateManualEvent(raw: ManualEventRaw, today: string): ManualRowResult {
  const errors: string[] = [], warnings: string[] = [];
  const title = clean(raw.titolo, 300);
  if (!title) errors.push("Manca il titolo.");
  else if (title.length > 300) errors.push("Il titolo è troppo lungo (massimo 300 caratteri).");

  const startDay = raw.data_inizio?.trim() ? parseItalianDate(raw.data_inizio) : null;
  if (!raw.data_inizio?.trim()) errors.push("Manca la data di inizio (es. 20/12/2026).");
  else if (!startDay) errors.push(`La data di inizio «${clean(raw.data_inizio, 20)}» non è valida: usa il formato GG/MM/AAAA.`);
  const startTime = raw.ora_inizio?.trim() ? parseItalianTime(raw.ora_inizio) : null;
  if (raw.ora_inizio?.trim() && !startTime) errors.push(`L'ora di inizio «${clean(raw.ora_inizio, 10)}» non è valida: usa il formato 21:00.`);
  const endDay = raw.data_fine?.trim() ? parseItalianDate(raw.data_fine) : null;
  if (raw.data_fine?.trim() && !endDay) errors.push(`La data di fine «${clean(raw.data_fine, 20)}» non è valida: usa il formato GG/MM/AAAA.`);
  const endTime = raw.ora_fine?.trim() ? parseItalianTime(raw.ora_fine) : null;
  if (raw.ora_fine?.trim() && !endTime) errors.push(`L'ora di fine «${clean(raw.ora_fine, 10)}» non è valida: usa il formato 23:30.`);

  const location = clean(raw.luogo, 300), municipality = clean(raw.comune, 120);
  if (location.length > 300) errors.push("Il luogo è troppo lungo (massimo 300 caratteri).");
  if (municipality.length > 120) errors.push("Il comune è troppo lungo (massimo 120 caratteri).");
  const organizer = clean(raw.organizzatore, 120);
  if (organizer.length > 120) errors.push("L'organizzatore è troppo lungo (massimo 120 caratteri).");
  const description = typeof raw.descrizione === "string" ? raw.descrizione.trim() : "";
  if (description.length > 4000) errors.push("La descrizione è troppo lunga (massimo 4000 caratteri).");
  const price = parseItalianPrice(raw.prezzo ?? "");
  if (price === undefined) errors.push(`Il prezzo «${clean(raw.prezzo, 20)}» non è valido: scrivi un numero (es. 10 o 7,50) oppure «gratuito».`);
  const linkRaw = clean(raw.link, 500);
  const link = linkRaw ? safeHttpUrl(linkRaw, { addScheme: true }) : null;
  if (linkRaw && !link) errors.push("Il link non è valido: scrivi un indirizzo web come https://www.esempio.it/evento.");

  let starts: string | null = null, ends: string | null = null;
  if (startDay && (!raw.ora_inizio?.trim() || startTime)) {
    starts = romeLocalToIso(`${startDay}T${startTime ?? "00:00"}`);
    if (startDay < today) errors.push("La data di inizio è già passata: inserisci solo appuntamenti futuri o di oggi.");
  }
  if (starts && (endDay || endTime) && (!raw.data_fine?.trim() || endDay) && (!raw.ora_fine?.trim() || endTime)) {
    const day = endDay ?? startDay!;
    ends = romeLocalToIso(`${day}T${endTime ?? (endDay ? "23:59" : "00:00")}`);
    if (ends && ends < starts) errors.push("La fine è precedente all'inizio: controlla date e orari.");
    if (endTime && !startTime) warnings.push("Hai indicato l'ora di fine ma non quella di inizio: l'evento sarà mostrato senza orario.");
  }
  if (!location && !municipality) warnings.push("Non hai indicato né il luogo né il comune: il pubblico non saprà dove si svolge.");

  if (errors.length || !starts) return { ok: false, errors: errors.length ? errors : ["Data di inizio non valida."], warnings };
  return {
    ok: true, warnings,
    value: {
      title, starts_at: starts, ends_at: ends, start_precision: startTime ? "datetime" : "date",
      location: [location, municipality && !location.toLowerCase().includes(municipality.toLowerCase()) ? municipality : ""].filter(Boolean).join(", ") || null,
      description: description || null, source_url: link, organizer: organizer || null,
      municipality: municipality || null, price_eur: price ?? null,
    },
  };
}

/** Minimal RFC 4180 reader: quoted fields, doubled quotes, CRLF; «;» or «,» detected from the header. */
export function parseCsv(text: string): string[][] {
  const src = text.replace(/^﻿/, "");
  const firstLine = src.split(/\r?\n/, 1)[0] ?? "";
  const sep = (firstLine.match(/;/g)?.length ?? 0) >= (firstLine.match(/,/g)?.length ?? 0) ? ";" : ",";
  const rows: string[][] = [];
  let row: string[] = [], field = "", quoted = false;
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (quoted) {
      if (c === '"' && src[i + 1] === '"') { field += '"'; i++; }
      else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"' && field === "") quoted = true;
    else if (c === sep) { row.push(field); field = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && src[i + 1] === "\n") i++;
      row.push(field); field = "";
      if (row.some(v => v.trim())) rows.push(row);
      row = [];
    } else field += c;
  }
  row.push(field);
  if (row.some(v => v.trim())) rows.push(row);
  return rows;
}

export type CsvReadResult =
  | { ok: true; rows: ManualEventRaw[]; ignoredColumns: string[] }
  | { ok: false; error: string };

export function readManualEventsCsv(text: string): CsvReadResult {
  if (!text.trim()) return { ok: false, error: "Il file è vuoto." };
  if (text.length > 1_000_000) return { ok: false, error: "Il file è troppo grande (massimo 1 MB): dividilo in più file." };
  const table = parseCsv(text);
  if (table.length < 2) return { ok: false, error: "Il file contiene solo l'intestazione: aggiungi almeno un appuntamento sotto la prima riga." };
  const header = table[0].map(h => HEADER_ALIASES[fold(h)] ?? null);
  if (!header.includes("titolo") || !header.includes("data_inizio")) {
    return { ok: false, error: "Nella prima riga servono almeno le colonne «titolo» e «data_inizio». Scarica il modello per vedere l'intestazione corretta." };
  }
  const ignoredColumns = table[0].filter((_, i) => !header[i]).map(h => h.trim()).filter(Boolean);
  const body = table.slice(1);
  if (body.length > MANUAL_EVENTS_MAX_ROWS) return { ok: false, error: `Il file contiene ${body.length} appuntamenti: il massimo per volta è ${MANUAL_EVENTS_MAX_ROWS}. Dividilo in più file.` };
  const rows = body.map(cells => {
    const raw: ManualEventRaw = {};
    header.forEach((field, i) => { if (field && cells[i] !== undefined && raw[field] === undefined) raw[field] = cells[i]; });
    return raw;
  });
  return { ok: true, rows, ignoredColumns };
}

/** Distinctive title words, aligned with public.mai_title_tokens (SQL). */
const GENERIC = new Set(["messina", "concerto", "spettacolo", "natale", "teatro", "evento", "eventi", "edizione", "tributo", "musica",
  "musicale", "stagione", "mostra", "festa", "festival", "processione", "2026", "2027", "2028", "dicembre", "gennaio", "febbraio",
  "giornata", "serata", "presso", "palacultura", "duomo", "cattedrale", "basilica", "candlelight", "immacolata", "natalizia",
  "natalizie", "natalizio", "concezione", "santa", "santo", "escursione", "escursioni", "villaggio", "vergine", "maria",
  "parrocchia", "chiesa"]);
export function titleTokens(title: string): Set<string> {
  return new Set(title.toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").split(/[^a-z0-9]+/)
    .filter(w => w.length >= 5 && !GENERIC.has(w)));
}

export function romeDay(iso: string): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Rome", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(iso));
}

export type ExistingEvent = { id: string; title: string; starts_at: string; verification_status: string; published: boolean; source_label: string | null };

/** Same Rome day and a distinctive word in common, or the very same title: a possible duplicate. */
export function possibleDuplicates(value: Pick<ManualEventValue, "title" | "starts_at">, existing: ExistingEvent[]): ExistingEvent[] {
  const day = romeDay(value.starts_at), tokens = titleTokens(value.title), plain = fold(value.title);
  return existing.filter(e => romeDay(e.starts_at) === day && (fold(e.title) === plain || [...titleTokens(e.title)].some(t => tokens.has(t))));
}

export function duplicateWarning(d: ExistingEvent): string {
  const state = d.published ? "già pubblicato" : d.verification_status === "pending" ? "già in attesa di revisione" : "già presente";
  return `Possibile doppione: «${d.title}» lo stesso giorno è ${state}${d.source_label ? ` (${d.source_label})` : ""}.`;
}
