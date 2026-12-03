import { createServerClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getCookies, getRequestProtocol, setCookie } from "@tanstack/react-start/server";

function getServerSupabaseEnv(): { url: string; publishableKey: string } | null {
  const url = process.env["VITE_SUPABASE_URL"] || import.meta.env["VITE_SUPABASE_URL"];
  const publishableKey =
    process.env["VITE_SUPABASE_PUBLISHABLE_KEY"] ||
    import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"];

  if (!url || !publishableKey) return null;
  return { url, publishableKey };
}

export function getSupabaseServerClient(): SupabaseClient | null {
  const env = getServerSupabaseEnv();
  if (!env) return null;

  let isHttps = false;
  try {
    isHttps = getRequestProtocol({ xForwardedProto: true }) === "https";
  } catch {
    isHttps = false;
  }

  return createServerClient(env.url, env.publishableKey, {
    cookies: {
      getAll() {
        const record = getCookies();
        return Object.entries(record).map(([name, value]) => ({ name, value }));
      },
      setAll(cookiesToSet) {
        for (const { name, value, options } of cookiesToSet) {
          setCookie(name, value, {
            path: options.path ?? "/",
            ...(options.domain ? { domain: options.domain } : {}),
            ...(options.maxAge !== undefined ? { maxAge: options.maxAge } : {}),
            ...(options.expires ? { expires: options.expires } : {}),
            ...(options.httpOnly !== undefined ? { httpOnly: options.httpOnly } : {}),
            sameSite: options.sameSite ?? "lax",
            secure: options.secure ?? isHttps,
          });
        }
      },
    },
  });
}
