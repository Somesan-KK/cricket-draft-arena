import type { ParticipantKind } from "@/engine/draft-xi/types";

export interface SubmittedParticipantInput {
  seatIndex: number;
  displayName: string;
  crestId: string;
  participantKind: ParticipantKind;
  board: Record<string, number>;
}

export interface SaveCompletedMatchInput {
  clientSubmissionId: string;
  mode: "quick" | "tournament";
  scoringVersion: string;
  selectedRoleIds: string[];
  hostSeatIndex: number;
  participants: SubmittedParticipantInput[];
  tournamentSubmissionId?: string | null | undefined;
  tournamentMatchIndex?: number | null | undefined;
}

export interface CanonicalPickSnapshot {
  pick_order: number;
  role_id: string;
  role_label: string;
  player_id: number;
  player_snapshot: {
    id: number;
    name: string;
    country: string;
    overall: number;
    bat: number;
    power: number;
    anchor: number;
    keep: number;
    seam: number;
    spin: number;
    death: number;
    captaincy: number;
    fielding: number;
  };
  suitability: number;
  contribution: number;
}

export interface CanonicalParticipantRecord {
  seat_index: number;
  display_name: string;
  crest_id: string;
  skill_score: number;
  final_score: number;
  rank: number;
  is_winner: boolean;
  picks: CanonicalPickSnapshot[];
}

export interface RecordCompletedMatchRpcParams {
  p_host_user_id: string;
  p_client_submission_id: string;
  p_mode: "quick" | "tournament";
  p_scoring_version: string;
  p_role_ids: string[];
  p_rules_snapshot: {
    scoringVersion: string;
    roles: Array<{
      id: string;
      label: string;
      weights: Record<string, number>;
    }>;
  };
  p_host_seat_index: number;
  p_winner_seat_index: number;
  p_participants: CanonicalParticipantRecord[];
  p_tournament_submission_id: string | null;
  p_tournament_match_index: number | null;
}

export interface ComputedParticipantSummary {
  seatIndex: number;
  displayName: string;
  crestId: string;
  participantKind: ParticipantKind;
  skillScore: number;
  finalScore: number;
  rank: number;
  isWinner: boolean;
}

export type SaveCompletedMatchResult =
  | {
      ok: true;
      matchId: string;
      tournamentId: string | null;
      alreadySaved: boolean;
      scoringVersion: string;
      winnerSeatIndex: number;
      participants: ComputedParticipantSummary[];
    }
  | {
      ok: false;
      code:
        | "UNAUTHENTICATED"
        | "NOT_CONFIGURED"
        | "VALIDATION_ERROR"
        | "PERSISTENCE_ERROR";
      error: string;
    };
