import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";

let browserClient: SupabaseClient | null = null;

export function getSupabasePublicEnv(): { url: string; anonKey: string } | null {
  const url =
    import.meta.env["VITE_SUPABASE_URL"] ||
    (typeof process !== "undefined" ? process.env["VITE_SUPABASE_URL"] : undefined);
  const anonKey =
    import.meta.env["VITE_SUPABASE_ANON_KEY"] ||
    (typeof process !== "undefined" ? process.env["VITE_SUPABASE_ANON_KEY"] : undefined);

  if (!url || !anonKey) return null;
  return { url, anonKey };
}

export function isSupabaseConfigured(): boolean {
  return getSupabasePublicEnv() !== null;
}

export function getSupabaseBrowserClient(): SupabaseClient | null {
  if (typeof window === "undefined") return null;
  if (browserClient) return browserClient;

  const env = getSupabasePublicEnv();
  if (!env) return null;

  browserClient = createBrowserClient(env.url, env.anonKey);
  return browserClient;
}
