import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { DEFAULT_ROLE_IDS } from "../src/engine/draft-xi/roles.ts";
import {
  draftReducer,
  initialStoreState,
  generateSubmissionUuid,
  type StoreState,
} from "../src/engine/draft-xi/store.tsx";
import type { SetupConfig } from "../src/engine/draft-xi/types.ts";
import {
  buildMatchSubmissionPayload,
  createMatchSaveController,
} from "../src/lib/matches/save-controller.ts";
import type {
  SaveCompletedMatchInput,
  SaveCompletedMatchResult,
} from "../src/lib/matches/types.ts";

const HOST_USER_ID = "11111111-1111-4111-8111-111111111111";

function makeConfig(overrides: Partial<SetupConfig> = {}): SetupConfig {
  return {
    mode: "quick",
    managers: [
      { id: "mgr-1", name: "Host Skipper", crestId: "india" },
      { id: "mgr-2", name: "Guest Rival", crestId: "australia" },
    ],
    selectedRoleIds: [...DEFAULT_ROLE_IDS],
    hostUserId: HOST_USER_ID,
    hostSeatIndex: 0,
    ...overrides,
  };
}

function playCompleteMatch(startState: StoreState): StoreState {
  let state = startState;
  const draft = state.draft;
  assert.ok(draft);
  const totalTurns = draft.maxRounds * draft.participants.length;
  for (let t = 0; t < totalTurns; t++) {
    const d = state.draft!;
    const p = d.participants[d.turnIndex]!;
    const nextRole = d.roleIds.find((r) => p.board[r] === null)!;
    state = draftReducer(state, { type: "PLACE_PLAYER", roleId: nextRole });
  }
  assert.ok(state.draft?.result);
  return state;
}

describe("Phase 1B.4 — Automatic Match Persistence & Retry Controller", () => {
  it("automatically saves after match completion with raw selections and correct UUIDs", async () => {
    const calls: SaveCompletedMatchInput[] = [];
    const controller = createMatchSaveController(async (input) => {
      calls.push(input);
      return {
        ok: true,
        matchId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
        tournamentId: null,
        alreadySaved: false,
        scoringVersion: input.scoringVersion,
        winnerSeatIndex: 0,
        participants: [],
      };
    });

    const matchUuid = generateSubmissionUuid();
    const completed = playCompleteMatch(
      draftReducer(initialStoreState, {
        type: "START_MATCH",
        config: makeConfig(),
        clientSubmissionId: matchUuid,
      }),
    );

    const res = await controller.autoSaveIfEligible(completed.draft, HOST_USER_ID);
    assert.ok(res?.ok);
    assert.equal(calls.length, 1);
    assert.equal(calls[0]!.clientSubmissionId, matchUuid);
    assert.equal(calls[0]!.mode, "quick");
    assert.equal(calls[0]!.scoringVersion, "draft_xi_v1");
    assert.equal(calls[0]!.hostSeatIndex, 0);
    assert.equal(controller.getState(matchUuid).status, "saved");
  });

  it("does not save before match completion", async () => {
    let callCount = 0;
    const controller = createMatchSaveController(async () => {
      callCount++;
      throw new Error("Should not be called");
    });

    const inProgress = draftReducer(initialStoreState, {
      type: "START_MATCH",
      config: makeConfig(),
      clientSubmissionId: generateSubmissionUuid(),
    });
    assert.equal(inProgress.draft!.result, null);

    const res = await controller.autoSaveIfEligible(inProgress.draft, HOST_USER_ID);
    assert.equal(res, null);
    assert.equal(callCount, 0);
  });

  it("prevents duplicate requests across React rerenders and StrictMode double-invocations", async () => {
    let callCount = 0;
    let resolvePending!: (val: SaveCompletedMatchResult) => void;
    const controller = createMatchSaveController(
      () =>
        new Promise<SaveCompletedMatchResult>((resolve) => {
          callCount++;
          resolvePending = resolve;
        }),
    );

    const matchUuid = generateSubmissionUuid();
    const completed = playCompleteMatch(
      draftReducer(initialStoreState, {
        type: "START_MATCH",
        config: makeConfig(),
        clientSubmissionId: matchUuid,
      }),
    );

    // Simulate concurrent/double effect mount while in-flight
    const p1 = controller.autoSaveIfEligible(completed.draft, HOST_USER_ID);
    const p2 = controller.autoSaveIfEligible(completed.draft, HOST_USER_ID);
    assert.equal(controller.getState(matchUuid).status, "saving");
    assert.equal(callCount, 1);

    resolvePending({
      ok: true,
      matchId: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
      tournamentId: null,
      alreadySaved: false,
      scoringVersion: "draft_xi_v1",
      winnerSeatIndex: 0,
      participants: [],
    });

    await Promise.all([p1, p2]);
    assert.equal(controller.getState(matchUuid).status, "saved");

    // Subsequent rerender effect must not trigger a new save
    await controller.autoSaveIfEligible(completed.draft, HOST_USER_ID);
    assert.equal(callCount, 1);
  });

  it("never persists guest matches (unauthenticated or guest-started)", async () => {
    let callCount = 0;
    const controller = createMatchSaveController(async () => {
      callCount++;
      throw new Error("Should not be called for guests");
    });

    const guestMatch = playCompleteMatch(
      draftReducer(initialStoreState, {
        type: "START_MATCH",
        config: makeConfig({ hostUserId: null, hostSeatIndex: null }),
        clientSubmissionId: generateSubmissionUuid(),
      }),
    );

    assert.equal(buildMatchSubmissionPayload(guestMatch.draft, null), null);
    assert.equal(buildMatchSubmissionPayload(guestMatch.draft, HOST_USER_ID), null);
    assert.equal(await controller.autoSaveIfEligible(guestMatch.draft, null), null);
    assert.equal(await controller.autoSaveIfEligible(guestMatch.draft, HOST_USER_ID), null);
    assert.equal(callCount, 0);
  });

  it("reuses exact same identifiers on retry and treats alreadySaved responses as success", async () => {
    const calls: SaveCompletedMatchInput[] = [];
    let attempt = 0;
    const controller = createMatchSaveController(async (input) => {
      calls.push(input);
      attempt++;
      if (attempt === 1) {
        return {
          ok: false,
          code: "PERSISTENCE_ERROR",
          error: "Temporary service error",
        };
      }
      return {
        ok: true,
        matchId: "cccccccc-cccc-4ccc-8ccc-cccccccccccc",
        tournamentId: "dddddddd-dddd-4ddd-8ddd-dddddddddddd",
        alreadySaved: true,
        scoringVersion: input.scoringVersion,
        winnerSeatIndex: 0,
        participants: [],
      };
    });

    const matchUuid = generateSubmissionUuid();
    const tournamentUuid = generateSubmissionUuid();
    const completed = playCompleteMatch(
      draftReducer(initialStoreState, {
        type: "START_MATCH",
        config: makeConfig({ mode: "tournament", hostSeatIndex: 1 }),
        clientSubmissionId: matchUuid,
        tournamentSubmissionId: tournamentUuid,
      }),
    );

    const firstRes = await controller.autoSaveIfEligible(completed.draft, HOST_USER_ID);
    assert.equal(firstRes?.ok, false);
    assert.equal(controller.getState(matchUuid).status, "failed");
    // Completed match result must remain intact on failure
    assert.ok(completed.draft?.result);

    // Rerender must NOT auto-retry silently; explicit retry uses identical identifiers
    await controller.autoSaveIfEligible(completed.draft, HOST_USER_ID);
    assert.equal(calls.length, 1);

    const retryRes = await controller.retrySave(completed.draft, HOST_USER_ID);
    assert.equal(retryRes?.ok, true);
    assert.equal(calls.length, 2);
    assert.equal(calls[1]!.clientSubmissionId, matchUuid);
    assert.equal(calls[1]!.tournamentSubmissionId, tournamentUuid);
    assert.equal(calls[1]!.tournamentMatchIndex, 1);
    assert.equal(calls[1]!.hostSeatIndex, 1);
    assert.equal(controller.getState(matchUuid).status, "saved");
  });

  it("coalesces rapid retry clicks into a single in-flight request", async () => {
    let callCount = 0;
    let resolveRetry!: (val: SaveCompletedMatchResult) => void;
    const controller = createMatchSaveController(async () => {
      callCount++;
      if (callCount === 1) {
        throw new Error("Offline");
      }
      return new Promise<SaveCompletedMatchResult>((resolve) => {
        resolveRetry = resolve;
      });
    });

    const matchUuid = generateSubmissionUuid();
    const completed = playCompleteMatch(
      draftReducer(initialStoreState, {
        type: "START_MATCH",
        config: makeConfig(),
        clientSubmissionId: matchUuid,
      }),
    );

    await controller.autoSaveIfEligible(completed.draft, HOST_USER_ID);
    assert.equal(controller.getState(matchUuid).status, "failed");
    assert.ok(completed.draft?.result);

    // Fire 5 rapid retry clicks while request #2 is in-flight
    const r1 = controller.retrySave(completed.draft, HOST_USER_ID);
    const r2 = controller.retrySave(completed.draft, HOST_USER_ID);
    const r3 = controller.retrySave(completed.draft, HOST_USER_ID);
    const r4 = controller.retrySave(completed.draft, HOST_USER_ID);
    const r5 = controller.retrySave(completed.draft, HOST_USER_ID);

    assert.equal(callCount, 2);
    assert.equal(controller.getState(matchUuid).status, "saving");

    resolveRetry({
      ok: true,
      matchId: "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee",
      tournamentId: null,
      alreadySaved: false,
      scoringVersion: "draft_xi_v1",
      winnerSeatIndex: 0,
      participants: [],
    });

    await Promise.all([r1, r2, r3, r4, r5]);
    assert.equal(controller.getState(matchUuid).status, "saved");
    assert.equal(callCount, 2);
  });

  it("independently saves all three tournament matches with sequential indices and shared tournament UUID", async () => {
    const savedCalls: SaveCompletedMatchInput[] = [];
    const controller = createMatchSaveController(async (input) => {
      savedCalls.push(input);
      return {
        ok: true,
        matchId: generateSubmissionUuid(),
        tournamentId: "ffffffff-ffff-4fff-8fff-ffffffffffff",
        alreadySaved: false,
        scoringVersion: input.scoringVersion,
        winnerSeatIndex: 0,
        participants: [],
      };
    });

    const tournamentUuid = generateSubmissionUuid();
    const m1Uuid = generateSubmissionUuid();
    const m2Uuid = generateSubmissionUuid();
    const m3Uuid = generateSubmissionUuid();

    // Match 1
    let state = playCompleteMatch(
      draftReducer(initialStoreState, {
        type: "START_MATCH",
        config: makeConfig({ mode: "tournament", hostSeatIndex: 1 }),
        clientSubmissionId: m1Uuid,
        tournamentSubmissionId: tournamentUuid,
      }),
    );
    await controller.autoSaveIfEligible(state.draft, HOST_USER_ID);

    // Advance to Match 2 (must not duplicate Match 1)
    state = draftReducer(state, {
      type: "NEXT_MATCH_IN_TOURNAMENT",
      clientSubmissionId: m2Uuid,
    });
    assert.equal(await controller.autoSaveIfEligible(state.draft, HOST_USER_ID), null);
    state = playCompleteMatch(state);
    await controller.autoSaveIfEligible(state.draft, HOST_USER_ID);

    // Advance to Match 3
    state = draftReducer(state, {
      type: "NEXT_MATCH_IN_TOURNAMENT",
      clientSubmissionId: m3Uuid,
    });
    state = playCompleteMatch(state);
    await controller.autoSaveIfEligible(state.draft, HOST_USER_ID);

    assert.equal(savedCalls.length, 3);
    assert.deepEqual(
      savedCalls.map((c) => ({
        matchId: c.clientSubmissionId,
        tournamentId: c.tournamentSubmissionId,
        matchIndex: c.tournamentMatchIndex,
        hostSeatIndex: c.hostSeatIndex,
      })),
      [
        {
          matchId: m1Uuid,
          tournamentId: tournamentUuid,
          matchIndex: 1,
          hostSeatIndex: 1,
        },
        {
          matchId: m2Uuid,
          tournamentId: tournamentUuid,
          matchIndex: 2,
          hostSeatIndex: 1,
        },
        {
          matchId: m3Uuid,
          tournamentId: tournamentUuid,
          matchIndex: 3,
          hostSeatIndex: 1,
        },
      ],
    );
  });
});
