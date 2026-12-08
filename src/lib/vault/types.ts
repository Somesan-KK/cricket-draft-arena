export type VaultScope = "match" | "tournament";

export type VaultSlotNumber = 1 | 2 | 3;

export type VaultErrorCode =
  | "UNAUTHENTICATED"
  | "NOT_CONFIGURED"
  | "VALIDATION_ERROR"
  | "INVALID_SLOT"
  | "INVALID_SCOPE"
  | "MATCH_NOT_FOUND"
  | "TOURNAMENT_NOT_FOUND"
  | "TOURNAMENT_MATCH_REQUIRES_TOURNAMENT_SAVE"
  | "TOURNAMENT_NOT_COMPLETED"
  | "USER_NOT_PARTICIPANT"
  | "ALREADY_IN_VAULT"
  | "SLOT_OCCUPIED"
  | "MATCH_NOT_ELIGIBLE"
  | "ACTION_ERROR";

export interface VaultSlotItem {
  slotNumber: VaultSlotNumber;
  isEmpty: boolean;
  scope: VaultScope | null;
  targetId: string | null;
  savedAt: string | null;
  createdAt: string | null;
  completedAt: string | null;
  participantCount: number | null;
  userScore: number | null;
  userRank: number | null;
  userWon: boolean;
  winnerName: string | null;
  userDisplayName: string | null;
}

export interface RetentionMatchItem {
  matchId: string;
  mode: "quick" | "tournament";
  tournamentId: string | null;
  tournamentMatchIndex: number | null;
  createdAt: string;
  participantCount: number;
  roleCount: number;
  winnerName: string | null;
  userDisplayName: string;
  userCrestId: string;
  userParticipantKind: "registered_host" | "registered_claimed";
  userFinalScore: number;
  userSkillScore: number;
  userRank: number;
  userWon: boolean;
  isHost: boolean;
  preservedByParticipant: boolean;
}

export interface RetentionTournamentItem {
  tournamentId: string;
  createdAt: string;
  completedAt: string | null;
  participantCount: number;
  roleCount: number;
  championName: string | null;
  userDisplayName: string;
  userCrestId: string;
  userParticipantKind: "registered_host" | "registered_claimed";
  userCumulativeScore: number | null;
  userSkillScore: number | null;
  userRank: number | null;
  userWon: boolean;
  isHost: boolean;
  preservedByParticipant: boolean;
}

export interface RetentionOverview {
  recentMatches: RetentionMatchItem[];
  vaultSlots: VaultSlotItem[];
  preservedMatches: RetentionMatchItem[];
  preservedTournaments: RetentionTournamentItem[];
}

export type GetVaultResult =
  | {
      ok: true;
      slots: VaultSlotItem[];
    }
  | {
      ok: false;
      code: VaultErrorCode;
      error: string;
    };

export type GetRetentionOverviewResult =
  | {
      ok: true;
      overview: RetentionOverview;
    }
  | {
      ok: false;
      code: VaultErrorCode;
      error: string;
    };

export type SaveToVaultResult =
  | {
      ok: true;
      status: "saved" | "replaced" | "already_saved";
      replacedScope: VaultScope | null;
      replacedTargetId: string | null;
    }
  | {
      ok: false;
      code: VaultErrorCode;
      error: string;
      occupiedScope?: VaultScope | null;
      occupiedTargetId?: string | null;
    };

export type RemoveFromVaultResult =
  | {
      ok: true;
      status: "removed" | "already_empty";
    }
  | {
      ok: false;
      code: VaultErrorCode;
      error: string;
    };
