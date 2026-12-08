import type { HistoryRecentMatchItem, MatchHistoryOverview } from "@/lib/history/types";
import type { FriendsLeaderboardsData } from "@/lib/leaderboards/types";
import type { UserCareerStats } from "./types";

export interface PlayerCareerStats {
  completedMatches: number;
  completedTournaments: number;
  matchWins: number;
  tournamentWins: number;
  highestMatchScore: number | null;
  cumulativeMatchPoints: number | null;
  bestLeaderboardRank: number | null;
  bestMatchAt: string | null;
}

export interface PlayerCareerHighlight {
  id: string;
  label: string;
  value: string;
  detail: string;
}

export function getProfileMonogram(
  displayName: string | null | undefined,
  username: string | null | undefined,
): string {
  const source = (displayName || username || "P").trim();
  const words = source.split(/[\s_]+/).filter(Boolean);
  if (words.length >= 2) {
    return `${words[0]!.charAt(0)}${words[1]!.charAt(0)}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

export function formatMemberSince(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat("en-US", {
    month: "long",
    year: "numeric",
  }).format(date);
}

export function formatProfileDate(iso: string | null | undefined): string {
  if (!iso) return "Date unavailable";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "Date unavailable";
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(date);
}

export function formatStatScore(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "—";
  return value.toFixed(2);
}

export function buildCareerStatsSummary(
  overview: MatchHistoryOverview | undefined,
  leaderboards: FriendsLeaderboardsData | undefined,
  careerStats?: UserCareerStats | undefined,
): PlayerCareerStats {
  const myHighest = leaderboards?.highestMatchScore.find((e) => e.isCurrentUser) ?? null;
  const myCumulative = leaderboards?.cumulativeMatchPoints.find((e) => e.isCurrentUser) ?? null;

  const completedMatches =
    careerStats?.completedMatches ??
    overview?.summary.totalCompletedMatches ??
    myCumulative?.matchesPlayed ??
    0;
  const completedTournaments =
    careerStats?.completedTournaments ?? overview?.summary.totalCompletedTournaments ?? 0;
  const matchWins = careerStats?.matchWins ?? overview?.summary.matchWins ?? 0;
  const tournamentWins = careerStats?.tournamentWins ?? overview?.summary.tournamentWins ?? 0;
  const highestMatchScore =
    careerStats?.highestMatchScore ??
    myHighest?.score ??
    overview?.summary.bestSingleMatchScore ??
    null;
  const cumulativeMatchPoints = careerStats?.cumulativeMatchPoints ?? myCumulative?.score ?? null;

  const ranks = [myHighest?.rank, myCumulative?.rank].filter(
    (r): r is number => typeof r === "number" && r >= 1,
  );
  const bestLeaderboardRank = ranks.length > 0 ? Math.min(...ranks) : null;

  return {
    completedMatches,
    completedTournaments,
    matchWins,
    tournamentWins,
    highestMatchScore,
    cumulativeMatchPoints,
    bestLeaderboardRank,
    bestMatchAt: careerStats?.highestMatchAt ?? myHighest?.bestMatchAt ?? null,
  };
}

export function getRecentMatchesList(
  overview: MatchHistoryOverview | undefined,
): HistoryRecentMatchItem[] {
  if (!overview) return [];
  if (Array.isArray(overview.recentMatches) && overview.recentMatches.length > 0) {
    return overview.recentMatches.slice(0, 5);
  }
  return overview.quickMatches.slice(0, 5).map((qm) => ({
    matchId: qm.matchId,
    createdAt: qm.createdAt,
    mode: "quick",
    tournamentId: null,
    tournamentMatchIndex: null,
    participantCount: qm.participantCount,
    userFinalScore: qm.userFinalScore,
    userRank: qm.userRank,
    userWon: qm.userWon,
    isHost: qm.isHost,
  }));
}

export function buildCareerHighlights(
  stats: PlayerCareerStats,
  recentMatches: HistoryRecentMatchItem[],
): PlayerCareerHighlight[] {
  const highlights: PlayerCareerHighlight[] = [];

  if (stats.highestMatchScore !== null && stats.completedMatches > 0) {
    highlights.push({
      id: "highest-score",
      label: "Best Single-Match Score",
      value: formatStatScore(stats.highestMatchScore),
      detail: stats.bestMatchAt
        ? `Achieved on ${formatProfileDate(stats.bestMatchAt)}`
        : "Top verified Draft XI score",
    });
  }

  if (stats.tournamentWins > 0) {
    highlights.push({
      id: "tournament-wins",
      label: "Tournament Championships",
      value: String(stats.tournamentWins),
      detail: `Across ${stats.completedTournaments} completed ${
        stats.completedTournaments === 1 ? "tournament" : "tournaments"
      }`,
    });
  }

  if (stats.matchWins > 0) {
    highlights.push({
      id: "match-wins",
      label: "Match Victories",
      value: String(stats.matchWins),
      detail: `Out of ${stats.completedMatches} completed ${
        stats.completedMatches === 1 ? "match" : "matches"
      }`,
    });
  }

  if (stats.bestLeaderboardRank !== null) {
    highlights.push({
      id: "leaderboard-rank",
      label: "Pavilion Circle Best Rank",
      value: `#${stats.bestLeaderboardRank}`,
      detail: "Across Highest Score & Cumulative Points",
    });
  }

  const latest = recentMatches[0];
  if (latest) {
    highlights.push({
      id: "latest-match",
      label: "Latest Match",
      value: `${formatStatScore(latest.userFinalScore)} pts`,
      detail: `${latest.mode === "tournament" ? "Tournament" : "Quick Match"} · Rank #${
        latest.userRank
      }`,
    });
  }

  return highlights;
}
