import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { isAuthorizedAdmin } from "@/lib/admin-access";
import { createServiceClient } from "@/lib/supabase/server";
import { MAI_FAMILIES, MAI_AUTHORIZATION, maiFamilyLabel, maiAuthorizationLabel, type MaiFamily, type MaiAuthorization } from "@/lib/mai-sources";
import "../../eventi/admin-events.css";

export const dynamic = "force-dynamic";
export const revalidate = 0;
const notices: Record<string, string> = {
  created: "Fonte inserita (non attiva).", saved: "Modifiche salvate.", enabled: "Fonte attivata.", disabled: "Fonte disattivata.",
  enable_refused: "Attivazione rifiutata: la fonte deve essere autorizzata.", queued: "Acquisizione manuale accodata: verrà eseguita dal MAI entro i limiti della fonte.",
  already_queued: "C'è già un'acquisizione manuale in attesa.", run_refused: "Acquisizione manuale possibile solo per fonti attive e autorizzate.",
  invalid: "Dati non validi.", error: "Operazione non riuscita.",
};
const when = (v: string | null) => v ? new Intl.DateTimeFormat("it-IT", { dateStyle: "short", timeStyle: "short", timeZone: "Europe/Rome" }).format(new Date(v)) : "—";

export default async function MaiSourceDetail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ status?: string }> }) {
  if (!(await isAuthorizedAdmin())) redirect("/admin/login");
  const id = decodeURIComponent((await params).id);
  const { status } = await searchParams;
  const db = createServiceClient();
  if (!db) throw new Error("Supabase non configurato");
  const [{ data: s }, { data: runs }, { data: events }, { data: manual }] = await Promise.all([
    db.from("mai_sources").select("*").eq("source_id", id).maybeSingle(),
    db.from("mai_runs").select("id,trigger,started_at,finished_at,status,classification,requests,bytes,appointments_new,appointments_updated,appointments_unchanged,appointments_flagged,error").eq("source_id", id).order("started_at", { ascending: false }).limit(20),
    db.from("events").select("id,title,starts_at,verification_status,published").eq("source_type", "mai").eq("metadata->>mai_source_id", id).order("starts_at", { ascending: false }).limit(30),
    db.from("mai_manual_requests").select("requested_at,status").eq("source_id", id).order("requested_at", { ascending: false }).limit(5),
  ]);
  if (!s) notFound();
  const href = encodeURIComponent(id);
  const registry = s.origin === "registry_master";
  return <div className="admin-events">
    <header className="admin-events__hero"><div className="admin-events__container">
      <span className="admin-events__eyebrow">Gestione fonti MAI · {s.source_id}</span>
      <h1>{s.name}</h1>
      <p>{s.url}</p>
      <nav className="admin-events__links"><Link href="/admin/fonti-mai">← Tutte le fonti</Link><Link href="/admin/eventi#pending-events">Appuntamenti da esaminare</Link></nav>
    </div></header>
    <section className="admin-events__body"><div className="admin-events__container admin-events__container--detail">
      {status && notices[status.split("&")[0]] && <p role="status" className="admin-events__notice">{notices[status.split("&")[0]]}</p>}
      <article className="admin-events__card admin-events__detail">
        <dl className="admin-events__facts">
          <div><dt>Stato</dt><dd>{s.enabled ? "Attiva" : "Non attiva"}</dd></div>
          <div><dt>Autorizzazione</dt><dd>{maiAuthorizationLabel[s.authorization_status as MaiAuthorization]}</dd></div>
          <div><dt>Qualificazione</dt><dd>{s.qualification_status}</dd></div>
          <div><dt>Famiglia</dt><dd>{maiFamilyLabel[s.family as MaiFamily]}</dd></div>
          <div><dt>Frequenza</dt><dd>ogni {s.frequency_hours} ore · max {s.max_requests} richieste</dd></div>
          <div><dt>Ultima acquisizione</dt><dd>{when(s.last_run_at)} ({s.last_status ?? "—"})</dd></div>
          <div><dt>Ultima riuscita</dt><dd>{when(s.last_success_at)}</dd></div>
          <div><dt>Ultimo errore</dt><dd>{s.last_error ?? "Nessuno"}</dd></div>
        </dl>
        <div className="admin-events__actions">
          <form method="post" action={`/api/admin/mai/sources/${href}`}>
            <input type="hidden" name="action" value="toggle"/><input type="hidden" name="enabled" value={s.enabled ? "false" : "true"}/>
            <button type="submit" className={s.enabled ? "admin-events__reject" : "admin-events__approve"}>{s.enabled ? "Disattiva fonte" : "Attiva fonte"}</button>
          </form>
          <form method="post" action={`/api/admin/mai/sources/${href}/run`}>
            <button type="submit">Avvia acquisizione manuale controllata</button>
          </form>
        </div>
        {(manual ?? []).length > 0 && <p className="admin-events__audit">Richieste manuali: {(manual ?? []).map(m => `${when(m.requested_at)} ${m.status}`).join(" · ")}</p>}
      </article>
      <section className="admin-events__decision" aria-labelledby="mai-edit">
        <h2 id="mai-edit">Modifica configurazione</h2>
        <form method="post" action={`/api/admin/mai/sources/${href}`} className="admin-events__facts">
          <label>Nome<input name="name" defaultValue={s.name} required maxLength={200}/></label>
          <label>URL{registry ? " (dal Registro Master, non modificabile)" : ""}<input name="url" defaultValue={s.url} readOnly={registry} required maxLength={500}/></label>
          <label>Famiglia<select name="family" defaultValue={s.family}>{MAI_FAMILIES.map(f => <option key={f} value={f}>{maiFamilyLabel[f]}</option>)}</select></label>
          <label>Frequenza (ore)<input name="frequency_hours" type="number" min={6} max={720} defaultValue={s.frequency_hours}/></label>
          <label>Categoria<input name="category" defaultValue={s.category ?? ""} maxLength={120}/></label>
          <label>Territorio<input name="territory" defaultValue={s.territory ?? ""} maxLength={120}/></label>
          <label>Autorizzazione<select name="authorization_status" defaultValue={s.authorization_status}>{MAI_AUTHORIZATION.map(a => <option key={a} value={a}>{maiAuthorizationLabel[a]}</option>)}</select></label>
          <label><input type="checkbox" name="enabled" defaultChecked={s.enabled}/> Attiva</label>
          <label>Note<textarea name="notes" defaultValue={s.notes ?? ""} maxLength={2000}/></label>
          <button type="submit" className="admin-events__approve">Salva</button>
        </form>
      </section>
      <section aria-labelledby="mai-runs"><h2 id="mai-runs">Acquisizioni</h2>
        {(runs ?? []).length === 0 ? <p>Nessuna acquisizione.</p> : <ul>{(runs ?? []).map(r => <li key={r.id}>{when(r.started_at)} · {r.trigger} · {r.status}{r.classification ? ` (${r.classification})` : ""} · richieste {r.requests} · nuovi {r.appointments_new} · aggiornati {r.appointments_updated} · invariati {r.appointments_unchanged} · da ricontrollare {r.appointments_flagged}{r.error ? ` · errore ${r.error}` : ""}</li>)}</ul>}
      </section>
      <section aria-labelledby="mai-events"><h2 id="mai-events">Appuntamenti acquisiti</h2>
        {(events ?? []).length === 0 ? <p>Nessun appuntamento.</p> : <ul>{(events ?? []).map(e => <li key={e.id}><Link href={`/admin/eventi/${e.id}`}>{e.title}</Link> · {when(e.starts_at)} · {e.published ? "pubblicato" : e.verification_status}</li>)}</ul>}
      </section>
    </div></section>
  </div>;
}
