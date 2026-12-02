import React, { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { AlertCircle, CheckCircle2, Loader2, Mail } from "lucide-react";
import { AuthCardShell } from "@/components/auth/auth-card-shell";
import { useAuth } from "@/components/auth/auth-provider";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

export const Route = createFileRoute("/forgot-password")({
  component: ForgotPasswordPage,
});

function ForgotPasswordPage() {
  const { configured } = useAuth();
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      setError("Authentication is not configured in this environment yet.");
      return;
    }

    setLoading(true);
    const redirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent("/reset-password")}`;
    const { error: resetError } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo,
    });

    setLoading(false);
    if (resetError) {
      setError(resetError.message || "Unable to send recovery email.");
      return;
    }

    setSent(true);
  };

  return (
    <AuthCardShell
      title="Reset Password"
      subtitle="Account Recovery"
      backTo="/login"
      backLabel="Sign In"
    >
      {sent ? (
        <div className="space-y-4">
          <div className="flex items-start gap-2.5 rounded-xl border border-primary/40 bg-primary/10 p-4 text-sm text-text">
            <CheckCircle2 className="h-5 w-5 shrink-0 text-primary mt-0.5" />
            <div>
              <p className="font-bold">Recovery link sent</p>
              <p className="mt-1 text-xs text-text-muted">
                If an account matches <span className="font-semibold text-text">{email.trim()}</span>, a
                password reset link has been sent to that inbox.
              </p>
            </div>
          </div>
          <Link
            to="/login"
            className="block w-full rounded-xl border border-border bg-surface px-4 py-2.5 text-center text-sm font-semibold text-text hover:bg-surface-raised"
          >
            Back to Sign In
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-accent-live/40 bg-accent-live/10 p-3 text-xs text-text"
            >
              <AlertCircle className="h-4 w-4 shrink-0 text-accent-live mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <p className="text-xs text-text-muted">
            Enter your account email and we will send you a secure link to choose a new password.
          </p>

          <div>
            <label htmlFor="reset-email" className="block text-xs font-bold uppercase tracking-wider text-text-muted mb-1.5">
              Email Address
            </label>
            <input
              id="reset-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="captain@willowpavilion.com"
              className="w-full rounded-xl border border-border bg-bg px-3.5 py-2.5 text-sm text-text placeholder:text-text-muted/60 focus:border-primary focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={!configured || loading}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-bold text-on-primary shadow-sm transition-all hover:opacity-95 disabled:opacity-60 cursor-pointer"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Mail className="h-4 w-4" />}
            <span>Send Reset Link</span>
          </button>
        </form>
      )}
    </AuthCardShell>
  );
}
