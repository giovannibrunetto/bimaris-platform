"use client";

import { useRouter } from "next/navigation";
import { useEffect, useSyncExternalStore } from "react";
import { DEFAULT_LANG, LANG_CHANGE_EVENT, LANG_COOKIE, chromeText, parseLang, type Lang } from "@/lib/i18n";

function readCookieLang(): Lang {
  const match = document.cookie.match(new RegExp(`(?:^|; )${LANG_COOKIE}=([^;]*)`));
  return parseLang(match?.[1]);
}

function subscribe(onChange: () => void) {
  window.addEventListener(LANG_CHANGE_EVENT, onChange);
  return () => window.removeEventListener(LANG_CHANGE_EVENT, onChange);
}

function saveLang(lang: Lang) {
  document.cookie = `${LANG_COOKIE}=${lang}; Path=/; Max-Age=31536000; SameSite=Lax${location.protocol === "https:" ? "; Secure" : ""}`;
  window.dispatchEvent(new Event(LANG_CHANGE_EVENT));
}

/** The chosen language in client components (the header and footer stay statically rendered). */
export function useLang(): Lang {
  const lang = useSyncExternalStore(subscribe, readCookieLang, () => DEFAULT_LANG);
  useEffect(() => { document.documentElement.lang = lang; }, [lang]);
  return lang;
}

/** «IT | EN»: saves the choice for a year and re-renders the page in that language. */
export function LanguageSwitcher({ onChoose }: { onChoose?: () => void }) {
  const router = useRouter();
  const lang = useLang();
  const choose = (next: Lang) => {
    onChoose?.();
    if (next === lang) return;
    saveLang(next);
    router.refresh();
  };
  return (
    <div className="lang-switch" role="group" aria-label={chromeText[lang].language}>
      {(["it", "en"] as const).map(option => (
        <button
          key={option}
          type="button"
          lang={option}
          aria-pressed={lang === option}
          aria-label={option === "it" ? "Italiano" : "English"}
          onClick={() => choose(option)}
        >
          {option.toUpperCase()}
        </button>
      ))}
    </div>
  );
}
