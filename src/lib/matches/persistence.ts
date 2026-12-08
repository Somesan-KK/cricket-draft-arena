import type { SupabaseClient } from "@supabase/supabase-js";
import type { SaveCompletedMatchResult } from "./types";
import { validateAndPrepareMatchRecord } from "./validation";

export interface PersistCompletedMatchDeps {
  authenticatedUserId: string | null;
  adminClient: Pick<SupabaseClient, "rpc"> | null;
}

interface RecordCompletedMatchRpcRow {
  match_id: string;
  tournament_id: string | null;
  already_saved: boolean;
}

function mapPersistenceErrorMessage(rawMessage: string | undefined): string {
  if (!rawMessage) return "Unable to persist completed match.";
  if (rawMessage.includes("Tournament Match 1 must be saved before Match")) {
    return "Tournament Match 1 must be saved before later matches.";
  }
  if (rawMessage.includes("Invalid tournament match sequence")) {
    return "Tournament matches must be saved in sequential order (1, 2, 3).";
  }
  if (rawMessage.includes("Tournament seat") && rawMessage.includes("mismatch")) {
    return "Tournament participant roster must match the initial tournament seats.";
  }
  if (rawMessage.includes("Tournament host seat identity mismatch")) {
    return "Tournament host seat must remain consistent across all matches.";
  }
  if (
    rawMessage.includes("Tournament is already completed") ||
    rawMessage.includes("is already completed")
  ) {
    return "This tournament has already been completed.";
  }
  if (rawMessage.includes("Tournament does not belong to host")) {
    return "You do not have permission to record matches for this tournament.";
  }
  return "Unable to persist completed match. Please retry.";
}

/**
 * Core server-side match persistence orchestration.
 * Validates raw draft inputs, recomputes scores independently via canonical engine,
 * and calls the `service_role`-only `record_completed_match` RPC.
 */
export async function persistCompletedMatch(
  rawInput: unknown,
  deps: PersistCompletedMatchDeps,
): Promise<SaveCompletedMatchResult> {
  if (!deps.authenticatedUserId) {
    return {
      ok: false,
      code: "UNAUTHENTICATED",
      error: "You must be signed in to save completed matches.",
    };
  }

  if (!deps.adminClient) {
    return {
      ok: false,
      code: "NOT_CONFIGURED",
      error: "Server match persistence is not configured in this environment.",
    };
  }

  const prepared = validateAndPrepareMatchRecord(rawInput, deps.authenticatedUserId);
  if (!prepared.ok) {
    return {
      ok: false,
      code: "VALIDATION_ERROR",
      error: prepared.error,
    };
  }

  const { data, error } = await deps.adminClient.rpc(
    "record_completed_match",
    prepared.rpcParams,
  );

  if (error) {
    return {
      ok: false,
      code: "PERSISTENCE_ERROR",
      error: mapPersistenceErrorMessage(error.message),
    };
  }

  const row = (Array.isArray(data) ? data[0] : data) as RecordCompletedMatchRpcRow | null;
  if (!row?.match_id) {
    return {
      ok: false,
      code: "PERSISTENCE_ERROR",
      error: "Match persistence returned an unexpected empty response.",
    };
  }

  return {
    ok: true,
    matchId: row.match_id,
    tournamentId: row.tournament_id ?? null,
    alreadySaved: Boolean(row.already_saved),
    scoringVersion: prepared.scoringVersion,
    winnerSeatIndex: prepared.winnerSeatIndex,
    participants: prepared.participants,
  };
}
