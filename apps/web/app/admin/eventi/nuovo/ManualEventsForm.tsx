"use client";

import Link from "next/link";
import { useRef, useState, type FormEvent } from "react";

type Field = "titolo" | "data_inizio" | "ora_inizio" | "data_fine" | "ora_fine" | "luogo" | "comune" | "organizzatore" | "prezzo" | "link" | "descrizione";
type Row = { index: number; title: string; ok: boolean; errors: string[]; warnings: string[]; duplicate: boolean };
type Preview = { rows: Row[]; ignoredColumns: string[]; summary: { total: number; valid: number; invalid: number; duplicates: number } };
type Saved = { created: number; skipped: number; createdRows: { id: string; title: string }[] };

const EMPTY: Record<Field, string> = { titolo: "", data_inizio: "", ora_inizio: "", data_fine: "", ora_fine: "", luogo: "", comune: "", organizzatore: "", prezzo: "", link: "", descrizione: "" };

/** «2026-12-20» from <input type=date> → «20/12/2026», the format the server validates. */
const itDate = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v) ? `${v.slice(8, 10)}/${v.slice(5, 7)}/${v.slice(0, 4)}` : v;

async function call(body: unknown): Promise<{ ok: boolean; error?: string } & Partial<Preview & Saved>> {
  try {
    const res = await fetch("/api/admin/events/manual", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const data = await res.json().catch(() => null);
    if (!data) return { ok: false, error: "Risposta non valida dal server. Riprova." };
    return data;
  } catch {
    return { ok: false, error: "Connessione non riuscita: controlla la rete e riprova." };
  }
}

function PreviewList({ preview, skip, toggle }: { preview: Preview; skip: Set<number>; toggle?: (i: number) => void }) {
  return <div className="admin-preview" aria-live="polite">
    {preview.rows.map(r => {
      const state = !r.ok ? "error" : r.warnings.length ? "warn" : "ok";
      return <div key={r.index} className={`admin-preview__row ${state !== "ok" ? `admin-preview__row--${state}` : ""}`}>
        <span className={`admin-preview__badge admin-preview__badge--${state}`}>{state === "error" ? "Da correggere" : state === "warn" ? "Controlla" : "Pronto"}</span>
        <div>
          <h4>{preview.rows.length > 1 ? `Riga ${r.index + 2} · ` : ""}{r.title}</h4>
          {r.errors.length > 0 && <ul>{r.errors.map((e, i) => <li key={i}>{e}</li>)}</ul>}
          {r.warnings.length > 0 && <ul>{r.warnings.map((w, i) => <li key={i}>{w}</li>)}</ul>}
          {r.ok && toggle && <label className="admin-form__check" style={{ marginTop: 8, fontSize: 14 }}>
            <input type="checkbox" checked={!skip.has(r.index)} onChange={() => toggle(r.index)}/> Importa questo appuntamento
          </label>}
          {!r.ok && <p>Questa riga non verrà importata: correggila nel file e caricalo di nuovo, oppure inseriscila con il modulo singolo.</p>}
        </div>
      </div>;
    })}
  </div>;
}

function SavedNotice({ saved, reset }: { saved: Saved; reset: () => void }) {
  return <div className="admin-alert admin-alert--ok" role="status">
    <strong>{saved.created === 1 ? "Appuntamento inserito." : `${saved.created} appuntamenti inseriti.`}</strong> Sono nella coda «Da esaminare»: non sono ancora visibili al pubblico finché non li approvi e pubblichi.
    {saved.skipped > 0 && <> {saved.skipped} {saved.skipped === 1 ? "riga non è stata importata" : "righe non sono state importate"} (errori o esclusi da te).</>}
    <div className="admin-events__actions">
      {saved.createdRows.length === 1
        ? <Link className="admin-primary" href={`/admin/eventi/${saved.createdRows[0].id}`}>Controlla e pubblica →</Link>
        : <Link className="admin-primary" href="/admin/eventi?origine=manuale#pending-events">Vai agli appuntamenti da pubblicare →</Link>}
      <button type="button" className="admin-secondary" onClick={reset}>Inserisci un altro appuntamento</button>
    </div>
  </div>;
}

function SingleEvent() {
  const [values, setValues] = useState<Record<Field, string>>(EMPTY);
  const [multiDay, setMultiDay] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [preview, setPreview] = useState<Preview | null>(null);
  const [saved, setSaved] = useState<Saved | null>(null);
  const set = (f: Field) => (e: { target: { value: string } }) => { setValues(v => ({ ...v, [f]: e.target.value })); setPreview(null); };
  const row = () => ({ ...values, data_inizio: itDate(values.data_inizio), data_fine: multiDay ? itDate(values.data_fine) : "" });

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true); setError("");
    // A second click after the duplicate warning means «salva comunque».
    if (preview && preview.rows[0]?.ok) {
      const res = await call({ mode: "save", rows: [row()] });
      setBusy(false);
      if (!res.ok) { setError(res.error ?? "Salvataggio non riuscito."); return; }
      setSaved(res as Saved); return;
    }
    const check = await call({ mode: "preview", rows: [row()] });
    if (!check.ok || !check.rows) { setBusy(false); setError(check.error ?? "Controllo non riuscito."); return; }
    const r = check.rows[0];
    if (r.ok && !r.duplicate && r.warnings.length === 0) {
      const res = await call({ mode: "save", rows: [row()] });
      setBusy(false);
      if (!res.ok) { setError(res.error ?? "Salvataggio non riuscito."); return; }
      setSaved(res as Saved); return;
    }
    setBusy(false);
    setPreview(check as Preview);
  }

  if (saved) return <SavedNotice saved={saved} reset={() => { setSaved(null); setPreview(null); setValues(EMPTY); setMultiDay(false); }}/>;
  const needsFix = preview && !preview.rows[0]?.ok;
  return <form onSubmit={submit} noValidate>
    <p className="admin-events__hint">I campi con <span className="admin-form__required">*</span> sono obbligatori. Se non conosci l&apos;orario lascialo vuoto: l&apos;appuntamento sarà mostrato con la sola data.</p>
    <div className="admin-form">
      <label className="admin-form__wide">Titolo dell&apos;appuntamento <span className="admin-form__required">*</span>
        <input value={values.titolo} onChange={set("titolo")} required maxLength={300} placeholder="Es. Concerto di Natale del coro polifonico" aria-invalid={needsFix && !values.titolo ? true : undefined}/>
      </label>
      <label>Data <span className="admin-form__required">*</span><input type="date" value={values.data_inizio} onChange={set("data_inizio")} required/></label>
      <label>Ora di inizio <small>facoltativa</small><input type="time" value={values.ora_inizio} onChange={set("ora_inizio")}/></label>
      <label className="admin-form__check admin-form__wide"><input type="checkbox" checked={multiDay} onChange={e => { setMultiDay(e.target.checked); setPreview(null); }}/> Dura più giorni (es. una mostra o un mercatino)</label>
      {multiDay && <label>Ultimo giorno<input type="date" value={values.data_fine} onChange={set("data_fine")} min={values.data_inizio || undefined}/></label>}
      <label>Ora di fine <small>facoltativa</small><input type="time" value={values.ora_fine} onChange={set("ora_fine")}/></label>
      <label>Luogo <small>es. Teatro Vittorio Emanuele, Piazza Duomo</small><input value={values.luogo} onChange={set("luogo")} maxLength={300}/></label>
      <label>Comune<input value={values.comune} onChange={set("comune")} maxLength={120} placeholder="Es. Messina"/></label>
      <label>Organizzatore<input value={values.organizzatore} onChange={set("organizzatore")} maxLength={120}/></label>
      <label>Prezzo <small>un numero in euro, oppure «gratuito»</small><input value={values.prezzo} onChange={set("prezzo")} maxLength={20} placeholder="Es. 10 oppure gratuito"/></label>
      <label className="admin-form__wide">Link della fonte ufficiale <small>pagina dell&apos;organizzatore o del biglietto</small><input value={values.link} onChange={set("link")} maxLength={500} inputMode="url" placeholder="https://"/></label>
      <label className="admin-form__wide">Descrizione redazionale BIMARIS <small>con parole tue: non copiare testi protetti della fonte</small><textarea value={values.descrizione} onChange={set("descrizione")} maxLength={4000}/></label>
    </div>
    {error && <p className="admin-alert admin-alert--error" role="alert">{error}</p>}
    {preview && <PreviewList preview={preview} skip={new Set()}/>}
    <div className="admin-events__actions">
      <button className="admin-primary" type="submit" disabled={busy}>
        {busy ? "Controllo in corso…" : preview?.rows[0]?.ok ? "Inserisci comunque" : "Controlla e inserisci"}
      </button>
      <Link className="admin-secondary" href="/admin/eventi">Annulla</Link>
    </div>
  </form>;
}

function CsvImport() {
  const fileRef = useRef<HTMLInputElement>(null);
  const [csv, setCsv] = useState<string | null>(null);
  const [fileName, setFileName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [preview, setPreview] = useState<Preview | null>(null);
  const [skip, setSkip] = useState<Set<number>>(new Set());
  const [saved, setSaved] = useState<Saved | null>(null);
  const step = saved ? 3 : preview ? 2 : 1;

  async function choose(file: File | undefined) {
    setError(""); setPreview(null); setSaved(null);
    if (!file) return;
    if (file.size > 1_000_000) { setError("Il file è troppo grande (massimo 1 MB): dividilo in più file."); return; }
    if (/\.xlsx?$/i.test(file.name)) { setError("Questo è un file Excel: aprilo e usa «File › Salva con nome › CSV (delimitato dal separatore di elenco)», poi carica il file .csv."); return; }
    const text = await file.text();
    setFileName(file.name); setCsv(text); setBusy(true);
    const res = await call({ mode: "preview", csv: text });
    setBusy(false);
    if (!res.ok || !res.rows) { setError(res.error ?? "Controllo non riuscito."); return; }
    setPreview(res as Preview);
    setSkip(new Set(res.rows.filter(r => r.duplicate).map(r => r.index)));
  }

  async function importRows() {
    if (!csv) return;
    setBusy(true); setError("");
    const res = await call({ mode: "save", csv, skip: [...skip] });
    setBusy(false);
    if (!res.ok) { setError(res.error ?? "Importazione non riuscita."); return; }
    setSaved(res as Saved);
  }

  const reset = () => { setCsv(null); setPreview(null); setSaved(null); setFileName(""); if (fileRef.current) fileRef.current.value = ""; };
  const selected = preview ? preview.rows.filter(r => r.ok && !skip.has(r.index)).length : 0;
  return <div>
    <ol className="admin-steps" aria-label="Passaggi dell'importazione">
      <li aria-current={step === 1 ? "step" : undefined}>Scarica il modello, compilalo con Excel o Fogli Google e salvalo come CSV.</li>
      <li aria-current={step === 2 ? "step" : undefined}>Carica il file: BIMARIS controlla ogni riga e segnala errori e doppioni.</li>
      <li aria-current={step === 3 ? "step" : undefined}>Conferma: gli appuntamenti validi entrano in «Da esaminare».</li>
    </ol>
    {saved ? <SavedNotice saved={saved} reset={reset}/> : <>
      <div className="admin-events__actions" style={{ marginTop: 0 }}>
        <a className="admin-secondary" href="/admin/eventi/modello-csv" download>Scarica il modello CSV</a>
        <label className="admin-primary" style={{ cursor: "pointer" }}>
          {fileName ? "Carica un altro file" : "Scegli il file CSV"}
          <input ref={fileRef} type="file" accept=".csv,text/csv" onChange={e => choose(e.target.files?.[0])} style={{ position: "absolute", opacity: 0, width: 1, height: 1 }}/>
        </label>
      </div>
      <p className="admin-events__hint" style={{ marginTop: 12 }}>Colonne obbligatorie: <strong>titolo</strong> e <strong>data_inizio</strong> (GG/MM/AAAA). Facoltative: ora_inizio, data_fine, ora_fine, luogo, comune, organizzatore, prezzo, link, descrizione. Massimo 300 appuntamenti per file.</p>
      {busy && <p className="admin-alert admin-alert--warn" role="status">Controllo del file in corso…</p>}
      {error && <p className="admin-alert admin-alert--error" role="alert">{error}</p>}
      {preview && <>
        <div className={`admin-alert ${preview.summary.invalid ? "admin-alert--warn" : "admin-alert--ok"}`} role="status">
          <strong>{fileName}</strong>: {preview.summary.total} righe lette, {preview.summary.valid} pronte, {preview.summary.invalid} da correggere{preview.summary.duplicates ? `, ${preview.summary.duplicates} possibili doppioni (esclusi: puoi includerli spuntandoli)` : ""}.
          {preview.summary.invalid > 0 && <> Le righe da correggere non bloccano le altre.</>}
          {preview.ignoredColumns.length > 0 && <> Colonne non riconosciute e ignorate: {preview.ignoredColumns.join(", ")}.</>}
        </div>
        <PreviewList preview={preview} skip={skip} toggle={i => setSkip(s => { const n = new Set(s); if (n.has(i)) n.delete(i); else n.add(i); return n; })}/>
        <div className="admin-events__actions">
          <button className="admin-primary" type="button" disabled={busy || selected === 0} onClick={importRows}>
            {selected === 0 ? "Nessun appuntamento selezionato" : `Importa ${selected} ${selected === 1 ? "appuntamento" : "appuntamenti"}`}
          </button>
          <button className="admin-secondary" type="button" onClick={reset}>Annulla</button>
        </div>
      </>}
    </>}
  </div>;
}

export default function ManualEventsForm() {
  const [tab, setTab] = useState<"single" | "csv">("single");
  return <>
    <div className="admin-tabs" role="tablist" aria-label="Modalità di inserimento">
      <button type="button" role="tab" aria-selected={tab === "single"} onClick={() => setTab("single")}>Un appuntamento</button>
      <button type="button" role="tab" aria-selected={tab === "csv"} onClick={() => setTab("csv")}>Più appuntamenti da file</button>
    </div>
    <div role="tabpanel">{tab === "single" ? <SingleEvent/> : <CsvImport/>}</div>
  </>;
}
