import React, { useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { AlertCircle, Loader2, LogIn } from "lucide-react";
import { AuthCardShell } from "@/components/auth/auth-card-shell";
import { GoogleOAuthButton } from "@/components/auth/google-oauth-button";
import { useAuth } from "@/components/auth/auth-provider";
import { getSafeRedirectPath } from "@/lib/auth/redirect";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

export const Route = createFileRoute("/login")({
  validateSearch: (search: Record<string, unknown>): { next?: string; error?: string } => ({
    ...(typeof search["next"] === "string" ? { next: search["next"] } : {}),
    ...(typeof search["error"] === "string" ? { error: search["error"] } : {}),
  }),
  component: LoginPage,
});

const CALLBACK_ERROR_MESSAGES: Record<string, string> = {
  oauth_cancelled: "Google sign-in was cancelled. You can try again or continue as a guest.",
  missing_code: "Authentication verification code was missing or expired. Please try again.",
  exchange_failed: "Unable to verify your authentication link. Please sign in again.",
  verification_failed: "Email verification or recovery link is invalid or has expired.",
  not_configured: "Authentication is not configured in this environment yet.",
};

function formatCallbackError(code?: string): string | null {
  if (!code) return null;
  return CALLBACK_ERROR_MESSAGES[code] ?? "Unable to complete sign-in. Please try again.";
}

function LoginPage() {
  const search = Route.useSearch();
  const navigate = useNavigate();
  const { configured, user, refreshAuth } = useAuth();
  const safeNext = getSafeRedirectPath(search.next, "/hub");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(() => formatCallbackError(search.error));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      setError("Authentication is not configured in this environment yet.");
      return;
    }

    setLoading(true);
    const { error: signInError } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });

    if (signInError) {
      setLoading(false);
      setError(signInError.message || "Invalid email or password.");
      return;
    }

    await refreshAuth();
    setLoading(false);
    await navigate({ to: safeNext });
  };

  return (
    <AuthCardShell title="Sign In" subtitle="Enter the Pavilion" backTo="/hub" backLabel="Game Room">
      {!configured && (
        <div className="mb-4 rounded-xl border border-accent-gold/40 bg-accent-gold/10 p-3 text-xs text-text">
          Supabase authentication environment variables are not configured here yet. You can still
          play Draft XI freely as a guest.
        </div>
      )}

      {user ? (
        <div className="space-y-4">
          <p className="text-sm text-text-muted">
            You are already signed in{user.email ? ` as ${user.email}` : ""}.
          </p>
          <div className="flex gap-2">
            <Link
              to="/profile"
              className="flex-1 rounded-xl bg-primary px-4 py-2.5 text-center text-sm font-bold text-on-primary transition-opacity hover:opacity-90"
            >
              View Profile
            </Link>
            <Link
              to="/hub"
              className="flex-1 rounded-xl border border-border bg-surface px-4 py-2.5 text-center text-sm font-semibold text-text hover:bg-surface-raised"
            >
              Game Room
            </Link>
          </div>
        </div>
      ) : (
        <div className="space-y-5">
          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-accent-live/40 bg-accent-live/10 p-3 text-xs text-text"
            >
              <AlertCircle className="h-4 w-4 shrink-0 text-accent-live mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <GoogleOAuthButton nextPath={safeNext} disabled={!configured || loading} onError={setError} />

          <div className="relative flex items-center py-1">
            <div className="flex-grow border-t border-border" />
            <span className="mx-3 shrink text-[11px] font-bold uppercase tracking-widest text-text-muted">
              or with email
            </span>
            <div className="flex-grow border-t border-border" />
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="login-email" className="block text-xs font-bold uppercase tracking-wider text-text-muted mb-1.5">
                Email Address
              </label>
              <input
                id="login-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="captain@willowpavilion.com"
                className="w-full rounded-xl border border-border bg-bg px-3.5 py-2.5 text-sm text-text placeholder:text-text-muted/60 focus:border-primary focus:outline-none"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="login-password" className="block text-xs font-bold uppercase tracking-wider text-text-muted">
                  Password
                </label>
                <Link
                  to="/forgot-password"
                  className="text-xs font-semibold text-primary hover:underline"
                >
                  Forgot password?
                </Link>
              </div>
              <input
                id="login-password"
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-xl border border-border bg-bg px-3.5 py-2.5 text-sm text-text placeholder:text-text-muted/60 focus:border-primary focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={!configured || loading}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-bold text-on-primary shadow-sm transition-all hover:opacity-95 disabled:opacity-60 cursor-pointer"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <LogIn className="h-4 w-4" />}
              <span>Sign In</span>
            </button>
          </form>

          <div className="border-t border-border/60 pt-4 text-center text-xs text-text-muted space-y-2">
            <p>
              New to The Willow Pavilion?{" "}
              <Link to="/signup" className="font-bold text-primary hover:underline">
                Create an account
              </Link>
            </p>
            <p>
              Just want to draft right away?{" "}
              <Link to="/draft-xi/setup" className="font-semibold text-text hover:underline">
                Play Draft XI as Guest
              </Link>
            </p>
          </div>
        </div>
      )}
    </AuthCardShell>
  );
}
