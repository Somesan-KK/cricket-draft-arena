import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  AlertCircle,
  ArrowRight,
  Award,
  Calendar,
  Crown,
  History,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Trophy,
  Users,
} from "lucide-react";
import { AuthCardShell } from "@/components/auth/auth-card-shell";
import { useAuth } from "@/components/auth/auth-provider";
import { ManagerCrest } from "@/components/shared/manager-crest";
import { PageHeader } from "@/components/shared/page-header";
import { Panel } from "@/components/shared/panel";
import { ScenicBackdrop } from "@/components/shared/scenic-backdrop";
import { useMatchHistoryOverviewQuery } from "@/lib/history/queries";
import type {
  HistoryFilterTab,
  HistoryQuickMatchItem,
  HistoryTournamentItem,
} from "@/lib/history/types";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/match-history/")({
  component: MatchHistoryPage,
});

function formatHistoryDate(iso: string | null): string {
  if (!iso) return "Date unavailable";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "Date unavailable";
  return date.toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function formatScore(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return "—";
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

function MatchHistorySkeleton() {
  return (
    <div className="space-y-6" aria-label="Loading match history">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {Array.from({ length: 5 }).map((_, idx) => (
          <div
            key={idx}
            className="h-24 animate-pulse rounded-xl border border-border bg-surface-raised/70 p-4"
          />
        ))}
      </div>
      <div className="space-y-3">
        {Array.from({ length: 3 }).map((_, idx) => (
          <div
            key={idx}
            className="h-28 animate-pulse rounded-xl border border-border bg-surface-raised/70 p-4"
          />
        ))}
      </div>
    </div>
  );
}

function QuickMatchHistoryCard({ match }: { match: HistoryQuickMatchItem }) {
  return (
    <Link
      to="/match-history/match/$matchId"
      params={{ matchId: match.matchId }}
      className="group block rounded-xl border border-border bg-surface-raised/90 p-4 shadow-xs transition-all hover:border-primary/45 hover:bg-surface-raised hover:shadow-md"
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-full border border-primary/30 bg-primary/10 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-primary">
              Quick Match
            </span>
            {match.userWon && (
              <span className="inline-flex items-center gap-1 rounded-full border border-accent-gold/50 bg-accent-gold/15 px-2.5 py-0.5 text-[11px] font-bold text-accent-gold">
                <Trophy className="h-3 w-3" />
                Match Winner
              </span>
            )}
            <span className="inline-flex items-center gap-1 rounded-full border border-border bg-surface px-2.5 py-0.5 text-[11px] font-semibold text-text-muted">
              <ShieldCheck className="h-3 w-3 text-primary" />
              {match.isHost ? "Hosted" : "Claimed Seat"}
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            <ManagerCrest crestId={match.userCrestId} size="sm" />
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-text">
                {match.userDisplayName}
                <span className="ml-2 text-xs font-medium text-text-muted">
                  (Rank #{match.userRank} of {match.participantCount})
                </span>
              </p>
              <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-text-muted">
                <span className="inline-flex items-center gap-1">
                  <Calendar className="h-3.5 w-3.5" />
                  {formatHistoryDate(match.createdAt)}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Users className="h-3.5 w-3.5" />
                  {match.participantCount} Managers · {match.roleCount} Roles
                </span>
                {match.winnerName && (
                  <span>
                    Winner: <strong className="font-semibold text-text">{match.winnerName}</strong>
                  </span>
                )}
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between gap-4 border-t border-border/60 pt-3 sm:border-t-0 sm:pt-0">
          <div className="flex items-center gap-4">
            <div className="text-left sm:text-right">
              <p className="text-[10px] font-bold uppercase tracking-wider text-text-muted">
                Final Score
              </p>
              <p className="font-display text-xl font-black text-text tabular-nums">
                {formatScore(match.userFinalScore)}
              </p>
            </div>
            <div className="text-left sm:text-right">
              <p className="text-[10px] font-bold uppercase tracking-wider text-text-muted">
                Skill
              </p>
              <p className="text-sm font-bold text-text-muted tabular-nums">
                {formatScore(match.userSkillScore)}
              </p>
            </div>
          </div>
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-border bg-surface text-text-muted transition-colors group-hover:border-primary/40 group-hover:text-primary">
            <ArrowRight className="h-4 w-4" />
          </span>
        </div>
      </div>
    </Link>
  );
}

function TournamentHistoryCard({ tournament }: { tournament: HistoryTournamentItem }) {
  const isCompleted = tournament.status === "completed";

  return (
    <Link
      to="/match-history/tournament/$tournamentId"
      params={{ tournamentId: tournament.tournamentId }}
      className="group block rounded-xl border border-accent-gold/30 bg-surface-raised/95 p-4 shadow-xs transition-all hover:border-accent-gold/70 hover:shadow-md"
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-full border border-accent-gold/45 bg-accent-gold/15 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-accent-gold">
              <Crown className="h-3 w-3" />
              3-Match Tournament
            </span>
            <span
              className={cn(
                "inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-bold",
                isCompleted
                  ? "border-primary/35 bg-primary/12 text-primary"
                  : "border-border bg-surface text-text-muted",
              )}
            >
              {isCompleted ? "Completed" : "In Progress"}
            </span>
            {tournament.userWonTournament && (
              <span className="inline-flex items-center gap-1 rounded-full border border-accent-gold/55 bg-accent-gold/20 px-2.5 py-0.5 text-[11px] font-bold text-accent-gold">
                <Trophy className="h-3 w-3" />
                Champion
              </span>
            )}
            <span className="inline-flex items-center gap-1 rounded-full border border-border bg-surface px-2.5 py-0.5 text-[11px] font-semibold text-text-muted">
              <ShieldCheck className="h-3 w-3 text-primary" />
              {tournament.isHost ? "Hosted" : "Claimed Seat"}
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            <ManagerCrest crestId={tournament.userCrestId} size="sm" />
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-text">
                {tournament.userDisplayName}
                {tournament.userTournamentRank !== null && (
                  <span className="ml-2 text-xs font-medium text-text-muted">
                    (Rank #{tournament.userTournamentRank} of {tournament.participantCount})
                  </span>
                )}
              </p>
              <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-text-muted">
                <span className="inline-flex items-center gap-1">
                  <Calendar className="h-3.5 w-3.5" />
                  {formatHistoryDate(tournament.completedAt ?? tournament.createdAt)}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Users className="h-3.5 w-3.5" />
                  {tournament.participantCount} Managers · {tournament.matchCount}/3 Matches
                </span>
                {tournament.championName && (
                  <span>
                    Champion:{" "}
                    <strong className="font-semibold text-text">{tournament.championName}</strong>
                  </span>
                )}
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between gap-4 border-t border-border/60 pt-3 sm:border-t-0 sm:pt-0">
          <div className="text-left sm:text-right">
            <p className="text-[10px] font-bold uppercase tracking-wider text-text-muted">
              Cumulative
            </p>
            <p className="font-display text-xl font-black text-accent-gold tabular-nums">
              {formatScore(tournament.userCumulativeScore)}
            </p>
          </div>
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-border bg-surface text-text-muted transition-colors group-hover:border-accent-gold/60 group-hover:text-accent-gold">
            <ArrowRight className="h-4 w-4" />
          </span>
        </div>
      </div>
    </Link>
  );
}

function MatchHistoryPage() {
  const { user } = useAuth();
  const [filterTab, setFilterTab] = useState<HistoryFilterTab>("all");
  const [quickMatchLimit, setQuickMatchLimit] = useState(20);

  const overviewQuery = useMatchHistoryOverviewQuery(user?.id ?? null, quickMatchLimit);

  if (!user) {
    return (
      <AuthCardShell
        title="Match History"
        subtitle="Sign in to view your completed Quick Matches, 3-Match Tournaments, and claimed seats."
        backTo="/hub"
        backLabel="Game Room"
      >
        <div className="space-y-4 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-primary/25 bg-primary/10 text-primary">
            <History className="h-6 w-6" />
          </div>
          <p className="text-sm text-text-muted leading-relaxed">
            Guest matches played locally are not attached to a Pavilion account unless you play
            signed in or claim a seat from an invitation.
          </p>
          <div className="flex flex-col gap-2.5 sm:flex-row sm:justify-center">
            <Link
              to="/login"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-bold text-on-primary shadow-sm transition-all hover:brightness-105"
            >
              Sign In to View History
            </Link>
            <Link
              to="/hub"
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-border bg-surface px-5 py-2.5 text-sm font-semibold text-text transition-colors hover:bg-surface-raised"
            >
              Return to Game Room
            </Link>
          </div>
        </div>
      </AuthCardShell>
    );
  }

  const overview = overviewQuery.data;
  const summary = overview?.summary;
  const quickMatches = overview?.quickMatches ?? [];
  const tournaments = overview?.tournaments ?? [];

  const showTournaments = filterTab === "all" || filterTab === "tournaments";
  const showQuickMatches = filterTab === "all" || filterTab === "quick";
  const visibleTournaments = showTournaments ? tournaments : [];
  const visibleQuickMatches = showQuickMatches ? quickMatches : [];
  const hasVisibleEntries = visibleTournaments.length > 0 || visibleQuickMatches.length > 0;

  return (
    <div className="relative flex min-h-screen flex-col bg-bg text-text pb-24 md:pb-14">
      <ScenicBackdrop />
      <PageHeader
        backTo="/hub"
        backLabel="Game Room"
        badge="Pavilion Ledger"
        title="Match History"
        subtitle="Completed Drafts & Tournaments"
      />

      <main className="relative z-10 mx-auto w-full max-w-5xl flex-1 space-y-6 px-4 py-6 sm:px-6 sm:py-8">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-accent-gold">
              Pavilion Ledger
            </p>
            <h1 className="font-display mt-1 text-2xl font-black tracking-tight text-text sm:text-3xl">
              Match History
            </h1>
            <p className="mt-1 text-sm text-text-muted">
              Revisit your server-verified Quick Matches, 3-Match Tournaments, and claimed seats.
            </p>
          </div>
          <Link
            to="/hub"
            className="inline-flex items-center gap-1.5 self-start rounded-full border border-border bg-surface-raised px-4 py-2 text-xs font-bold text-text shadow-xs transition-colors hover:border-primary/40 hover:text-primary"
          >
            <Sparkles className="h-3.5 w-3.5 text-accent-gold" />
            <span>Start New Draft</span>
          </Link>
        </div>

        {overviewQuery.isLoading ? (
          <MatchHistorySkeleton />
        ) : overviewQuery.isError ? (
          <Panel variant="raised" padding="lg" className="text-center">
            <div className="mx-auto max-w-md space-y-3">
              <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full border border-accent-live/30 bg-accent-live/10 text-accent-live">
                <AlertCircle className="h-5 w-5" />
              </div>
              <h2 className="font-display text-lg font-bold text-text">
                Unable to load Match History
              </h2>
              <p className="text-sm text-text-muted">
                {overviewQuery.error instanceof Error
                  ? overviewQuery.error.message
                  : "Something went wrong while retrieving your ledger."}
              </p>
              <button
                type="button"
                onClick={() => overviewQuery.refetch()}
                className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-primary px-4 py-2 text-xs font-bold text-on-primary shadow-xs transition-all hover:brightness-105"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Retry
              </button>
            </div>
          </Panel>
        ) : (
          <>
            <section aria-label="Career Summary" data-testid="history-summary">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                <Panel variant="raised" padding="sm">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-text-muted">
                    Completed Matches
                  </p>
                  <p className="font-display mt-1 text-2xl font-black text-text tabular-nums">
                    {summary?.totalCompletedMatches ?? 0}
                  </p>
                </Panel>
                <Panel variant="raised" padding="sm">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-text-muted">
                    Completed Tournaments
                  </p>
                  <p className="font-display mt-1 text-2xl font-black text-text tabular-nums">
                    {summary?.totalCompletedTournaments ?? 0}
                  </p>
                </Panel>
                <Panel variant="raised" padding="sm">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-text-muted">
                    Match Wins
                  </p>
                  <p className="font-display mt-1 text-2xl font-black text-primary tabular-nums">
                    {summary?.matchWins ?? 0}
                  </p>
                </Panel>
                <Panel variant="raised" padding="sm">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-text-muted">
                    Tournament Wins
                  </p>
                  <p className="font-display mt-1 text-2xl font-black text-accent-gold tabular-nums">
                    {summary?.tournamentWins ?? 0}
                  </p>
                </Panel>
                <Panel variant="raised" padding="sm" className="col-span-2 sm:col-span-1">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-text-muted">
                    Best Match Score
                  </p>
                  <p className="font-display mt-1 text-2xl font-black text-text tabular-nums">
                    {formatScore(summary?.bestSingleMatchScore ?? null)}
                  </p>
                </Panel>
              </div>
            </section>

            <div
              role="tablist"
              aria-label="Filter match history"
              className="inline-flex rounded-xl border border-border bg-surface p-1 shadow-xs"
            >
              {(
                [
                  { id: "all", label: "All" },
                  { id: "quick", label: "Quick Matches" },
                  { id: "tournaments", label: "Tournaments" },
                ] as const
              ).map((tab) => {
                const active = filterTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setFilterTab(tab.id)}
                    className={cn(
                      "cursor-pointer rounded-lg px-3.5 py-1.5 text-xs font-bold transition-all",
                      active
                        ? "bg-primary text-on-primary shadow-xs"
                        : "text-text-muted hover:text-text",
                    )}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {!hasVisibleEntries ? (
              <Panel variant="raised" padding="lg" watermark="crest" className="text-center">
                <div className="mx-auto max-w-md space-y-3 py-4">
                  <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-accent-gold/40 bg-accent-gold/12 text-accent-gold">
                    <Award className="h-6 w-6" />
                  </div>
                  <h2 className="font-display text-lg font-bold text-text">
                    No recorded {filterTab === "tournaments" ? "tournaments" : "matches"} yet
                  </h2>
                  <p className="text-sm text-text-muted">
                    Complete a Quick Match or 3-Match Tournament while signed in, or accept a
                    friend&apos;s seat claim invitation to build your Pavilion record.
                  </p>
                  <div className="pt-1">
                    <Link
                      to="/hub"
                      className="inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-xs font-bold text-on-primary shadow-sm transition-all hover:brightness-105"
                    >
                      Go to Game Room
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </div>
              </Panel>
            ) : (
              <div className="space-y-8">
                {visibleTournaments.length > 0 && (
                  <section aria-label="Tournaments" className="space-y-3">
                    <div className="flex items-center justify-between">
                      <h2 className="font-display text-lg font-bold text-text">
                        3-Match Tournaments
                      </h2>
                      <span className="text-xs font-semibold text-text-muted">
                        {visibleTournaments.length} shown
                      </span>
                    </div>
                    <div className="space-y-3">
                      {visibleTournaments.map((tournament) => (
                        <TournamentHistoryCard
                          key={tournament.tournamentId}
                          tournament={tournament}
                        />
                      ))}
                    </div>
                  </section>
                )}

                {visibleQuickMatches.length > 0 && (
                  <section aria-label="Quick Matches" className="space-y-3">
                    <div className="flex items-center justify-between">
                      <h2 className="font-display text-lg font-bold text-text">Quick Matches</h2>
                      <span className="text-xs font-semibold text-text-muted">
                        {visibleQuickMatches.length} shown
                      </span>
                    </div>
                    <div className="space-y-3">
                      {visibleQuickMatches.map((match) => (
                        <QuickMatchHistoryCard key={match.matchId} match={match} />
                      ))}
                    </div>

                    {overview?.hasMoreQuickMatches && (
                      <div className="pt-2 text-center">
                        <button
                          type="button"
                          disabled={overviewQuery.isFetching}
                          onClick={() => setQuickMatchLimit((prev) => prev + 20)}
                          className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-border bg-surface-raised px-5 py-2.5 text-xs font-bold text-text shadow-xs transition-colors hover:border-primary/40 hover:text-primary disabled:opacity-60"
                        >
                          {overviewQuery.isFetching && (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          )}
                          Load More Matches
                        </button>
                      </div>
                    )}
                  </section>
                )}
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}
