import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { createServerOnlyFn } from "@tanstack/react-start";

/**
 * Server-only Supabase administrative client.
 *
 * Security boundaries:
 * - Wrapped with TanStack Start's `createServerOnlyFn` so it is stripped from client bundles.
 * - Reads `SUPABASE_SECRET_KEY` strictly from server `process.env` (never `VITE_` or `import.meta.env`).
 * - Disables session persistence, auto-refresh, and URL detection.
 */
const createAdminClientInternal = createServerOnlyFn((): SupabaseClient | null => {
  if (typeof window !== "undefined") {
    throw new Error("getSupabaseAdminClient must never be called in a browser environment.");
  }

  const url =
    (typeof process !== "undefined" ? process.env["VITE_SUPABASE_URL"] : undefined) ||
    import.meta.env["VITE_SUPABASE_URL"];
  const secretKey =
    typeof process !== "undefined" ? process.env["SUPABASE_SECRET_KEY"] : undefined;

  if (!url || !secretKey) {
    return null;
  }

  const trimmedSecret = secretKey.trim();
  if (!trimmedSecret || trimmedSecret.startsWith("sb_publishable_")) {
    throw new Error("Invalid server Supabase administrative key configuration.");
  }

  return createClient(url, trimmedSecret, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
});

export function getSupabaseAdminClient(): SupabaseClient | null {
  if (typeof window !== "undefined") {
    throw new Error("getSupabaseAdminClient must never be called in a browser environment.");
  }
  return createAdminClientInternal();
}
