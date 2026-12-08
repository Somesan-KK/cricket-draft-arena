import type { DraftState } from "@/engine/draft-xi/types";
import type { SaveCompletedMatchInput, SaveCompletedMatchResult } from "./types";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export type MatchSaveStatus = "idle" | "saving" | "saved" | "failed";

export interface MatchSaveEntry {
  status: MatchSaveStatus;
  error: string | null;
  matchId: string | null;
  tournamentId: string | null;
}

export type SaveMatchFn = (input: SaveCompletedMatchInput) => Promise<SaveCompletedMatchResult>;

const IDLE_ENTRY: MatchSaveEntry = {
  status: "idle",
  error: null,
  matchId: null,
  tournamentId: null,
};

/**
 * Extract raw, untrusted-score-free submission input from a completed DraftState.
 * Returns null if the match is incomplete, guest-owned, or missing valid host attribution.
 */
export function buildMatchSubmissionPayload(
  draft: DraftState | null | undefined,
  authenticatedUserId: string | null | undefined,
): SaveCompletedMatchInput | null {
  if (!draft || !draft.result) return null;
  if (!authenticatedUserId || !UUID_REGEX.test(authenticatedUserId)) return null;
  if (!draft.hostUserId || draft.hostUserId !== authenticatedUserId) return null;
  if (!draft.clientSubmissionId || !UUID_REGEX.test(draft.clientSubmissionId)) return null;

  const participantCount = draft.participants.length;
  if (
    draft.hostSeatIndex === null ||
    !Number.isInteger(draft.hostSeatIndex) ||
    draft.hostSeatIndex < 0 ||
    draft.hostSeatIndex >= participantCount
  ) {
    return null;
  }

  let tournamentSubmissionId: string | null = null;
  let tournamentMatchIndex: number | null = null;
  if (draft.mode === "tournament") {
    if (!draft.tournamentState) return null;
    if (
      !draft.tournamentState.tournamentSubmissionId ||
      !UUID_REGEX.test(draft.tournamentState.tournamentSubmissionId)
    ) {
      return null;
    }
    const matchIndex = draft.tournamentState.currentMatchIndex + 1;
    if (matchIndex < 1 || matchIndex > 3) return null;
    tournamentSubmissionId = draft.tournamentState.tournamentSubmissionId;
    tournamentMatchIndex = matchIndex;
  }

  let hostCount = 0;
  const participants: SaveCompletedMatchInput["participants"] = [];

  for (let idx = 0; idx < participantCount; idx++) {
    const p = draft.participants[idx];
    if (!p || p.seatIndex !== idx) return null;

    const kind = p.participantKind ?? "local_guest";
    if (kind === "registered_host") {
      hostCount += 1;
      if (idx !== draft.hostSeatIndex || p.userId !== authenticatedUserId) {
        return null;
      }
    } else if (idx === draft.hostSeatIndex) {
      return null;
    }

    const board: Record<string, number> = {};
    for (const roleId of draft.roleIds) {
      const player = p.board[roleId];
      if (!player || typeof player.id !== "number" || !Number.isInteger(player.id)) {
        return null;
      }
      board[roleId] = player.id;
    }

    participants.push({
      seatIndex: idx,
      displayName: p.name,
      crestId: p.crestId,
      participantKind: kind,
      board,
    });
  }

  if (hostCount !== 1) return null;

  return {
    clientSubmissionId: draft.clientSubmissionId,
    mode: draft.mode,
    scoringVersion: draft.scoringVersion,
    selectedRoleIds: [...draft.roleIds],
    hostSeatIndex: draft.hostSeatIndex,
    participants,
    ...(draft.mode === "tournament"
      ? { tournamentSubmissionId, tournamentMatchIndex }
      : {}),
  };
}

function toSafeUserError(res: Extract<SaveCompletedMatchResult, { ok: false }>): string {
  if (res.code === "UNAUTHENTICATED") {
    return "Session expired. Sign in and retry saving.";
  }
  if (res.code === "NOT_CONFIGURED") {
    return "Match saving is not configured in this environment.";
  }
  return res.error || "Unable to save match right now.";
}

export interface MatchSaveController {
  getState: (clientSubmissionId: string | null | undefined) => MatchSaveEntry;
  subscribe: (listener: () => void) => () => void;
  autoSaveIfEligible: (
    draft: DraftState | null | undefined,
    authenticatedUserId: string | null | undefined,
  ) => Promise<SaveCompletedMatchResult | null>;
  retrySave: (
    draft: DraftState | null | undefined,
    authenticatedUserId: string | null | undefined,
  ) => Promise<SaveCompletedMatchResult | null>;
}

/**
 * Creates a deduplicated, retry-safe controller for saving completed Draft XI matches.
 * State and in-flight locks are keyed by `clientSubmissionId` so React rerenders,
 * StrictMode double-effects, and rapid retry clicks never issue concurrent or duplicate saves.
 */
export function createMatchSaveController(saveFn: SaveMatchFn): MatchSaveController {
  const entries = new Map<string, MatchSaveEntry>();
  const inFlight = new Map<string, Promise<SaveCompletedMatchResult>>();
  const listeners = new Set<() => void>();

  const notify = () => {
    for (const listener of listeners) {
      listener();
    }
  };

  const getState = (clientSubmissionId: string | null | undefined): MatchSaveEntry => {
    if (!clientSubmissionId) return IDLE_ENTRY;
    return entries.get(clientSubmissionId) ?? IDLE_ENTRY;
  };

  const subscribe = (listener: () => void): (() => void) => {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  };

  const executeSave = async (
    payload: SaveCompletedMatchInput,
  ): Promise<SaveCompletedMatchResult> => {
    const submissionId = payload.clientSubmissionId;
    const existingFlight = inFlight.get(submissionId);
    if (existingFlight) {
      return existingFlight;
    }

    const prev = entries.get(submissionId) ?? IDLE_ENTRY;
    if (prev.status === "saved") {
      return {
        ok: true,
        matchId: prev.matchId ?? "",
        tournamentId: prev.tournamentId,
        alreadySaved: true,
        scoringVersion: payload.scoringVersion,
        winnerSeatIndex: 0,
        participants: [],
      };
    }

    entries.set(submissionId, {
      status: "saving",
      error: null,
      matchId: prev.matchId,
      tournamentId: prev.tournamentId,
    });
    notify();

    const promise = (async (): Promise<SaveCompletedMatchResult> => {
      try {
        const result = await saveFn(payload);
        if (result.ok) {
          entries.set(submissionId, {
            status: "saved",
            error: null,
            matchId: result.matchId,
            tournamentId: result.tournamentId,
          });
        } else {
          entries.set(submissionId, {
            status: "failed",
            error: toSafeUserError(result),
            matchId: null,
            tournamentId: null,
          });
        }
        return result;
      } catch {
        const networkFailure: SaveCompletedMatchResult = {
          ok: false,
          code: "PERSISTENCE_ERROR",
          error: "Network error while saving match. Please retry.",
        };
        entries.set(submissionId, {
          status: "failed",
          error: networkFailure.error,
          matchId: null,
          tournamentId: null,
        });
        return networkFailure;
      } finally {
        inFlight.delete(submissionId);
        notify();
      }
    })();

    inFlight.set(submissionId, promise);
    return promise;
  };

  const autoSaveIfEligible = async (
    draft: DraftState | null | undefined,
    authenticatedUserId: string | null | undefined,
  ): Promise<SaveCompletedMatchResult | null> => {
    const payload = buildMatchSubmissionPayload(draft, authenticatedUserId);
    if (!payload) return null;

    const current = getState(payload.clientSubmissionId);
    if (current.status !== "idle") {
      return inFlight.get(payload.clientSubmissionId) ?? null;
    }

    return executeSave(payload);
  };

  const retrySave = async (
    draft: DraftState | null | undefined,
    authenticatedUserId: string | null | undefined,
  ): Promise<SaveCompletedMatchResult | null> => {
    const payload = buildMatchSubmissionPayload(draft, authenticatedUserId);
    if (!payload) return null;

    const existingFlight = inFlight.get(payload.clientSubmissionId);
    if (existingFlight) {
      return existingFlight;
    }

    const current = getState(payload.clientSubmissionId);
    if (current.status === "saved") {
      return null;
    }

    return executeSave(payload);
  };

  return {
    getState,
    subscribe,
    autoSaveIfEligible,
    retrySave,
  };
}
