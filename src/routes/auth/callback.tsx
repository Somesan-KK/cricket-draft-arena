import { createFileRoute } from "@tanstack/react-router";
import { getSafeRedirectPath } from "@/lib/auth/redirect";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import { AuthCardShell } from "@/components/auth/auth-card-shell";

export const Route = createFileRoute("/auth/callback")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const code = url.searchParams.get("code");
        const oauthError = url.searchParams.get("error");
        const errorDescription = url.searchParams.get("error_description");
        const safeNext = getSafeRedirectPath(url.searchParams.get("next"), "/hub");

        if (oauthError) {
          const reason =
            oauthError === "access_denied"
              ? "oauth_cancelled"
              : errorDescription || "Unable to complete sign-in.";
          return new Response(null, {
            status: 302,
            headers: {
              Location: `/login?error=${encodeURIComponent(reason)}`,
            },
          });
        }

        if (!code) {
          return new Response(null, {
            status: 302,
            headers: {
              Location: `/login?error=${encodeURIComponent("Missing authentication verification code.")}`,
            },
          });
        }

        const supabase = getSupabaseServerClient();
        if (!supabase) {
          return new Response(null, {
            status: 302,
            headers: {
              Location: `/login?error=${encodeURIComponent("Authentication is not configured in this environment.")}`,
            },
          });
        }

        const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
        if (exchangeError) {
          return new Response(null, {
            status: 302,
            headers: {
              Location: `/login?error=${encodeURIComponent(exchangeError.message || "Authentication link expired or invalid.")}`,
            },
          });
        }

        return new Response(null, {
          status: 302,
          headers: {
            Location: safeNext,
          },
        });
      },
    },
  },
  component: AuthCallbackFallback,
});

function AuthCallbackFallback() {
  return (
    <AuthCardShell title="Signing In" subtitle="Completing verification" backTo="/hub">
      <p className="text-sm text-text-muted">Completing your sign-in, please wait…</p>
    </AuthCardShell>
  );
}
