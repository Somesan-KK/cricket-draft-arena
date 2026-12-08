import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { DEFAULT_ROLE_IDS } from "../src/engine/draft-xi/roles.ts";
import { PLAYERS } from "../src/engine/draft-xi/players.ts";
import { computeMatchResults, SCORING_VERSION } from "../src/engine/draft-xi/scoring.ts";
import { validateAndPrepareMatchRecord } from "../src/lib/matches/validation.ts";
import { persistCompletedMatch } from "../src/lib/matches/persistence.ts";
import { getSupabaseAdminClient } from "../src/lib/supabase/admin.ts";
import type { SaveCompletedMatchInput } from "../src/lib/matches/types.ts";

const HOST_USER_ID = "11111111-1111-4111-8111-111111111111";
const OTHER_USER_ID = "22222222-2222-4222-8222-222222222222";
const MATCH_UUID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const TOURNAMENT_UUID = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";

function makeValidQuickInput(
  overrides: Partial<SaveCompletedMatchInput> = {},
): SaveCompletedMatchInput {
  const roles = [...DEFAULT_ROLE_IDS]; // 5 roles
  const p1Board: Record<string, number> = {};
  const p2Board: Record<string, number> = {};
  roles.forEach((roleId, idx) => {
    p1Board[roleId] = PLAYERS[idx]!.id as number;
    p2Board[roleId] = PLAYERS[idx + roles.length]!.id as number;
  });

  return {
    clientSubmissionId: MATCH_UUID,
    mode: "quick",
    scoringVersion: SCORING_VERSION,
    selectedRoleIds: roles,
    hostSeatIndex: 0,
    participants: [
      {
        seatIndex: 0,
        displayName: "Host Skipper",
        crestId: "india",
        participantKind: "registered_host",
        board: p1Board,
      },
      {
        seatIndex: 1,
        displayName: "Guest Rival",
        crestId: "australia",
        participantKind: "local_guest",
        board: p2Board,
      },
    ],
    ...overrides,
  };
}

describe("Phase 1B.3 — Server-Side Validation, Independent Scoring & RPC Persistence", () => {
  it("rejects unauthenticated submissions", async () => {
    let rpcCalled = false;
    const res = await persistCompletedMatch(makeValidQuickInput(), {
      authenticatedUserId: null,
      adminClient: {
        rpc: async () => {
          rpcCalled = true;
          return { data: null, error: null } as never;
        },
      },
    });

    assert.equal(res.ok, false);
    if (!res.ok) {
      assert.equal(res.code, "UNAUTHENTICATED");
    }
    assert.equal(rpcCalled, false);
  });

  it("rejects client-supplied hostUserId or participant userId and always binds RPC to authenticated session user", async () => {
    const inputWithHostUserId = {
      ...makeValidQuickInput(),
      hostUserId: OTHER_USER_ID,
    };
    const rejectedTopLevel = validateAndPrepareMatchRecord(inputWithHostUserId, HOST_USER_ID);
    assert.equal(rejectedTopLevel.ok, false);

    const valid = makeValidQuickInput();
    (valid.participants[1] as unknown as Record<string, unknown>)["userId"] = OTHER_USER_ID;
    const rejectedSeatUserId = validateAndPrepareMatchRecord(valid, HOST_USER_ID);
    assert.equal(rejectedSeatUserId.ok, false);

    const clean = validateAndPrepareMatchRecord(makeValidQuickInput(), HOST_USER_ID);
    assert.equal(clean.ok, true);
    if (clean.ok) {
      assert.equal(clean.rpcParams.p_host_user_id, HOST_USER_ID);
      assert.notEqual(clean.rpcParams.p_host_user_id, OTHER_USER_ID);
    }
  });

  it("rejects missing or multiple registered_host seats", () => {
    const noHost = makeValidQuickInput();
    noHost.participants[0]!.participantKind = "local_guest";
    assert.equal(validateAndPrepareMatchRecord(noHost, HOST_USER_ID).ok, false);

    const twoHosts = makeValidQuickInput();
    twoHosts.participants[1]!.participantKind = "registered_host";
    assert.equal(validateAndPrepareMatchRecord(twoHosts, HOST_USER_ID).ok, false);

    const wrongSeatIndex = makeValidQuickInput({ hostSeatIndex: 1 });
    assert.equal(validateAndPrepareMatchRecord(wrongSeatIndex, HOST_USER_ID).ok, false);
  });

  it("rejects invalid scoring versions", () => {
    const badVersion = {
      ...makeValidQuickInput(),
      scoringVersion: "draft_xi_v999",
    };
    const res = validateAndPrepareMatchRecord(badVersion, HOST_USER_ID);
    assert.equal(res.ok, false);
  });

  it("rejects invalid role IDs and invalid player IDs", () => {
    const badRole = makeValidQuickInput({
      selectedRoleIds: ["captain", "opener-striker", "nonexistent-role"],
    });
    assert.equal(validateAndPrepareMatchRecord(badRole, HOST_USER_ID).ok, false);

    const badPlayer = makeValidQuickInput();
    badPlayer.participants[0]!.board["captain"] = 999999;
    assert.equal(validateAndPrepareMatchRecord(badPlayer, HOST_USER_ID).ok, false);
  });

  it("rejects duplicate player picks within a seat or across seats", () => {
    const dup = makeValidQuickInput();
    const sharedPlayerId = dup.participants[0]!.board["captain"]!;
    dup.participants[1]!.board["captain"] = sharedPlayerId;

    const res = validateAndPrepareMatchRecord(dup, HOST_USER_ID);
    assert.equal(res.ok, false);
    if (!res.ok) {
      assert.match(res.error, /Duplicate player ID/i);
    }
  });

  it("rejects incomplete or extra role selections on participant boards", () => {
    const missingRole = makeValidQuickInput();
    delete missingRole.participants[0]!.board["death-bowler"];
    assert.equal(validateAndPrepareMatchRecord(missingRole, HOST_USER_ID).ok, false);

    const extraRole = makeValidQuickInput();
    extraRole.participants[0]!.board["finisher"] = PLAYERS[50]!.id as number;
    assert.equal(validateAndPrepareMatchRecord(extraRole, HOST_USER_ID).ok, false);
  });

  it("rejects client-provided computed scores and computes canonical scores matching the engine", () => {
    const tampered = {
      ...makeValidQuickInput(),
      finalScore: 999,
    };
    assert.equal(validateAndPrepareMatchRecord(tampered, HOST_USER_ID).ok, false);

    const tamperedSeat = makeValidQuickInput();
    (tamperedSeat.participants[1] as unknown as Record<string, unknown>)["finalScore"] = 999;
    (tamperedSeat.participants[1] as unknown as Record<string, unknown>)["isWinner"] = true;
    assert.equal(validateAndPrepareMatchRecord(tamperedSeat, HOST_USER_ID).ok, false);

    // Compare server recomputation against direct engine computeMatchResults
    const input = makeValidQuickInput();
    const prepared = validateAndPrepareMatchRecord(input, HOST_USER_ID);
    assert.equal(prepared.ok, true);
    if (!prepared.ok) return;

    const playerById = new Map(PLAYERS.map((p) => [p.id as number, p]));
    const engineParticipants = input.participants.map((p) => ({
      id: String(p.seatIndex),
      seatIndex: p.seatIndex,
      name: p.displayName,
      crestId: p.crestId,
      board: Object.fromEntries(
        input.selectedRoleIds.map((r) => [r, playerById.get(p.board[r]!)!]),
      ),
      currentPick: null,
      placedThisRound: true,
    }));
    const engineResult = computeMatchResults(engineParticipants, input.selectedRoleIds);

    assert.equal(prepared.scoringVersion, engineResult.scoringVersion);
    assert.equal(prepared.winnerSeatIndex, Number(engineResult.winner.id));

    for (const score of engineResult.scores) {
      const seatIdx = Number(score.id);
      const rpcPart = prepared.rpcParams.p_participants.find((p) => p.seat_index === seatIdx)!;
      assert.equal(rpcPart.skill_score, Math.round(score.skillScore * 100) / 100);
      assert.equal(rpcPart.final_score, Math.round(score.finalScore * 100) / 100);
      assert.equal(rpcPart.rank, score.rank);
      assert.equal(rpcPart.is_winner, seatIdx === prepared.winnerSeatIndex);
      assert.equal(rpcPart.picks.length, input.selectedRoleIds.length);
      for (const row of score.rows) {
        const rpcPick = rpcPart.picks.find((pk) => pk.role_id === row.roleId)!;
        assert.equal(rpcPick.player_id, row.player.id);
        assert.equal(rpcPick.suitability, row.suitability);
        assert.equal(rpcPick.contribution, row.contribution);
        assert.equal(rpcPick.player_snapshot.name, row.player.name);
        assert.equal(rpcPick.player_snapshot.overall, row.player.overall);
      }
    }
  });

  it("maps quick match persistence payload cleanly to record_completed_match RPC contract", async () => {
    let capturedFnName = "";
    let capturedParams: Record<string, unknown> | null = null;

    const res = await persistCompletedMatch(makeValidQuickInput(), {
      authenticatedUserId: HOST_USER_ID,
      adminClient: {
        rpc: async (fnName: string, params: Record<string, unknown>) => {
          capturedFnName = fnName;
          capturedParams = params;
          return {
            data: [
              {
                match_id: "cccccccc-cccc-4ccc-8ccc-cccccccccccc",
                tournament_id: null,
                already_saved: false,
              },
            ],
            error: null,
          } as never;
        },
      },
    });

    assert.equal(res.ok, true);
    assert.equal(capturedFnName, "record_completed_match");
    assert.ok(capturedParams);
    assert.equal(capturedParams["p_host_user_id"], HOST_USER_ID);
    assert.equal(capturedParams["p_client_submission_id"], MATCH_UUID);
    assert.equal(capturedParams["p_mode"], "quick");
    assert.equal(capturedParams["p_scoring_version"], "draft_xi_v1");
    assert.equal(capturedParams["p_host_seat_index"], 0);
    assert.equal(capturedParams["p_tournament_submission_id"], null);
    assert.equal(capturedParams["p_tournament_match_index"], null);
    assert.ok(Array.isArray(capturedParams["p_participants"]));
    assert.ok(typeof capturedParams["p_rules_snapshot"] === "object");

    if (res.ok) {
      assert.equal(res.matchId, "cccccccc-cccc-4ccc-8ccc-cccccccccccc");
      assert.equal(res.tournamentId, null);
      assert.equal(res.alreadySaved, false);
    }
  });

  it("validates tournament match identity and sequence rules and maps RPC sequence errors", async () => {
    const missingTournamentId = makeValidQuickInput({
      mode: "tournament",
      tournamentMatchIndex: 1,
    });
    assert.equal(validateAndPrepareMatchRecord(missingTournamentId, HOST_USER_ID).ok, false);

    const sameUuid = makeValidQuickInput({
      mode: "tournament",
      tournamentSubmissionId: MATCH_UUID,
      tournamentMatchIndex: 1,
    });
    assert.equal(validateAndPrepareMatchRecord(sameUuid, HOST_USER_ID).ok, false);

    const validTournamentMatch2 = makeValidQuickInput({
      mode: "tournament",
      tournamentSubmissionId: TOURNAMENT_UUID,
      tournamentMatchIndex: 2,
    });
    const prepared = validateAndPrepareMatchRecord(validTournamentMatch2, HOST_USER_ID);
    assert.equal(prepared.ok, true);
    if (prepared.ok) {
      assert.equal(prepared.rpcParams.p_tournament_submission_id, TOURNAMENT_UUID);
      assert.equal(prepared.rpcParams.p_tournament_match_index, 2);
    }

    const seqErrorRes = await persistCompletedMatch(validTournamentMatch2, {
      authenticatedUserId: HOST_USER_ID,
      adminClient: {
        rpc: async () =>
          ({
            data: null,
            error: { message: "Tournament Match 1 must be saved before Match 2" },
          }) as never,
      },
    });
    assert.equal(seqErrorRes.ok, false);
    if (!seqErrorRes.ok) {
      assert.equal(seqErrorRes.code, "PERSISTENCE_ERROR");
      assert.match(seqErrorRes.error, /Match 1 must be saved/i);
    }
  });

  it("handles idempotent retry responses cleanly without creating duplicate matches", async () => {
    const savedMatches = new Map<string, string>();

    const mockRpc = async (_fnName: string, params: Record<string, unknown>) => {
      const key = `${params["p_host_user_id"]}:${params["p_client_submission_id"]}`;
      const existing = savedMatches.get(key);
      if (existing) {
        return {
          data: [{ match_id: existing, tournament_id: null, already_saved: true }],
          error: null,
        } as never;
      }
      const newId = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";
      savedMatches.set(key, newId);
      return {
        data: [{ match_id: newId, tournament_id: null, already_saved: false }],
        error: null,
      } as never;
    };

    const first = await persistCompletedMatch(makeValidQuickInput(), {
      authenticatedUserId: HOST_USER_ID,
      adminClient: { rpc: mockRpc },
    });
    const retry = await persistCompletedMatch(makeValidQuickInput(), {
      authenticatedUserId: HOST_USER_ID,
      adminClient: { rpc: mockRpc },
    });

    assert.equal(first.ok, true);
    assert.equal(retry.ok, true);
    if (first.ok && retry.ok) {
      assert.equal(first.alreadySaved, false);
      assert.equal(retry.alreadySaved, true);
      assert.equal(first.matchId, retry.matchId);
      assert.equal(savedMatches.size, 1);
    }
  });

  it("enforces server-only and non-publishable-key safeguards on getSupabaseAdminClient", () => {
    const originalWindow = (globalThis as { window?: unknown }).window;
    const originalSecret = process.env["SUPABASE_SECRET_KEY"];
    const originalUrl = process.env["VITE_SUPABASE_URL"];

    try {
      process.env["VITE_SUPABASE_URL"] = "https://example.supabase.co";
      process.env["SUPABASE_SECRET_KEY"] = "sb_publishable_not_a_secret";
      assert.throws(() => getSupabaseAdminClient(), /Invalid server Supabase administrative key/);

      delete process.env["SUPABASE_SECRET_KEY"];
      assert.equal(getSupabaseAdminClient(), null);

      (globalThis as { window: unknown }).window = {};
      assert.throws(() => getSupabaseAdminClient(), /must never be called in a browser/);
    } finally {
      if (originalWindow === undefined) {
        delete (globalThis as { window?: unknown }).window;
      } else {
        (globalThis as { window: unknown }).window = originalWindow;
      }
      if (originalSecret === undefined) {
        delete process.env["SUPABASE_SECRET_KEY"];
      } else {
        process.env["SUPABASE_SECRET_KEY"] = originalSecret;
      }
      if (originalUrl === undefined) {
        delete process.env["VITE_SUPABASE_URL"];
      } else {
        process.env["VITE_SUPABASE_URL"] = originalUrl;
      }
    }
  });
});
