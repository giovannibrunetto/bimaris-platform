import "server-only";

// Kept self-contained (tests load this file on its own); same values as lib/supabase-projects.ts.
// Since 12/12/2026 the former Staging project is the Production database. Preview uses the
// test project set in NEXT_PUBLIC_BIMARIS_STAGING_SUPABASE_URL; unset means no Staging admin.
const PRODUCTION_URL = "https://nzdeoimwikhoidtladnu.supabase.co";
const SURVEY_URL = "https://vhvccwvcqdhiovpopsze.supabase.co";
function stagingSupabaseUrl(value: string | undefined): string | null {
  if (!value || !/^https:\/\/[a-z]{20}\.supabase\.co$/.test(value)) return null;
  return value === PRODUCTION_URL || value === SURVEY_URL ? null : value;
}
const MAIN_PROJECT = "prj_KXD8HdV3hY2ipyN8DAdA7uhp6kgX";
const STAGING_ORIGINS = [
  "https://bimaris-platform-git-fix-dt16-is-347443-giovannibrunetto84-1508.vercel.app",
  "https://bimaris-platform-git-staging-giovannibrunetto84-1508.vercel.app",
  "https://bimaris-platform-git-integration-cb5b41-giovannibrunetto84-1508.vercel.app",
  "https://bimaris-platform-git-feat-mai-in-b55c60-giovannibrunetto84-1508.vercel.app",
] as const;
const PRODUCTION_ORIGINS = ["https://www.bimarisnet.it"] as const;

type AdminEnvironment = { supabaseUrl: string; loginOrigin: string; origins: readonly string[] };

/** Server-only environment policy. Production requires separate explicit authorization. */
export function resolveAdminEnvironment(env: NodeJS.ProcessEnv = process.env): AdminEnvironment | null {
  if (env.BIMARIS_SURVEY_PUBLIC_ONLY !== undefined || env.BIMARIS_SURVEY_PUBLIC_PROJECT_ID !== undefined) return null;
  if (env.VERCEL_PROJECT_ID && env.VERCEL_PROJECT_ID !== MAIN_PROJECT) return null;
  const url = env.NEXT_PUBLIC_SUPABASE_URL;
  const target = env.BIMARIS_ADMIN_ENVIRONMENT;
  const deployment = env.VERCEL_ENV;
  if (deployment === "production") {
    if (env.VERCEL_PROJECT_ID !== MAIN_PROJECT || target !== "production" ||
        env.BIMARIS_ADMIN_PRODUCTION_ENABLED !== "true" || url !== PRODUCTION_URL) return null;
    return { supabaseUrl: PRODUCTION_URL, loginOrigin: PRODUCTION_ORIGINS[0], origins: PRODUCTION_ORIGINS };
  }
  if (deployment !== "preview" && deployment !== "development" &&
      !(deployment === undefined && env.NODE_ENV === "development")) return null;
  const stagingUrl = stagingSupabaseUrl(env.NEXT_PUBLIC_BIMARIS_STAGING_SUPABASE_URL);
  if (!stagingUrl || (target !== undefined && target !== "staging") ||
      env.BIMARIS_ADMIN_PRODUCTION_ENABLED !== undefined || url !== stagingUrl) return null;
  // PR 93: only the dedicated preview alias may handle this branch's login.
  if (deployment === "preview" && env.VERCEL_GIT_COMMIT_REF === "release/produzione-20261212") {
    if (env.VERCEL_PROJECT_ID !== MAIN_PROJECT || target !== "staging" ||
        stagingUrl !== "https://xwppvmfkgmyzsvndkjlc.supabase.co") return null;
    const origin = "https://bimaris-platform-git-release-pro-a95763-giovannibrunetto84-1508.vercel.app";
    return { supabaseUrl: stagingUrl, loginOrigin: origin, origins: [origin] };
  }
  return { supabaseUrl: stagingUrl, loginOrigin: STAGING_ORIGINS[0], origins: STAGING_ORIGINS };
}
