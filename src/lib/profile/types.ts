export interface UserCareerStats {
  completedMatches: number;
  completedTournaments: number;
  matchWins: number;
  tournamentWins: number;
  cumulativeMatchPoints: number | null;
  highestMatchScore: number | null;
  highestMatchAt: string | null;
}

export type ProfileStatsErrorCode = "UNAUTHENTICATED" | "NOT_CONFIGURED" | "ACTION_ERROR";

export type UserCareerStatsResult =
  | {
      ok: true;
      stats: UserCareerStats;
    }
  | {
      ok: false;
      code: ProfileStatsErrorCode;
      error: string;
    };
