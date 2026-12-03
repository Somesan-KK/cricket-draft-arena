import { createFileRoute } from "@tanstack/react-router";
import type { EmailOtpType } from "@supabase/supabase-js";
import { getSafeRedirectPath } from "@/lib/auth/redirect";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import { AuthCardShell } from "@/components/auth/auth-card-shell";

const ALLOWED_OTP_TYPES = new Set<EmailOtpType>([
  "signup",
  "invite",
  "magiclink",
  "recovery",
  "email_change",
  "email",
]);

function redirectToLoginError(code: string): Response {
  return new Response(null, {
    status: 302,
    headers: {
      Location: `/login?error=${encodeURIComponent(code)}`,
    },
  });
}

export const Route = createFileRoute("/auth/callback")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const code = url.searchParams.get("code");
        const tokenHash = url.searchParams.get("token_hash");
        const otpType = url.searchParams.get("type");
        const oauthError = url.searchParams.get("error");
        const rawNext = url.searchParams.get("next");

        const defaultNext = otpType === "recovery" ? "/reset-password" : "/hub";
        const safeNext = getSafeRedirectPath(rawNext, defaultNext);

        if (oauthError) {
          return redirectToLoginError(
            oauthError === "access_denied" ? "oauth_cancelled" : "exchange_failed",
          );
        }

        const supabase = getSupabaseServerClient();
        if (!supabase) {
          return redirectToLoginError("not_configured");
        }

        if (tokenHash && otpType && ALLOWED_OTP_TYPES.has(otpType as EmailOtpType)) {
          const { error: otpError } = await supabase.auth.verifyOtp({
            token_hash: tokenHash,
            type: otpType as EmailOtpType,
          });
          if (otpError) {
            return redirectToLoginError("verification_failed");
          }
          return new Response(null, {
            status: 302,
            headers: { Location: safeNext },
          });
        }

        if (!code) {
          return redirectToLoginError("missing_code");
        }

        const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
        if (exchangeError) {
          return redirectToLoginError("exchange_failed");
        }

        return new Response(null, {
          status: 302,
          headers: { Location: safeNext },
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
