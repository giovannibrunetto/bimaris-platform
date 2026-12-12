"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useLang } from "@/components/LanguageSwitcher";
import { bilingual } from "@/lib/i18n";

const text = bilingual({
  it: { label: "Ritorno alla tua area", operator: "← Torna all’Area Operatore", personal: "← Torna all’Area personale" },
  en: { label: "Back to your area", operator: "← Back to the Business area", personal: "← Back to My account" },
});

export function ContextualReturnLink() {
  const pathname = usePathname();
  const t = text[useLang()];
  const params = useSearchParams();
  const origin = params.get("da");
  const detail = /^\/(cultura|borghi|storie-miti-leggende|operatori|esperienze|sapori-territori|appuntamenti)\/[^/]+\/?$/.test(pathname);
  const operatorWorkspace = pathname.startsWith("/area-operatore/");
  const operatorOrigin = detail && origin === "area-operatore" &&
    !(pathname.startsWith("/esperienze/") && params.has("operatore"));
  const profileOrigin = detail && origin === "profilo" &&
    !pathname.startsWith("/cultura/") && !pathname.startsWith("/operatori/") &&
    !(pathname.startsWith("/esperienze/") && params.has("operatore"));

  if (!operatorWorkspace && !operatorOrigin && !profileOrigin) return null;

  const inOperatorFlow = operatorWorkspace || operatorOrigin;
  return (
    <nav className="section" aria-label={t.label} style={{ paddingBlock: "16px 24px" }}>
      <Link className="text-link" href={inOperatorFlow ? "/area-operatore" : "/profilo"}>
        {inOperatorFlow ? t.operator : t.personal}
      </Link>
    </nav>
  );
}
