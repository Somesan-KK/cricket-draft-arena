import React, { useState, useEffect } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { AlertCircle, CheckCircle2, Loader2, LogOut, Save, Shield } from "lucide-react";
import { AuthCardShell } from "@/components/auth/auth-card-shell";
import { useAuth } from "@/components/auth/auth-provider";
import { updateProfileFn } from "@/lib/auth/server-fns";

export const Route = createFileRoute("/profile")({
  component: ProfilePage,
});

function ProfilePage() {
  const navigate = useNavigate();
  const { user, profile, signOut, setLocalProfile, refreshAuth } = useAuth();

  const [username, setUsername] = useState(profile?.username ?? "");
  const [displayName, setDisplayName] = useState(profile?.display_name ?? "");
  const [avatarUrl, setAvatarUrl] = useState(profile?.avatar_url ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedMessage, setSavedMessage] = useState<string | null>(null);

  useEffect(() => {
    if (profile) {
      setUsername(profile.username);
      setDisplayName(profile.display_name);
      setAvatarUrl(profile.avatar_url ?? "");
    }
  }, [profile]);

  if (!user) {
    return (
      <AuthCardShell title="Private Profile" subtitle="Manager Identity" backTo="/hub" backLabel="Game Room">
        <div className="space-y-4">
          <p className="text-sm text-text-muted">
            Sign in to view and edit your private Willow Pavilion manager profile.
          </p>
          <div className="flex gap-2">
            <Link
              to="/login"
              search={{ next: "/profile" }}
              className="flex-1 rounded-xl bg-primary px-4 py-2.5 text-center text-sm font-bold text-on-primary"
            >
              Sign In
            </Link>
            <Link
              to="/hub"
              className="flex-1 rounded-xl border border-border bg-surface px-4 py-2.5 text-center text-sm font-semibold text-text"
            >
              Play as Guest
            </Link>
          </div>
        </div>
      </AuthCardShell>
    );
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSavedMessage(null);
    setSaving(true);

    try {
      const res = await updateProfileFn({
        data: {
          username: username.trim(),
          display_name: displayName.trim(),
          avatar_url: avatarUrl.trim(),
        },
      });
      if (!res.ok) {
        setError(res.error);
      } else {
        setLocalProfile(res.profile);
        setSavedMessage("Profile saved.");
        await refreshAuth();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save profile.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <AuthCardShell title="Manager Profile" subtitle="Private Account" backTo="/hub" backLabel="Game Room">
      <div className="space-y-5">
        <div className="flex items-center justify-between rounded-xl border border-border bg-surface px-3.5 py-2.5 text-xs">
          <div className="min-w-0">
            <p className="font-bold text-text truncate">{user.email ?? "Signed-in account"}</p>
            <p className="text-[11px] text-text-muted capitalize">Provider: {user.provider}</p>
          </div>
          <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-primary">
            <Shield className="h-3 w-3" />
            Private
          </span>
        </div>

        {error && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-accent-live/40 bg-accent-live/10 p-3 text-xs text-text"
          >
            <AlertCircle className="h-4 w-4 shrink-0 text-accent-live mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {savedMessage && (
          <div className="flex items-center gap-2 rounded-xl border border-primary/40 bg-primary/10 p-3 text-xs font-semibold text-text">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-primary" />
            <span>{savedMessage}</span>
          </div>
        )}

        <form onSubmit={handleSave} className="space-y-3.5">
          <div>
            <label htmlFor="profile-username" className="block text-xs font-bold uppercase tracking-wider text-text-muted mb-1">
              Username
            </label>
            <input
              id="profile-username"
              type="text"
              required
              pattern="^[a-zA-Z0-9_]{3,24}$"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full rounded-xl border border-border bg-bg px-3.5 py-2 text-sm text-text focus:border-primary focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="profile-display-name" className="block text-xs font-bold uppercase tracking-wider text-text-muted mb-1">
              Display Name
            </label>
            <input
              id="profile-display-name"
              type="text"
              required
              maxLength={50}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full rounded-xl border border-border bg-bg px-3.5 py-2 text-sm text-text focus:border-primary focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="profile-avatar-url" className="block text-xs font-bold uppercase tracking-wider text-text-muted mb-1">
              Avatar URL (optional)
            </label>
            <input
              id="profile-avatar-url"
              type="url"
              value={avatarUrl}
              onChange={(e) => setAvatarUrl(e.target.value)}
              placeholder="https://..."
              className="w-full rounded-xl border border-border bg-bg px-3.5 py-2 text-sm text-text placeholder:text-text-muted/60 focus:border-primary focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-bold text-on-primary shadow-sm transition-all hover:opacity-95 disabled:opacity-60 cursor-pointer"
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            <span>Save Profile</span>
          </button>
        </form>

        <div className="border-t border-border/60 pt-4">
          <button
            type="button"
            onClick={async () => {
              await signOut();
              await navigate({ to: "/" });
            }}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-border bg-surface px-4 py-2 text-xs font-bold text-accent-live hover:bg-surface-raised cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>
    </AuthCardShell>
  );
}
