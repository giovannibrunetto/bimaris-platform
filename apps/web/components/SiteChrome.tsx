"use client";

import { usePathname } from "next/navigation";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";

const immersiveRoutes = new Set([
  "/privacy-questionario",
  "/questionario-cittadini",
  "/questionario-cittadini/collaudo",
  "/accedi/utente",
  "/accedi/operatore",
  "/profilo/onboarding",
  "/admin/reset-password",
]);

export function SiteHeader({ hasExperiences = false }: { hasExperiences?: boolean }) {
  const pathname = usePathname();
  if (immersiveRoutes.has(pathname)) return null;
  return <Header hasExperiences={hasExperiences} />;
}

export function SiteFooter() {
  const pathname = usePathname();
  if (immersiveRoutes.has(pathname)) return null;
  return <Footer />;
}
