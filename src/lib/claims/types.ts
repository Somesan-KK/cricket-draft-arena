export type ClaimScope = "match" | "tournament";

export type ClaimInvitationStatus = "pending" | "accepted" | "declined" | "expired" | "revoked";

export type ClaimParticipantKind = "registered_host" | "registered_claimed" | "local_guest";

export interface ClaimPartyProfile {
  id: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
}

export interface ClaimInvitationItem {
  id: string;
  scope: ClaimScope;
  matchId: string | null;
  tournamentId: string | null;
  seatIndex: number;
  hostUserId: string | null;
  recipientUserId: string | null;
  status: ClaimInvitationStatus;
  expiresAt: string;
  respondedAt: string | null;
  resendCount: number;
  createdAt: string;
  updatedAt: string;
  counterparty: ClaimPartyProfile | null;
}

export interface ClaimPreviewPick {
  pickOrder: number;
  roleId: string;
  roleLabel: string;
  playerId: number;
  playerName: string;
  playerCountry: string;
  suitability: number;
  contribution: number;
}

export interface ClaimPreviewInvitedSeat {
  seatIndex: number;
  displayName: string;
  crestId: string;
  participantKind: ClaimParticipantKind;
  skillScore: number;
  finalScore: number;
  rank: number;
  isWinner: boolean;
  picks: ClaimPreviewPick[];
}

export interface ClaimPreviewMatchResult {
  matchId: string;
  tournamentMatchIndex: number | null;
  mode: ClaimScope;
  scoringVersion: string;
  participantCount: number;
  winnerSeatIndex: number;
  createdAt: string;
  invitedSeat: ClaimPreviewInvitedSeat;
}

export interface ClaimInvitationPreview {
  invitation: ClaimInvitationItem;
  isActionable: boolean;
  context: {
    scope: ClaimScope;
    matchId: string | null;
    tournamentId: string | null;
    seatIndex: number;
    tournamentStatus: "in_progress" | "completed" | null;
    tournamentChampionSeatIndex: number | null;
    participantCount: number | null;
    matches: ClaimPreviewMatchResult[];
  };
}

export type ClaimErrorCode =
  | "UNAUTHENTICATED"
  | "NOT_CONFIGURED"
  | "VALIDATION_ERROR"
  | "RATE_LIMITED"
  | "NOT_FRIENDS"
  | "INVITATION_NOT_FOUND"
  | "INVITATION_NOT_PENDING"
  | "INVITATION_EXPIRED"
  | "CANNOT_CLAIM_OWN_HOST_SEAT"
  | "USER_ALREADY_IN_MATCH"
  | "USER_ALREADY_IN_TOURNAMENT"
  | "SEAT_ALREADY_CLAIMED"
  | "SEAT_UNAVAILABLE"
  | "ACTION_ERROR";

export type CreateClaimInvitationResult =
  | {
      ok: true;
      invitationId: string;
      status: "pending";
    }
  | {
      ok: false;
      code: ClaimErrorCode;
      error: string;
      retryAfterSeconds?: number;
    };

export type ListClaimInvitationsResult =
  | {
      ok: true;
      invitations: ClaimInvitationItem[];
    }
  | {
      ok: false;
      code: ClaimErrorCode;
      error: string;
    };

export type ClaimInvitationPreviewResult =
  | {
      ok: true;
      preview: ClaimInvitationPreview;
    }
  | {
      ok: false;
      code: ClaimErrorCode;
      error: string;
    };

export type MutateClaimInvitationResult =
  | {
      ok: true;
      invitationId: string;
      status: "accepted" | "declined" | "revoked";
    }
  | {
      ok: false;
      code: ClaimErrorCode;
      status?: string;
      error: string;
    };
