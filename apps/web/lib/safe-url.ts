/**
 * External links shown on BIMARIS pages: only http(s), no embedded credentials.
 * Returns the normalized href, or null when the value must not become a link.
 */
export function safeHttpUrl(value: unknown, options: { addScheme?: boolean } = {}): string | null {
  if (typeof value !== "string") return null;
  let raw = value.trim();
  if (!raw || raw.length > 2000) return null;
  if (options.addScheme && !/^[a-z][a-z0-9+.-]*:/i.test(raw)) raw = `https://${raw}`;
  try {
    const url = new URL(raw);
    if ((url.protocol !== "https:" && url.protocol !== "http:") || url.username || url.password || !url.hostname.includes(".")) return null;
    return url.href;
  } catch {
    return null;
  }
}

/** Instagram handle or profile URL → profile URL on instagram.com, or null. */
export function safeInstagramUrl(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const handle = value.trim().replace(/^@/, "");
  if (/^[A-Za-z0-9._]{1,30}$/.test(handle)) return `https://www.instagram.com/${handle}/`;
  const url = safeHttpUrl(value, { addScheme: true });
  if (!url) return null;
  const host = new URL(url).hostname.toLowerCase();
  return host === "instagram.com" || host.endsWith(".instagram.com") ? url : null;
}
