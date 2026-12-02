import React, { useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { AlertCircle, CheckCircle2, KeyRound, Loader2 } from "lucide-react";
import { AuthCardShell } from "@/components/auth/auth-card-shell";
import { useAuth } from "@/components/auth/auth-provider";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

export const Route = createFileRoute("/reset-password")({
  component: ResetPasswordPage,
});

function ResetPasswordPage() {
  const navigate = useNavigate();
  const { user, refreshAuth } = useAuth();
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (password.length < 8) {
      setError("New password must be at least 8 characters.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      setError("Authentication is not configured in this environment yet.");
      return;
    }

    setLoading(true);
    const { error: updateError } = await supabase.auth.updateUser({ password });
    if (updateError) {
      setLoading(false);
      setError(updateError.message || "Unable to update password.");
      return;
    }

    await refreshAuth();
    setLoading(false);
    setDone(true);
  };

  return (
    <AuthCardShell
      title="Choose Password"
      subtitle="Update Credentials"
      backTo="/login"
      backLabel="Sign In"
    >
      {!user ? (
        <div className="space-y-4">
          <p className="text-xs text-text-muted">
            Your recovery session has expired or is missing. Request a new password reset link to
            continue.
          </p>
          <Link
            to="/forgot-password"
            className="block w-full rounded-xl bg-primary px-4 py-2.5 text-center text-sm font-bold text-on-primary"
          >
            Request New Reset Link
          </Link>
        </div>
      ) : done ? (
        <div className="space-y-4">
          <div className="flex items-start gap-2.5 rounded-xl border border-primary/40 bg-primary/10 p-4 text-sm text-text">
            <CheckCircle2 className="h-5 w-5 shrink-0 text-primary mt-0.5" />
            <div>
              <p className="font-bold">Password updated</p>
              <p className="mt-1 text-xs text-text-muted">
                Your password has been updated and your session is active.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => navigate({ to: "/hub" })}
            className="w-full rounded-xl bg-primary px-4 py-2.5 text-sm font-bold text-on-primary cursor-pointer"
          >
            Continue to Game Room
          </button>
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

          <div>
            <label htmlFor="new-password" className="block text-xs font-bold uppercase tracking-wider text-text-muted mb-1.5">
              New Password (min 8 chars)
            </label>
            <input
              id="new-password"
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full rounded-xl border border-border bg-bg px-3.5 py-2.5 text-sm text-text focus:border-primary focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="confirm-password" className="block text-xs font-bold uppercase tracking-wider text-text-muted mb-1.5">
              Confirm New Password
            </label>
            <input
              id="confirm-password"
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full rounded-xl border border-border bg-bg px-3.5 py-2.5 text-sm text-text focus:border-primary focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-bold text-on-primary shadow-sm transition-all hover:opacity-95 disabled:opacity-60 cursor-pointer"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4" />}
            <span>Update Password</span>
          </button>
        </form>
      )}
    </AuthCardShell>
  );
}
