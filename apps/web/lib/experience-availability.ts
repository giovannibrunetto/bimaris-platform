import "server-only";
import { unstable_cache } from "next/cache";
import { getPublishedExperiences } from "@/data/live";

// The «Esperienze da prenotare» menu link appears only once at least one experience is public.
// Cached for 5 minutes so the header does not query the database on every page.
export const hasPublishedExperiences = unstable_cache(
  async () => (await getPublishedExperiences()).length > 0,
  ["has-published-experiences"],
  { revalidate: 300 },
);
