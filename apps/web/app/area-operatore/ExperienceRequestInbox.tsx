"use client";

import { useState } from "react";
import { createBrowserSupabaseClient } from "@/lib/supabase/browser";

export type ExperienceRequestItem = {
  id: string;
  visitor_name: string;
  visitor_email: string;
  visitor_phone: string | null;
  preferred_date: string | null;
  party_size: number | null;
  message: string;
  status: string;
  created_at: string;
  experience_name: string;
  experience_slug: string | null;
};

const statusLabels: Record<string, string> = { new: "Nuova", answered: "Risposta data", closed: "Archiviata" };

function formatDate(iso: string) {
  return new Intl.DateTimeFormat("it-IT", { timeZone: "Europe/Rome", day: "numeric", month: "long", year: "numeric" }).format(new Date(`${iso}T12:00:00Z`));
}
function formatSent(iso: string) {
  return new Intl.DateTimeFormat("it-IT", { timeZone: "Europe/Rome", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(iso));
}

export default function ExperienceRequestInbox({ items, canManage, unavailable }: { items: ExperienceRequestItem[]; canManage: boolean; unavailable?: boolean }) {
  const [rows, setRows] = useState(items);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function setStatus(id: string, status: "answered" | "closed" | "new") {
    const supabase = createBrowserSupabaseClient();
    if (!supabase) return;
    setBusy(id);
    setError(null);
    const { error: updateError } = await supabase.from("experience_requests").update({ status }).eq("id", id);
    setBusy(null);
    if (updateError) { setError("Non è stato possibile aggiornare la richiesta. Riprova."); return; }
    setRows(current => current.map(r => (r.id === id ? { ...r, status } : r)));
  }

  return <section className="operator-requests" aria-labelledby="operator-requests-title">
    <div className="eyebrow">Richieste ricevute</div>
    <h2 id="operator-requests-title">Chi ti ha scritto da BIMARIS</h2>
    <p className="muted">Ogni richiesta ti arriva anche via email. Per rispondere scrivi direttamente alla persona: il suo indirizzo è qui sotto. Usa questi dati solo per rispondere alla richiesta.</p>
    {unavailable && <p role="status" className="muted">Le richieste non sono disponibili in questo momento. Riprova aggiornando la pagina.</p>}
    {error && <p role="alert" style={{ color: "#9b2c2c" }}>{error}</p>}
    {!unavailable && rows.length === 0 && <p>Non hai ancora ricevuto richieste. Quando qualcuno ti scrive dalla scheda di una tua esperienza, la trovi qui.</p>}
    <div style={{ display: "grid", gap: 14, marginTop: 16 }}>
      {rows.map(r => {
        const subject = `Re: ${r.experience_name} (BIMARIS)`;
        return <article key={r.id} style={{ border: "1px solid var(--line, #e1d7c7)", borderLeft: r.status === "new" ? "4px solid #caa86a" : undefined, borderRadius: 14, padding: 16, background: "#fff" }}>
          <div style={{ display: "flex", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>
            <strong>{r.visitor_name}</strong>
            <span style={{ fontSize: 13, color: "#5b6770" }}>{statusLabels[r.status] ?? r.status} · {formatSent(r.created_at)}</span>
          </div>
          <div style={{ fontSize: 14, color: "#5b6770", marginTop: 4 }}>
            {r.experience_slug ? <a className="text-link" href={`/esperienze/${encodeURIComponent(r.experience_slug)}`}>{r.experience_name}</a> : r.experience_name}
            {r.preferred_date && <> · {formatDate(r.preferred_date)}</>}
            {r.party_size && <> · {r.party_size} {r.party_size === 1 ? "persona" : "persone"}</>}
          </div>
          <p style={{ whiteSpace: "pre-wrap", margin: "10px 0" }}>{r.message}</p>
          <div className="actions" style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <a className="button" href={`mailto:${r.visitor_email}?subject=${encodeURIComponent(subject)}`}>Rispondi via email</a>
            {r.visitor_phone && <a className="button ghost" href={`tel:${r.visitor_phone}`}>Chiama {r.visitor_phone}</a>}
            {canManage && r.status === "new" && <button type="button" className="button ghost" disabled={busy === r.id} onClick={() => setStatus(r.id, "answered")}>Segna come risposta</button>}
            {canManage && r.status !== "closed" && <button type="button" className="button ghost" disabled={busy === r.id} onClick={() => setStatus(r.id, "closed")}>Archivia</button>}
            {canManage && r.status === "closed" && <button type="button" className="button ghost" disabled={busy === r.id} onClick={() => setStatus(r.id, "new")}>Riapri</button>}
          </div>
          <div style={{ fontSize: 13, color: "#5b6770", marginTop: 8 }}>{r.visitor_email}</div>
        </article>;
      })}
    </div>
  </section>;
}
