import type { SupabaseClient } from "@supabase/supabase-js";
import type { UserCareerStats, UserCareerStatsResult } from "./types";

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export interface ProfileStatsServiceDeps {
  authenticatedUserId: string | null;
  userClient: Pick<SupabaseClient, "from"> | null;
}

interface CareerStatsRow {
  completed_matches: number | string;
  completed_tournaments: number | string;
  match_wins: number | string;
  tournament_wins: number | string;
  cumulative_match_points: number | string;
  highest_match_score: number | string | null;
  highest_match_at: string | null;
}

const EMPTY_CAREER_STATS: UserCareerStats = {
  completedMatches: 0,
  completedTournaments: 0,
  matchWins: 0,
  tournamentWins: 0,
  cumulativeMatchPoints: null,
  highestMatchScore: null,
  highestMatchAt: null,
};

export async function getUserCareerStats(
  deps: ProfileStatsServiceDeps,
): Promise<UserCareerStatsResult> {
  if (!deps.authenticatedUserId || !UUID_REGEX.test(deps.authenticatedUserId)) {
    return {
      ok: false,
      code: "UNAUTHENTICATED",
      error: "Please sign in to view your career statistics.",
    };
  }

  if (!deps.userClient) {
    return {
      ok: false,
      code: "NOT_CONFIGURED",
      error: "Career statistics are currently unavailable.",
    };
  }

  const { data, error } = await deps.userClient
    .from("user_career_stats")
    .select(
      "completed_matches, completed_tournaments, match_wins, tournament_wins, cumulative_match_points, highest_match_score, highest_match_at",
    )
    .eq("user_id", deps.authenticatedUserId)
    .maybeSingle();

  if (error) {
    return {
      ok: false,
      code: "ACTION_ERROR",
      error: "Unable to load career statistics right now.",
    };
  }

  if (!data) {
    return {
      ok: true,
      stats: { ...EMPTY_CAREER_STATS },
    };
  }

  const row = data as CareerStatsRow;
  const completedMatches = Number(row.completed_matches ?? 0);

  return {
    ok: true,
    stats: {
      completedMatches,
      completedTournaments: Number(row.completed_tournaments ?? 0),
      matchWins: Number(row.match_wins ?? 0),
      tournamentWins: Number(row.tournament_wins ?? 0),
      cumulativeMatchPoints: completedMatches > 0 ? Number(row.cumulative_match_points ?? 0) : null,
      highestMatchScore:
        row.highest_match_score !== null && row.highest_match_score !== undefined
          ? Number(row.highest_match_score)
          : null,
      highestMatchAt: row.highest_match_at ?? null,
    },
  };
}
