import { ContextualReturnLink } from "@/components/ContextualReturnLink";
import type { Metadata } from "next";
import { Suspense } from "react";
import "./globals.css";
import "./brand.css";
import "./map-mobile.css";
import "./map-mobile-layout-fix.css";
import "./personal-access-mobile.css";
import "./home-mobile.css";
import "./home-polish.css";
import "./onboarding-polish.css";
import "./profile-polish.css";
import "./foundation.css";
import "./home-a3.css";
import "./a11-foundation.css";
import "./map-route-polish.css";
import "./section-hero-uniform.css";
import "./culture-detail-compact.css";
import "./ux-brand-05-hero.css";
import "./action-roles.css";
import "./lang-switch.css";
import { SiteHeader, SiteFooter } from "@/components/SiteChrome";
import { hasPublishedExperiences } from "@/lib/experience-availability";
import { ConsentBanner } from "@/components/ConsentBanner";
import { AnalyticsTracker } from "@/components/AnalyticsTracker";
import { AnalyticsClickTracker } from "@/components/AnalyticsClickTracker";
import { isPrelaunchEnabled, isIsolatedSurveyDeployment } from "@/lib/prelaunch-mode";
import { SITE_URL, publicRobotsMetadata, serializeJsonLd } from "@/lib/seo";

const organizationJsonLd = {
  "@context": "https://schema.org",
  "@type": "Organization",
  "@id": `${SITE_URL}/#organization`,
  name: "BIMARIS",
  url: SITE_URL,
};

const websiteJsonLd = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  "@id": `${SITE_URL}/#website`,
  name: "BIMARIS",
  url: SITE_URL,
  publisher: { "@id": `${SITE_URL}/#organization` },
  inLanguage: "it-IT",
};

export function generateMetadata(): Metadata {
  const prelaunch = isPrelaunchEnabled() || isIsolatedSurveyDeployment();

  return {
    metadataBase: new URL(SITE_URL),
    title: prelaunch ? "BIMARIS STA ARRIVANDO" : "BIMARIS",
    description: prelaunch
      ? "BIMARIS STA ARRIVANDO"
      : "Scopri esperienze, luoghi, percorsi e operatori del territorio con BIMARIS.",
    robots: publicRobotsMetadata(),
  };
}

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const prelaunch = isPrelaunchEnabled() || isIsolatedSurveyDeployment();
  const hasExperiences = prelaunch ? false : await hasPublishedExperiences().catch(() => false);
  return (
    <html lang="it">
      <body>
        {!isIsolatedSurveyDeployment() && <script id="bimaris-organization-jsonld" type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(organizationJsonLd) }} />}
        {!isIsolatedSurveyDeployment() && <script id="bimaris-website-jsonld" type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(websiteJsonLd) }} />}
        {prelaunch ? (
          <main><Suspense fallback={null}>{children}</Suspense></main>
        ) : (
          <>
            {/* Only components that read search params sit inside a Suspense boundary:
                a single root boundary made every page bail out to client rendering
                (empty server HTML: no content for crawlers, slower first paint). */}
            <SiteHeader hasExperiences={hasExperiences} />
            <Suspense fallback={null}><AnalyticsTracker /></Suspense>
            <Suspense fallback={null}><AnalyticsClickTracker /></Suspense>
            <main>
              <Suspense fallback={null}>{children}</Suspense>
              <Suspense fallback={null}><ContextualReturnLink /></Suspense>
            </main>
            <SiteFooter />
            <ConsentBanner />
          </>
        )}
      </body>
    </html>
  );
}
