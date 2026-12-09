import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { isAuthorizedAdmin } from "@/lib/admin-access";
import { createServiceClient } from "@/lib/supabase/server";
import "../admin-events.css";
import { formatRomeWhen } from "@/lib/rome-time";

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
  metadata: { admin_organizer?: string; price_eur?: unknown; mai_source_id?: string; mai_revision?: number; mai_update_flag?: boolean; mai_possible_duplicates?: { id: string; source?: string; title?: string; url?: string }[]; admin_edited?: boolean; mai?: { organizer?: string | null; missing_fields?: string[]; explicit_fields?: string[]; lifecycle?: string | null } } | null;
  operators: { name: string } | { name: string }[] | null;
  territories: { name: string } | { name: string }[] | null;
};
function relationName(value: { name: string } | { name: string }[] | null) {
  return (Array.isArray(value) ? value[0] : value)?.name ?? "Non indicato";
}
function operatorLabel(event: { operators: { name: string } | { name: string }[] | null; metadata: { admin_organizer?: string; mai?: { organizer?: string | null } } | null }) {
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
function dateLabel(value: string | null) {
  if (!value) return "Non indicata";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Da verificare" : formatRomeWhen(date, { dateStyle: "full", timeStyle: "short" });
}
function localInput(value: string | null) {
  if (!value) return "";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  const p = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Rome", hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).formatToParts(d);
  const g = (t: string) => p.find(x => x.type === t)?.value ?? "";
  return `${g("year")}-${g("month")}-${g("day")}T${g("hour")}:${g("minute")}`;
}
function sourceLink(value: string | null) {
  if (!value) return null;
  try {
    const parsed = new URL(value);
    return parsed.protocol === "https:" || parsed.protocol === "http:" ? parsed.href : null;
  } catch { return null; }
}
const sourceTypes: Record<string, string> = {
  whatsapp: "WhatsApp", website: "Sito web", web: "Sito web",
  manual: "Manuale", api: "API", instagram: "Instagram", mai: "MAI · acquisizione automatica",
};

export default async function AdminEventReview({ params }: { params: Promise<{ id: string }> }) {
  if (!(await isAuthorizedAdmin())) redirect("/admin/login");
  const { id } = await params;
  if (!uuid.test(id)) notFound();
  const db = createServiceClient();
  if (!db) throw new Error("Supabase non configurato");

  const { data, error } = await db.from("events")
    .select("id,title,description,starts_at,ends_at,location,published,verification_status,source_type,source_label,source_url,import_batch_id,metadata,operators(name),territories(name)")
    .eq("id", id).maybeSingle();
  if (error) throw new Error("Impossibile caricare la scheda dell'evento");
  if (!data) notFound();
  const event = data as EventRow;
  const source = sourceLink(event.source_url);
  const place = event.location?.trim();
  const territory = relationName(event.territories);
  const locality = place && territory !== "Non indicato" && !place.toLocaleLowerCase("it-IT").includes(territory.toLocaleLowerCase("it-IT"))
    ? `${place} · ${territory}` : place || territory;
  const pending = event.verification_status === "pending" && event.published === false;
  const approved = event.verification_status === "verified" && event.published === false;

  return <div className="admin-events">
    <header className="admin-events__hero">
      <div className="admin-events__container">
        <span className="admin-events__eyebrow">Area privata · Amministrazione · Scheda evento</span>
        <h1>Esamina evento</h1>
        <p>Verifica i dati di questa singola occorrenza prima di decidere. La revisione di un evento non sostituisce quella delle esperienze.</p>
        <nav className="admin-events__links" aria-label="Torna alla coda eventi">
          <Link href="/admin/eventi#pending-events">← Eventi da verificare</Link>
          <Link href="/admin">Centro operativo</Link>
        </nav>
      </div>
    </header>
    <section className="admin-events__body">
      <div className="admin-events__container admin-events__container--detail">
        <article className="admin-events__card admin-events__detail">
          <p data-testid="mai-build" style={{margin:"0 0 8px",fontSize:12,color:"#7a6a4f"}}>Versione MAI · commit {(process.env.VERCEL_GIT_COMMIT_SHA ?? "locale").slice(0,7)} · {event.source_type === "mai" ? "evento MAI: pulsante «Approva e pubblica»" : "evento non MAI: pulsante «Approva evento»"}</p>
          <span className="admin-events__eyebrow">{pending ? "In attesa di verifica" : approved ? "Approvato · da pubblicare" : event.published ? "Pubblicato" : "Stato: " + event.verification_status}</span>
          <h2>{event.title}</h2>
          <p className="admin-events__detail-hint">La data e l'identificativo distinguono questa occorrenza da altri eventi con lo stesso titolo.</p>
          <dl className="admin-events__facts">
            <div><dt>Inizio</dt><dd>{dateLabel(event.starts_at)}</dd></div>
            <div><dt>Fine</dt><dd>{dateLabel(event.ends_at)}</dd></div>
            <div><dt>Località</dt><dd>{locality}</dd></div>
            <div><dt>Prezzo</dt><dd>{priceLabel(event.metadata)}</dd></div>
            <div><dt>Operatore</dt><dd>{operatorLabel(event)}</dd></div>
            <div><dt>Canale di acquisizione</dt><dd>{event.source_type ? sourceTypes[event.source_type.toLowerCase()] ?? event.source_type : "Non indicato"}</dd></div>
            <div><dt>Fonte dichiarata</dt><dd>{event.source_label?.trim() || "Non indicata"}</dd></div>
            <div><dt>URL fonte</dt><dd>{source ? <a href={source} target="_blank" rel="noopener noreferrer">Apri fonte esterna ↗</a> : "Non disponibile"}</dd></div>
            <div><dt>Identificativo evento</dt><dd className="admin-events__identifier">{event.id}</dd></div>
          </dl>
          <section className="admin-events__detail-description" aria-labelledby="event-description-heading">
            <h3 id="event-description-heading">Informazioni dell'evento</h3>
            <p>{event.description?.trim() || "Nessuna descrizione disponibile: controlla gli altri dati e la fonte prima di decidere."}</p>
          </section>
          {event.import_batch_id && <p className="admin-events__audit">Lotto di acquisizione: <code>{event.import_batch_id}</code></p>}
          {event.source_type === "mai" && <section className="admin-events__detail-description" aria-labelledby="mai-provenance">
            <h3 id="mai-provenance">Provenienza MAI</h3>
            <p>Fonte: {event.metadata?.mai_source_id ? <Link href={`/admin/fonti-mai/${encodeURIComponent(event.metadata.mai_source_id)}`}>{event.metadata.mai_source_id}</Link> : "—"} · revisione {event.metadata?.mai_revision ?? 1}{event.metadata?.admin_edited ? " · corretto dall'amministrazione" : ""}</p>
            <p>Dati presenti nel documento originale: {(event.metadata?.mai?.explicit_fields ?? []).join(", ") || "—"}. Dati mancanti (non dedotti): {(event.metadata?.mai?.missing_fields ?? []).join(", ") || "nessuno"}.</p>
            {(event.metadata?.mai_possible_duplicates?.length ?? 0) > 0 && <div role="status" className="admin-events__notice">
              <p>Possibile duplicato: lo stesso appuntamento sembra presente anche in un&apos;altra fonte. Verifica prima di approvare; nessun evento viene unito o nascosto in automatico.</p>
              <ul>{event.metadata!.mai_possible_duplicates!.map((d) => <li key={d.id}><a href={`/admin/eventi/${encodeURIComponent(d.id)}`}>{d.title ?? d.id}</a>{d.source ? ` (${d.source.split(":").pop()})` : ""}</li>)}</ul>
            </div>}
            {event.metadata?.mai_update_flag && <p role="status" className="admin-events__notice">La fonte ha pubblicato una modifica dopo la tua revisione: confronta con la fonte originale prima di intervenire.</p>}
          </section>}
        </article>
        <section id="admin-event-decision" className="admin-events__decision" style={{ scrollMarginTop: 190 }} aria-label="Decisione amministratore">
          <h2>{pending ? "Decisione sulla verifica" : approved ? "Pubblicazione" : event.source_type === "mai" && event.published ? "Evento pubblicato" : "Nessuna azione disponibile"}</h2>
          {pending ? <>
            <p>{event.source_type === "mai" ? <>«Approva e pubblica» valida l'evento e lo rende <strong>subito visibile al pubblico</strong> in un'unica operazione. «Salva correzioni» non pubblica.</> : <>L'approvazione valida questo evento, ma <strong>non lo pubblica</strong>.</>} Lo scarto esclude questa occorrenza dalla coda; nessuna delle due azioni modifica le esperienze dell'operatore.</p>
            <form method="post" action={`/api/admin/events/${event.id}/edit`} className="admin-events__facts" aria-label="Correggi i dati prima della decisione">
              <label>Titolo<input name="title" defaultValue={event.title} required maxLength={300}/></label>
              <label>Inizio (ora di Roma)<input name="starts_at" type="datetime-local" defaultValue={localInput(event.starts_at)} required/></label>
              <label>Fine (facoltativa)<input name="ends_at" type="datetime-local" defaultValue={localInput(event.ends_at)}/></label>
              <label>Luogo<input name="location" defaultValue={event.location ?? ""} maxLength={300}/></label>
              <label>Organizzatore / operatore (inserito da te, non dal MAI)<input name="organizer" defaultValue={event.metadata?.admin_organizer ?? ""} maxLength={120}/></label>
              <label>Descrizione redazionale BIMARIS<textarea name="description" defaultValue={event.description ?? ""} maxLength={4000}/></label>
              <button type="submit">Salva correzioni</button>
            </form>
            <div className="admin-events__actions">
              <form method="post" action={`/api/admin/events/${event.id}/status`}>
                {event.source_type === "mai" && isPastEvent(event.ends_at ?? event.starts_at) && <div role="alert" className="admin-events__notice" style={{ border: "2px solid #b45309", background: "#fff4e0", padding: "10px 12px", margin: "0 0 10px", borderRadius: 8 }}>
                  <strong>Attenzione: la data di questo evento è già passata.</strong> Pubblicarlo lo renderebbe visibile al pubblico come appuntamento concluso.
                  <label style={{ display: "block", marginTop: 6 }}><input type="checkbox" name="confirm_past" value="yes" required/> Confermo di voler pubblicare comunque questo evento passato</label>
                </div>}
                <input type="hidden" name="action" value={event.source_type === "mai" ? "approve_publish" : "approve"}/>
                <button className="admin-events__approve" type="submit">{event.source_type === "mai" ? "Approva e pubblica" : "Approva evento"}</button>
              </form>
              <form method="post" action={`/api/admin/events/${event.id}/status`}>
                <input type="hidden" name="action" value="reject"/>
                <button className="admin-events__reject" type="submit">Scarta evento</button>
              </form>
            </div>
          </> : event.source_type === "mai" && event.published && event.verification_status === "verified" ? <>
            <p>Questo appuntamento è <strong>pubblicato</strong>. Puoi correggerlo (le modifiche sono visibili subito), ritirarlo riportandolo in revisione, oppure annullarlo.</p>
            <form method="post" action={`/api/admin/events/${event.id}/edit`} className="admin-events__facts" aria-label="Correggi un evento pubblicato">
              <label>Titolo<input name="title" defaultValue={event.title} required maxLength={300}/></label>
              <label>Inizio (ora di Roma)<input name="starts_at" type="datetime-local" defaultValue={localInput(event.starts_at)} required/></label>
              <label>Fine (facoltativa)<input name="ends_at" type="datetime-local" defaultValue={localInput(event.ends_at)}/></label>
              <label>Luogo<input name="location" defaultValue={event.location ?? ""} maxLength={300}/></label>
              <label>Organizzatore / operatore (inserito da te, non dal MAI)<input name="organizer" defaultValue={event.metadata?.admin_organizer ?? ""} maxLength={120}/></label>
              <label>Descrizione redazionale BIMARIS<textarea name="description" defaultValue={event.description ?? ""} maxLength={4000}/></label>
              <button type="submit">Salva correzioni</button>
            </form>
            <div className="admin-events__actions">
              <form method="post" action={`/api/admin/events/${event.id}/status`}><input type="hidden" name="action" value="withdraw"/><button className="admin-events__reject" type="submit">Ritira dalla pubblicazione</button></form>
              <form method="post" action={`/api/admin/events/${event.id}/status`}><input type="hidden" name="action" value="cancel"/><button className="admin-events__reject" type="submit">Annulla appuntamento</button></form>
            </div>
          </> : approved ? <>
            <p>L'evento è stato verificato, ma non è ancora visibile al pubblico. La pubblicazione è un'azione distinta.</p>
            <div className="admin-events__actions">
              <form method="post" action={`/api/admin/events/${event.id}/status`}>
                <input type="hidden" name="action" value="publish"/>
                <button className="admin-events__approve" type="submit">Pubblica evento</button>
              </form>
            </div>
          </> : <p>Lo stato attuale non consente altre decisioni da questa schermata.</p>}
        </section>
      </div>
    </section>
  </div>;
}
