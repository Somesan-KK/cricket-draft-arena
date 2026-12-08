import { describe, it } from "node:test";
import assert from "node:assert/strict";

import {
  SCORING_VERSION,
  computeSuitability,
  computeContribution,
  computeSkillScore,
  computeMatchResults,
  computeTournamentResults,
} from "../src/engine/draft-xi/scoring.ts";
import { DEFAULT_ROLE_IDS, ROLE_MAP } from "../src/engine/draft-xi/roles.ts";
import { PLAYERS } from "../src/engine/draft-xi/players.ts";
import {
  draftReducer,
  initialStoreState,
  generateSubmissionUuid,
  type StoreState,
} from "../src/engine/draft-xi/store.tsx";
import type { SetupConfig, DraftState } from "../src/engine/draft-xi/types.ts";

const UUID_V4_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function makeConfig(overrides: Partial<SetupConfig> = {}): SetupConfig {
  return {
    mode: "quick",
    managers: [
      { id: "mgr-1", name: "Host Captain", crestId: "india" },
      { id: "mgr-2", name: "Guest Rival", crestId: "australia" },
      { id: "mgr-3", name: "Third Skipper", crestId: "england" },
    ],
    selectedRoleIds: [...DEFAULT_ROLE_IDS],
    ...overrides,
  };
}

function startMatchAction(config: SetupConfig) {
  return {
    type: "START_MATCH" as const,
    config,
    clientSubmissionId: generateSubmissionUuid(),
    tournamentSubmissionId: config.mode === "tournament" ? generateSubmissionUuid() : null,
  };
}

function playCompleteMatch(startState: StoreState): StoreState {
  let state = startState;
  const draft = state.draft;
  assert.ok(draft, "Expected active draft");

  const totalTurns = draft.maxRounds * draft.participants.length;
  for (let t = 0; t < totalTurns; t++) {
    const currentDraft = state.draft!;
    const currentParticipant = currentDraft.participants[currentDraft.turnIndex]!;
    const nextEmptyRole = currentDraft.roleIds.find(
      (roleId) => currentParticipant.board[roleId] === null,
    );
    assert.ok(nextEmptyRole, "Expected an unfilled role for participant");
    state = draftReducer(state, { type: "PLACE_PLAYER", roleId: nextEmptyRole });
  }

  assert.ok(state.draft?.result, "Expected completed match result");
  return state;
}

describe("Phase 1B.2 — Scoring Versioning, Idempotency & Host Attribution", () => {
  it("uses canonical scoring version draft_xi_v1", () => {
    assert.equal(SCORING_VERSION, "draft_xi_v1");

    const state = playCompleteMatch(
      draftReducer(initialStoreState, startMatchAction(makeConfig())),
    );
    assert.equal(state.draft?.scoringVersion, "draft_xi_v1");
    assert.equal(state.draft?.result?.scoringVersion, "draft_xi_v1");
  });

  it("never generates UUIDs inside draftReducer and replays identically for the same payload", () => {
    const matchId = generateSubmissionUuid();
    const tournamentId = generateSubmissionUuid();
    const nextMatchId = generateSubmissionUuid();

    const startAction = {
      type: "START_MATCH" as const,
      config: makeConfig({ mode: "tournament", hostUserId: "user-1", hostSeatIndex: 1 }),
      clientSubmissionId: matchId,
      tournamentSubmissionId: tournamentId,
    };

    const originalCrypto = globalThis.crypto;
    let cryptoCalls = 0;
    const guardCrypto = {
      randomUUID: () => {
        cryptoCalls++;
        throw new Error("Reducer must not call crypto.randomUUID()");
      },
      getRandomValues: () => {
        cryptoCalls++;
        throw new Error("Reducer must not call crypto.getRandomValues()");
      },
    };

    Object.defineProperty(globalThis, "crypto", {
      value: guardCrypto,
      configurable: true,
    });

    try {
      const replayA = draftReducer(initialStoreState, startAction);
      const replayB = draftReducer(initialStoreState, startAction);

      assert.equal(cryptoCalls, 0);
      assert.equal(replayA.draft!.clientSubmissionId, matchId);
      assert.equal(replayB.draft!.clientSubmissionId, matchId);
      assert.equal(replayA.draft!.tournamentState!.tournamentSubmissionId, tournamentId);
      assert.equal(replayB.draft!.tournamentState!.tournamentSubmissionId, tournamentId);
      assert.equal(replayA.draft!.hostSeatIndex, replayB.draft!.hostSeatIndex);
      assert.equal(replayA.draft!.hostUserId, replayB.draft!.hostUserId);

      const completed = playCompleteMatch(replayA);
      const nextAction = {
        type: "NEXT_MATCH_IN_TOURNAMENT" as const,
        clientSubmissionId: nextMatchId,
      };
      const nextA = draftReducer(completed, nextAction);
      const nextB = draftReducer(completed, nextAction);

      assert.equal(cryptoCalls, 0);
      assert.equal(nextA.draft!.clientSubmissionId, nextMatchId);
      assert.equal(nextB.draft!.clientSubmissionId, nextMatchId);
      assert.equal(nextA.draft!.tournamentState!.tournamentSubmissionId, tournamentId);
      assert.equal(nextB.draft!.tournamentState!.tournamentSubmissionId, tournamentId);
    } finally {
      Object.defineProperty(globalThis, "crypto", {
        value: originalCrypto,
        configurable: true,
      });
    }
  });

  it("rejects START_MATCH or NEXT_MATCH_IN_TOURNAMENT without pre-generated submission UUIDs", () => {
    const missingMatchId = draftReducer(initialStoreState, {
      type: "START_MATCH",
      config: makeConfig(),
      clientSubmissionId: "   ",
    });
    assert.equal(missingMatchId.draft, null);
    assert.ok(missingMatchId.error);

    const missingTournamentId = draftReducer(initialStoreState, {
      type: "START_MATCH",
      config: makeConfig({ mode: "tournament" }),
      clientSubmissionId: generateSubmissionUuid(),
      tournamentSubmissionId: null,
    });
    assert.equal(missingTournamentId.draft, null);
    assert.ok(missingTournamentId.error);
  });

  it("generates unique valid UUID v4 identifiers for new standalone matches", () => {
    const uuidA = generateSubmissionUuid();
    const uuidB = generateSubmissionUuid();
    assert.match(uuidA, UUID_V4_REGEX);
    assert.match(uuidB, UUID_V4_REGEX);
    assert.notEqual(uuidA, uuidB);

    const match1 = draftReducer(
      initialStoreState,
      startMatchAction(makeConfig({ hostUserId: "user-123" })),
    );
    const match2 = draftReducer(
      initialStoreState,
      startMatchAction(makeConfig({ hostUserId: "user-123" })),
    );

    assert.match(match1.draft!.clientSubmissionId, UUID_V4_REGEX);
    assert.match(match2.draft!.clientSubmissionId, UUID_V4_REGEX);
    assert.notEqual(match1.draft!.clientSubmissionId, match2.draft!.clientSubmissionId);
  });

  it("retains the original submission UUID on retry / post-completion actions", () => {
    const started = draftReducer(
      initialStoreState,
      startMatchAction(makeConfig({ hostUserId: "user-123" })),
    );
    const originalUuid = started.draft!.clientSubmissionId;

    const completed = playCompleteMatch(started);
    assert.equal(completed.draft!.clientSubmissionId, originalUuid);

    const afterRetryGuard = draftReducer(completed, {
      type: "PLACE_PLAYER",
      roleId: DEFAULT_ROLE_IDS[0]!,
    });
    assert.equal(afterRetryGuard.draft!.clientSubmissionId, originalUuid);
  });

  it("generates fresh identifiers on Rematch and does not leak UUIDs/userId to sessionStorage", () => {
    const storageMap = new Map<string, string>();
    const originalStorage = (globalThis as { sessionStorage?: unknown }).sessionStorage;
    (globalThis as { sessionStorage: unknown }).sessionStorage = {
      setItem: (k: string, v: string) => storageMap.set(k, v),
      getItem: (k: string) => storageMap.get(k) ?? null,
      removeItem: (k: string) => storageMap.delete(k),
      clear: () => storageMap.clear(),
    };

    try {
      const first = draftReducer(
        initialStoreState,
        startMatchAction(
          makeConfig({
            mode: "tournament",
            hostUserId: "user-secret-id",
            hostSeatIndex: 1,
          }),
        ),
      );

      const savedRaw = storageMap.get("wp_last_match_config");
      assert.ok(savedRaw, "Expected wp_last_match_config to be saved");
      const saved = JSON.parse(savedRaw);
      assert.equal(saved.hostSeatIndex, 1);
      assert.equal(saved.hostUserId, undefined);
      assert.equal(saved.clientSubmissionId, undefined);
      assert.equal(saved.tournamentSubmissionId, undefined);

      const rematch = draftReducer(
        first,
        startMatchAction(
          makeConfig({
            mode: "tournament",
            hostUserId: "user-secret-id",
            hostSeatIndex: 1,
          }),
        ),
      );

      assert.notEqual(rematch.draft!.clientSubmissionId, first.draft!.clientSubmissionId);
      assert.notEqual(
        rematch.draft!.tournamentState!.tournamentSubmissionId,
        first.draft!.tournamentState!.tournamentSubmissionId,
      );
    } finally {
      (globalThis as { sessionStorage?: unknown }).sessionStorage = originalStorage;
    }
  });

  it("defaults authenticated host to Seat 1 (index 0) and enforces exactly one host seat", () => {
    const started = draftReducer(
      initialStoreState,
      startMatchAction(makeConfig({ hostUserId: "auth-user-1" })),
    );

    const draft = started.draft!;
    assert.equal(draft.hostUserId, "auth-user-1");
    assert.equal(draft.hostSeatIndex, 0);

    const hostSeats = draft.participants.filter((p) => p.participantKind === "registered_host");
    const guestSeats = draft.participants.filter((p) => p.participantKind === "local_guest");
    assert.equal(hostSeats.length, 1);
    assert.equal(hostSeats[0]!.seatIndex, 0);
    assert.equal(hostSeats[0]!.userId, "auth-user-1");
    assert.equal(guestSeats.length, 2);
    assert.ok(guestSeats.every((p) => p.userId === null));
  });

  it("allows authenticated host to choose another seat and rejects invalid host seat indices", () => {
    const started = draftReducer(
      initialStoreState,
      startMatchAction(makeConfig({ hostUserId: "auth-user-1", hostSeatIndex: 2 })),
    );

    const draft = started.draft!;
    assert.equal(draft.hostSeatIndex, 2);
    assert.equal(draft.participants[0]!.participantKind, "local_guest");
    assert.equal(draft.participants[0]!.userId, null);
    assert.equal(draft.participants[1]!.participantKind, "local_guest");
    assert.equal(draft.participants[2]!.participantKind, "registered_host");
    assert.equal(draft.participants[2]!.userId, "auth-user-1");
    assert.equal(draft.participants[2]!.seatIndex, 2);

    const invalid = draftReducer(
      initialStoreState,
      startMatchAction(makeConfig({ hostUserId: "auth-user-1", hostSeatIndex: 5 })),
    );
    assert.equal(invalid.draft, null);
    assert.ok(invalid.error);
  });

  it("supports guest gameplay without authentication", () => {
    const started = draftReducer(
      initialStoreState,
      startMatchAction(makeConfig({ hostUserId: null, hostSeatIndex: null })),
    );

    assert.equal(started.error, null);
    assert.equal(started.draft!.hostUserId, null);
    assert.equal(started.draft!.hostSeatIndex, null);
    assert.ok(
      started.draft!.participants.every(
        (p) => p.participantKind === "local_guest" && p.userId === null,
      ),
    );

    const completed = playCompleteMatch(started);
    assert.ok(completed.draft!.result);
  });

  it("maintains stable tournament UUID, distinct match UUIDs, scoring version, and host seat across 3 matches", () => {
    let state = draftReducer(
      initialStoreState,
      startMatchAction(
        makeConfig({
          mode: "tournament",
          hostUserId: "auth-user-99",
          hostSeatIndex: 1,
        }),
      ),
    );

    const tournamentUuid = state.draft!.tournamentState!.tournamentSubmissionId;
    assert.match(tournamentUuid, UUID_V4_REGEX);

    const matchUuids: string[] = [];
    const assertInvariants = (draft: DraftState, expectedMatchIdx: number) => {
      assert.equal(draft.scoringVersion, "draft_xi_v1");
      assert.equal(draft.hostUserId, "auth-user-99");
      assert.equal(draft.hostSeatIndex, 1);
      assert.equal(draft.tournamentState!.tournamentSubmissionId, tournamentUuid);
      assert.equal(draft.tournamentState!.scoringVersion, "draft_xi_v1");
      assert.equal(draft.tournamentState!.hostUserId, "auth-user-99");
      assert.equal(draft.tournamentState!.hostSeatIndex, 1);
      assert.equal(draft.tournamentState!.currentMatchIndex, expectedMatchIdx);
      assert.deepEqual(
        draft.participants.map((p) => ({
          id: p.id,
          seatIndex: p.seatIndex,
          name: p.name,
          crestId: p.crestId,
          userId: p.userId,
          participantKind: p.participantKind,
        })),
        [
          {
            id: "mgr-1",
            seatIndex: 0,
            name: "Host Captain",
            crestId: "india",
            userId: null,
            participantKind: "local_guest",
          },
          {
            id: "mgr-2",
            seatIndex: 1,
            name: "Guest Rival",
            crestId: "australia",
            userId: "auth-user-99",
            participantKind: "registered_host",
          },
          {
            id: "mgr-3",
            seatIndex: 2,
            name: "Third Skipper",
            crestId: "england",
            userId: null,
            participantKind: "local_guest",
          },
        ],
      );
    };

    // Match 1
    assertInvariants(state.draft!, 0);
    matchUuids.push(state.draft!.clientSubmissionId);
    state = playCompleteMatch(state);
    assert.equal(state.draft!.tournamentState!.isComplete, false);

    // Match 2
    state = draftReducer(state, {
      type: "NEXT_MATCH_IN_TOURNAMENT",
      clientSubmissionId: generateSubmissionUuid(),
    });
    assertInvariants(state.draft!, 1);
    matchUuids.push(state.draft!.clientSubmissionId);
    state = playCompleteMatch(state);
    assert.equal(state.draft!.tournamentState!.isComplete, false);

    // Match 3
    state = draftReducer(state, {
      type: "NEXT_MATCH_IN_TOURNAMENT",
      clientSubmissionId: generateSubmissionUuid(),
    });
    assertInvariants(state.draft!, 2);
    matchUuids.push(state.draft!.clientSubmissionId);
    state = playCompleteMatch(state);
    assert.equal(state.draft!.tournamentState!.isComplete, true);
    assert.equal(state.draft!.tournamentState!.results.length, 3);

    assert.equal(new Set(matchUuids).size, 3);
    assert.ok(matchUuids.every((id) => UUID_V4_REGEX.test(id)));
    assert.ok(!matchUuids.includes(tournamentUuid));
  });

  it("preserves exact existing scoring formulas and outputs", () => {
    const kohli = PLAYERS.find((p) => p.name === "Virat Kohli")!;
    const bumrah = PLAYERS.find((p) => p.name === "Jasprit Bumrah")!;
    const captainRole = ROLE_MAP.get("captain")!;
    const deathRole = ROLE_MAP.get("death-bowler")!;

    assert.equal(computeSuitability(kohli, captainRole), 92);
    assert.equal(computeContribution(kohli, captainRole), 88);
    assert.equal(computeSuitability(bumrah, deathRole), 93);
    assert.equal(computeContribution(bumrah, deathRole), 87);

    const p1 = {
      id: "mgr-1",
      seatIndex: 0,
      name: "P1",
      crestId: "india",
      board: { captain: kohli, "death-bowler": bumrah },
      currentPick: null,
      placedThisRound: true,
    };
    const p2 = {
      id: "mgr-2",
      seatIndex: 1,
      name: "P2",
      crestId: "australia",
      board: { captain: bumrah, "death-bowler": kohli },
      currentPick: null,
      placedThisRound: true,
    };

    const matchResult = computeMatchResults([p1, p2], ["captain", "death-bowler"]);
    assert.equal(matchResult.scoringVersion, "draft_xi_v1");
    assert.equal(matchResult.winner.id, "mgr-1");
    assert.equal(computeSkillScore(matchResult.winner.rows), 87.5);
    assert.equal(matchResult.winner.finalScore, 87.5);

    const tournamentResult = computeTournamentResults([matchResult, matchResult]);
    assert.equal(tournamentResult.champion.id, "mgr-1");
    assert.equal(tournamentResult.champion.finalScore, 175);
  });
});
