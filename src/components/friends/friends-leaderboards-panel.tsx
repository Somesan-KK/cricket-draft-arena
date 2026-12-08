import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { AlertCircle, Award, Calendar, RefreshCw, Sparkles, Trophy, UserPlus } from "lucide-react";
import { useFriendsLeaderboardsQuery } from "@/lib/leaderboards/queries";
import type { LeaderboardCategory, LeaderboardEntry } from "@/lib/leaderboards/types";
import { cn } from "@/lib/utils";

interface FriendsLeaderboardsPanelProps {
  userId: string;
  friendsCount: number;
  onInviteFriends?: () => void;
}

function getInitials(displayName: string, username: string): string {
  const source = (displayName || username || "P").trim();
  const words = source.split(/[\s_]+/).filter(Boolean);
  if (words.length >= 2) {
    return `${words[0]!.charAt(0)}${words[1]!.charAt(0)}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

function formatBestMatchDate(iso: string | null): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(date);
}

function LeaderboardAvatar({
  avatarUrl,
  displayName,
  username,
}: {
  avatarUrl: string | null;
  displayName: string;
  username: string;
}) {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [avatarUrl]);

  if (avatarUrl && !imgFailed) {
    return (
      <img
        src={avatarUrl}
        alt={displayName}
        onError={() => setImgFailed(true)}
        className="h-10 w-10 shrink-0 rounded-full border border-accent-gold/40 bg-surface object-cover shadow-xs"
      />
    );
  }

  return (
    <span
      aria-hidden="true"
      className="font-display flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-accent-gold/40 bg-primary/12 text-xs font-bold tracking-wider text-primary shadow-xs"
    >
      {getInitials(displayName, username)}
    </span>
  );
}

function rankBadgeClasses(rank: number): string {
  if (rank === 1) {
    return "border-accent-gold/60 bg-accent-gold/20 text-accent-gold";
  }
  if (rank === 2) {
    return "border-primary/45 bg-primary/15 text-primary";
  }
  if (rank === 3) {
    return "border-accent-gold/35 bg-surface-raised text-text";
  }
  return "border-border bg-surface text-text-muted";
}

function LeaderboardSkeleton() {
  return (
    <div className="space-y-2.5" aria-busy="true" aria-label="Loading leaderboards">
      {Array.from({ length: 4 }).map((_, idx) => (
        <div
          key={idx}
          className="flex animate-pulse items-center justify-between gap-3 rounded-2xl border border-border/70 bg-surface-raised p-3.5"
        >
          <div className="flex min-w-0 items-center gap-3">
            <div className="h-9 w-9 shrink-0 rounded-full bg-border/45" />
            <div className="h-10 w-10 shrink-0 rounded-full bg-border/45" />
            <div className="space-y-2">
              <div className="h-3.5 w-32 rounded-full bg-border/55" />
              <div className="h-3 w-20 rounded-full bg-border/35" />
            </div>
          </div>
          <div className="h-6 w-16 shrink-0 rounded-lg bg-border/45" />
        </div>
      ))}
    </div>
  );
}

function LeaderboardRow({
  entry,
  category,
}: {
  entry: LeaderboardEntry;
  category: LeaderboardCategory;
}) {
  const bestDate = category === "highest" ? formatBestMatchDate(entry.bestMatchAt) : "";

  return (
    <div
      data-testid="leaderboard-row"
      className={cn(
        "flex items-center justify-between gap-3 rounded-2xl border p-3.5 transition-colors sm:px-4",
        entry.isCurrentUser
          ? "border-primary/45 bg-primary/8 shadow-xs"
          : entry.rank === 1
            ? "border-accent-gold/40 bg-surface-raised"
            : "border-border bg-surface-raised/90",
      )}
    >
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <span
          className={cn(
            "font-display flex h-9 w-9 shrink-0 items-center justify-center rounded-full border text-xs font-black tabular-nums",
            rankBadgeClasses(entry.rank),
          )}
          aria-label={`Rank ${entry.rank}`}
        >
          #{entry.rank}
        </span>

        <LeaderboardAvatar
          avatarUrl={entry.avatarUrl}
          displayName={entry.displayName}
          username={entry.username}
        />

        <div className="min-w-0 flex-1">
          <div className="flex min-w-0 flex-wrap items-center gap-1.5">
            <p className="truncate text-sm font-bold text-text">{entry.displayName}</p>
            {entry.isCurrentUser && (
              <span className="shrink-0 rounded-full bg-primary px-2 py-0.5 text-[10px] font-bold text-on-primary">
                You
              </span>
            )}
          </div>
          <div className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs text-text-muted">
            <span className="truncate">@{entry.username}</span>
            {category === "cumulative" ? (
              <span className="shrink-0 text-[11px] font-medium">
                · {entry.matchesPlayed} {entry.matchesPlayed === 1 ? "match" : "matches"}
              </span>
            ) : (
              bestDate && (
                <span className="inline-flex shrink-0 items-center gap-1 text-[11px]">
                  <Calendar className="h-3 w-3" aria-hidden="true" />
                  {bestDate}
                </span>
              )
            )}
          </div>
        </div>
      </div>

      <div className="shrink-0 text-right">
        <p className="font-display text-lg font-black text-text tabular-nums sm:text-xl">
          {entry.scoreDisplay}
        </p>
        <p className="text-[10px] font-bold uppercase tracking-wider text-text-muted">
          {category === "highest" ? "Best" : "Total"}
        </p>
      </div>
    </div>
  );
}

export function FriendsLeaderboardsPanel({
  userId,
  friendsCount,
  onInviteFriends,
}: FriendsLeaderboardsPanelProps) {
  const [category, setCategory] = useState<LeaderboardCategory>("highest");
  const leaderboardsQuery = useFriendsLeaderboardsQuery(userId);

  const activeEntries =
    category === "highest"
      ? (leaderboardsQuery.data?.highestMatchScore ?? [])
      : (leaderboardsQuery.data?.cumulativeMatchPoints ?? []);

  const viewerHasEntry = activeEntries.some((entry) => entry.isCurrentUser);

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <Trophy className="h-4 w-4 text-accent-gold" aria-hidden="true" />
            <h3 className="font-display text-base font-black tracking-tight text-text sm:text-lg">
              Friends Leaderboards
            </h3>
          </div>
          <p className="mt-0.5 text-xs text-text-muted">
            See how you and your Pavilion Circle rank across completed Draft XI matches.
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Leaderboard categories"
          className="inline-flex w-full rounded-xl border border-border bg-surface p-1 sm:w-auto"
        >
          <button
            type="button"
            role="tab"
            aria-selected={category === "highest"}
            onClick={() => setCategory("highest")}
            className={cn(
              "flex-1 cursor-pointer rounded-lg px-3 py-1.5 text-xs font-bold transition-all sm:flex-initial",
              category === "highest"
                ? "bg-primary text-on-primary shadow-xs"
                : "text-text-muted hover:text-text",
            )}
          >
            Highest Match Score
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={category === "cumulative"}
            onClick={() => setCategory("cumulative")}
            className={cn(
              "flex-1 cursor-pointer rounded-lg px-3 py-1.5 text-xs font-bold transition-all sm:flex-initial",
              category === "cumulative"
                ? "bg-primary text-on-primary shadow-xs"
                : "text-text-muted hover:text-text",
            )}
          >
            Cumulative Match Points
          </button>
        </div>
      </div>

      <p className="font-serif text-xs italic text-text-muted">
        {category === "highest"
          ? "Best individual match performance among your friends."
          : "Total points accumulated across all completed matches."}
      </p>

      {leaderboardsQuery.isLoading ? (
        <LeaderboardSkeleton />
      ) : leaderboardsQuery.isError ? (
        <div className="flex flex-col items-start justify-between gap-3 rounded-2xl border border-accent-live/40 bg-accent-live/10 p-4 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2.5 text-sm text-text">
            <AlertCircle className="h-4 w-4 shrink-0 text-accent-live" />
            <span>
              {leaderboardsQuery.error instanceof Error
                ? leaderboardsQuery.error.message
                : "Unable to load Friends Leaderboards right now."}
            </span>
          </div>
          <button
            type="button"
            onClick={() => void leaderboardsQuery.refetch()}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-border bg-surface-raised px-3.5 py-1.5 text-xs font-bold text-text hover:border-primary/40"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Retry
          </button>
        </div>
      ) : activeEntries.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-surface/60 px-5 py-8 text-center">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full border border-accent-gold/40 bg-accent-gold/12 text-accent-gold">
            <Award className="h-5 w-5" />
          </div>
          <h4 className="font-display mt-3 text-sm font-bold text-text">
            {friendsCount === 0
              ? "No circle standings yet"
              : "No completed matches in your circle yet"}
          </h4>
          <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-text-muted">
            {friendsCount === 0
              ? "Complete a verified Draft XI match while signed in or invite Pavilion friends to compare scores."
              : "You and your Pavilion friends haven't recorded a completed Draft XI match yet. Play a match to set the opening benchmark."}
          </p>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
            <Link
              to="/hub"
              className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-bold text-on-primary shadow-xs transition-all hover:brightness-105"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Start Draft XI
            </Link>
            {friendsCount === 0 && onInviteFriends && (
              <button
                type="button"
                onClick={onInviteFriends}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-border bg-surface-raised px-4 py-2 text-xs font-bold text-text transition-colors hover:border-primary/40"
              >
                <UserPlus className="h-3.5 w-3.5" />
                Add Friends
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {!viewerHasEntry && (
            <div className="flex flex-col items-start justify-between gap-2.5 rounded-xl border border-accent-gold/35 bg-accent-gold/8 px-3.5 py-2.5 sm:flex-row sm:items-center">
              <p className="text-xs text-text-muted">
                You are not yet ranked — complete a signed-in Draft XI match or claim a seat to
                enter the standings.
              </p>
              <Link
                to="/hub"
                className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-primary px-3 py-1.5 text-[11px] font-bold text-on-primary"
              >
                Play Draft XI
              </Link>
            </div>
          )}

          <div className="space-y-2.5">
            {activeEntries.map((entry) => (
              <LeaderboardRow
                key={`${category}-${entry.username}`}
                entry={entry}
                category={category}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
