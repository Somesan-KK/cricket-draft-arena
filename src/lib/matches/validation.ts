import { z } from "zod";
import { PLAYERS } from "@/engine/draft-xi/players";
import {
  MAX_PARTICIPANTS,
  MAX_ROLES,
  MIN_PARTICIPANTS,
  MIN_ROLES,
  ROLE_MAP,
} from "@/engine/draft-xi/roles";
import { computeMatchResults, SCORING_VERSION } from "@/engine/draft-xi/scoring";
import type { Participant, Player } from "@/engine/draft-xi/types";
import type {
  CanonicalParticipantRecord,
  ComputedParticipantSummary,
  RecordCompletedMatchRpcParams,
} from "./types";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const CANONICAL_CREST_IDS = new Set([
  "india",
  "australia",
  "england",
  "new-zealand",
  "pakistan",
  "west-indies",
  "sri-lanka",
  "south-africa",
  "lion",
  "falcon",
  "wolf",
  "bull",
  "dragon",
  "panther",
  "shark",
  "phoenix",
]);

const PLAYER_BY_ID = new Map<number, Player>(
  PLAYERS.map((player) => [player.id as number, player]),
);

const participantSchema = z
  .object({
    seatIndex: z.number().int().min(0).max(MAX_PARTICIPANTS - 1),
    displayName: z
      .string()
      .trim()
      .min(1, "Participant display name is required.")
      .max(50, "Participant display name must be 50 characters or fewer."),
    crestId: z
      .string()
      .trim()
      .min(1, "Participant crest ID is required.")
      .max(40, "Invalid crest ID.")
      .refine((id) => CANONICAL_CREST_IDS.has(id), "Unknown participant crest ID."),
    participantKind: z.enum(["registered_host", "local_guest"]),
    board: z.record(z.string().min(1), z.number().int().positive()),
  })
  .strict();

export const saveCompletedMatchSchema = z
  .object({
    clientSubmissionId: z
      .string()
      .trim()
      .regex(UUID_REGEX, "Invalid match submission UUID."),
    mode: z.enum(["quick", "tournament"]),
    scoringVersion: z.literal(SCORING_VERSION, {
      errorMap: () => ({ message: `Unsupported scoring version. Expected ${SCORING_VERSION}.` }),
    }),
    selectedRoleIds: z
      .array(z.string().trim().min(1))
      .min(MIN_ROLES, `At least ${MIN_ROLES} roles are required.`)
      .max(MAX_ROLES, `At most ${MAX_ROLES} roles are allowed.`),
    hostSeatIndex: z.number().int().min(0).max(MAX_PARTICIPANTS - 1),
    participants: z
      .array(participantSchema)
      .min(MIN_PARTICIPANTS, `At least ${MIN_PARTICIPANTS} participants are required.`)
      .max(MAX_PARTICIPANTS, `At most ${MAX_PARTICIPANTS} participants are allowed.`),
    tournamentSubmissionId: z
      .string()
      .trim()
      .regex(UUID_REGEX, "Invalid tournament submission UUID.")
      .nullable()
      .optional(),
    tournamentMatchIndex: z.number().int().min(1).max(3).nullable().optional(),
  })
  .strict();

function roundScore(value: number): number {
  return Math.round(value * 100) / 100;
}

export type ValidationPrepareResult =
  | {
      ok: true;
      rpcParams: RecordCompletedMatchRpcParams;
      participants: ComputedParticipantSummary[];
      winnerSeatIndex: number;
      scoringVersion: string;
    }
  | {
      ok: false;
      error: string;
    };

/**
 * Validate a raw match submission against canonical roles/players and
 * independently recompute all suitability, contribution, skill, final, rank,
 * and winner values using the canonical Draft XI scoring engine.
 */
export function validateAndPrepareMatchRecord(
  rawInput: unknown,
  authenticatedHostUserId: string,
): ValidationPrepareResult {
  if (!authenticatedHostUserId || !UUID_REGEX.test(authenticatedHostUserId)) {
    return { ok: false, error: "Authenticated host user ID is invalid." };
  }

  const parsed = saveCompletedMatchSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid match submission payload.",
    };
  }

  const input = parsed.data;
  const participantCount = input.participants.length;

  // Validate roles: unique and present in canonical ROLE_MAP
  const seenRoles = new Set<string>();
  const rulesSnapshotRoles: RecordCompletedMatchRpcParams["p_rules_snapshot"]["roles"] = [];
  for (const roleId of input.selectedRoleIds) {
    if (seenRoles.has(roleId)) {
      return { ok: false, error: `Duplicate role "${roleId}" in selectedRoleIds.` };
    }
    const roleDef = ROLE_MAP.get(roleId);
    if (!roleDef) {
      return { ok: false, error: `Unknown role "${roleId}".` };
    }
    seenRoles.add(roleId);
    rulesSnapshotRoles.push({
      id: roleDef.id,
      label: roleDef.label,
      weights: { ...roleDef.weights } as Record<string, number>,
    });
  }

  // Validate hostSeatIndex bounds and single registered_host invariant
  if (input.hostSeatIndex < 0 || input.hostSeatIndex >= participantCount) {
    return { ok: false, error: "Host seat index is out of range for participant count." };
  }

  // Validate tournament mode parameters
  const tournamentSubmissionId = input.tournamentSubmissionId ?? null;
  const tournamentMatchIndex = input.tournamentMatchIndex ?? null;
  if (input.mode === "quick") {
    if (tournamentSubmissionId !== null || tournamentMatchIndex !== null) {
      return {
        ok: false,
        error: "Quick matches must not specify tournamentSubmissionId or tournamentMatchIndex.",
      };
    }
  } else {
    if (tournamentSubmissionId === null || tournamentMatchIndex === null) {
      return {
        ok: false,
        error: "Tournament matches require tournamentSubmissionId and tournamentMatchIndex (1–3).",
      };
    }
    if (tournamentSubmissionId.toLowerCase() === input.clientSubmissionId.toLowerCase()) {
      return {
        ok: false,
        error: "Tournament submission UUID and match submission UUID must be distinct.",
      };
    }
  }

  // Validate participant seat order (0..N-1), single host seat, and canonical board picks
  let hostSeatsCount = 0;
  const usedPlayerIds = new Set<number>();
  const canonicalParticipants: Participant[] = [];

  for (let idx = 0; idx < participantCount; idx++) {
    const p = input.participants[idx]!;
    if (p.seatIndex !== idx) {
      return {
        ok: false,
        error: `Participants must be ordered by seatIndex 0..${participantCount - 1}.`,
      };
    }

    if (p.participantKind === "registered_host") {
      hostSeatsCount += 1;
      if (p.seatIndex !== input.hostSeatIndex) {
        return {
          ok: false,
          error: "Registered host participant does not match hostSeatIndex.",
        };
      }
    } else if (p.seatIndex === input.hostSeatIndex) {
      return {
        ok: false,
        error: "Host seat must be marked with participantKind 'registered_host'.",
      };
    }

    const boardKeys = Object.keys(p.board);
    if (boardKeys.length !== input.selectedRoleIds.length) {
      return {
        ok: false,
        error: `Seat ${idx + 1} must assign exactly ${input.selectedRoleIds.length} roles.`,
      };
    }

    const canonicalBoard: Record<string, Player | null> = {};
    for (const roleId of input.selectedRoleIds) {
      if (!Object.prototype.hasOwnProperty.call(p.board, roleId)) {
        return {
          ok: false,
          error: `Seat ${idx + 1} is missing a player selection for role "${roleId}".`,
        };
      }
      const playerId = p.board[roleId]!;
      const canonicalPlayer = PLAYER_BY_ID.get(playerId);
      if (!canonicalPlayer) {
        return {
          ok: false,
          error: `Unknown player ID ${playerId} for role "${roleId}".`,
        };
      }
      if (usedPlayerIds.has(playerId)) {
        return {
          ok: false,
          error: `Duplicate player ID ${playerId} selected within the same match.`,
        };
      }
      usedPlayerIds.add(playerId);
      canonicalBoard[roleId] = canonicalPlayer;
    }

    canonicalParticipants.push({
      id: String(idx),
      seatIndex: idx,
      name: p.displayName,
      crestId: p.crestId,
      colorIndex: idx,
      userId: p.participantKind === "registered_host" ? authenticatedHostUserId : null,
      participantKind: p.participantKind,
      board: canonicalBoard,
      currentPick: null,
      placedThisRound: true,
    });
  }

  if (hostSeatsCount !== 1) {
    return {
      ok: false,
      error: "Exactly one participant seat must represent the registered host.",
    };
  }

  // Recompute all scores independently using the canonical TypeScript scoring engine
  const computed = computeMatchResults(canonicalParticipants, input.selectedRoleIds);
  const winnerSeatIndex = Number(computed.winner.id);

  const scoreBySeat = new Map(
    computed.scores.map((score) => [Number(score.id), score]),
  );

  const rpcParticipants: CanonicalParticipantRecord[] = [];
  const summaryParticipants: ComputedParticipantSummary[] = [];

  for (let idx = 0; idx < participantCount; idx++) {
    const p = input.participants[idx]!;
    const score = scoreBySeat.get(idx);
    if (!score || score.rank === undefined) {
      return { ok: false, error: `Failed to compute score for seat ${idx}.` };
    }

    const skillScore = roundScore(score.skillScore);
    const finalScore = roundScore(score.finalScore);
    const isWinner = idx === winnerSeatIndex;

    rpcParticipants.push({
      seat_index: idx,
      display_name: p.displayName,
      crest_id: p.crestId,
      skill_score: skillScore,
      final_score: finalScore,
      rank: score.rank,
      is_winner: isWinner,
      picks: score.rows.map((row, pickIdx) => ({
        pick_order: pickIdx + 1,
        role_id: row.roleId,
        role_label: row.roleLabel,
        player_id: row.player.id as number,
        player_snapshot: {
          id: row.player.id as number,
          name: row.player.name,
          country: row.player.country,
          overall: row.player.overall,
          bat: row.player.bat,
          power: row.player.power,
          anchor: row.player.anchor,
          keep: row.player.keep,
          seam: row.player.seam,
          spin: row.player.spin,
          death: row.player.death,
          captaincy: row.player.captaincy,
          fielding: row.player.fielding,
        },
        suitability: row.suitability,
        contribution: row.contribution,
      })),
    });

    summaryParticipants.push({
      seatIndex: idx,
      displayName: p.displayName,
      crestId: p.crestId,
      participantKind: p.participantKind,
      skillScore,
      finalScore,
      rank: score.rank,
      isWinner,
    });
  }

  return {
    ok: true,
    winnerSeatIndex,
    scoringVersion: computed.scoringVersion,
    participants: summaryParticipants,
    rpcParams: {
      p_host_user_id: authenticatedHostUserId,
      p_client_submission_id: input.clientSubmissionId,
      p_mode: input.mode,
      p_scoring_version: computed.scoringVersion,
      p_role_ids: [...input.selectedRoleIds],
      p_rules_snapshot: {
        scoringVersion: computed.scoringVersion,
        roles: rulesSnapshotRoles,
      },
      p_host_seat_index: input.hostSeatIndex,
      p_winner_seat_index: winnerSeatIndex,
      p_participants: rpcParticipants,
      p_tournament_submission_id: tournamentSubmissionId,
      p_tournament_match_index: tournamentMatchIndex,
    },
  };
}
