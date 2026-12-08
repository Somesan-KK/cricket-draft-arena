export type LeaderboardCategory = "highest" | "cumulative";

export interface LeaderboardEntry {
  rank: number;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  isCurrentUser: boolean;
  score: number;
  scoreDisplay: string;
  matchesPlayed: number;
  bestMatchAt: string | null;
}

export interface FriendsLeaderboardsData {
  highestMatchScore: LeaderboardEntry[];
  cumulativeMatchPoints: LeaderboardEntry[];
}

export type LeaderboardErrorCode =
  "UNAUTHENTICATED" | "NOT_CONFIGURED" | "VALIDATION_ERROR" | "ACTION_ERROR";

export type FriendsLeaderboardsResult =
  | {
      ok: true;
      leaderboards: FriendsLeaderboardsData;
    }
  | {
      ok: false;
      code: LeaderboardErrorCode;
      error: string;
    };
