"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { track } from "@/lib/analytics";

export function AnalyticsClickTracker() {
  const pathname = usePathname();
  useEffect(() => {
    if (pathname === "/privacy-questionario" || pathname === "/questionario-cittadini" || pathname.startsWith("/questionario-cittadini/")) return;
    const onClick = (event: MouseEvent) => {
      const target = event.target as Element | null;
      const anchor = target?.closest("a") as HTMLAnchorElement | null;
      if (!anchor?.href) return;
      // Links that already send their own, attributed event (operator, experience)
      // are marked so the same click is not counted twice.
      if (anchor.hasAttribute("data-analytics-tracked")) return;

      const href = anchor.href;
      const label = (anchor.textContent ?? "").trim().slice(0, 120) || null;

      if (href.startsWith("tel:")) {
        track("phone_click", { label });
        return;
      }

      if (/wa\.me|whatsapp\.com/i.test(href)) {
        track("whatsapp_click", { label });
        return;
      }

      if (/instagram\.com/i.test(href)) {
        track("instagram_click", { label });
        return;
      }

      if (/google\.[^/]+\/maps|maps\.google\./i.test(href)) {
        track("directions_click", { label });
        return;
      }

      try {
        const url = new URL(href);
        if (url.origin !== window.location.origin && ["http:", "https:"].includes(url.protocol)) {
          track("website_click", { host: url.hostname, label });
        }
      } catch {
        // Ignore malformed links: analytics must never affect navigation.
      }
    };

    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, [pathname]);

  return null;
}
