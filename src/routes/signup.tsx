import React, { useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { AlertCircle, CheckCircle2, Loader2, UserPlus } from "lucide-react";
import { AuthCardShell } from "@/components/auth/auth-card-shell";
import { GoogleOAuthButton } from "@/components/auth/google-oauth-button";
import { useAuth } from "@/components/auth/auth-provider";
import { getSafeRedirectPath } from "@/lib/auth/redirect";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

export const Route = createFileRoute("/signup")({
  validateSearch: (search: Record<string, unknown>): { next?: string } => ({
    ...(typeof search["next"] === "string" ? { next: search["next"] } : {}),
  }),
  component: SignupPage,
});

function SignupPage() {
  const search = Route.useSearch();
  const navigate = useNavigate();
  const { configured, refreshAuth } = useAuth();
  const safeNext = getSafeRedirectPath(search.next, "/hub");

  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [verificationSent, setVerificationSent] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmedUsername = username.trim();
    if (!/^[a-zA-Z0-9_]{3,24}$/.test(trimmedUsername)) {
      setError("Username must be 3–24 characters using letters, numbers, or underscores.");
      return;
    }
    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }

    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      setError("Authentication is not configured in this environment yet.");
      return;
    }

    setLoading(true);
    const emailRedirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent(safeNext)}`;

    const { data, error: signUpError } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        emailRedirectTo,
        data: {
          username: trimmedUsername,
          display_name: displayName.trim() || trimmedUsername,
        },
      },
    });

    if (signUpError) {
      setLoading(false);
      setError(signUpError.message || "Unable to create account.");
      return;
    }

    if (data.session) {
      await refreshAuth();
      setLoading(false);
      await navigate({ to: safeNext });
      return;
    }

    setLoading(false);
    setVerificationSent(true);
  };

  return (
    <AuthCardShell
      title="Create Account"
      subtitle="Join The Pavilion"
      backTo="/login"
      backLabel="Sign In"
    >
      {!configured && (
        <div className="mb-4 rounded-xl border border-accent-gold/40 bg-accent-gold/10 p-3 text-xs text-text">
          Supabase authentication is not configured in this environment yet. You can continue playing
          Draft XI as a guest.
        </div>
      )}

      {verificationSent ? (
        <div className="space-y-4">
          <div className="flex items-start gap-2.5 rounded-xl border border-primary/40 bg-primary/10 p-4 text-sm text-text">
            <CheckCircle2 className="h-5 w-5 shrink-0 text-primary mt-0.5" />
            <div>
              <p className="font-bold">Verify your email</p>
              <p className="mt-1 text-xs text-text-muted">
                We sent a confirmation link to <span className="font-semibold text-text">{email.trim()}</span>.
                Click the link in your inbox to activate your account and enter the Pavilion.
              </p>
            </div>
          </div>
          <Link
            to="/login"
            className="block w-full rounded-xl border border-border bg-surface px-4 py-2.5 text-center text-sm font-semibold text-text hover:bg-surface-raised"
          >
            Return to Sign In
          </Link>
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
              or sign up with email
            </span>
            <div className="flex-grow border-t border-border" />
          </div>

          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div>
              <label htmlFor="signup-username" className="block text-xs font-bold uppercase tracking-wider text-text-muted mb-1">
                Username
              </label>
              <input
                id="signup-username"
                type="text"
                required
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="pavilion_skipper"
                className="w-full rounded-xl border border-border bg-bg px-3.5 py-2 text-sm text-text placeholder:text-text-muted/60 focus:border-primary focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="signup-display-name" className="block text-xs font-bold uppercase tracking-wider text-text-muted mb-1">
                Display Name
              </label>
              <input
                id="signup-display-name"
                type="text"
                maxLength={50}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Your Manager Name"
                className="w-full rounded-xl border border-border bg-bg px-3.5 py-2 text-sm text-text placeholder:text-text-muted/60 focus:border-primary focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="signup-email" className="block text-xs font-bold uppercase tracking-wider text-text-muted mb-1">
                Email Address
              </label>
              <input
                id="signup-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="captain@willowpavilion.com"
                className="w-full rounded-xl border border-border bg-bg px-3.5 py-2 text-sm text-text placeholder:text-text-muted/60 focus:border-primary focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="signup-password" className="block text-xs font-bold uppercase tracking-wider text-text-muted mb-1">
                Password (min 8 chars)
              </label>
              <input
                id="signup-password"
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-xl border border-border bg-bg px-3.5 py-2 text-sm text-text placeholder:text-text-muted/60 focus:border-primary focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={!configured || loading}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-bold text-on-primary shadow-sm transition-all hover:opacity-95 disabled:opacity-60 cursor-pointer"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserPlus className="h-4 w-4" />}
              <span>Create Account</span>
            </button>
          </form>

          <p className="border-t border-border/60 pt-4 text-center text-xs text-text-muted">
            Already have an account?{" "}
            <Link to="/login" className="font-bold text-primary hover:underline">
              Sign in
            </Link>
          </p>
        </div>
      )}
    </AuthCardShell>
  );
}
