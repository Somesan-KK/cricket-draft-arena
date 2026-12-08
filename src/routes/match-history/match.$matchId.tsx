import { createFileRoute, Link } from "@tanstack/react-router";
import {
  AlertCircle,
  ArrowLeft,
  Calendar,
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
import { useMatchHistoryDetailQuery } from "@/lib/history/queries";
import type { HistoryParticipantKind } from "@/lib/history/types";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/match-history/match/$matchId")({
  component: MatchHistoryDetailPage,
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

function DetailSkeleton() {
  return (
    <div className="space-y-6" aria-label="Loading match detail">
      <div className="h-36 animate-pulse rounded-xl border border-border bg-surface-raised/70" />
      <div className="h-56 animate-pulse rounded-xl border border-border bg-surface-raised/70" />
      <div className="h-64 animate-pulse rounded-xl border border-border bg-surface-raised/70" />
    </div>
  );
}

function MatchHistoryDetailPage() {
  const { matchId } = Route.useParams();
  const { user } = useAuth();
  const detailQuery = useMatchHistoryDetailQuery(user?.id ?? null, matchId);

  if (!user) {
    return (
      <AuthCardShell
        title="Match Detail"
        subtitle="Sign in to inspect your completed Draft XI matches and drafted squads."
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
  const winner = detail?.participants.find((p) => p.isWinner) ?? null;
  const userParticipant = detail?.participants.find((p) => p.isCurrentUser) ?? null;

  return (
    <div className="relative flex min-h-screen flex-col bg-bg text-text pb-24 md:pb-14">
      <ScenicBackdrop />
      <PageHeader
        backTo="/match-history"
        backLabel="Match History"
        badge="Match Ledger"
        title="Match Detail"
        subtitle="Standings & Drafted Squads"
      />

      <main className="relative z-10 mx-auto w-full max-w-5xl flex-1 space-y-6 px-4 py-6 sm:px-6 sm:py-8">
        {detailQuery.isLoading ? (
          <DetailSkeleton />
        ) : detailQuery.isError || !detail ? (
          <Panel variant="raised" padding="lg" className="text-center">
            <div className="mx-auto max-w-md space-y-3">
              <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full border border-accent-live/30 bg-accent-live/10 text-accent-live">
                <AlertCircle className="h-5 w-5" />
              </div>
              <h1 className="font-display text-lg font-bold text-text">Match record unavailable</h1>
              <p className="text-sm text-text-muted">
                {detailQuery.error instanceof Error
                  ? detailQuery.error.message
                  : "This match could not be found or is not part of your account history."}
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
            {/* Match Overview */}
            <Panel variant="raised" padding="lg" watermark="crest">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1 rounded-full border border-primary/30 bg-primary/10 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-primary">
                      {detail.mode === "tournament"
                        ? `Tournament Match #${detail.tournamentMatchIndex ?? 1}`
                        : "Quick Match"}
                    </span>
                    {userParticipant?.isWinner && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-accent-gold/50 bg-accent-gold/15 px-2.5 py-0.5 text-[11px] font-bold text-accent-gold">
                        <Trophy className="h-3 w-3" />
                        You Won
                      </span>
                    )}
                    <span className="rounded-full border border-border bg-surface px-2.5 py-0.5 font-mono text-[11px] text-text-muted">
                      Ref {detail.matchId.slice(0, 8)}
                    </span>
                  </div>

                  <h1 className="font-display text-2xl font-black tracking-tight text-text sm:text-3xl">
                    {winner ? `${winner.displayName} won the Draft XI` : "Completed Match"}
                  </h1>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-text-muted">
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="h-3.5 w-3.5" />
                      {formatDate(detail.createdAt)}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Users className="h-3.5 w-3.5" />
                      {detail.participantCount} Managers · {detail.roleLabels.length} Roles
                    </span>
                    {detail.tournamentId && (
                      <Link
                        to="/match-history/tournament/$tournamentId"
                        params={{ tournamentId: detail.tournamentId }}
                        className="inline-flex items-center gap-1 font-bold text-accent-gold hover:underline"
                      >
                        <Crown className="h-3.5 w-3.5" />
                        View Tournament Ledger
                      </Link>
                    )}
                  </div>
                </div>

                {userParticipant && (
                  <div className="rounded-xl border border-border bg-surface/90 px-4 py-3 text-left sm:text-right">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-text-muted">
                      Your Result
                    </p>
                    <p className="font-display text-2xl font-black text-text tabular-nums">
                      Rank #{userParticipant.rank} · {formatScore(userParticipant.finalScore)}
                    </p>
                    <p className="text-xs text-text-muted">
                      Skill Score: {formatScore(userParticipant.skillScore)}
                    </p>
                  </div>
                )}
              </div>

              {detail.roleLabels.length > 0 && (
                <div className="mt-4 border-t border-border/60 pt-3">
                  <p className="mb-2 text-[10px] font-bold uppercase tracking-wider text-text-muted">
                    Match Roles
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {detail.roleLabels.map((role, idx) => (
                      <span
                        key={`${role.id}-${idx}`}
                        className="rounded-md border border-border bg-surface px-2 py-0.5 text-[11px] font-medium text-text-muted"
                      >
                        {role.label}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </Panel>

            {/* Leaderboard */}
            <Panel
              variant="raised"
              padding="md"
              headerTitle="Match Leaderboard"
              headerSubtitle="Official server-verified standings"
              headerIcon={<Trophy className="h-4 w-4 text-accent-gold" />}
            >
              <div className="space-y-2.5">
                {detail.participants.map((participant) => (
                  <div
                    key={participant.id}
                    className={cn(
                      "flex flex-col gap-3 rounded-xl border p-3.5 sm:flex-row sm:items-center sm:justify-between",
                      participant.isCurrentUser
                        ? "border-primary/45 bg-primary/8"
                        : "border-border bg-surface",
                    )}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={cn(
                          "font-display flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-black",
                          participant.isWinner
                            ? "bg-accent-gold/20 text-accent-gold border border-accent-gold/50"
                            : "bg-surface-raised text-text-muted border border-border",
                        )}
                      >
                        #{participant.rank}
                      </span>
                      <ManagerCrest crestId={participant.crestId} size="sm" />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <p className="truncate text-sm font-bold text-text">
                            {participant.displayName}
                          </p>
                          {participant.isCurrentUser && (
                            <span className="rounded-full bg-primary px-2 py-0.5 text-[10px] font-bold text-on-primary">
                              You
                            </span>
                          )}
                          {participant.isWinner && (
                            <span className="inline-flex items-center gap-1 rounded-full border border-accent-gold/45 bg-accent-gold/15 px-2 py-0.5 text-[10px] font-bold text-accent-gold">
                              <Trophy className="h-2.5 w-2.5" />
                              Winner
                            </span>
                          )}
                          <span className="inline-flex items-center gap-1 rounded-full border border-border bg-surface-raised px-2 py-0.5 text-[10px] font-semibold text-text-muted">
                            <ShieldCheck className="h-2.5 w-2.5 text-primary" />
                            {kindLabel(participant.participantKind)}
                          </span>
                        </div>
                        <p className="text-xs text-text-muted">
                          {participant.picks.length} players drafted
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-6 pl-11 sm:pl-0">
                      <div className="text-left sm:text-right">
                        <p className="text-[10px] font-bold uppercase tracking-wider text-text-muted">
                          Skill
                        </p>
                        <p className="text-sm font-bold text-text-muted tabular-nums">
                          {formatScore(participant.skillScore)}
                        </p>
                      </div>
                      <div className="text-left sm:text-right">
                        <p className="text-[10px] font-bold uppercase tracking-wider text-text-muted">
                          Final
                        </p>
                        <p className="font-display text-lg font-black text-text tabular-nums">
                          {formatScore(participant.finalScore)}
                        </p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </Panel>

            {/* Drafted Teams */}
            <section aria-label="Drafted Teams" className="space-y-4">
              <div>
                <h2 className="font-display text-xl font-bold text-text">Drafted Teams</h2>
                <p className="text-xs text-text-muted">
                  Full pick-by-pick squads, role assignments, suitability, and score contributions
                </p>
              </div>

              <div className="grid gap-4 lg:grid-cols-2">
                {detail.participants.map((participant) => (
                  <Panel
                    key={participant.id}
                    variant="raised"
                    padding="md"
                    headerTitle={
                      <span className="flex items-center gap-2">
                        <ManagerCrest crestId={participant.crestId} size="sm" />
                        <span>{participant.displayName}</span>
                        {participant.isCurrentUser && (
                          <span className="rounded-full bg-primary px-2 py-0.5 text-[10px] font-bold text-on-primary">
                            You
                          </span>
                        )}
                      </span>
                    }
                    headerSubtitle={`Rank #${participant.rank} · Final Score ${formatScore(
                      participant.finalScore,
                    )}`}
                    {...(participant.isWinner ? { headerBadge: "Winner" } : {})}
                  >
                    {participant.picks.length === 0 ? (
                      <p className="py-4 text-center text-xs text-text-muted">
                        No picks recorded for this seat.
                      </p>
                    ) : (
                      <div className="divide-y divide-border/60">
                        {participant.picks.map((pick) => (
                          <div
                            key={`${participant.id}-${pick.pickOrder}-${pick.playerId}`}
                            className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span className="w-5 shrink-0 text-center font-mono text-[11px] font-bold text-text-muted">
                                {pick.pickOrder}
                              </span>
                              <PlayerImage
                                player={{ id: pick.playerId, name: pick.playerName }}
                                variant="thumbnail"
                                aspectRatio="square"
                                className="h-9 w-9 shrink-0"
                              />
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5">
                                  <p className="truncate text-xs font-bold text-text">
                                    {pick.playerName}
                                  </p>
                                  {pick.playerCountry && (
                                    <CountryFlag country={pick.playerCountry} size="sm" />
                                  )}
                                </div>
                                <p className="truncate text-[11px] text-text-muted">
                                  {pick.roleLabel}
                                </p>
                              </div>
                            </div>

                            <div className="flex shrink-0 items-center gap-3 text-right">
                              <div>
                                <p className="text-[9px] font-bold uppercase tracking-wider text-text-muted">
                                  Suit
                                </p>
                                <p className="text-xs font-semibold text-text-muted tabular-nums">
                                  {formatScore(pick.suitability)}
                                </p>
                              </div>
                              <div>
                                <p className="text-[9px] font-bold uppercase tracking-wider text-text-muted">
                                  Contrib
                                </p>
                                <p className="text-xs font-bold text-primary tabular-nums">
                                  {formatScore(pick.contribution)}
                                </p>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </Panel>
                ))}
              </div>
            </section>
          </>
        )}
      </main>
    </div>
  );
}
