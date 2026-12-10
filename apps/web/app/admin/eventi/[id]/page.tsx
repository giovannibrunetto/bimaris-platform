import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { isAuthorizedAdmin } from "@/lib/admin-access";
import { createServiceClient } from "@/lib/supabase/server";
import "../admin-events.css";
import { eventIsDateOnly, formatEventSpan, formatRomeWhen } from "@/lib/rome-time";
import { safeHttpUrl } from "@/lib/safe-url";

// Server component: "now" is read once per request, outside render-time expressions.
function isPastEvent(ref: string | null | undefined) {
  return Boolean(ref) && new Date(ref as string).getTime() < Date.now();
}

export const dynamic = "force-dynamic";
export const revalidate = 0;
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

type EventRow = {
  id: string; title: string; description: string | null;
  starts_at: string; ends_at: string | null; location: string | null;
  published: boolean; verification_status: string;
  source_type: string | null; source_label: string | null;
  source_url: string | null; import_batch_id: string | null;
  metadata: { admin_organizer?: string; price_eur?: unknown; start_precision?: string; mai_source_id?: string; mai_revision?: number; mai_update_flag?: boolean; mai_disappeared?: boolean; mai_pending_update?: { title?: string; starts_at?: string; ends_at?: string | null; location?: string | null; source_url?: string; start_precision?: string } | null; mai_possible_duplicates?: { id: string; source?: string; title?: string; url?: string; published?: boolean }[]; admin_edited?: boolean; mai?: { organizer?: string | null; missing_fields?: string[]; explicit_fields?: string[]; lifecycle?: string | null; start_precision?: string } | null } | null;
  operators: { name: string } | { name: string }[] | null;
  territories: { name: string } | { name: string }[] | null;
};
function relationName(value: { name: string } | { name: string }[] | null) {
  return (Array.isArray(value) ? value[0] : value)?.name ?? "Non indicato";
}
function operatorLabel(event: { operators: { name: string } | { name: string }[] | null; metadata: { admin_organizer?: string; mai?: { organizer?: string | null } | null } | null }) {
  const linked = relationName(event.operators);
  if (linked !== "Non indicato") return linked;
  if (event.metadata?.admin_organizer) return `${event.metadata.admin_organizer} (inserito dall'amministratore)`;
  if (event.metadata?.mai?.organizer) return `${event.metadata.mai.organizer} (organizzatore dichiarato dalla fonte)`;
  return "Non indicato";
}

function priceLabel(metadata: EventRow["metadata"]) {
  const price = metadata?.price_eur;
  if (typeof price !== "number" || !Number.isFinite(price) || price < 0) return "Non indicato";
  return price === 0 ? "Gratuito" : new Intl.NumberFormat("it-IT", { style: "currency", currency: "EUR" }).format(price);
}
function dateLabel(value: string | null, dateOnly = false) {
  if (!value) return "Non indicata";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Da verificare" : formatRomeWhen(date, dateOnly ? { dateStyle: "full" } : { dateStyle: "full", timeStyle: "short" });
}
function romeParts(value: string | null) {
  if (!value) return { day: "", time: "" };
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return { day: "", time: "" };
  const p = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Rome", hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).formatToParts(d);
  const g = (t: string) => p.find(x => x.type === t)?.value ?? "";
  return { day: `${g("year")}-${g("month")}-${g("day")}`, time: `${g("hour")}:${g("minute")}` };
}
const sourceLink = (value: string | null) => safeHttpUrl(value);
const sourceTypes: Record<string, string> = {
  whatsapp: "WhatsApp", website: "Sito web", web: "Sito web",
  manual: "Inserito a mano", admin: "Inserito dall'amministrazione", api: "API", instagram: "Instagram", mai: "MAI · acquisizione automatica",
};

const FIELD_HELP: Record<string, string> = {
  titolo: "Il titolo è obbligatorio (massimo 300 caratteri).",
  data: "Controlla la data di inizio: è obbligatoria; l'ora è facoltativa.",
  fine: "Controlla la fine: deve essere successiva all'inizio.",
  luogo: "Luogo o organizzatore troppo lunghi.",
  descrizione: "La descrizione è troppo lunga (massimo 4000 caratteri).",
  link: "Il link non è valido: scrivi un indirizzo web come https://www.esempio.it/evento.",
  prezzo: "Il prezzo non è valido: scrivi un numero (es. 10 o 7,50) oppure «gratuito».",
};
const NOTICES: Record<string, string> = {
  edited: "Correzioni salvate. Lo stato di pubblicazione non è cambiato.",
  stale: "L'evento è stato modificato nel frattempo o non è più modificabile: la scheda mostra lo stato aggiornato.",
  error: "Salvataggio non riuscito. Riprova tra poco.",
  past_confirm_required: "Questo evento è già passato: spunta la conferma sotto il pulsante se vuoi pubblicarlo comunque.",
  update_applied: "Modifica della fonte applicata: titolo, date e luogo sono stati aggiornati.",
  update_dismissed: "Modifica della fonte ignorata: restano i dati che avevi controllato.",
};

function EditForm({ event, isPublished }: { event: EventRow; isPublished: boolean }) {
  const start = romeParts(event.starts_at), end = romeParts(event.ends_at);
  const dateOnly = eventIsDateOnly(event.starts_at, event.metadata);
  const endDiffDay = event.ends_at && end.day !== start.day;
  return <details id="modifica" className="admin-events__detail-description" open={!isPublished}>
    <summary style={{ cursor: "pointer", fontWeight: 800, minHeight: 44, display: "flex", alignItems: "center" }}>{isPublished ? "Correggi l'evento pubblicato (modifiche visibili subito)" : "Correggi i dati prima di decidere"}</summary>
    <form method="post" action={`/api/admin/events/${event.id}/edit`} className="admin-form" aria-label="Correggi i dati dell'evento">
      <label className="admin-form__wide">Titolo <span className="admin-form__required">*</span><input name="title" defaultValue={event.title} required maxLength={300}/></label>
      <label>Data di inizio <span className="admin-form__required">*</span><input name="start_date" type="date" defaultValue={start.day} required/></label>
      <label>Ora di inizio <small>lascia vuoto se l&apos;evento ha solo la data</small><input name="start_time" type="time" defaultValue={dateOnly ? "" : start.time}/></label>
      <label>Ultimo giorno <small>solo per eventi di più giorni</small><input name="end_date" type="date" defaultValue={endDiffDay ? end.day : ""}/></label>
      <label>Ora di fine <small>facoltativa</small><input name="end_time" type="time" defaultValue={event.ends_at && !endDiffDay && end.time !== "00:00" ? end.time : ""}/></label>
      <label>Luogo<input name="location" defaultValue={event.location ?? ""} maxLength={300}/></label>
      <label>Organizzatore <small>inserito da te, non dal MAI</small><input name="organizer" defaultValue={event.metadata?.admin_organizer ?? ""} maxLength={120}/></label>
      <label>Prezzo <small>numero in euro oppure «gratuito»</small><input name="price" defaultValue={typeof event.metadata?.price_eur === "number" ? (event.metadata.price_eur === 0 ? "gratuito" : String(event.metadata.price_eur).replace(".", ",")) : ""} maxLength={20}/></label>
      {event.source_type !== "mai" && <label>Link della fonte ufficiale<input name="source_url" defaultValue={event.source_url ?? ""} maxLength={500} inputMode="url"/></label>}
      <label className="admin-form__wide">Descrizione redazionale BIMARIS <small>con parole tue: non copiare testi protetti della fonte</small><textarea name="description" defaultValue={event.description ?? ""} maxLength={4000}/></label>
      <div className="admin-form__wide"><button type="submit" className="admin-secondary">Salva correzioni</button></div>
    </form>
  </details>;
}

export default async function AdminEventReview({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ status?: string; campo?: string }> }) {
  if (!(await isAuthorizedAdmin())) redirect("/admin/login");
  const { id } = await params;
  const { status, campo } = await searchParams;
  if (!uuid.test(id)) notFound();
  const db = createServiceClient();
  if (!db) throw new Error("Supabase non configurato");

  const { data, error } = await db.from("events")
    .select("id,title,description,starts_at,ends_at,location,published,verification_status,source_type,source_label,source_url,import_batch_id,metadata,operators(name),territories(name)")
    .eq("id", id).maybeSingle();
  if (error) throw new Error("Impossibile caricare la scheda dell'evento");
  if (!data) notFound();
  const event = data as EventRow;
  // Visitor reports from the public event page («Segnala un errore»).
  const { data: reports } = await db.from("contact_messages").select("id,message,email,created_at")
    .eq("subject", `Segnalazione evento [${id}]`).order("created_at", { ascending: false }).limit(20);
  const source = sourceLink(event.source_url);
  const place = event.location?.trim();
  const territory = relationName(event.territories);
  const locality = place && territory !== "Non indicato" && !place.toLocaleLowerCase("it-IT").includes(territory.toLocaleLowerCase("it-IT"))
    ? `${place} · ${territory}` : place || territory;
  const pending = event.verification_status === "pending" && event.published === false;
  const approved = event.verification_status === "verified" && event.published === false;
  const isMai = event.source_type === "mai";
  const editablePublished = (isMai || event.source_type === "admin") && event.published && event.verification_status === "verified";
  const dateOnly = eventIsDateOnly(event.starts_at, event.metadata);
  const past = isPastEvent(event.ends_at ?? event.starts_at);
  const dups = event.metadata?.mai_possible_duplicates ?? [];
  const pendingUpdate = event.metadata?.mai_update_flag ? event.metadata?.mai_pending_update ?? null : null;
  const notice = status === "invalid" ? (campo && FIELD_HELP[campo]) || "Dati non validi: controlla i campi." : status ? NOTICES[status] : null;
  const stateLabel = pending ? "In attesa di una tua decisione" : approved ? "Approvato · non ancora pubblicato" : event.published ? "Pubblicato · visibile al pubblico" : event.verification_status === "rejected" ? "Scartato" : "Stato: " + event.verification_status;

  return <div className="admin-events">
    <header className="admin-events__hero">
      <div className="admin-events__container">
        <span className="admin-events__eyebrow">Amministrazione · Scheda appuntamento</span>
        <h1>{event.title}</h1>
        <p>{formatEventSpan(event.starts_at, event.ends_at, event.metadata)}{place ? ` · ${place}` : ""}</p>
        <nav className="admin-events__links" aria-label="Torna alla coda eventi">
          <Link href="/admin/eventi#pending-events">← Appuntamenti da esaminare</Link>
          <Link href="/admin/eventi/nuovo">+ Inserisci appuntamenti</Link>
        </nav>
      </div>
    </header>
    <section className="admin-events__body">
      <div className="admin-events__container admin-events__container--detail">
        {notice && <p role={status === "edited" || status?.startsWith("update_") ? "status" : "alert"} className={`admin-alert ${status === "edited" || status?.startsWith("update_") ? "admin-alert--ok" : "admin-alert--error"}`}>{notice}</p>}
        {(reports ?? []).length > 0 && <section role="status" className="admin-alert admin-alert--warn" aria-labelledby="visitor-reports-heading">
          <strong id="visitor-reports-heading">Segnalazioni dei visitatori ({reports!.length})</strong>
          <ul>{reports!.map(report => <li key={report.id}>{formatRomeWhen(report.created_at, { dateStyle: "short", timeStyle: "short" })} · <span style={{ whiteSpace: "pre-line" }}>{report.message}</span>{report.email ? ` · risposta a ${report.email}` : ""}</li>)}</ul>
        </section>}
        <article className="admin-events__card admin-events__detail">
          <span className="admin-events__eyebrow">{stateLabel}</span>
          {(dups.length > 0 || event.metadata?.mai_disappeared || pendingUpdate) && <div className="admin-flags" style={{ marginTop: 10 }}>
            {dups.length > 0 && <span className="admin-flag">Possibile doppione</span>}
            {event.metadata?.mai_disappeared && <span className="admin-flag admin-flag--danger">Non più presente nella fonte</span>}
            {pendingUpdate && <span className="admin-flag admin-flag--info">Modificato dalla fonte</span>}
          </div>}
          {dups.length > 0 && <div role="status" className="admin-alert admin-alert--warn" style={{ marginTop: 12 }}>
            <strong>Possibile doppione.</strong> Lo stesso giorno c&apos;è un appuntamento con parole simili nel titolo. Aprilo e confronta: se è lo stesso, scarta questo. Nulla viene unito in automatico; sul sito pubblico, se entrambi sono pubblicati, i visitatori vedono una sola copia (quella con l&apos;orario).
            <ul>{dups.map((d) => <li key={d.id}><a href={`/admin/eventi/${encodeURIComponent(d.id)}`}>{d.title ?? d.id}</a>{d.published ? " (già pubblicato)" : ""}{d.source ? ` · ${d.source.split(":").pop()}` : ""}</li>)}</ul>
          </div>}
          {event.metadata?.mai_disappeared && <p role="status" className="admin-alert admin-alert--warn" style={{ marginTop: 12 }}>L&apos;ultima lettura completa della fonte non contiene più questo appuntamento. Potrebbe essere stato annullato: verifica sulla fonte prima di pubblicarlo o, se è pubblicato, valuta di ritirarlo.</p>}
          <dl className="admin-events__facts">
            <div><dt>Inizio</dt><dd>{dateLabel(event.starts_at, dateOnly)}{dateOnly ? " (orario non indicato)" : ""}</dd></div>
            <div><dt>Fine</dt><dd>{dateLabel(event.ends_at, dateOnly)}</dd></div>
            <div><dt>Località</dt><dd>{locality}</dd></div>
            <div><dt>Prezzo</dt><dd>{priceLabel(event.metadata)}</dd></div>
            <div><dt>Organizzatore</dt><dd>{operatorLabel(event)}</dd></div>
            <div><dt>Origine</dt><dd>{event.source_type ? sourceTypes[event.source_type.toLowerCase()] ?? event.source_type : "Non indicata"}{event.source_label?.trim() && event.source_type !== "admin" ? ` · ${event.source_label.trim()}` : ""}</dd></div>
            <div><dt>Fonte originale</dt><dd>{source ? <a href={source} target="_blank" rel="noopener noreferrer">Apri la fonte ↗</a> : "Non disponibile"}</dd></div>
            <div><dt>Codice evento</dt><dd className="admin-events__identifier">{event.id}</dd></div>
          </dl>
          <section className="admin-events__detail-description" aria-labelledby="event-description-heading">
            <h3 id="event-description-heading">Descrizione</h3>
            <p>{event.description?.trim() || "Nessuna descrizione: puoi aggiungerne una con parole tue nel modulo di correzione."}</p>
          </section>
          {event.import_batch_id && <p className="admin-events__audit">Lotto di acquisizione: <code>{event.import_batch_id}</code></p>}
          {isMai && <section className="admin-events__detail-description" aria-labelledby="mai-provenance">
            <h3 id="mai-provenance">Provenienza MAI</h3>
            <p>Fonte: {event.metadata?.mai_source_id ? <Link href={`/admin/fonti-mai/${encodeURIComponent(event.metadata.mai_source_id)}`}>{event.metadata.mai_source_id}</Link> : "—"} · versione {event.metadata?.mai_revision ?? 1}{event.metadata?.admin_edited ? " · corretto dall'amministrazione" : ""}</p>
            <p>Dati presenti nel documento originale: {(event.metadata?.mai?.explicit_fields ?? []).join(", ") || "—"}. Dati mancanti (non dedotti): {(event.metadata?.mai?.missing_fields ?? []).join(", ") || "nessuno"}.</p>
          </section>}
          {pendingUpdate && <section className="admin-events__detail-description" aria-labelledby="mai-update">
            <h3 id="mai-update">La fonte ha cambiato questo appuntamento</h3>
            <p>Dopo la tua revisione la fonte ha pubblicato dati diversi. Confronta e decidi:</p>
            <dl className="admin-events__facts">
              <div><dt>Titolo ora</dt><dd>{event.title}</dd></div>
              <div><dt>Titolo nella fonte</dt><dd>{pendingUpdate.title ?? "—"}</dd></div>
              <div><dt>Data ora</dt><dd>{formatEventSpan(event.starts_at, event.ends_at, event.metadata)}</dd></div>
              <div><dt>Data nella fonte</dt><dd>{pendingUpdate.starts_at ? formatEventSpan(pendingUpdate.starts_at, pendingUpdate.ends_at, { start_precision: pendingUpdate.start_precision }) : "—"}</dd></div>
              <div><dt>Luogo ora</dt><dd>{event.location ?? "—"}</dd></div>
              <div><dt>Luogo nella fonte</dt><dd>{pendingUpdate.location ?? "—"}</dd></div>
            </dl>
            <div className="admin-events__actions">
              <form method="post" action={`/api/admin/events/${event.id}/status`}><input type="hidden" name="action" value="mai_update_apply"/><button className="admin-events__approve" type="submit">Applica la modifica della fonte</button></form>
              <form method="post" action={`/api/admin/events/${event.id}/status`}><input type="hidden" name="action" value="mai_update_dismiss"/><button className="admin-secondary" type="submit">Ignora, tieni i dati attuali</button></form>
            </div>
          </section>}
        </article>
        <section id="admin-event-decision" className="admin-events__decision" style={{ scrollMarginTop: 190 }} aria-label="Decisione amministratore">
          <h2>{pending ? "La tua decisione" : approved ? "Pubblicazione" : event.published ? "Evento pubblicato" : "Nessuna azione disponibile"}</h2>
          {pending ? <>
            <p>«Approva e pubblica» rende l&apos;appuntamento <strong>subito visibile</strong> nella pagina Eventi. «Scarta evento» lo toglie dalla coda senza pubblicarlo. Se qualcosa non va, correggilo prima con il modulo qui sotto.</p>
            <div className="admin-events__actions">
              <form method="post" action={`/api/admin/events/${event.id}/status`}>
                {past && <div role="alert" className="admin-alert admin-alert--warn">
                  <strong>La data di questo evento è già passata.</strong> Pubblicarlo lo mostrerebbe come appuntamento concluso.
                  <label className="admin-form__check" style={{ marginTop: 6 }}><input type="checkbox" name="confirm_past" value="yes" required/> Confermo di volerlo pubblicare comunque</label>
                </div>}
                <input type="hidden" name="action" value="approve_publish"/>
                <button className="admin-events__approve" type="submit">Approva e pubblica</button>
              </form>
              <form method="post" action={`/api/admin/events/${event.id}/status`}>
                <input type="hidden" name="action" value="reject"/>
                <button className="admin-events__reject" type="submit">Scarta evento</button>
              </form>
            </div>
            <EditForm event={event} isPublished={false}/>
          </> : editablePublished ? <>
            <p>Questo appuntamento è <strong>visibile al pubblico</strong>. Puoi correggerlo{isMai ? ", ritirarlo (torna in revisione) oppure annullarlo (resta registrato come scartato)" : ""}.</p>
            {isMai && <div className="admin-events__actions">
              <form method="post" action={`/api/admin/events/${event.id}/status`}><input type="hidden" name="action" value="withdraw"/><button className="admin-events__reject" type="submit">Ritira dalla pubblicazione</button></form>
              <form method="post" action={`/api/admin/events/${event.id}/status`}><input type="hidden" name="action" value="cancel"/><button className="admin-events__reject" type="submit">Annulla appuntamento</button></form>
            </div>}
            <EditForm event={event} isPublished/>
          </> : approved ? <>
            <p>L&apos;evento è stato approvato con il vecchio flusso in due passaggi, ma non è ancora visibile al pubblico.</p>
            <div className="admin-events__actions">
              <form method="post" action={`/api/admin/events/${event.id}/status`}>
                <input type="hidden" name="action" value="publish"/>
                <button className="admin-events__approve" type="submit">Pubblica evento</button>
              </form>
            </div>
          </> : <p>{event.verification_status === "rejected" ? "Questo evento è stato scartato e non è visibile al pubblico." : "Lo stato attuale non consente altre decisioni da questa schermata."}</p>}
        </section>
      </div>
    </section>
  </div>;
}
