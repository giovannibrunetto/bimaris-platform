import Link from "next/link";
import { redirect } from "next/navigation";
import { isAuthorizedAdmin } from "@/lib/admin-access";
import { createServiceClient } from "@/lib/supabase/server";
import { MAI_FAMILIES, MAI_AUTHORIZATION, maiFamilyLabel, maiAuthorizationLabel, maiHealth, maiRunStatusLabel, type MaiFamily, type MaiAuthorization } from "@/lib/mai-sources";
import "../eventi/admin-events.css";

export const dynamic = "force-dynamic";
export const revalidate = 0;

type Source = {
  source_id: string; name: string; url: string; host: string; category: string | null; territory: string | null; family: MaiFamily;
  enabled: boolean; authorization_status: MaiAuthorization; qualification_status: string; frequency_hours: number; origin: string;
  last_run_at: string | null; last_success_at: string | null; last_status: string | null; last_error: string | null;
};
const notices: Record<string, string> = {
  created: "Fonte inserita.", duplicate: "Questo sito è già tra le fonti: cercalo nell'elenco e modificalo da lì.",
  invalid: "Dati non validi: controlla i campi del modulo «Aggiungi una fonte».",
  error: "Operazione non riuscita. Riprova tra poco.", missing: "Fonte non trovata: potrebbe essere stata rinominata.",
};
const fieldHelp: Record<string, string> = {
  name: "Il nome deve avere almeno 2 caratteri.", url: "L'indirizzo deve iniziare con https:// e puntare a un sito pubblico (non un indirizzo interno).",
  frequency: "La frequenza va da 6 a 720 ore.", enabled_requires_authorization: "Una fonte nuova può essere attivata solo se è «Autorizzata».",
  length: "Uno dei testi è troppo lungo.", family: "Scegli il tipo di pagina dall'elenco.", authorization: "Scegli l'autorizzazione dall'elenco.",
};
const when = (v: string | null) => v ? new Intl.DateTimeFormat("it-IT", { dateStyle: "short", timeStyle: "short", timeZone: "Europe/Rome" }).format(new Date(v)) : "Mai";

export default async function MaiSourcesPage({ searchParams }: { searchParams: Promise<{ status?: string; q?: string; stato?: string; field?: string }> }) {
  if (!(await isAuthorizedAdmin())) redirect("/admin/login");
  const { status, q, stato, field } = await searchParams;
  const db = createServiceClient();
  if (!db) throw new Error("Supabase non configurato");
  let query = db.from("mai_sources").select("source_id,name,url,host,category,territory,family,enabled,authorization_status,qualification_status,frequency_hours,origin,last_run_at,last_success_at,last_status,last_error").order("enabled", { ascending: false }).order("name");
  if (stato === "attive") query = query.eq("enabled", true);
  if (stato === "errori") query = query.not("last_error", "is", null);
  if (stato === "instagram") query = query.like("source_id", "IG:%");
  if (stato === "bloccate") query = query.eq("authorization_status", "blocked_external");
  const [{ data, error }, { count: pendingCount }, { data: runs }] = await Promise.all([
    query,
    db.from("events").select("id", { count: "exact", head: true }).eq("source_type", "mai").eq("verification_status", "pending").eq("published", false),
    db.from("mai_runs").select("source_id,started_at,status,classification,requests,appointments_new,appointments_updated,error").order("started_at", { ascending: false }).limit(10),
  ]);
  if (error) throw new Error("Impossibile caricare le fonti MAI");
  const all = (data ?? []) as Source[];
  const term = q?.trim().toLocaleLowerCase("it-IT");
  const rows = term ? all.filter(s => [s.name, s.host, s.source_id, s.territory ?? "", s.category ?? ""].some(v => v.toLocaleLowerCase("it-IT").includes(term))) : all;
  const enabled = all.filter(s => s.enabled).length;
  const withErrors = all.filter(s => s.last_error).length;

  return <div className="admin-events">
    <header className="admin-events__hero"><div className="admin-events__container">
      <div className="admin-events__eyebrow">Amministrazione / Motore di Acquisizione Intelligente</div>
      <h1>Gestione fonti MAI</h1>
      <p>Fonti del Registro Master e fonti aggiunte dall'amministrazione. Il MAI interroga solo le fonti attive e autorizzate; gli appuntamenti acquisiti arrivano nella coda «Da esaminare» e non vengono mai pubblicati automaticamente.</p>
      <nav className="admin-events__links" aria-label="Navigazione amministrativa">
        <Link href="/admin">← Centro operativo</Link>
        <Link href="/admin/eventi?origine=mai#pending-events">Appuntamenti MAI da esaminare ({pendingCount ?? 0})</Link>
        <Link href="/admin/eventi/nuovo">+ Inserisci appuntamenti a mano</Link>
      </nav>
    </div></header>
    <section className="admin-events__body"><div className="admin-events__container">
      {status && notices[status] && <p role="status" className="admin-events__notice">{notices[status]}{status === "invalid" && field && fieldHelp[field] ? ` ${fieldHelp[field]}` : ""}</p>}
      <div className="admin-events__summary">
        <div><span className="admin-events__eyebrow">Stato del motore</span><h2>{all.length} fonti censite</h2></div>
        <strong>{enabled} attive · {withErrors} con errori</strong>
      </div>
      <form method="get" className="admin-events__actions" style={{ marginBottom: 16 }}>
        <input name="q" defaultValue={q ?? ""} placeholder="Cerca per nome, dominio, comune…" aria-label="Cerca fonte"/>
        <select name="stato" defaultValue={stato ?? ""} aria-label="Filtro stato">
          <option value="">Tutte</option><option value="attive">Attive</option><option value="instagram">Account Instagram</option><option value="errori">Con errori</option><option value="bloccate">Bloccate da impedimento esterno</option>
        </select>
        <button type="submit">Filtra</button>
      </form>
      <div className="admin-events__list">{rows.map(s => <article className="admin-events__card admin-events__card--compact" key={s.source_id}>
        <div className="admin-events__card-main">
          <span className="admin-events__eyebrow">{s.enabled ? "Attiva" : "Non attiva"} · {maiAuthorizationLabel[s.authorization_status]} · {s.origin === "registry_master" ? "Registro Master" : "Aggiunta da amministrazione"}</span>
          {(() => { const h = maiHealth(s); return h.tone === "ok" || !s.enabled ? null : <div className="admin-flags" style={{ marginTop: 6 }}><span className={`admin-flag ${h.tone === "danger" ? "admin-flag--danger" : ""}`}>{h.text}</span></div>; })()}
          <h3><Link href={`/admin/fonti-mai/${encodeURIComponent(s.source_id)}`}>{s.name}</Link></h3>
          <p className="admin-events__date">{s.host} · {s.source_id.startsWith("IG:") ? "Instagram" : maiFamilyLabel[s.family]} · ogni {s.frequency_hours} ore</p>
          <p className="admin-events__card-origin">Ultima lettura: {when(s.last_run_at)} · ultima riuscita: {when(s.last_success_at)}{s.last_error ? ` · ${s.last_error}` : ""}</p>
        </div>
      </article>)}</div>
      <section aria-labelledby="mai-runs" style={{ marginTop: 32 }}>
        <h2 id="mai-runs">Ultime letture</h2>
        {(runs ?? []).length === 0 ? <p>Nessuna lettura registrata.</p> : <ul>{(runs ?? []).map((r, i) => <li key={i}>{when(r.started_at)} · <Link href={`/admin/fonti-mai/${encodeURIComponent(r.source_id)}`}>{r.source_id}</Link> · {maiRunStatusLabel[r.status] ?? r.status} · nuovi {r.appointments_new}, aggiornati {r.appointments_updated}{r.error ? ` · errore: ${r.error}` : ""}</li>)}</ul>}
      </section>
      <section aria-labelledby="mai-new" style={{ marginTop: 32 }}>
        <h2 id="mai-new">Aggiungi una fonte</h2>
        <p>Inserisci l&apos;indirizzo della pagina che elenca gli appuntamenti. Non serve modificare il codice. La fonte resta non attiva finché non verifichi le condizioni d&apos;uso del sito e la autorizzi.</p>
        <form method="post" action="/api/admin/mai/sources" className="admin-form">
          <label>Nome della fonte<input name="name" required minLength={2} maxLength={200} placeholder="Es. Teatro Vittorio Emanuele" aria-invalid={field === "name" || undefined}/></label>
          <label>Indirizzo della pagina appuntamenti<small>deve iniziare con https://</small><input name="url" type="url" required pattern="https://.*" maxLength={500} placeholder="https://www.esempio.it/eventi" aria-invalid={field === "url" || undefined}/></label>
          <label>Tipo di pagina<small>se non lo sai lascia «Automatica»</small><select name="family" defaultValue="auto">{MAI_FAMILIES.map(f => <option key={f} value={f}>{maiFamilyLabel[f]}</option>)}</select></label>
          <label>Frequenza (ore)<small>da 6 a 720; 24 = una volta al giorno</small><input name="frequency_hours" type="number" min={6} max={720} defaultValue={24}/></label>
          <label>Categoria<input name="category" maxLength={120}/></label>
          <label>Comune / territorio<input name="territory" maxLength={120}/></label>
          <label>Autorizzazione<select name="authorization_status" defaultValue="not_authorized">{MAI_AUTHORIZATION.map(a => <option key={a} value={a}>{maiAuthorizationLabel[a]}</option>)}</select></label>
          <label className="admin-form__wide">Note<small>condizioni d&apos;uso, robots.txt, referenti</small><textarea name="notes" maxLength={2000}/></label>
          <div className="admin-form__wide"><button type="submit" className="admin-primary">Inserisci fonte</button></div>
        </form>
      </section>
    </div></section>
  </div>;
}
