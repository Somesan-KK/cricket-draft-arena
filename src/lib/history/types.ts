export type HistoryFilterTab = "all" | "quick" | "tournaments";

export type HistoryParticipantKind = "registered_host" | "registered_claimed" | "local_guest";

export interface HistorySummaryStats {
  totalCompletedMatches: number;
  totalCompletedTournaments: number;
  matchWins: number;
  tournamentWins: number;
  bestSingleMatchScore: number | null;
}

export interface HistoryQuickMatchItem {
  matchId: string;
  createdAt: string;
  participantCount: number;
  roleCount: number;
  winnerSeatIndex: number;
  winnerName: string | null;
  userSeatIndex: number;
  userDisplayName: string;
  userCrestId: string;
  userParticipantKind: HistoryParticipantKind;
  userFinalScore: number;
  userSkillScore: number;
  userRank: number;
  userWon: boolean;
  isHost: boolean;
}

export interface HistoryTournamentItem {
  tournamentId: string;
  status: "in_progress" | "completed";
  matchCount: number;
  createdAt: string;
  completedAt: string | null;
  participantCount: number;
  championSeatIndex: number | null;
  championName: string | null;
  userSeatIndex: number;
  userDisplayName: string;
  userCrestId: string;
  userParticipantKind: HistoryParticipantKind;
  userCumulativeScore: number | null;
  userTournamentRank: number | null;
  userWonTournament: boolean;
  isHost: boolean;
}

export interface HistoryRecentMatchItem {
  matchId: string;
  createdAt: string;
  mode: "quick" | "tournament";
  tournamentId: string | null;
  tournamentMatchIndex: number | null;
  participantCount: number;
  userFinalScore: number;
  userRank: number;
  userWon: boolean;
  isHost: boolean;
}

export interface MatchHistoryOverview {
  summary: HistorySummaryStats;
  quickMatches: HistoryQuickMatchItem[];
  tournaments: HistoryTournamentItem[];
  recentMatches?: HistoryRecentMatchItem[];
  hasMoreQuickMatches: boolean;
}

export interface HistoryPickDetail {
  pickOrder: number;
  roleId: string;
  roleLabel: string;
  playerId: number;
  playerName: string;
  playerCountry: string;
  suitability: number;
  contribution: number;
}

export interface HistoryParticipantDetail {
  id: string;
  seatIndex: number;
  displayName: string;
  crestId: string;
  participantKind: HistoryParticipantKind;
  isCurrentUser: boolean;
  skillScore: number;
  finalScore: number;
  rank: number;
  isWinner: boolean;
  claimedAt: string | null;
  picks: HistoryPickDetail[];
}

export interface HistoryRoleInfo {
  id: string;
  label: string;
}

export interface QuickMatchHistoryDetail {
  matchId: string;
  createdAt: string;
  scoringVersion: string;
  mode: "quick" | "tournament";
  tournamentId: string | null;
  tournamentMatchIndex: number | null;
  participantCount: number;
  winnerSeatIndex: number;
  roleLabels: HistoryRoleInfo[];
  userSeatIndex: number;
  participants: HistoryParticipantDetail[];
}

export interface TournamentLeaderboardEntry {
  seatIndex: number;
  displayName: string;
  crestId: string;
  participantKind: HistoryParticipantKind;
  isCurrentUser: boolean;
  cumulativeScore: number;
  totalSkillScore: number;
  matchWins: number;
  rank: number;
  isChampion: boolean;
}

export interface TournamentHistoryDetail {
  tournamentId: string;
  status: "in_progress" | "completed";
  createdAt: string;
  completedAt: string | null;
  participantCount: number;
  championSeatIndex: number | null;
  userSeatIndex: number;
  roleLabels: HistoryRoleInfo[];
  leaderboard: TournamentLeaderboardEntry[];
  matches: QuickMatchHistoryDetail[];
}

export type HistoryErrorCode =
  "UNAUTHENTICATED" | "NOT_CONFIGURED" | "VALIDATION_ERROR" | "NOT_FOUND" | "ACTION_ERROR";

export type MatchHistoryOverviewResult =
  | {
      ok: true;
      overview: MatchHistoryOverview;
    }
  | {
      ok: false;
      code: HistoryErrorCode;
      error: string;
    };

export type QuickMatchHistoryDetailResult =
  | {
      ok: true;
      detail: QuickMatchHistoryDetail;
    }
  | {
      ok: false;
      code: HistoryErrorCode;
      error: string;
    };

export type TournamentHistoryDetailResult =
  | {
      ok: true;
      detail: TournamentHistoryDetail;
    }
  | {
      ok: false;
      code: HistoryErrorCode;
      error: string;
    };
