import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Calendar,
  ChevronDown,
  ChevronUp,
  Crown,
  History,
  RefreshCw,
  ShieldCheck,
  Trophy,
  Users,
} from "lucide-react";
import { AuthCardShell } from "@/components/auth/auth-card-shell";
import { useAuth } from "@/components/auth/auth-provider";
import { CountryFlag } from "@/components/shared/country-flag";
import { ManagerCrest } from "@/components/shared/manager-crest";
import { PageHeader } from "@/components/shared/page-header";
import { Panel } from "@/components/shared/panel";
import { PlayerImage } from "@/components/shared/player-image";
import { ScenicBackdrop } from "@/components/shared/scenic-backdrop";
import { useTournamentHistoryDetailQuery } from "@/lib/history/queries";
import type { HistoryParticipantKind, QuickMatchHistoryDetail } from "@/lib/history/types";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/match-history/tournament/$tournamentId")({
  component: TournamentHistoryDetailPage,
});

function formatDate(iso: string | null): string {
  if (!iso) return "Date unavailable";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "Date unavailable";
  return d.toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function formatScore(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return "—";
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

function kindLabel(kind: HistoryParticipantKind): string {
  switch (kind) {
    case "registered_host":
      return "Host";
    case "registered_claimed":
      return "Claimed";
    default:
      return "Local Guest";
  }
}

function TournamentDetailSkeleton() {
  return (
    <div className="space-y-6" aria-label="Loading tournament detail">
      <div className="h-36 animate-pulse rounded-xl border border-border bg-surface-raised/70" />
      <div className="h-60 animate-pulse rounded-xl border border-border bg-surface-raised/70" />
      <div className="h-52 animate-pulse rounded-xl border border-border bg-surface-raised/70" />
    </div>
  );
}

function TournamentMatchSection({
  match,
  defaultExpanded,
}: {
  match: QuickMatchHistoryDetail;
  defaultExpanded: boolean;
}) {
  const [expanded, setExpanded] = useState(defaultExpanded);
  const winner = match.participants.find((p) => p.isWinner) ?? null;

  return (
    <Panel
      variant="raised"
      padding="md"
      headerTitle={`Match #${match.tournamentMatchIndex ?? 1}`}
      headerSubtitle={`${formatDate(match.createdAt)}${
        winner ? ` · Winner: ${winner.displayName}` : ""
      }`}
      headerIcon={<Trophy className="h-4 w-4 text-accent-gold" />}
      headerAction={
        <div className="flex items-center gap-2">
          <Link
            to="/match-history/match/$matchId"
            params={{ matchId: match.matchId }}
            className="inline-flex items-center gap-1 rounded-lg border border-border bg-surface px-2.5 py-1 text-[11px] font-bold text-text transition-colors hover:border-primary/40 hover:text-primary"
          >
            Full Match
            <ArrowRight className="h-3 w-3" />
          </Link>
          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            aria-expanded={expanded}
            className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-border bg-surface px-2.5 py-1 text-[11px] font-bold text-text transition-colors hover:bg-surface-raised"
          >
            {expanded ? (
              <>
                Hide Squads
                <ChevronUp className="h-3.5 w-3.5" />
              </>
            ) : (
              <>
                Show Squads
                <ChevronDown className="h-3.5 w-3.5" />
              </>
            )}
          </button>
        </div>
      }
    >
      <div className="space-y-3">
        <div className="grid gap-2 sm:grid-cols-2">
          {match.participants.map((p) => (
            <div
              key={p.id}
              className={cn(
                "flex items-center justify-between rounded-lg border px-3 py-2",
                p.isCurrentUser ? "border-primary/45 bg-primary/8" : "border-border bg-surface",
              )}
            >
              <div className="flex items-center gap-2 min-w-0">
                <span className="font-mono text-xs font-bold text-text-muted">#{p.rank}</span>
                <ManagerCrest crestId={p.crestId} size="sm" />
                <span className="truncate text-xs font-bold text-text">{p.displayName}</span>
                {p.isCurrentUser && (
                  <span className="rounded-full bg-primary px-1.5 py-0.5 text-[9px] font-bold text-on-primary">
                    You
                  </span>
                )}
                {p.isWinner && <Trophy className="h-3.5 w-3.5 shrink-0 text-accent-gold" />}
              </div>
              <div className="text-right">
                <span className="font-display text-sm font-black text-text tabular-nums">
                  {formatScore(p.finalScore)}
                </span>
                <span className="ml-1.5 text-[11px] text-text-muted tabular-nums">
                  ({formatScore(p.skillScore)})
                </span>
              </div>
            </div>
          ))}
        </div>

        {expanded && (
          <div className="grid gap-3 border-t border-border/60 pt-3 lg:grid-cols-2">
            {match.participants.map((participant) => (
              <div
                key={participant.id}
                className="rounded-xl border border-border bg-surface/80 p-3"
              >
                <div className="mb-2 flex items-center justify-between border-b border-border/60 pb-2">
                  <div className="flex items-center gap-2">
                    <ManagerCrest crestId={participant.crestId} size="sm" />
                    <span className="text-xs font-bold text-text">{participant.displayName}</span>
                  </div>
                  <span className="text-[11px] font-semibold text-text-muted">
                    Rank #{participant.rank} · {formatScore(participant.finalScore)}
                  </span>
                </div>

                {participant.picks.length === 0 ? (
                  <p className="py-2 text-center text-xs text-text-muted">No picks recorded.</p>
                ) : (
                  <div className="divide-y divide-border/50">
                    {participant.picks.map((pick) => (
                      <div
                        key={`${participant.id}-${pick.pickOrder}-${pick.playerId}`}
                        className="flex items-center justify-between gap-2 py-1.5 first:pt-0 last:pb-0"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="w-4 shrink-0 text-center font-mono text-[10px] font-bold text-text-muted">
                            {pick.pickOrder}
                          </span>
                          <PlayerImage
                            player={{ id: pick.playerId, name: pick.playerName }}
                            variant="thumbnail"
                            aspectRatio="square"
                            className="h-7 w-7 shrink-0"
                          />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1">
                              <span className="truncate text-xs font-semibold text-text">
                                {pick.playerName}
                              </span>
                              {pick.playerCountry && (
                                <CountryFlag country={pick.playerCountry} size="sm" />
                              )}
                            </div>
                            <p className="truncate text-[10px] text-text-muted">{pick.roleLabel}</p>
                          </div>
                        </div>
                        <div className="shrink-0 text-right text-[11px] tabular-nums">
                          <span className="text-text-muted">{formatScore(pick.suitability)}</span>
                          <span className="mx-1 text-border">/</span>
                          <span className="font-bold text-primary">
                            {formatScore(pick.contribution)}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </Panel>
  );
}

function TournamentHistoryDetailPage() {
  const { tournamentId } = Route.useParams();
  const { user } = useAuth();
  const detailQuery = useTournamentHistoryDetailQuery(user?.id ?? null, tournamentId);

  if (!user) {
    return (
      <AuthCardShell
        title="Tournament Detail"
        subtitle="Sign in to view your 3-Match Tournament leaderboard and drafted squads."
        backTo="/hub"
        backLabel="Game Room"
      >
        <div className="space-y-4 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-primary/25 bg-primary/10 text-primary">
            <History className="h-6 w-6" />
          </div>
          <div className="flex flex-col gap-2.5 sm:flex-row sm:justify-center">
            <Link
              to="/login"
              className="inline-flex items-center justify-center rounded-xl bg-primary px-5 py-2.5 text-sm font-bold text-on-primary shadow-sm transition-all hover:brightness-105"
            >
              Sign In
            </Link>
            <Link
              to="/hub"
              className="inline-flex items-center justify-center rounded-xl border border-border bg-surface px-5 py-2.5 text-sm font-semibold text-text transition-colors hover:bg-surface-raised"
            >
              Return to Game Room
            </Link>
          </div>
        </div>
      </AuthCardShell>
    );
  }

  const detail = detailQuery.data;
  const champion = detail?.leaderboard.find((e) => e.isChampion) ?? null;
  const userEntry = detail?.leaderboard.find((e) => e.isCurrentUser) ?? null;

  return (
    <div className="relative flex min-h-screen flex-col bg-bg text-text pb-24 md:pb-14">
      <ScenicBackdrop />
      <PageHeader
        backTo="/match-history"
        backLabel="Match History"
        badge="Tournament Ledger"
        title="Tournament Detail"
        subtitle="3-Match Standings & Squads"
      />

      <main className="relative z-10 mx-auto w-full max-w-5xl flex-1 space-y-6 px-4 py-6 sm:px-6 sm:py-8">
        {detailQuery.isLoading ? (
          <TournamentDetailSkeleton />
        ) : detailQuery.isError || !detail ? (
          <Panel variant="raised" padding="lg" className="text-center">
            <div className="mx-auto max-w-md space-y-3">
              <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full border border-accent-live/30 bg-accent-live/10 text-accent-live">
                <AlertCircle className="h-5 w-5" />
              </div>
              <h1 className="font-display text-lg font-bold text-text">
                Tournament record unavailable
              </h1>
              <p className="text-sm text-text-muted">
                {detailQuery.error instanceof Error
                  ? detailQuery.error.message
                  : "This tournament could not be found or is not part of your account history."}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => detailQuery.refetch()}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-bold text-on-primary shadow-xs transition-all hover:brightness-105"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Retry
                </button>
                <Link
                  to="/match-history"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-surface px-4 py-2 text-xs font-semibold text-text transition-colors hover:bg-surface-raised"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Back to Match History
                </Link>
              </div>
            </div>
          </Panel>
        ) : (
          <>
            {/* Tournament Overview */}
            <Panel variant="raised" padding="lg" watermark="crest">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1 rounded-full border border-accent-gold/45 bg-accent-gold/15 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-accent-gold">
                      <Crown className="h-3 w-3" />
                      3-Match Tournament
                    </span>
                    <span
                      className={cn(
                        "rounded-full border px-2.5 py-0.5 text-[11px] font-bold",
                        detail.status === "completed"
                          ? "border-primary/35 bg-primary/12 text-primary"
                          : "border-border bg-surface text-text-muted",
                      )}
                    >
                      {detail.status === "completed" ? "Completed" : "In Progress"}
                    </span>
                    {userEntry?.isChampion && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-accent-gold/55 bg-accent-gold/20 px-2.5 py-0.5 text-[11px] font-bold text-accent-gold">
                        <Trophy className="h-3 w-3" />
                        Tournament Champion
                      </span>
                    )}
                    <span className="rounded-full border border-border bg-surface px-2.5 py-0.5 font-mono text-[11px] text-text-muted">
                      Ref {detail.tournamentId.slice(0, 8)}
                    </span>
                  </div>

                  <h1 className="font-display text-2xl font-black tracking-tight text-text sm:text-3xl">
                    {champion
                      ? `${champion.displayName} — Tournament Champion`
                      : "3-Match Tournament Ledger"}
                  </h1>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-text-muted">
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="h-3.5 w-3.5" />
                      {formatDate(detail.completedAt ?? detail.createdAt)}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Users className="h-3.5 w-3.5" />
                      {detail.participantCount} Managers · {detail.matches.length}/3 Matches
                    </span>
                  </div>
                </div>

                {userEntry && (
                  <div className="rounded-xl border border-border bg-surface/90 px-4 py-3 text-left sm:text-right">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-text-muted">
                      Your Standing
                    </p>
                    <p className="font-display text-2xl font-black text-accent-gold tabular-nums">
                      Rank #{userEntry.rank} · {formatScore(userEntry.cumulativeScore)}
                    </p>
                    <p className="text-xs text-text-muted">
                      {userEntry.matchWins} match {userEntry.matchWins === 1 ? "win" : "wins"} ·
                      Total Skill {formatScore(userEntry.totalSkillScore)}
                    </p>
                  </div>
                )}
              </div>
            </Panel>

            {/* Tournament Leaderboard */}
            <Panel
              variant="raised"
              padding="md"
              headerTitle="Tournament Leaderboard"
              headerSubtitle="Canonical cumulative standings across all matches"
              headerIcon={<Crown className="h-4 w-4 text-accent-gold" />}
            >
              <div className="space-y-2.5">
                {detail.leaderboard.map((entry) => (
                  <div
                    key={entry.seatIndex}
                    className={cn(
                      "flex flex-col gap-3 rounded-xl border p-3.5 sm:flex-row sm:items-center sm:justify-between",
                      entry.isCurrentUser
                        ? "border-primary/45 bg-primary/8"
                        : "border-border bg-surface",
                    )}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={cn(
                          "font-display flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-black",
                          entry.isChampion
                            ? "border border-accent-gold/50 bg-accent-gold/20 text-accent-gold"
                            : "border border-border bg-surface-raised text-text-muted",
                        )}
                      >
                        #{entry.rank}
                      </span>
                      <ManagerCrest crestId={entry.crestId} size="sm" />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <p className="truncate text-sm font-bold text-text">
                            {entry.displayName}
                          </p>
                          {entry.isCurrentUser && (
                            <span className="rounded-full bg-primary px-2 py-0.5 text-[10px] font-bold text-on-primary">
                              You
                            </span>
                          )}
                          {entry.isChampion && (
                            <span className="inline-flex items-center gap-1 rounded-full border border-accent-gold/45 bg-accent-gold/15 px-2 py-0.5 text-[10px] font-bold text-accent-gold">
                              <Crown className="h-2.5 w-2.5" />
                              Champion
                            </span>
                          )}
                          <span className="inline-flex items-center gap-1 rounded-full border border-border bg-surface-raised px-2 py-0.5 text-[10px] font-semibold text-text-muted">
                            <ShieldCheck className="h-2.5 w-2.5 text-primary" />
                            {kindLabel(entry.participantKind)}
                          </span>
                        </div>
                        <p className="text-xs text-text-muted">
                          {entry.matchWins} match {entry.matchWins === 1 ? "win" : "wins"}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-6 pl-11 sm:pl-0">
                      <div className="text-left sm:text-right">
                        <p className="text-[10px] font-bold uppercase tracking-wider text-text-muted">
                          Total Skill
                        </p>
                        <p className="text-sm font-bold text-text-muted tabular-nums">
                          {formatScore(entry.totalSkillScore)}
                        </p>
                      </div>
                      <div className="text-left sm:text-right">
                        <p className="text-[10px] font-bold uppercase tracking-wider text-text-muted">
                          Cumulative
                        </p>
                        <p className="font-display text-lg font-black text-accent-gold tabular-nums">
                          {formatScore(entry.cumulativeScore)}
                        </p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </Panel>

            {/* 3 Match Sections */}
            <section aria-label="Tournament Matches" className="space-y-4">
              <div>
                <h2 className="font-display text-xl font-bold text-text">
                  Tournament Matches ({detail.matches.length})
                </h2>
                <p className="text-xs text-text-muted">
                  Inspect standings and expand drafted squads for each match in the series
                </p>
              </div>

              <div className="space-y-4">
                {detail.matches.map((match, idx) => (
                  <TournamentMatchSection
                    key={match.matchId}
                    match={match}
                    defaultExpanded={idx === 0}
                  />
                ))}
              </div>
            </section>
          </>
        )}
      </main>
    </div>
  );
}
