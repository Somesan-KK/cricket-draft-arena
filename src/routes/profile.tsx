import React, { useEffect, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  ArrowRight,
  Award,
  Calendar,
  CheckCircle2,
  Crown,
  Edit3,
  History,
  Loader2,
  LogOut,
  RefreshCw,
  Save,
  Sparkles,
  Trophy,
  X,
} from "lucide-react";
import { AuthCardShell } from "@/components/auth/auth-card-shell";
import { useAuth } from "@/components/auth/auth-provider";
import { PageHeader } from "@/components/shared/page-header";
import { Panel } from "@/components/shared/panel";
import { ScenicBackdrop } from "@/components/shared/scenic-backdrop";
import { updateProfileFn } from "@/lib/auth/server-fns";
import { claimKeys } from "@/lib/claims/queries";
import { historyKeys, useMatchHistoryOverviewQuery } from "@/lib/history/queries";
import { leaderboardKeys, useFriendsLeaderboardsQuery } from "@/lib/leaderboards/queries";
import { notificationKeys } from "@/lib/notifications/queries";
import { profileKeys, useUserCareerStatsQuery } from "@/lib/profile/queries";
import { vaultKeys } from "@/lib/vault/queries";
import {
  buildCareerHighlights,
  buildCareerStatsSummary,
  formatMemberSince,
  formatProfileDate,
  formatStatScore,
  getProfileMonogram,
  getRecentMatchesList,
} from "@/lib/profile/presentation";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/profile")({
  component: ProfilePage,
});

function ProfileAvatar({
  avatarUrl,
  displayName,
  username,
}: {
  avatarUrl: string | null | undefined;
  displayName: string | null | undefined;
  username: string | null | undefined;
}) {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [avatarUrl]);

  if (avatarUrl && !imgFailed) {
    return (
      <img
        src={avatarUrl}
        alt={displayName || username || "Player avatar"}
        onError={() => setImgFailed(true)}
        className="h-16 w-16 shrink-0 rounded-full border-2 border-accent-gold/55 bg-surface object-cover shadow-sm sm:h-20 sm:w-20"
      />
    );
  }

  return (
    <span
      aria-hidden="true"
      className="font-display flex h-16 w-16 shrink-0 items-center justify-center rounded-full border-2 border-accent-gold/55 bg-primary/14 text-lg font-black tracking-wider text-primary shadow-sm sm:h-20 sm:w-20 sm:text-xl"
    >
      {getProfileMonogram(displayName, username)}
    </span>
  );
}

function ProfileStatsSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading player statistics">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {Array.from({ length: 6 }).map((_, idx) => (
          <div
            key={idx}
            className="h-24 animate-pulse rounded-xl border border-border bg-surface-raised/70 p-4"
          />
        ))}
      </div>
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="h-56 animate-pulse rounded-xl border border-border bg-surface-raised/70 lg:col-span-7" />
        <div className="h-56 animate-pulse rounded-xl border border-border bg-surface-raised/70 lg:col-span-5" />
      </div>
    </div>
  );
}

function ProfilePage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user, profile, signOut, setLocalProfile, refreshAuth } = useAuth();

  const [editing, setEditing] = useState(false);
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

  const userId = user?.id ?? null;
  const careerStatsQuery = useUserCareerStatsQuery(userId);
  const overviewQuery = useMatchHistoryOverviewQuery(userId, 20);
  const leaderboardsQuery = useFriendsLeaderboardsQuery(userId);

  if (!user) {
    return (
      <AuthCardShell
        title="Player Profile"
        subtitle="Manager Identity"
        backTo="/hub"
        backLabel="Game Room"
      >
        <div className="space-y-4">
          <p className="text-sm text-text-muted">
            Sign in to view your Willow Pavilion career statistics, recent matches, and manager
            profile.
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
        setSavedMessage("Profile updated.");
        setEditing(false);
        await Promise.all([
          refreshAuth(),
          queryClient.invalidateQueries({ queryKey: leaderboardKeys.all }),
          queryClient.invalidateQueries({ queryKey: historyKeys.all }),
        ]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save profile.");
    } finally {
      setSaving(false);
    }
  };

  const handleSignOut = async () => {
    queryClient.removeQueries({ queryKey: notificationKeys.all });
    queryClient.removeQueries({ queryKey: claimKeys.all });
    queryClient.removeQueries({ queryKey: historyKeys.all });
    queryClient.removeQueries({ queryKey: leaderboardKeys.all });
    queryClient.removeQueries({ queryKey: profileKeys.all });
    queryClient.removeQueries({ queryKey: vaultKeys.all });
    await signOut();
    await navigate({ to: "/" });
  };

  const displayLabel = profile?.display_name || profile?.username || "Pavilion Manager";
  const handleLabel = profile?.username ? `@${profile.username}` : "Username pending";
  const memberSince = formatMemberSince(profile?.created_at);

  const isLoadingStats =
    careerStatsQuery.isLoading || overviewQuery.isLoading || leaderboardsQuery.isLoading;
  const statsError = careerStatsQuery.isError || overviewQuery.isError || leaderboardsQuery.isError;
  const stats = buildCareerStatsSummary(
    overviewQuery.data,
    leaderboardsQuery.data,
    careerStatsQuery.data,
  );
  const recentMatches = getRecentMatchesList(overviewQuery.data);
  const highlights = buildCareerHighlights(stats, recentMatches);
  const latestTournament = overviewQuery.data?.tournaments[0] ?? null;

  return (
    <div className="relative flex min-h-dvh flex-col bg-bg text-text selection:bg-primary/20">
      <ScenicBackdrop />

      <PageHeader
        backTo="/hub"
        backLabel="Game Room"
        title="Profile"
        subtitle="Player Card & Career"
        badge="Pavilion Member"
      />

      <main className="relative z-10 mx-auto w-full max-w-5xl flex-1 space-y-6 px-4 py-6 pb-24 sm:px-6 sm:py-8 md:pb-12">
        {/* Player Identity Card */}
        <Panel variant="raised" padding="lg" watermark="crest" watermarkOpacity={0.05}>
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex min-w-0 items-center gap-4">
              <ProfileAvatar
                avatarUrl={profile?.avatar_url}
                displayName={profile?.display_name}
                username={profile?.username}
              />
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-display truncate text-xl font-black tracking-tight text-text sm:text-2xl">
                    {displayLabel}
                  </h2>
                  <span className="inline-flex items-center rounded-full border border-accent-gold/45 bg-accent-gold/12 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-accent-gold">
                    Pavilion Member
                  </span>
                </div>
                <p className="truncate text-sm font-semibold text-primary">{handleLabel}</p>
                {memberSince && (
                  <p className="inline-flex items-center gap-1.5 text-xs text-text-muted">
                    <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                    Member since {memberSince}
                  </p>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setError(null);
                  setSavedMessage(null);
                  setEditing((prev) => !prev);
                }}
                aria-expanded={editing}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-border bg-surface px-4 py-2 text-xs font-bold text-text shadow-xs transition-colors hover:border-primary/40 hover:text-primary"
              >
                {editing ? (
                  <>
                    <X className="h-3.5 w-3.5" />
                    <span>Cancel</span>
                  </>
                ) : (
                  <>
                    <Edit3 className="h-3.5 w-3.5" />
                    <span>Edit Profile</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => void handleSignOut()}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-border bg-surface px-4 py-2 text-xs font-bold text-accent-live shadow-xs transition-colors hover:bg-surface-raised"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Sign Out</span>
              </button>
            </div>
          </div>

          {savedMessage && (
            <div className="mt-4 flex items-center gap-2 rounded-xl border border-primary/40 bg-primary/10 p-3 text-xs font-semibold text-text">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-primary" />
              <span>{savedMessage}</span>
            </div>
          )}

          {editing && (
            <form onSubmit={handleSave} className="mt-5 space-y-4 border-t border-border/60 pt-5">
              {error && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-xl border border-accent-live/40 bg-accent-live/10 p-3 text-xs text-text"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-accent-live" />
                  <span>{error}</span>
                </div>
              )}

              <div className="grid gap-3.5 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="profile-username"
                    className="mb-1 block text-xs font-bold uppercase tracking-wider text-text-muted"
                  >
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
                  <label
                    htmlFor="profile-display-name"
                    className="mb-1 block text-xs font-bold uppercase tracking-wider text-text-muted"
                  >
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
              </div>

              <div>
                <label
                  htmlFor="profile-avatar-url"
                  className="mb-1 block text-xs font-bold uppercase tracking-wider text-text-muted"
                >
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

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-xs font-bold text-on-primary shadow-sm transition-all hover:opacity-95 disabled:opacity-60"
                >
                  {saving ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Save className="h-3.5 w-3.5" />
                  )}
                  <span>Save Changes</span>
                </button>
              </div>
            </form>
          )}
        </Panel>

        {/* Career Statistics & Content */}
        {isLoadingStats ? (
          <ProfileStatsSkeleton />
        ) : statsError ? (
          <Panel variant="raised" padding="lg" className="text-center">
            <div className="mx-auto max-w-md space-y-3">
              <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full border border-accent-live/30 bg-accent-live/10 text-accent-live">
                <AlertCircle className="h-5 w-5" />
              </div>
              <h3 className="font-display text-lg font-bold text-text">
                Unable to load career statistics
              </h3>
              <p className="text-sm text-text-muted">
                We couldn&apos;t retrieve your verified match records right now. Please try again.
              </p>
              <button
                type="button"
                onClick={() => {
                  void careerStatsQuery.refetch();
                  void overviewQuery.refetch();
                  void leaderboardsQuery.refetch();
                }}
                className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-primary px-4 py-2 text-xs font-bold text-on-primary shadow-xs transition-all hover:brightness-105"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Retry
              </button>
            </div>
          </Panel>
        ) : stats.completedMatches === 0 ? (
          <Panel variant="raised" padding="lg" watermark="crest" className="text-center">
            <div className="mx-auto max-w-md space-y-3 py-4">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-accent-gold/40 bg-accent-gold/12 text-accent-gold">
                <Award className="h-6 w-6" />
              </div>
              <h3 className="font-display text-lg font-bold text-text">
                Begin Your Pavilion Career
              </h3>
              <p className="text-sm text-text-muted">
                Complete a Quick Match or 3-Match Tournament while signed in — or claim a seat from
                a friend&apos;s invitation — to record your career statistics.
              </p>
              <div className="pt-1">
                <Link
                  to="/hub"
                  className="inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-xs font-bold text-on-primary shadow-sm transition-all hover:brightness-105"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  Start Draft XI
                </Link>
              </div>
            </div>
          </Panel>
        ) : (
          <>
            {/* 6 Career Statistics */}
            <section aria-label="Career Statistics" data-testid="profile-career-stats">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
                <Panel variant="raised" padding="sm">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-text-muted">
                    Completed Matches
                  </p>
                  <p className="font-display mt-1 text-2xl font-black text-text tabular-nums">
                    {stats.completedMatches}
                  </p>
                </Panel>
                <Panel variant="raised" padding="sm">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-text-muted">
                    Tournaments
                  </p>
                  <p className="font-display mt-1 text-2xl font-black text-text tabular-nums">
                    {stats.completedTournaments}
                  </p>
                </Panel>
                <Panel variant="raised" padding="sm">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-text-muted">
                    Match Wins
                  </p>
                  <p className="font-display mt-1 text-2xl font-black text-primary tabular-nums">
                    {stats.matchWins}
                  </p>
                </Panel>
                <Panel variant="raised" padding="sm">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-text-muted">
                    Tournament Wins
                  </p>
                  <p className="font-display mt-1 text-2xl font-black text-accent-gold tabular-nums">
                    {stats.tournamentWins}
                  </p>
                </Panel>
                <Panel variant="raised" padding="sm">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-text-muted">
                    Highest Score
                  </p>
                  <p className="font-display mt-1 text-2xl font-black text-text tabular-nums">
                    {formatStatScore(stats.highestMatchScore)}
                  </p>
                </Panel>
                <Panel variant="raised" padding="sm">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-text-muted">
                    Cumulative Pts
                  </p>
                  <p className="font-display mt-1 text-2xl font-black text-accent-gold tabular-nums">
                    {formatStatScore(stats.cumulativeMatchPoints)}
                  </p>
                </Panel>
              </div>
            </section>

            {/* Career Highlights */}
            {highlights.length > 0 && (
              <Panel
                variant="raised"
                padding="md"
                headerTitle="Career Highlights"
                headerSubtitle="Verified milestones from completed Draft XI records"
                headerIcon={<Award className="h-4 w-4 text-accent-gold" />}
              >
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {highlights.map((h) => (
                    <div key={h.id} className="rounded-xl border border-border bg-surface p-3.5">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-text-muted">
                        {h.label}
                      </p>
                      <p className="font-display mt-1 text-xl font-black text-text tabular-nums">
                        {h.value}
                      </p>
                      <p className="mt-0.5 text-xs text-text-muted">{h.detail}</p>
                    </div>
                  ))}
                </div>
              </Panel>
            )}

            {/* Recent Matches + Tournament Performance */}
            <div className="grid gap-6 lg:grid-cols-12">
              <div className="lg:col-span-7">
                <Panel
                  variant="raised"
                  padding="md"
                  headerTitle="Recent Matches"
                  headerSubtitle="Latest completed drafts, newest first"
                  headerIcon={<History className="h-4 w-4 text-primary" />}
                  headerAction={
                    <Link
                      to="/match-history"
                      className="inline-flex items-center gap-1 text-xs font-bold text-primary hover:underline"
                    >
                      <span>View Match History</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  }
                >
                  {recentMatches.length === 0 ? (
                    <p className="py-6 text-center text-xs text-text-muted">
                      No completed matches recorded yet.
                    </p>
                  ) : (
                    <div className="space-y-2.5">
                      {recentMatches.map((m) => (
                        <Link
                          key={m.matchId}
                          to="/match-history/match/$matchId"
                          params={{ matchId: m.matchId }}
                          className="group flex items-center justify-between gap-3 rounded-xl border border-border bg-surface p-3 transition-colors hover:border-primary/40 hover:bg-surface-raised"
                        >
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span
                                className={cn(
                                  "rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider",
                                  m.mode === "tournament"
                                    ? "border-accent-gold/45 bg-accent-gold/12 text-accent-gold"
                                    : "border-primary/30 bg-primary/10 text-primary",
                                )}
                              >
                                {m.mode === "tournament"
                                  ? `Tournament #${m.tournamentMatchIndex ?? 1}`
                                  : "Quick Match"}
                              </span>
                              {m.userWon && (
                                <span className="inline-flex items-center gap-1 rounded-full border border-accent-gold/50 bg-accent-gold/15 px-2 py-0.5 text-[10px] font-bold text-accent-gold">
                                  <Trophy className="h-2.5 w-2.5" />
                                  Winner
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-text-muted">
                              {formatProfileDate(m.createdAt)} · Rank #{m.userRank} of{" "}
                              {m.participantCount}
                            </p>
                          </div>

                          <div className="flex shrink-0 items-center gap-3">
                            <span className="font-display text-lg font-black text-text tabular-nums">
                              {formatStatScore(m.userFinalScore)}
                            </span>
                            <ArrowRight className="h-3.5 w-3.5 text-text-muted transition-transform group-hover:translate-x-0.5 group-hover:text-primary" />
                          </div>
                        </Link>
                      ))}
                    </div>
                  )}
                </Panel>
              </div>

              <div className="lg:col-span-5">
                <Panel
                  variant="raised"
                  padding="md"
                  headerTitle="Tournament Performance"
                  headerSubtitle="3-Match series standings"
                  headerIcon={<Crown className="h-4 w-4 text-accent-gold" />}
                >
                  {stats.completedTournaments === 0 || !latestTournament ? (
                    <div className="space-y-3 py-4 text-center">
                      <p className="text-xs text-text-muted leading-relaxed">
                        You haven&apos;t completed a 3-Match Tournament yet. Start a tournament in
                        the Game Room to contend for the Pavilion trophy.
                      </p>
                      <Link
                        to="/hub"
                        className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-surface px-4 py-2 text-xs font-bold text-text hover:border-primary/40 hover:text-primary"
                      >
                        Go to Game Room
                      </Link>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      <div className="grid grid-cols-2 gap-3">
                        <div className="rounded-xl border border-border bg-surface p-3">
                          <p className="text-[10px] font-bold uppercase tracking-wider text-text-muted">
                            Completed
                          </p>
                          <p className="font-display mt-1 text-xl font-black text-text tabular-nums">
                            {stats.completedTournaments}
                          </p>
                        </div>
                        <div className="rounded-xl border border-border bg-surface p-3">
                          <p className="text-[10px] font-bold uppercase tracking-wider text-text-muted">
                            Championships
                          </p>
                          <p className="font-display mt-1 text-xl font-black text-accent-gold tabular-nums">
                            {stats.tournamentWins}
                          </p>
                        </div>
                      </div>

                      <div className="rounded-xl border border-accent-gold/30 bg-surface p-3.5 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-text-muted">
                            Latest Tournament
                          </span>
                          {latestTournament.userWonTournament ? (
                            <span className="inline-flex items-center gap-1 rounded-full border border-accent-gold/50 bg-accent-gold/15 px-2 py-0.5 text-[10px] font-bold text-accent-gold">
                              <Crown className="h-2.5 w-2.5" />
                              Champion
                            </span>
                          ) : (
                            <span className="rounded-full border border-border bg-surface-raised px-2 py-0.5 text-[10px] font-semibold text-text-muted">
                              Rank #{latestTournament.userTournamentRank ?? "—"}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-text-muted">
                          {formatProfileDate(
                            latestTournament.completedAt ?? latestTournament.createdAt,
                          )}
                          {latestTournament.championName
                            ? ` · Champion: ${latestTournament.championName}`
                            : ""}
                        </p>
                        <div className="flex items-center justify-between pt-1">
                          <span className="font-display text-base font-black text-accent-gold tabular-nums">
                            {formatStatScore(latestTournament.userCumulativeScore)} pts
                          </span>
                          <Link
                            to="/match-history/tournament/$tournamentId"
                            params={{ tournamentId: latestTournament.tournamentId }}
                            className="inline-flex items-center gap-1 text-xs font-bold text-primary hover:underline"
                          >
                            View Ledger
                            <ArrowRight className="h-3 w-3" />
                          </Link>
                        </div>
                      </div>

                      <Link
                        to="/match-history"
                        className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-border bg-surface px-4 py-2 text-xs font-bold text-text transition-colors hover:border-primary/40 hover:text-primary"
                      >
                        <span>All Tournament History</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </div>
                  )}
                </Panel>
              </div>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
