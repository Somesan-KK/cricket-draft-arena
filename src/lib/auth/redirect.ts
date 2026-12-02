/**
 * Sanitize post-authentication redirect paths to prevent open redirects.
 * Only relative internal paths starting with a single "/" are permitted.
 */
export function getSafeRedirectPath(raw: string | null | undefined, fallback = "/hub"): string {
  if (!raw) return fallback;
  const trimmed = raw.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.startsWith("/\\")) {
    return fallback;
  }
  try {
    const parsed = new URL(trimmed, "https://willow.local");
    if (parsed.origin !== "https://willow.local") return fallback;
    // Prevent redirect loops back into auth callback
    if (parsed.pathname === "/auth/callback") return fallback;
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return fallback;
  }
}
