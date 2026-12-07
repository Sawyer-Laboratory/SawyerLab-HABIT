/**
 * Public origin of this Next.js app (scheme + host, no path).
 * Used for server-side fetch() to this app's own API routes (e.g. /api/evaluate-position).
 */
export function getAppOrigin(): string {
  const raw =
    process.env.APP_URL?.trim() ||
    process.env.NEXT_PUBLIC_APP_URL?.trim() ||
    "http://localhost:3000"
  return raw.replace(/\/$/, "")
}
