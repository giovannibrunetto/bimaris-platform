import "server-only";

/**
 * «Leggi ora» for MAI sources. Only channels that may run on demand are offered:
 * - Instagram sources (IG:<account>): the Instagram worker of bimaris-mai-lab (main);
 * - sites added from the admin panel (origin admin): the ADMIN lot of the A10 acquisition
 *   (branch dt/mai-as-b02-03-a06), same limits as the signed lots.
 * Registry Master web sources run only inside their signed mandates, so nothing extra starts from here.
 */
export const MAI_INSTAGRAM_WORKFLOW = "mai-instagram-daily.yml";
export const MAI_SITES_WORKFLOW = "mai-a10-acquire.yml";
export const MAI_SITES_REF = "dt/mai-as-b02-03-a06";

export function maiRunChannel(sourceId: string, origin?: string | null): "instagram" | "admin" | "web" {
  if (sourceId.startsWith("IG:")) return "instagram";
  return origin === "admin" ? "admin" : "web";
}

export function instagramAccount(sourceId: string): string | null {
  const account = sourceId.slice(3);
  return /^[A-Za-z0-9._]{1,30}$/.test(account) ? account : null;
}

async function dispatch(workflow: string, ref: string, inputs: Record<string, string>, fetcher: typeof fetch): Promise<boolean> {
  const token = process.env.MAI_GITHUB_DISPATCH_TOKEN;
  const repo = process.env.MAI_GITHUB_REPO ?? "giovannibrunetto/bimaris-mai-lab";
  if (!token || !/^[\w.-]+\/[\w.-]+$/.test(repo)) return false;
  try {
    const res = await fetcher(`https://api.github.com/repos/${repo}/actions/workflows/${workflow}/dispatches`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28", "Content-Type": "application/json" },
      body: JSON.stringify({ ref, inputs }),
      signal: AbortSignal.timeout(10_000),
    });
    return res.status === 204;
  } catch {
    return false;
  }
}

/** Starts the Instagram worker for one account. Returns false when dispatch is not configured or fails. */
export function dispatchInstagramRun(account: string, fetcher: typeof fetch = fetch): Promise<boolean> {
  return dispatch(MAI_INSTAGRAM_WORKFLOW, "main", { accounts: account }, fetcher);
}

/** Reads one site added from the admin panel now (ADMIN lot), events to «Da esaminare». */
export function dispatchAdminSiteRun(sourceId: string, fetcher: typeof fetch = fetch): Promise<boolean> {
  if (!/^ADMIN:[A-Za-z0-9._-]{3,74}$/.test(sourceId)) return Promise.resolve(false);
  return dispatch(MAI_SITES_WORKFLOW, MAI_SITES_REF, { mandate: "admin", ingest: "true", sources: sourceId }, fetcher);
}
