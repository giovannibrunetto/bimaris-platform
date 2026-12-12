import AdminSectionHeader from "../AdminSectionHeader";
import Link from "next/link";
import { redirect } from "next/navigation";
import { isAuthorizedAdmin } from "@/lib/admin-access";
import { createServiceClient } from "@/lib/supabase/server";
import { formatEventSpan, romeDayToIso, romeToday } from "@/lib/rome-time";
import "./admin-events.css";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const QUEUE_LIMIT = 100;

type Row = {
  id: string;
  title: string;
  starts_at: string;
  ends_at?: string | null;
  source_label: string | null;
  source_type: string | null;
  metadata: {
    start_precision?: string; mai?: { start_precision?: string } | null; mai_possible_duplicates?: unknown[];
    mai_disappeared?: boolean; mai_update_flag?: boolean; manual?: boolean;
  } | null;
  operators: { name: string } | { name: string }[] | null;
};
function operatorName(v: Row["operators"]) {
  return Array.isArray(v) ? v[0]?.name ?? null : v?.name ?? null;
}
const ORIGINS: Record<string, string> = { tutti: "Tutti", mai: "Trovati dal MAI", manuale: "Inseriti a mano", operatori: "Dagli operatori" };

function sourceTypeLabel(v: string | null) {
  const labels: Record<string, string> = { whatsapp: "WhatsApp", website: "Sito web", web: "Sito web", manual: "Inserito a mano", admin: "Inserito dall'amministrazione", api: "API", instagram: "Instagram", mai: "Trovato dal MAI", calendar: "Calendario dell'operatore" };
  if (!v?.trim()) return "Origine non indicata";
  return labels[v.toLowerCase()] ?? v;
}

const notifications: Record<string, string> = {
  approved: "Evento approvato. Per renderlo visibile usa «Pubblica evento» nella sezione in fondo.",
  rejected: "Evento scartato: non comparirà sul sito.",
  published: "Evento pubblicato: ora è visibile nella pagina Eventi.",
  published_now: "Fatto: l'evento è approvato e già visibile al pubblico.",
  withdrawn: "Evento ritirato dalla pubblicazione: è tornato in revisione.",
  cancelled: "Evento annullato e rimosso dalla pubblicazione.",
  stale: "Questo evento è stato già gestito (forse in un'altra scheda): la coda è stata aggiornata.",
  invalid: "Operazione non valida. Ricarica la pagina e riprova.",
  error: "Operazione non riuscita. Riprova; se succede ancora, apri la scheda dell'evento per verificarne lo stato.",
  past_confirm_required: "Questo evento è già passato: aprilo e conferma esplicitamente se vuoi pubblicarlo lo stesso.",
};

export default async function AdminEventsPage({ searchParams }: { searchParams: Promise<{ status?: string; origine?: string; archiviati?: string; archivia?: string; pubblica?: string; pubblicati?: string; saltati?: string; errori?: string }> }) {
  if (!(await isAuthorizedAdmin())) redirect("/admin/login");
  const { status, origine, archiviati, archivia, pubblica, pubblicati, saltati, errori } = await searchParams;
  const origin = origine && ORIGINS[origine] ? origine : "tutti";
  const db = createServiceClient();
  if (!db) throw new Error("Supabase non configurato");
  // Boundary = start of today in Rome: events of today (also date-only ones) stay in the queue,
  // the «past» group matches exactly what events_expire_past_pending archives.
  const today = romeDayToIso(romeToday()) ?? new Date().toISOString();
  const select = "id,title,starts_at,ends_at,source_label,source_type,metadata,operators(name)";
  // M11: the queue shows upcoming and ongoing events, oldest first, with a limit; past ones are counted apart.
  let upcoming = db.from("events").select(select, { count: "exact" })
    .eq("verification_status", "pending").eq("published", false)
    .or(`ends_at.gte.${today},and(ends_at.is.null,starts_at.gte.${today})`);
  if (origin === "mai") upcoming = upcoming.eq("source_type", "mai");
  if (origin === "manuale") upcoming = upcoming.eq("source_type", "admin");
  if (origin === "operatori") upcoming = upcoming.not("operator_id", "is", null);
  const [{ data, error, count }, { count: pastCount }, { data: approvedData, error: approvedError }] = await Promise.all([
    upcoming.order("starts_at", { ascending: true }).limit(QUEUE_LIMIT),
    db.from("events").select("id", { count: "exact", head: true }).eq("verification_status", "pending").eq("published", false)
      .lt("starts_at", today).or(`ends_at.is.null,ends_at.lt.${today}`),
    db.from("events").select(select)
      .eq("verification_status", "verified").eq("published", false).order("starts_at", { ascending: true }).limit(QUEUE_LIMIT),
  ]);
  if (error || approvedError) throw new Error("Impossibile caricare le code degli eventi");
  // Latest visitor reports from the public pages («Segnala un errore», «Segnala un evento»).
  const { data: reportData } = await db.from("contact_messages").select("id,subject,message,created_at")
    .or('subject.like."Segnalazione evento [*",subject.eq."Evento mancante"').order("created_at", { ascending: false }).limit(10);
  const reports = (reportData ?? []).map(report => ({ ...report, eventId: /\[([0-9a-f-]{36})\]/i.exec(report.subject ?? "")?.[1] ?? null }));
  const rows = (data ?? []) as Row[];
  const approvedRows = (approvedData ?? []) as Row[];
  const total = count ?? rows.length;
  const expired = archiviati && /^\d{1,5}$/.test(archiviati) ? Number(archiviati) : null;
  const countParam = (v?: string) => v && /^\d{1,5}$/.test(v) ? Number(v) : null;
  const bulk = countParam(pubblicati);
  const bulkSkipped = countParam(saltati) ?? 0;
  const bulkFailed = countParam(errori) ?? 0;
  // «Pubblica tutti» covers only the events listed here without warnings; flagged ones are checked one by one.
  const flagged = (row: Row) => (row.metadata?.mai_possible_duplicates?.length ?? 0) > 0 || Boolean(row.metadata?.mai_disappeared) || Boolean(row.metadata?.mai_update_flag);
  const publishable = rows.filter(row => !flagged(row));
  const flaggedCount = rows.length - publishable.length;
  const filterQuery = origin === "tutti" ? "" : `origine=${origin}&`;

  return <div className="admin-events">
    <AdminSectionHeader
      title="Eventi da esaminare"
      description="Qui arrivano gli eventi trovati dal MAI, quelli inseriti a mano e quelli degli operatori. Apri ogni evento con «Esamina →», controlla i dati e, se sono corretti, usa «Approva e pubblica»: diventa subito visibile nella pagina Eventi."
      actions={<><Link className="admin-primary" href="/admin/eventi/nuovo">+ Inserisci eventi</Link><Link href="/admin/fonti-mai">Fonti MAI</Link><Link href="/admin">← Centro operativo</Link></>}
    />
    <section id="pending-events" className="admin-events__body" aria-label="Coda eventi">
      <div className="admin-events__container">
        {status && notifications[status] && <p role="status" className="admin-events__notice">{notifications[status]}</p>}
        {bulk !== null && <p role="status" className="admin-events__notice">{bulk === 0 ? "Nessun evento pubblicato." : `${bulk} ${bulk === 1 ? "evento pubblicato: è già visibile" : "eventi pubblicati: sono già visibili"} nella pagina Eventi.`}{bulkSkipped > 0 ? ` ${bulkSkipped} ${bulkSkipped === 1 ? "è stato saltato" : "sono stati saltati"} perché già gestiti, già passati o con un avviso da controllare.` : ""}{bulkFailed > 0 ? ` ${bulkFailed} non ${bulkFailed === 1 ? "è stato pubblicato" : "sono stati pubblicati"} per un errore: riprova.` : ""}</p>}
        {expired !== null && <p role="status" className="admin-events__notice">{expired === 0 ? "Nessun evento passato da archiviare." : `${expired} ${expired === 1 ? "evento passato è stato archiviato" : "eventi passati sono stati archiviati"} come scartati. Il MAI non li riproporrà.`}</p>}
        {reports.length > 0 && <details className="admin-events__card" style={{ marginBottom: 16 }}>
          <summary><strong>Segnalazioni dei visitatori ({reports.length} più recenti)</strong></summary>
          <ul>{reports.map(report => <li key={report.id}>{new Date(report.created_at).toLocaleDateString("it-IT", { timeZone: "Europe/Rome" })} · {report.eventId ? <Link href={`/admin/eventi/${report.eventId}`}>Evento segnalato</Link> : "Evento mancante"}: <span style={{ whiteSpace: "pre-line" }}>{report.message}</span></li>)}</ul>
        </details>}
        <nav className="admin-events__filters" aria-label="Filtra per origine">
          {Object.entries(ORIGINS).map(([key, label]) => <Link key={key} href={key === "tutti" ? "/admin/eventi#pending-events" : `/admin/eventi?origine=${key}#pending-events`} aria-current={key === origin ? "page" : undefined}>{label}</Link>)}
        </nav>
        <div className="admin-events__summary">
          <div><span className="admin-events__eyebrow">Coda di revisione</span><h2>In attesa di una tua decisione</h2></div>
          <strong aria-label={`${total} eventi in attesa`}>{total} {total === 1 ? "evento" : "eventi"}</strong>
        </div>
        {publishable.length > 0 && (pubblica === "conferma"
          ? <form action="/api/admin/events/publish-all" method="post" className="admin-events__actions" aria-label="Conferma pubblicazione di tutti gli eventi">
              {publishable.map(row => <input key={row.id} type="hidden" name="id" value={row.id}/>)}
              <p className="admin-events__hint"><strong>Confermi?</strong> {publishable.length === 1 ? "L'evento qui sotto diventa subito visibile" : `I ${publishable.length} eventi qui sotto diventano subito visibili`} nella pagina Eventi.{flaggedCount > 0 ? ` ${flaggedCount === 1 ? "L'evento con un avviso resta" : `I ${flaggedCount} eventi con un avviso restano`} in coda: controllali uno per uno.` : ""}</p>
              <button className="admin-events__approve" type="submit">Sì, pubblica {publishable.length === 1 ? "l'evento" : `tutti i ${publishable.length} eventi`}</button>
              <Link className="admin-secondary" href={`/admin/eventi?${filterQuery}#pending-events`}>Annulla</Link>
            </form>
          : <p className="admin-events__actions"><Link className="admin-events__approve admin-events__publish-all" href={`/admin/eventi?${filterQuery}pubblica=conferma#pending-events`}>Pubblica tutti ({publishable.length})…</Link></p>)}
        {total > rows.length && <p className="admin-events__hint">Sono mostrati i primi {rows.length}, dal più vicino nel tempo. Gli altri compaiono man mano che gestisci questi.</p>}
        {rows.length === 0
          ? <div className="admin-events__empty"><h3>Nessun evento da controllare</h3><p>La coda è vuota. Puoi <Link href="/admin/eventi/nuovo">inserire un evento</Link> o controllare lo stato delle <Link href="/admin/fonti-mai">fonti MAI</Link>.</p></div>
          : <div className="admin-events__list">{rows.map(row => {
              const dup = (row.metadata?.mai_possible_duplicates?.length ?? 0) > 0;
              const operator = operatorName(row.operators);
              return <article className="admin-events__card admin-events__card--compact" key={row.id}>
                <div className="admin-events__card-main">
                  {(dup || row.metadata?.mai_disappeared || row.metadata?.mai_update_flag) && <div className="admin-flags">
                    {dup && <span className="admin-flag">Possibile doppione</span>}
                    {row.metadata?.mai_disappeared && <span className="admin-flag admin-flag--danger">Non più presente nella fonte</span>}
                    {row.metadata?.mai_update_flag && <span className="admin-flag admin-flag--info">Modificato dalla fonte</span>}
                  </div>}
                  <h3>{row.title}</h3>
                  <p className="admin-events__date">{formatEventSpan(row.starts_at, row.ends_at, row.metadata)}</p>
                  <p className="admin-events__card-origin">{sourceTypeLabel(row.source_type)}{row.source_label?.trim() && row.source_type !== "admin" ? ` · ${row.source_label.trim()}` : ""}{operator ? ` · ${operator}` : ""}</p>
                </div>
                <div className="admin-quick-actions">
                  <Link className="admin-events__examine" href={`/admin/eventi/${row.id}`}>Esamina →</Link>
                </div>
              </article>;
            })}</div>}
        {(pastCount ?? 0) > 0 && <section className="admin-events__approved" aria-labelledby="past-pending-heading">
          <div className="admin-events__summary">
            <div><span className="admin-events__eyebrow">Pulizia della coda</span><h2 id="past-pending-heading">Eventi già passati, mai esaminati</h2></div>
            <strong>{pastCount} {pastCount === 1 ? "evento" : "eventi"}</strong>
          </div>
          <p className="admin-events__hint">Questi eventi sono finiti prima che qualcuno li esaminasse: non serve più pubblicarli. Archiviali per tenere pulita la coda; restano registrati come scartati e il MAI non li riproporrà.</p>
          {archivia === "conferma"
            ? <form action="/api/admin/events/expire" method="post" className="admin-events__actions">
                <p className="admin-events__hint"><strong>Confermi?</strong> {pastCount === 1 ? "L'evento verrà segnato" : `I ${pastCount} eventi verranno segnati`} come scartati. Nessun evento pubblicato viene toccato.</p>
                <button className="admin-events__reject" type="submit">Sì, archivia {pastCount === 1 ? "l'evento passato" : `i ${pastCount} eventi passati`}</button>
                <Link className="admin-secondary" href="/admin/eventi">Annulla</Link>
              </form>
            : <p className="admin-events__actions"><Link className="admin-events__reject" href="/admin/eventi?archivia=conferma#past-pending-heading">Archivia {pastCount} {pastCount === 1 ? "evento passato" : "eventi passati"}…</Link></p>}
        </section>}
        {approvedRows.length > 0 && <section className="admin-events__approved" aria-labelledby="approved-events-heading">
          <div className="admin-events__summary">
            <div><span className="admin-events__eyebrow">Approvati in passato senza pubblicazione</span><h2 id="approved-events-heading">Approvati, da pubblicare</h2></div>
            <strong>{approvedRows.length} {approvedRows.length === 1 ? "evento" : "eventi"}</strong>
          </div>
          <p className="admin-events__hint">Questi eventi sono stati approvati con il vecchio flusso in due passaggi e non sono ancora visibili. Aprili con «Verifica e pubblica →».</p>
          <div className="admin-events__list">{approvedRows.map(row => <article className="admin-events__card admin-events__card--compact" key={row.id}>
            <div className="admin-events__card-main">
              <h3>{row.title}</h3>
              <p className="admin-events__date">{formatEventSpan(row.starts_at, row.ends_at, row.metadata)}</p>
            </div>
            <div className="admin-quick-actions">
              <Link className="admin-events__examine" href={`/admin/eventi/${row.id}`}>Verifica e pubblica →</Link>
            </div>
          </article>)}</div>
        </section>}
      </div>
    </section>
  </div>;
}
