// Which Supabase project is which. Shared by server and browser code (no secrets here).
//
// Since 12/12/2026 the former Staging project (nzdeoimwikhoidtladnu) is the Production
// database of www.bimarisnet.it. Preview deployments use a separate test project whose
// address is set in NEXT_PUBLIC_BIMARIS_STAGING_SUPABASE_URL; until it is set, nothing
// counts as Staging and every staging-only feature stays closed (fail closed).
// The citizen survey still lives in its own project (vhvccwvcqdhiovpopsze).

export const PRODUCTION_SUPABASE_URL = "https://nzdeoimwikhoidtladnu.supabase.co";
export const PRODUCTION_SUPABASE_REF = "nzdeoimwikhoidtladnu";
export const SURVEY_SUPABASE_URL = "https://vhvccwvcqdhiovpopsze.supabase.co";

const PROJECT_URL = /^https:\/\/([a-z]{20})\.supabase\.co$/;

/** Address of the test database used by Preview deployments, or null when not configured. */
export function stagingSupabaseUrl(value: string | undefined = process.env.NEXT_PUBLIC_BIMARIS_STAGING_SUPABASE_URL): string | null {
  if (!value || !PROJECT_URL.test(value)) return null;
  if (value === PRODUCTION_SUPABASE_URL || value === SURVEY_SUPABASE_URL) return null;
  return value;
}

export function isStagingSupabaseUrl(url: string | undefined | null): boolean {
  const staging = stagingSupabaseUrl();
  return !!url && !!staging && url === staging;
}

/** Projects where BIMARIS admin accounts live: Production and, when configured, Staging. */
export function isAdminSupabaseUrl(url: string | undefined | null): boolean {
  return url === PRODUCTION_SUPABASE_URL || isStagingSupabaseUrl(url);
}
