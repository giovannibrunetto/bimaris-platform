"use client";

import { useState, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { readConsent, saveConsent, type ConsentState } from "@/lib/analytics";
import { useLang } from "@/components/LanguageSwitcher";
import { consentText } from "@/lib/i18n";

const allOn: ConsentState = { analytics: true, personalization: true, marketing: true };
const allOff: ConsentState = { analytics: false, personalization: false, marketing: false };

function subscribeConsent(callback: () => void) {
  window.addEventListener("bimaris-consent-changed", callback);
  return () => window.removeEventListener("bimaris-consent-changed", callback);
}

function getConsentSnapshot() {
  return readConsent() ? "set" : "unset";
}

function getServerConsentSnapshot() {
  return "loading";
}

export function ConsentBanner() {
  const pathname = usePathname();
  const consentStatus = useSyncExternalStore(
    subscribeConsent,
    getConsentSnapshot,
    getServerConsentSnapshot,
  );
  const [details, setDetails] = useState(false);
  const [state, setState] = useState<ConsentState>({ analytics: true, personalization: false, marketing: false });
  const t = consentText[useLang()];

  if (pathname === "/privacy-questionario" || pathname === "/questionario-cittadini" || pathname.startsWith("/questionario-cittadini/") || consentStatus !== "unset") return null;

  const commit = (value: ConsentState) => {
    saveConsent(value);
  };

  return (
    <div className="consent" role="dialog" aria-label={t.label}>
      <div>
        <strong>{t.title}</strong>
        <p>{t.text}</p>
      </div>
      {details && (
        <div className="consent-options">
          <label><input type="checkbox" checked readOnly /> {t.necessary}</label>
          <label><input type="checkbox" checked={state.analytics} onChange={e => setState({ ...state, analytics: e.target.checked })} /> Analytics</label>
          <label><input type="checkbox" checked={state.personalization} onChange={e => setState({ ...state, personalization: e.target.checked })} /> {t.personalization}</label>
          <label><input type="checkbox" checked={state.marketing} onChange={e => setState({ ...state, marketing: e.target.checked })} /> Marketing</label>
        </div>
      )}
      <div className="consent-actions">
        <button className="button ghost" onClick={() => setDetails(v => !v)}>{t.customize}</button>
        <button className="button ghost" onClick={() => commit(allOff)}>{t.onlyNecessary}</button>
        {details ? (
          <button className="button" onClick={() => commit(state)}>{t.save}</button>
        ) : (
          <button className="button" onClick={() => commit(allOn)}>{t.acceptAll}</button>
        )}
      </div>
    </div>
  );
}
