import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

import {
  getUserMatchVault,
  getUserRetentionOverview,
  removeFromMatchVault,
  saveToMatchVault,
} from "../src/lib/vault/service.ts";
import { removeFromVaultInputSchema, saveToVaultInputSchema } from "../src/lib/vault/validation.ts";

const REPO_ROOT = process.cwd();
const USER_A = "11111111-1111-4111-8111-111111111111";
const USER_B = "22222222-2222-4222-8222-222222222222";
const STRANGER = "99999999-9999-4999-8999-999999999999";

const QM_1 = "aaaa1111-1111-4111-8111-111111111111";
const QM_2 = "aaaa2222-2222-4222-8222-222222222222";
const QM_3 = "aaaa3333-3333-4333-8333-333333333333";
const QM_4 = "aaaa4444-4444-4444-8444-444444444444";
const TOURN_DONE = "bbbb1111-1111-4111-8111-111111111111";
const TOURN_WIP = "bbbb2222-2222-4222-8222-222222222222";
const TM_1 = "cccc1111-1111-4111-8111-111111111111";
const TM_2 = "cccc2222-2222-4222-8222-222222222222";
const TM_3 = "cccc3333-3333-4333-8333-333333333333";
const TM_WIP = "cccc4444-4444-4444-8444-444444444444";

interface VaultRecord {
  userId: string;
  slotNumber: 1 | 2 | 3;
  scope: "match" | "tournament";
  targetId: string;
  savedAt: string;
}

function createVaultBackendSim() {
  const matches = new Map<
    string,
    {
      id: string;
      mode: "quick" | "tournament";
      tournamentId: string | null;
      tournamentMatchIndex: number | null;
      createdAt: string;
      hostUserId: string;
      participants: Array<{
        userId: string | null;
        kind: "registered_host" | "registered_claimed" | "local_guest";
        displayName: string;
        score: number;
        rank: number;
        isWinner: boolean;
      }>;
    }
  >([
    [
      QM_1,
      {
        id: QM_1,
        mode: "quick",
        tournamentId: null,
        tournamentMatchIndex: null,
        createdAt: "2026-12-01T10:00:00.000Z",
        hostUserId: USER_A,
        participants: [
          {
            userId: USER_A,
            kind: "registered_host",
            displayName: "Player A",
            score: 91,
            rank: 1,
            isWinner: true,
          },
          {
            userId: USER_B,
            kind: "registered_claimed",
            displayName: "Player B",
            score: 85,
            rank: 2,
            isWinner: false,
          },
        ],
      },
    ],
    [
      QM_2,
      {
        id: QM_2,
        mode: "quick",
        tournamentId: null,
        tournamentMatchIndex: null,
        createdAt: "2026-12-02T10:00:00.000Z",
        hostUserId: USER_B,
        participants: [
          {
            userId: USER_B,
            kind: "registered_host",
            displayName: "Player B",
            score: 88,
            rank: 1,
            isWinner: true,
          },
          {
            userId: null,
            kind: "local_guest",
            displayName: "Guest",
            score: 70,
            rank: 2,
            isWinner: false,
          },
        ],
      },
    ],
    [
      QM_3,
      {
        id: QM_3,
        mode: "quick",
        tournamentId: null,
        tournamentMatchIndex: null,
        createdAt: "2026-12-03T10:00:00.000Z",
        hostUserId: USER_B,
        participants: [
          {
            userId: USER_B,
            kind: "registered_host",
            displayName: "Player B",
            score: 92,
            rank: 1,
            isWinner: true,
          },
        ],
      },
    ],
    [
      QM_4,
      {
        id: QM_4,
        mode: "quick",
        tournamentId: null,
        tournamentMatchIndex: null,
        createdAt: "2026-12-04T10:00:00.000Z",
        hostUserId: USER_B,
        participants: [
          {
            userId: USER_B,
            kind: "registered_host",
            displayName: "Player B",
            score: 95,
            rank: 1,
            isWinner: true,
          },
        ],
      },
    ],
    [
      TM_1,
      {
        id: TM_1,
        mode: "tournament",
        tournamentId: TOURN_DONE,
        tournamentMatchIndex: 1,
        createdAt: "2026-11-20T10:00:00.000Z",
        hostUserId: USER_A,
        participants: [
          {
            userId: USER_A,
            kind: "registered_host",
            displayName: "Player A",
            score: 80,
            rank: 2,
            isWinner: false,
          },
          {
            userId: USER_B,
            kind: "registered_claimed",
            displayName: "Player B",
            score: 86,
            rank: 1,
            isWinner: true,
          },
        ],
      },
    ],
    [
      TM_2,
      {
        id: TM_2,
        mode: "tournament",
        tournamentId: TOURN_DONE,
        tournamentMatchIndex: 2,
        createdAt: "2026-11-20T11:00:00.000Z",
        hostUserId: USER_A,
        participants: [
          {
            userId: USER_A,
            kind: "registered_host",
            displayName: "Player A",
            score: 82,
            rank: 2,
            isWinner: false,
          },
          {
            userId: USER_B,
            kind: "registered_claimed",
            displayName: "Player B",
            score: 87,
            rank: 1,
            isWinner: true,
          },
        ],
      },
    ],
    [
      TM_3,
      {
        id: TM_3,
        mode: "tournament",
        tournamentId: TOURN_DONE,
        tournamentMatchIndex: 3,
        createdAt: "2026-11-20T12:00:00.000Z",
        hostUserId: USER_A,
        participants: [
          {
            userId: USER_A,
            kind: "registered_host",
            displayName: "Player A",
            score: 90,
            rank: 1,
            isWinner: true,
          },
          {
            userId: USER_B,
            kind: "registered_claimed",
            displayName: "Player B",
            score: 84,
            rank: 2,
            isWinner: false,
          },
        ],
      },
    ],
    [
      TM_WIP,
      {
        id: TM_WIP,
        mode: "tournament",
        tournamentId: TOURN_WIP,
        tournamentMatchIndex: 1,
        createdAt: "2026-11-19T10:00:00.000Z",
        hostUserId: USER_A,
        participants: [
          {
            userId: USER_A,
            kind: "registered_host",
            displayName: "Player A",
            score: 75,
            rank: 1,
            isWinner: true,
          },
        ],
      },
    ],
  ]);

  const tournaments = new Map<
    string,
    { id: string; status: "completed" | "in_progress"; matchCount: number; seats: string[] }
  >([
    [TOURN_DONE, { id: TOURN_DONE, status: "completed", matchCount: 3, seats: [USER_A, USER_B] }],
    [TOURN_WIP, { id: TOURN_WIP, status: "in_progress", matchCount: 1, seats: [USER_A] }],
  ]);

  const vault: VaultRecord[] = [];

  const adminClient = {
    async rpc(fn: string, args: Record<string, unknown>) {
      const uid = args["p_user_id"] as string;
      if (fn === "save_to_match_vault") {
        const slot = args["p_slot_number"] as 1 | 2 | 3;
        const scope = args["p_scope"] as "match" | "tournament";
        const targetId = args["p_target_id"] as string;
        const replace = Boolean(args["p_replace_existing"]);

        if (![1, 2, 3].includes(slot)) {
          return {
            data: [
              {
                ok: false,
                status: "invalid_slot",
                error_code: "INVALID_SLOT",
                replaced_scope: null,
                replaced_target_id: null,
              },
            ],
            error: null,
          };
        }
        if (scope === "match") {
          const m = matches.get(targetId);
          if (!m)
            return {
              data: [
                {
                  ok: false,
                  status: "not_found",
                  error_code: "MATCH_NOT_FOUND",
                  replaced_scope: null,
                  replaced_target_id: null,
                },
              ],
              error: null,
            };
          if (m.mode !== "quick" || m.tournamentId) {
            return {
              data: [
                {
                  ok: false,
                  status: "invalid_target",
                  error_code: "TOURNAMENT_MATCH_REQUIRES_TOURNAMENT_SAVE",
                  replaced_scope: null,
                  replaced_target_id: null,
                },
              ],
              error: null,
            };
          }
          if (!m.participants.some((p) => p.userId === uid && p.kind !== "local_guest")) {
            return {
              data: [
                {
                  ok: false,
                  status: "forbidden",
                  error_code: "USER_NOT_PARTICIPANT",
                  replaced_scope: null,
                  replaced_target_id: null,
                },
              ],
              error: null,
            };
          }
        } else {
          const t = tournaments.get(targetId);
          if (!t)
            return {
              data: [
                {
                  ok: false,
                  status: "not_found",
                  error_code: "TOURNAMENT_NOT_FOUND",
                  replaced_scope: null,
                  replaced_target_id: null,
                },
              ],
              error: null,
            };
          if (t.status !== "completed" || t.matchCount !== 3) {
            return {
              data: [
                {
                  ok: false,
                  status: "not_completed",
                  error_code: "TOURNAMENT_NOT_COMPLETED",
                  replaced_scope: null,
                  replaced_target_id: null,
                },
              ],
              error: null,
            };
          }
          if (!t.seats.includes(uid)) {
            return {
              data: [
                {
                  ok: false,
                  status: "forbidden",
                  error_code: "USER_NOT_PARTICIPANT",
                  replaced_scope: null,
                  replaced_target_id: null,
                },
              ],
              error: null,
            };
          }
        }

        const dup = vault.find(
          (v) => v.userId === uid && v.targetId === targetId && v.slotNumber !== slot,
        );
        if (dup) {
          return {
            data: [
              {
                ok: false,
                status: "duplicate",
                error_code: "ALREADY_IN_VAULT",
                replaced_scope: null,
                replaced_target_id: null,
              },
            ],
            error: null,
          };
        }

        const existingIdx = vault.findIndex((v) => v.userId === uid && v.slotNumber === slot);
        if (existingIdx >= 0) {
          const ex = vault[existingIdx]!;
          if (ex.scope === scope && ex.targetId === targetId) {
            return {
              data: [
                {
                  ok: true,
                  status: "already_saved",
                  error_code: null,
                  replaced_scope: null,
                  replaced_target_id: null,
                },
              ],
              error: null,
            };
          }
          if (!replace) {
            return {
              data: [
                {
                  ok: false,
                  status: "occupied",
                  error_code: "SLOT_OCCUPIED",
                  replaced_scope: ex.scope,
                  replaced_target_id: ex.targetId,
                },
              ],
              error: null,
            };
          }
          vault[existingIdx] = {
            userId: uid,
            slotNumber: slot,
            scope,
            targetId,
            savedAt: "2026-12-08T00:00:00.000Z",
          };
          return {
            data: [
              {
                ok: true,
                status: "replaced",
                error_code: null,
                replaced_scope: ex.scope,
                replaced_target_id: ex.targetId,
              },
            ],
            error: null,
          };
        }

        vault.push({
          userId: uid,
          slotNumber: slot,
          scope,
          targetId,
          savedAt: "2026-12-08T00:00:00.000Z",
        });
        return {
          data: [
            {
              ok: true,
              status: "saved",
              error_code: null,
              replaced_scope: null,
              replaced_target_id: null,
            },
          ],
          error: null,
        };
      }

      if (fn === "remove_from_match_vault") {
        const slot = args["p_slot_number"] as 1 | 2 | 3;
        const idx = vault.findIndex((v) => v.userId === uid && v.slotNumber === slot);
        if (idx < 0)
          return { data: [{ ok: true, status: "already_empty", error_code: null }], error: null };
        vault.splice(idx, 1);
        return { data: [{ ok: true, status: "removed", error_code: null }], error: null };
      }

      if (fn === "get_user_match_vault") {
        const rows = ([1, 2, 3] as const).map((slotNum) => {
          const entry = vault.find((v) => v.userId === uid && v.slotNumber === slotNum);
          if (!entry) {
            return {
              slot_number: slotNum,
              is_empty: true,
              scope: null,
              target_id: null,
              saved_at: null,
              created_at: null,
              completed_at: null,
              participant_count: null,
              user_score: null,
              user_rank: null,
              user_won: null,
              winner_name: null,
              user_display_name: null,
            };
          }
          return {
            slot_number: slotNum,
            is_empty: false,
            scope: entry.scope,
            target_id: entry.targetId,
            saved_at: entry.savedAt,
            created_at: "2026-12-01T10:00:00.000Z",
            completed_at: entry.scope === "tournament" ? "2026-11-20T12:05:00.000Z" : null,
            participant_count: 2,
            user_score: 91,
            user_rank: 1,
            user_won: true,
            winner_name: "Player A",
            user_display_name: "Player A",
          };
        });
        return { data: rows, error: null };
      }

      if (fn === "get_user_retention_overview") {
        const myMatches = Array.from(matches.values())
          .filter((m) => m.participants.some((p) => p.userId === uid && p.kind !== "local_guest"))
          .sort((a, b) =>
            a.createdAt > b.createdAt ? -1 : a.createdAt < b.createdAt ? 1 : a.id > b.id ? -1 : 1,
          );
        const recent3 = myMatches.slice(0, 3);
        const recentIds = new Set(recent3.map((m) => m.id));
        const ownVaultIds = new Set(vault.filter((v) => v.userId === uid).map((v) => v.targetId));

        const rows: Array<Record<string, unknown>> = [];
        for (const m of recent3) {
          const me = m.participants.find((p) => p.userId === uid)!;
          rows.push({
            section: "recent_match",
            target_id: m.id,
            mode: m.mode,
            tournament_id: m.tournamentId,
            tournament_match_index: m.tournamentMatchIndex,
            created_at: m.createdAt,
            completed_at: null,
            participant_count: m.participants.length,
            role_count: 5,
            winner_name: m.participants.find((p) => p.isWinner)?.displayName ?? null,
            user_display_name: me.displayName,
            user_crest_id: "india",
            user_participant_kind: me.kind,
            user_score: me.score,
            user_skill_score: me.score,
            user_rank: me.rank,
            user_won: me.isWinner,
            is_host: m.hostUserId === uid,
            preserved_by_participant: false,
          });
        }

        // Preserved quick matches
        for (const m of myMatches) {
          if (m.mode !== "quick") continue;
          if (recentIds.has(m.id) || ownVaultIds.has(m.id)) continue;
          const otherSaved = vault.some(
            (v) => v.scope === "match" && v.targetId === m.id && v.userId !== uid,
          );
          if (!otherSaved) continue;
          const me = m.participants.find((p) => p.userId === uid)!;
          rows.push({
            section: "preserved_match",
            target_id: m.id,
            mode: "quick",
            tournament_id: null,
            tournament_match_index: null,
            created_at: m.createdAt,
            completed_at: null,
            participant_count: m.participants.length,
            role_count: 5,
            winner_name: m.participants.find((p) => p.isWinner)?.displayName ?? null,
            user_display_name: me.displayName,
            user_crest_id: "india",
            user_participant_kind: me.kind,
            user_score: me.score,
            user_skill_score: me.score,
            user_rank: me.rank,
            user_won: me.isWinner,
            is_host: m.hostUserId === uid,
            preserved_by_participant: true,
          });
        }

        // Preserved completed tournaments
        for (const t of tournaments.values()) {
          if (t.status !== "completed" || !t.seats.includes(uid)) continue;
          if (ownVaultIds.has(t.id)) continue;
          if (recent3.some((r) => r.tournamentId === t.id)) continue;
          const otherSaved = vault.some(
            (v) => v.scope === "tournament" && v.targetId === t.id && v.userId !== uid,
          );
          if (!otherSaved) continue;
          rows.push({
            section: "preserved_tournament",
            target_id: t.id,
            mode: "tournament",
            tournament_id: t.id,
            tournament_match_index: null,
            created_at: "2026-11-20T10:00:00.000Z",
            completed_at: "2026-11-20T12:05:00.000Z",
            participant_count: 2,
            role_count: 5,
            winner_name: "Player B",
            user_display_name: "Player B",
            user_crest_id: "australia",
            user_participant_kind: "registered_claimed",
            user_score: 257,
            user_skill_score: 257,
            user_rank: 1,
            user_won: true,
            is_host: false,
            preserved_by_participant: true,
          });
        }

        return { data: rows, error: null };
      }

      return { data: null, error: { message: "unknown rpc" } };
    },
  };

  return { adminClient, matches, vault };
}

describe("Phase 1B.8.3 Personal Match Vault — Validation & Auth", () => {
  it("validates inputs strictly and rejects spoofed userId or invalid slots", () => {
    assert.equal(
      saveToVaultInputSchema.safeParse({ slotNumber: 1, scope: "match", targetId: QM_1 }).success,
      true,
    );
    assert.equal(
      saveToVaultInputSchema.safeParse({ slotNumber: 4, scope: "match", targetId: QM_1 }).success,
      false,
    );
    assert.equal(
      saveToVaultInputSchema.safeParse({
        slotNumber: 1,
        scope: "match",
        targetId: QM_1,
        userId: USER_B,
      }).success,
      false,
    );
    assert.equal(removeFromVaultInputSchema.safeParse({ slotNumber: 0 }).success, false);
  });

  it("rejects unauthenticated callers and missing adminClient safely", async () => {
    const { adminClient } = createVaultBackendSim();
    const unauth = await getUserMatchVault({ authenticatedUserId: null, adminClient });
    assert.equal(unauth.ok, false);
    if (!unauth.ok) assert.equal(unauth.code, "UNAUTHENTICATED");

    const noCfg = await saveToMatchVault(
      { slotNumber: 1, scope: "match", targetId: QM_1 },
      { authenticatedUserId: USER_A, adminClient: null },
    );
    assert.equal(noCfg.ok, false);
    if (!noCfg.ok) assert.equal(noCfg.code, "NOT_CONFIGURED");
  });
});

describe("Phase 1B.8.3 Personal Match Vault — Rules, Replacement, Shared Preservation & Recent 3", () => {
  it("returns 3 empty slots initially and enforces all Vault save/replace/remove rules", async () => {
    const { adminClient, matches } = createVaultBackendSim();

    const initial = await getUserMatchVault({ authenticatedUserId: USER_A, adminClient });
    assert.equal(initial.ok, true);
    if (initial.ok) {
      assert.equal(initial.slots.length, 3);
      assert.equal(
        initial.slots.every((s) => s.isEmpty),
        true,
      );
    }

    // Reject individual tournament match save
    const tmReject = await saveToMatchVault(
      { slotNumber: 1, scope: "match", targetId: TM_1 },
      { authenticatedUserId: USER_A, adminClient },
    );
    assert.equal(tmReject.ok, false);
    if (!tmReject.ok) assert.equal(tmReject.code, "TOURNAMENT_MATCH_REQUIRES_TOURNAMENT_SAVE");

    // Reject incomplete tournament save
    const wipReject = await saveToMatchVault(
      { slotNumber: 1, scope: "tournament", targetId: TOURN_WIP },
      { authenticatedUserId: USER_A, adminClient },
    );
    assert.equal(wipReject.ok, false);
    if (!wipReject.ok) assert.equal(wipReject.code, "TOURNAMENT_NOT_COMPLETED");

    // Reject non-participant
    const strangerReject = await saveToMatchVault(
      { slotNumber: 1, scope: "match", targetId: QM_1 },
      { authenticatedUserId: STRANGER, adminClient },
    );
    assert.equal(strangerReject.ok, false);
    if (!strangerReject.ok) assert.equal(strangerReject.code, "USER_NOT_PARTICIPANT");

    // Save Quick Match in Slot 1
    const saveQm = await saveToMatchVault(
      { slotNumber: 1, scope: "match", targetId: QM_1 },
      { authenticatedUserId: USER_A, adminClient },
    );
    assert.equal(saveQm.ok, true);
    if (saveQm.ok) assert.equal(saveQm.status, "saved");

    // Reject duplicate target in Slot 2
    const dup = await saveToMatchVault(
      { slotNumber: 2, scope: "match", targetId: QM_1 },
      { authenticatedUserId: USER_A, adminClient },
    );
    assert.equal(dup.ok, false);
    if (!dup.ok) assert.equal(dup.code, "ALREADY_IN_VAULT");

    // Occupied slot requires explicit replaceExisting
    const occ = await saveToMatchVault(
      { slotNumber: 1, scope: "tournament", targetId: TOURN_DONE, replaceExisting: false },
      { authenticatedUserId: USER_A, adminClient },
    );
    assert.equal(occ.ok, false);
    if (!occ.ok) {
      assert.equal(occ.code, "SLOT_OCCUPIED");
      assert.equal(occ.occupiedTargetId, QM_1);
    }

    // Confirmed replacement succeeds atomically; failed replacement keeps original slot intact
    const badReplace = await saveToMatchVault(
      { slotNumber: 1, scope: "match", targetId: TM_1, replaceExisting: true },
      { authenticatedUserId: USER_A, adminClient },
    );
    assert.equal(badReplace.ok, false);
    const afterBadReplace = await getUserMatchVault({ authenticatedUserId: USER_A, adminClient });
    if (afterBadReplace.ok) assert.equal(afterBadReplace.slots[0]?.targetId, QM_1);

    const goodReplace = await saveToMatchVault(
      { slotNumber: 1, scope: "tournament", targetId: TOURN_DONE, replaceExisting: true },
      { authenticatedUserId: USER_A, adminClient },
    );
    assert.equal(goodReplace.ok, true);
    if (goodReplace.ok) {
      assert.equal(goodReplace.status, "replaced");
      assert.equal(goodReplace.replacedTargetId, QM_1);
    }

    // Remove slot does NOT delete underlying match/tournament, and repeated remove is idempotent
    const rem1 = await removeFromMatchVault(
      { slotNumber: 1 },
      { authenticatedUserId: USER_A, adminClient },
    );
    assert.equal(rem1.ok, true);
    if (rem1.ok) assert.equal(rem1.status, "removed");
    assert.equal(matches.has(TM_1), true);

    const rem2 = await removeFromMatchVault(
      { slotNumber: 1 },
      { authenticatedUserId: USER_A, adminClient },
    );
    assert.equal(rem2.ok, true);
    if (rem2.ok) assert.equal(rem2.status, "already_empty");
  });

  it("computes mutually exclusive Recent 3 and Preserved by a Participant without exposing saver identity", async () => {
    const { adminClient } = createVaultBackendSim();

    // User A saves QM_1 (Slot 1) and TOURN_DONE (Slot 2)
    await saveToMatchVault(
      { slotNumber: 1, scope: "match", targetId: QM_1 },
      { authenticatedUserId: USER_A, adminClient },
    );
    await saveToMatchVault(
      { slotNumber: 2, scope: "tournament", targetId: TOURN_DONE },
      { authenticatedUserId: USER_A, adminClient },
    );

    // User B has QM_4, QM_3, QM_2 as Recent 3; QM_1 and TOURN_DONE fell out of User B's Recent 3!
    const retB = await getUserRetentionOverview({ authenticatedUserId: USER_B, adminClient });
    assert.equal(retB.ok, true);
    if (!retB.ok) return;

    assert.deepEqual(
      retB.overview.recentMatches.map((m) => m.matchId),
      [QM_4, QM_3, QM_2],
    );
    assert.equal(retB.overview.preservedMatches.length, 1);
    assert.equal(retB.overview.preservedMatches[0]?.matchId, QM_1);
    assert.equal(retB.overview.preservedMatches[0]?.preservedByParticipant, true);

    // Complete tournament appears once as a preserved tournament (NOT 3 entries)
    assert.equal(retB.overview.preservedTournaments.length, 1);
    assert.equal(retB.overview.preservedTournaments[0]?.tournamentId, TOURN_DONE);
    assert.equal(retB.overview.preservedTournaments[0]?.preservedByParticipant, true);

    // Saver identity must NOT be exposed
    const serialized = JSON.stringify(retB.overview);
    assert.equal(serialized.includes(USER_A), false);

    // Stranger sees nothing
    const retStranger = await getUserRetentionOverview({
      authenticatedUserId: STRANGER,
      adminClient,
    });
    assert.equal(retStranger.ok, true);
    if (retStranger.ok) {
      assert.equal(retStranger.overview.recentMatches.length, 0);
      assert.equal(retStranger.overview.preservedMatches.length, 0);
      assert.equal(retStranger.overview.preservedTournaments.length, 0);
    }
  });
});

describe("Phase 1B.8.3 Migration 0010 — Security, Locking & Cache Contracts", () => {
  it("enforces SQL trigger, RLS, deterministic lock order, and cache invalidation boundaries", () => {
    const sql = fs.readFileSync(
      path.join(
        REPO_ROOT,
        "supabase",
        "migrations",
        "0010_user_match_vault_and_retention_reads.sql",
      ),
      "utf8",
    );
    assert.equal(sql.includes("create table if not exists public.user_match_vault"), true);
    assert.equal(sql.includes("create trigger trg_validate_user_match_vault_target"), true);
    assert.equal(
      sql.includes("revoke all on public.user_match_vault from public, anon, authenticated;"),
      true,
    );
    assert.equal(sql.includes("grant select on public.user_match_vault to authenticated;"), true);
    assert.equal(sql.includes("order by t.id asc"), true);
    assert.equal(sql.includes("order by m.id asc"), true);
    assert.equal(sql.includes("for share"), true);
    assert.equal(sql.includes("for update"), true);
    assert.equal(sql.includes("cleanup"), true); // comment only; no cleanup RPC
    assert.equal(sql.includes("create or replace function public.cleanup_"), false);

    const vaultQueries = fs.readFileSync(
      path.join(REPO_ROOT, "src", "lib", "vault", "queries.ts"),
      "utf8",
    );
    assert.equal(vaultQueries.includes("vaultKeys.all"), true);
    assert.equal(vaultQueries.includes("historyKeys.all"), true);
    assert.equal(vaultQueries.includes("profileKeys.all"), true);
    assert.equal(vaultQueries.includes("leaderboardKeys.all"), false);

    const accountMenu = fs.readFileSync(
      path.join(REPO_ROOT, "src", "components", "auth", "account-menu.tsx"),
      "utf8",
    );
    assert.equal(accountMenu.includes("vaultKeys.all"), true);
  });
});
