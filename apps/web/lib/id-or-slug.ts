/**
 * Admin pages accept either a UUID or a slug in the URL. The value is matched against ONE column
 * with .eq(), never interpolated into a PostgREST .or() filter (no filter injection, no uuid cast error).
 */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const SLUG = /^[a-z0-9][a-z0-9-]{0,159}$/i;

export function idOrSlug(value: string): { column: "id" | "slug"; value: string } | null {
  if (UUID.test(value)) return { column: "id", value: value.toLowerCase() };
  if (SLUG.test(value)) return { column: "slug", value };
  return null;
}
