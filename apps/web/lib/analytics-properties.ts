/** M12: only flat, small property objects are stored (max 20 keys, short strings, numbers, booleans). */
export function cleanAnalyticsProperties(value: unknown): Record<string, string | number | boolean | null> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const out: Record<string, string | number | boolean | null> = {};
  for (const [key, v] of Object.entries(value).slice(0, 20)) {
    if (!/^[a-z0-9_]{1,40}$/i.test(key)) continue;
    if (typeof v === "string") out[key] = v.slice(0, 200);
    else if ((typeof v === "number" && Number.isFinite(v)) || typeof v === "boolean" || v === null) out[key] = v;
  }
  return out;
}

