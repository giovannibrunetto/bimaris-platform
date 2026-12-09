"use client";

import { useEffect, useState } from "react";
import { createBrowserClient } from "@supabase/ssr";

const STAGING_HOST = "nzdeoimwikhoidtladnu.supabase.co";

function authClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key || new URL(url).hostname !== STAGING_HOST) return null;
  return createBrowserClient(url, key, { auth: { detectSessionInUrl: false } });
}

/** The list of accounts allowed here lives on the server (M10), not in this bundle. */
async function recoveryAllowed(): Promise<boolean> {
  try {
    const res = await fetch("/api/admin/recovery-eligibility", { cache: "no-store", credentials: "same-origin" });
    const data = await res.json() as { allowed?: boolean };
    return data.allowed === true;
  } catch {
    return false;
  }
}

export default function AdminPasswordRecovery() {
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [recovery, setRecovery] = useState(false);
  const [rateLimited, setRateLimited] = useState(false);

  useEffect(() => {
    const supabase = authClient();
    if (!supabase) { setMessage("Recupero disponibile solo in Staging."); return; }
    let active = true;
    // This page handles the PKCE code explicitly. Automatic URL detection
    // is disabled to prevent consuming the one-time code twice.
    // PKCE returns an authorization code in the URL. Exchange it explicitly
    // before exposing the password form. A normal authenticated session
    // never grants recovery intent.
    const params = new URLSearchParams(window.location.search);
    const code = params.get("code");
    if (code) {
      window.history.replaceState({}, "", window.location.pathname);
      void supabase.auth.exchangeCodeForSession(code).then(async ({ error }) => {
        if (!active) return;
        if (error) {
          setMessage("Collegamento di recupero non valido o scaduto.");
          return;
        }
        const allowed = await recoveryAllowed();
        if (!active) return;
        if (allowed) {
          setRecovery(true);
        } else {
          setMessage("Recupero non autorizzato per questo account di collaudo.");
        }
      });
    }
    setReady(true);
    return () => { active = false; };
  }, []);

  async function requestReset(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const supabase = authClient();
    if (!supabase || busy || rateLimited) return;
    setBusy(true); setMessage("");
    const email = String(new FormData(event.currentTarget).get("email") ?? "").trim();
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: window.location.origin + "/admin/reset-password",
    });
    if (error?.status === 429 || error?.code === "over_email_send_rate_limit") {
      setRateLimited(true);
      setMessage("Limite email raggiunto (HTTP 429). Non ripetere la richiesta.");
    } else if (error) {
      setMessage("Errore Supabase: " + (error.code ?? String(error.status ?? "sconosciuto")) + ". Richiesta non completata.");
    } else {
      setMessage("Se l'indirizzo è registrato, riceverai un link per reimpostare la password.");
    }
    setBusy(false);
  }

  async function updatePassword(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const supabase = authClient();
    if (!supabase || busy || !recovery) return;
    const form = new FormData(event.currentTarget);
    const password = String(form.get("password") ?? "");
    const confirm = String(form.get("confirm") ?? "");
    if (password.length < 12 || password !== confirm) { setMessage("Usa almeno 12 caratteri e conferma la stessa password."); return; }
    setBusy(true); setMessage("");
    // DS-MFA-01: this temporary recovery page is authorized for the synthetic test account only.
    if (!(await recoveryAllowed())) {
      setMessage("Recupero non autorizzato per questo account di collaudo.");
      setBusy(false);
      return;
    }
    const { error } = await supabase.auth.updateUser({ password });
    if (error) { setMessage("Impossibile aggiornare la password. Richiedi un nuovo link."); setBusy(false); return; }
    const { error: signOutError } = await supabase.auth.signOut({ scope: "global" });
    if (signOutError) {
      setMessage("Password aggiornata, ma la chiusura delle sessioni non è riuscita. Non utilizzare questa sessione; contatta la Direzione Tecnica.");
      setBusy(false);
      return;
    }
    window.location.replace("/admin/login");
  }

  return <main style={{maxWidth:480,margin:"8vh auto",padding:24,fontFamily:"Arial,sans-serif"}}>
    <h1>Recupero password amministratore</h1>
    <p>Ambiente di collaudo Staging. Non inserire credenziali di Production.</p>
    {recovery ? <form onSubmit={updatePassword}>
      <label>Nuova password <input name="password" type="password" autoComplete="new-password" minLength={12} required /></label>
      <label>Conferma password <input name="confirm" type="password" autoComplete="new-password" minLength={12} required /></label>
      <button disabled={busy} type="submit">Aggiorna password</button>
    </form> : <form onSubmit={requestReset}>
      <label>Email account di test <input name="email" type="email" autoComplete="email" required /></label>
      <button disabled={!ready || busy || rateLimited} type="submit">Invia link di recupero</button>
    </form>}
    {message && <p role="status">{message}</p>}
  </main>;
}
