import "server-only";

/**
 * «Esegui ora» for MAI sources. Only channels that may run on demand are offered:
 * Instagram sources (IG:<account>) are read by the daily Instagram worker of bimaris-mai-lab,
 * which can also be started at once through GitHub workflow_dispatch. Web sources run only
 * inside their signed weekly mandates, so no extra acquisition is started from here.
 */
export const MAI_INSTAGRAM_WORKFLOW = "mai-instagram-daily.yml";

export function maiRunChannel(sourceId: string): "instagram" | "web" {
  return sourceId.startsWith("IG:") ? "instagram" : "web";
}

export function instagramAccount(sourceId: string): string | null {
  const account = sourceId.slice(3);
  return /^[A-Za-z0-9._]{1,30}$/.test(account) ? account : null;
}

/** Starts the Instagram worker for one account. Returns false when dispatch is not configured or fails. */
export async function dispatchInstagramRun(account: string, fetcher: typeof fetch = fetch): Promise<boolean> {
  const token = process.env.MAI_GITHUB_DISPATCH_TOKEN;
  const repo = process.env.MAI_GITHUB_REPO ?? "giovannibrunetto/bimaris-mai-lab";
  if (!token || !/^[\w.-]+\/[\w.-]+$/.test(repo)) return false;
  try {
    const res = await fetcher(`https://api.github.com/repos/${repo}/actions/workflows/${MAI_INSTAGRAM_WORKFLOW}/dispatches`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28", "Content-Type": "application/json" },
      body: JSON.stringify({ ref: "main", inputs: { accounts: account } }),
      signal: AbortSignal.timeout(10_000),
    });
    return res.status === 204;
  } catch {
    return false;
  }
}
