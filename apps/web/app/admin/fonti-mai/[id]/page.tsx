import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { isAuthorizedAdmin } from "@/lib/admin-access";
import { createServiceClient } from "@/lib/supabase/server";
import {
  MAI_FAMILIES, MAI_AUTHORIZATION, maiFamilyLabel, maiAuthorizationLabel, maiHealth, maiLastStatusLabel, maiQualificationLabel,
  maiRequestStatusLabel, maiRunStatusLabel, maiTriggerLabel, maiSourceIdParam, type MaiFamily, type MaiAuthorization,
} from "@/lib/mai-sources";
import { maiRunChannel } from "@/lib/mai-run";
import "../../eventi/admin-events.css";
import { formatEventSpan, formatRomeWhen } from "@/lib/rome-time";

export const dynamic = "force-dynamic";
export const revalidate = 0;
const notices: Record<string, [string, "ok" | "warn" | "error"]> = {
  created: ["Fonte inserita. Resta non attiva finché non la autorizzi e la attivi.", "ok"],
  saved: ["Modifiche salvate.", "ok"],
  enabled: ["Fonte attivata: sarà letta alla prossima acquisizione pianificata.", "ok"],
  disabled: ["Fonte disattivata: il MAI non la leggerà più finché non la riattivi.", "ok"],
  enable_refused: ["Non è possibile attivarla: prima imposta l'autorizzazione su «Autorizzata» e salva.", "error"],
  site_started: ["Sito aggiunto e lettura avviata: in pochi minuti trovi qui l'esito, e gli eventi trovati in «Da esaminare». Nulla viene pubblicato da solo.", "ok"],
  site_added: ["Sito aggiunto. Sarà letto nella prossima lettura notturna (avvio immediato non disponibile ora). Gli eventi trovati andranno in «Da esaminare».", "ok"],
  started: ["Lettura avviata: i nuovi eventi compariranno in «Da esaminare» entro pochi minuti.", "ok"],
  queued: ["Richiesta registrata: sarà eseguita alla prossima lettura automatica. Per l'avvio immediato va configurato il collegamento con GitHub.", "warn"],
  already_queued: ["C'è già una richiesta in attesa per questa fonte: non serve ripeterla.", "warn"],
  run_refused: ["Lettura non possibile: la fonte deve essere autorizzata e attiva.", "error"],
  run_web_scheduled: ["Le fonti del Registro Master si leggono ogni notte nelle acquisizioni autorizzate: non è possibile avviarne una straordinaria da qui.", "warn"],
  invalid: ["Dati non validi: controlla i campi evidenziati.", "error"],
  error: ["Operazione non riuscita. Riprova tra poco.", "error"],
};
const fieldHelp: Record<string, string> = {
  name: "Il nome deve avere almeno 2 caratteri.", url: "L'indirizzo deve iniziare con https:// e puntare a un sito pubblico.",
  frequency: "La frequenza va da 6 a 720 ore.", enabled_requires_authorization: "Per attivarla devi prima scegliere «Autorizzata».",
  length: "Uno dei testi è troppo lungo.",
};
const when = (v: string | null) => v ? formatRomeWhen(v, { dateStyle: "short", timeStyle: "short" }) : "—";

export default async function MaiSourceDetail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ status?: string; field?: string }> }) {
  if (!(await isAuthorizedAdmin())) redirect("/admin/login");
  const id = maiSourceIdParam((await params).id); // «%3A» may arrive still encoded
  const { status, field } = await searchParams;
  const db = createServiceClient();
  if (!db) throw new Error("Supabase non configurato");
  const [{ data: s }, { data: runs }, { data: events }, { data: manual }] = await Promise.all([
    db.from("mai_sources").select("*").eq("source_id", id).maybeSingle(),
    db.from("mai_runs").select("id,trigger,started_at,finished_at,status,classification,requests,bytes,appointments_new,appointments_updated,appointments_unchanged,appointments_flagged,error").eq("source_id", id).order("started_at", { ascending: false }).limit(20),
    db.from("events").select("id,title,starts_at,ends_at,verification_status,published,metadata").eq("source_type", "mai").eq("metadata->>mai_source_id", id).order("starts_at", { ascending: false }).limit(30),
    db.from("mai_manual_requests").select("requested_at,status,note").eq("source_id", id).order("requested_at", { ascending: false }).limit(5),
  ]);
  if (!s) notFound();
  const href = encodeURIComponent(id);
  const registry = s.origin === "registry_master";
  const channel = maiRunChannel(id, s.origin);
  const health = maiHealth(s);
  const notice = status ? notices[status] : null;
  const openRequest = (manual ?? []).find(m => m.status === "queued" || m.status === "taken");
  const runnable = s.enabled && s.authorization_status === "authorized";
  return <div className="admin-events">
    <header className="admin-events__hero"><div className="admin-events__container">
      <span className="admin-events__eyebrow">Fonti MAI · {s.source_id}</span>
      <h1>{s.name}</h1>
      <p>{s.url}</p>
      <nav className="admin-events__links"><Link href="/admin/fonti-mai">← Tutte le fonti</Link><Link href="/admin/eventi?origine=mai#pending-events">Eventi MAI da esaminare</Link></nav>
    </div></header>
    <section className="admin-events__body"><div className="admin-events__container admin-events__container--detail">
      {notice && <p role={notice[1] === "error" ? "alert" : "status"} className={`admin-alert admin-alert--${notice[1]}`}>{notice[0]}{status === "invalid" && field && fieldHelp[field] ? ` ${fieldHelp[field]}` : ""}</p>}
      <article className="admin-events__card admin-events__detail">
        <p className={`admin-alert admin-alert--${health.tone === "ok" ? "ok" : health.tone === "danger" ? "error" : "warn"}`} style={{ marginTop: 0 }}><strong>Stato:</strong> {health.text}</p>
        <dl className="admin-events__facts">
          <div><dt>Attiva</dt><dd>{s.enabled ? "Sì" : "No"}</dd></div>
          <div><dt>Autorizzazione</dt><dd>{maiAuthorizationLabel[s.authorization_status as MaiAuthorization]}</dd></div>
          <div><dt>Verifica tecnica</dt><dd>{maiQualificationLabel[s.qualification_status] ?? s.qualification_status}</dd></div>
          <div><dt>Tipo di fonte</dt><dd>{channel === "instagram" ? "Account Instagram (lettura giornaliera)" : maiFamilyLabel[s.family as MaiFamily]}</dd></div>
          <div><dt>Frequenza</dt><dd>ogni {s.frequency_hours} ore · al massimo {s.max_requests} richieste per lettura</dd></div>
          <div><dt>Ultima lettura</dt><dd>{when(s.last_run_at)}{s.last_status ? ` (${maiLastStatusLabel[s.last_status] ?? s.last_status})` : ""}</dd></div>
          <div><dt>Ultima lettura riuscita</dt><dd>{when(s.last_success_at)}</dd></div>
          <div><dt>Ultimo errore</dt><dd>{s.last_error ?? "Nessuno"}</dd></div>
        </dl>
        <div className="admin-events__actions">
          <form method="post" action={`/api/admin/mai/sources/${href}`}>
            <input type="hidden" name="action" value="toggle"/><input type="hidden" name="enabled" value={s.enabled ? "false" : "true"}/>
            <button type="submit" className={s.enabled ? "admin-events__reject" : "admin-events__approve"}>{s.enabled ? "Disattiva fonte" : "Attiva fonte"}</button>
          </form>
          {channel !== "web" && runnable && <form method="post" action={`/api/admin/mai/sources/${href}/run`}>
            <button type="submit" className="admin-secondary" disabled={!!openRequest}>{openRequest ? "Lettura già richiesta" : "Leggi ora"}</button>
          </form>}
        </div>
        <p className="admin-events__hint" style={{ marginTop: 12 }}>
          {channel === "instagram"
            ? runnable ? "«Leggi ora» legge subito gli ultimi post di questo account; gli eventi trovati arrivano in «Da esaminare»." : "Per leggerla su richiesta la fonte deve essere autorizzata e attiva."
            : channel === "admin"
              ? runnable ? "Sito aggiunto dal pannello: il MAI lo legge ogni notte (secondo la frequenza) rispettando robots.txt, al massimo 15 pagine per lettura. «Leggi ora» lo legge subito; gli eventi trovati arrivano in «Da esaminare»." : "Per leggerlo la fonte deve essere autorizzata e attiva."
              : "Le fonti del Registro Master sono lette ogni notte, entro i limiti delle autorizzazioni firmate. Una lettura straordinaria va autorizzata a parte."}
        </p>
        {(manual ?? []).length > 0 && <p className="admin-events__audit">Richieste di lettura: {(manual ?? []).map(m => `${when(m.requested_at)} ${maiRequestStatusLabel[m.status] ?? m.status}${m.note ? ` (${m.note})` : ""}`).join(" · ")}</p>}
      </article>
      <section className="admin-events__decision" aria-labelledby="mai-runs"><h2 id="mai-runs">Ultime letture</h2>
        {(runs ?? []).length === 0 ? <p>Questa fonte non è ancora stata letta.</p> : <ul>{(runs ?? []).map(r => <li key={r.id}>{when(r.started_at)} · {maiTriggerLabel[r.trigger] ?? r.trigger} · {maiRunStatusLabel[r.status] ?? r.status} · nuovi {r.appointments_new}, aggiornati {r.appointments_updated}, invariati {r.appointments_unchanged}, da ricontrollare {r.appointments_flagged}{r.error ? ` · errore: ${r.error}` : ""}</li>)}</ul>}
      </section>
      <section className="admin-events__decision" aria-labelledby="mai-events"><h2 id="mai-events">Eventi trovati in questa fonte</h2>
        {(events ?? []).length === 0 ? <p>Nessun evento finora.</p> : <ul>{(events ?? []).map(e => <li key={e.id}><Link href={`/admin/eventi/${e.id}`}>{e.title}</Link> · {formatEventSpan(e.starts_at, e.ends_at, e.metadata)} · {e.published ? "pubblicato" : e.verification_status === "pending" ? "da esaminare" : e.verification_status === "rejected" ? "scartato" : "approvato"}</li>)}</ul>}
      </section>
      <details className="admin-events__decision" open={status === "invalid"}>
        <summary style={{ cursor: "pointer", fontWeight: 800, fontSize: 20, minHeight: 44 }}>Modifica configurazione</summary>
        <form method="post" action={`/api/admin/mai/sources/${href}`} className="admin-form">
          <label>Nome<input name="name" defaultValue={s.name} required maxLength={200} aria-invalid={field === "name" || undefined}/></label>
          <label>Indirizzo{registry ? <small>dal Registro Master, non modificabile</small> : null}<input name="url" defaultValue={s.url} readOnly={registry} required maxLength={500} aria-invalid={field === "url" || undefined}/></label>
          <label>Tipo di pagina<select name="family" defaultValue={s.family}>{MAI_FAMILIES.map(f => <option key={f} value={f}>{maiFamilyLabel[f]}</option>)}</select></label>
          <label>Frequenza (ore)<small>da 6 a 720</small><input name="frequency_hours" type="number" min={6} max={720} defaultValue={s.frequency_hours} aria-invalid={field === "frequency" || undefined}/></label>
          <label>Categoria<input name="category" defaultValue={s.category ?? ""} maxLength={120}/></label>
          <label>Comune / territorio<input name="territory" defaultValue={s.territory ?? ""} maxLength={120}/></label>
          <label>Autorizzazione<select name="authorization_status" defaultValue={s.authorization_status}>{MAI_AUTHORIZATION.map(a => <option key={a} value={a}>{maiAuthorizationLabel[a]}</option>)}</select></label>
          <label className="admin-form__check"><input type="checkbox" name="enabled" defaultChecked={s.enabled}/> Attiva (richiede «Autorizzata»)</label>
          <label className="admin-form__wide">Note<small>condizioni d&apos;uso, robots.txt, referenti</small><textarea name="notes" defaultValue={s.notes ?? ""} maxLength={2000}/></label>
          <div className="admin-form__wide"><button type="submit" className="admin-primary">Salva modifiche</button></div>
        </form>
      </details>
    </div></section>
  </div>;
}
