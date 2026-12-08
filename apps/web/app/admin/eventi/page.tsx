import AdminSectionHeader from "../AdminSectionHeader";
import Link from "next/link";
import { redirect } from "next/navigation";
import { isAuthorizedAdmin } from "@/lib/admin-access";
import { createServiceClient } from "@/lib/supabase/server";
import "./admin-events.css";

export const dynamic = "force-dynamic";
export const revalidate = 0;

type Row = {
  id: string;
  title: string;
  description: string | null;
  starts_at: string;
  ends_at?: string | null;
  source_label: string | null;
  source_type: string | null;
  operators: { name: string } | { name: string }[] | null;
};
function operatorName(v: Row["operators"]) {
  return Array.isArray(v) ? v[0]?.name ?? "Operatore non indicato" : v?.name ?? "Operatore non indicato";
}
function sourceTypeLabel(v: string | null) {
  const labels: Record<string, string> = { whatsapp: "WhatsApp", website: "Sito web", web: "Sito web", manual: "Manuale", api: "API", instagram: "Instagram", mai: "MAI · acquisizione automatica" };
  if (!v?.trim()) return "Origine non indicata";
  return labels[v.toLowerCase()] ?? v;
}
const romeParts = (d: Date) => new Intl.DateTimeFormat("it-IT", { timeZone: "Europe/Rome", hour: "2-digit", minute: "2-digit", hour12: false }).format(d);
function eventDate(value: string, endsAt?: string | null) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Data da verificare";
  const dayOnly = romeParts(date) === "00:00";
  const fmt = (d: Date) => new Intl.DateTimeFormat("it-IT", dayOnly ? { dateStyle: "full", timeZone: "Europe/Rome" } : { dateStyle: "full", timeStyle: "short", timeZone: "Europe/Rome" }).format(d);
  const end = endsAt ? new Date(endsAt) : null;
  if (end && !Number.isNaN(end.getTime()) && fmt(end) !== fmt(date)) return `dal ${fmt(date)} al ${fmt(end)}`;
  return fmt(date);
}

export default async function AdminEventsPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  if (!(await isAuthorizedAdmin())) redirect("/admin/login");
  const { status } = await searchParams;
  const notifications: Record<string, string> = {
    approved: "Evento approvato. Non è ancora pubblicato.",
    rejected: "Evento scartato.",
    published: "Evento pubblicato.",
    published_now: "Evento approvato e pubblicato.",
    withdrawn: "Evento ritirato dalla pubblicazione: è tornato in revisione.",
    cancelled: "Evento annullato e rimosso dalla pubblicazione.",
    stale: "L’evento è già stato modificato o non è più in questo stato. Aggiorna la coda.",
    invalid: "Operazione non valida.",
    error: "Operazione non riuscita. Riprova o verifica lo stato dell’evento.",
  };
  const db = createServiceClient();
  if (!db) throw new Error("Supabase non configurato");
  const [{ data, error }, { data: approvedData, error: approvedError }] = await Promise.all([
    db.from("events").select("id,title,description,starts_at,ends_at,source_label,source_type,operators(name)")
      .eq("verification_status", "pending").eq("published", false).order("starts_at", { ascending: true }),
    db.from("events").select("id,title,description,starts_at,ends_at,source_label,source_type,operators(name)")
      .eq("verification_status", "verified").eq("published", false).order("starts_at", { ascending: true }),
  ]);
  if (error || approvedError) throw new Error("Impossibile caricare le code degli eventi");
  const rows = (data ?? []) as Row[];
  const approvedRows = (approvedData ?? []) as Row[];

  return <div className="admin-events">
    <AdminSectionHeader
      title="Eventi da verificare"
      description="Controlla le schede evento in attesa di verifica. Le proposte e le modifiche delle esperienze si esaminano nella sezione operatori."
      actions={<><Link href="/admin">← Centro operativo</Link><Link href="/admin/operatori">Operatori ed esperienze</Link></>}
    />
    <section id="pending-events" className="admin-events__body" aria-label="Coda eventi">
      <div className="admin-events__container">
        {status && notifications[status] && <p role="status" className="admin-events__notice">{notifications[status]}</p>}
        <div className="admin-events__summary">
          <div><span className="admin-events__eyebrow">Coda di revisione</span><h2>In attesa di verifica</h2></div>
          <strong aria-label={`${rows.length} eventi in attesa`}>{rows.length} {rows.length === 1 ? "evento" : "eventi"}</strong>
        </div>
        <p className="admin-events__hint">Il registro eventi è distinto dalle candidature e dalle esperienze degli operatori. L'approvazione non pubblica l'evento: è necessaria una successiva azione esplicita.</p>
        {rows.length === 0
          ? <div className="admin-events__empty"><h3>Nessun evento da controllare</h3><p>La coda di verifica è vuota.</p></div>
          : <div className="admin-events__list">{rows.map(row => <article className="admin-events__card admin-events__card--compact" key={row.id}>
              <div className="admin-events__card-main">
                <span className="admin-events__eyebrow">Da esaminare · {operatorName(row.operators)}</span>
                <h3>{row.title}</h3>
                <p className="admin-events__date">{eventDate(row.starts_at, row.ends_at)}</p>
                <p className="admin-events__card-origin">Origine: {sourceTypeLabel(row.source_type)}{row.source_label?.trim() ? ` · ${row.source_label.trim()}` : ""}</p>
              </div>
              <Link className="admin-events__examine" href={`/admin/eventi/${row.id}`}>Esamina →</Link>
            </article>)}</div>}
        <section className="admin-events__approved" aria-labelledby="approved-events-heading">
          <div className="admin-events__summary">
            <div><span className="admin-events__eyebrow">Seconda fase</span><h2 id="approved-events-heading">Approvati, da pubblicare</h2></div>
            <strong>{approvedRows.length} {approvedRows.length === 1 ? "evento" : "eventi"}</strong>
          </div>
          {approvedRows.length === 0
            ? <div className="admin-events__empty"><h3>Nessun evento pronto per la pubblicazione</h3><p>Gli eventi approvati appariranno qui fino alla pubblicazione.</p></div>
            : <div className="admin-events__list">{approvedRows.map(row => <article className="admin-events__card admin-events__card--compact" key={row.id}>
                <div className="admin-events__card-main">
                  <span className="admin-events__eyebrow">Approvato · non pubblicato · {operatorName(row.operators)}</span>
                  <h3>{row.title}</h3>
                  <p className="admin-events__date">{eventDate(row.starts_at, row.ends_at)}</p>
                </div>
                <Link className="admin-events__examine" href={`/admin/eventi/${row.id}`}>Verifica e pubblica →</Link>
              </article>)}</div>}
        </section>
      </div>
    </section>
  </div>;
}
