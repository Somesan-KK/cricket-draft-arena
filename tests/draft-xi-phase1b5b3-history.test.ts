import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

import {
  getMatchHistoryDetail,
  getMatchHistoryOverview,
  getTournamentHistoryDetail,
} from "../src/lib/history/service.ts";
import {
  historyOverviewInputSchema,
  matchHistoryDetailInputSchema,
  tournamentHistoryDetailInputSchema,
} from "../src/lib/history/validation.ts";

const REPO_ROOT = process.cwd();
const HOST_ID = "11111111-1111-4111-8111-111111111111";
const CLAIMED_USER_ID = "22222222-2222-4222-8222-222222222222";
const PENDING_INVITEE_ID = "33333333-3333-4333-8333-333333333333";
const UNRELATED_USER_ID = "44444444-4444-4444-8444-444444444444";

const QUICK_MATCH_1_ID = "aaaa1111-1111-4111-8111-111111111111";
const QUICK_MATCH_2_ID = "aaaa2222-2222-4222-8222-222222222222";
const TOURNAMENT_ID = "bbbb1111-1111-4111-8111-111111111111";
const TOURNAMENT_MATCH_1_ID = "cccc1111-1111-4111-8111-111111111111";
const TOURNAMENT_MATCH_2_ID = "cccc2222-2222-4222-8222-222222222222";
const TOURNAMENT_MATCH_3_ID = "cccc3333-3333-4333-8333-333333333333";

type TableRow = Record<string, unknown>;
type DbTables = Record<string, TableRow[]>;

function createMockUserClient(tables: DbTables, options?: { errorOnTable?: string }) {
  return {
    from(table: string) {
      let rows = [...(tables[table] ?? [])];
      let singleMode = false;

      const builder = {
        select() {
          return builder;
        },
        eq(col: string, val: unknown) {
          rows = rows.filter((r) => r[col] === val);
          return builder;
        },
        in(col: string, vals: unknown[]) {
          const set = new Set(vals);
          rows = rows.filter((r) => set.has(r[col]));
          return builder;
        },
        order(col: string, opts?: { ascending?: boolean }) {
          const asc = opts?.ascending !== false;
          rows = [...rows].sort((a, b) => {
            const av = a[col];
            const bv = b[col];
            if (av === bv) return 0;
            if (av == null) return 1;
            if (bv == null) return -1;
            return asc ? (av < bv ? -1 : 1) : av > bv ? -1 : 1;
          });
          return builder;
        },
        maybeSingle() {
          singleMode = true;
          return builder;
        },
        then(resolve: (value: { data: unknown; error: { message: string } | null }) => void) {
          if (options?.errorOnTable === table) {
            resolve({
              data: null,
              error: { message: "relation permission denied for schema private" },
            });
            return;
          }
          if (singleMode) {
            resolve({ data: rows[0] ?? null, error: null });
          } else {
            resolve({ data: rows, error: null });
          }
        },
      };

      return builder;
    },
  };
}

function buildSampleTables(): DbTables {
  return {
    matches: [
      {
        id: QUICK_MATCH_1_ID,
        host_user_id: HOST_ID,
        tournament_id: null,
        tournament_match_index: null,
        mode: "quick",
        scoring_version: "1.0.0",
        role_ids: ["opener", "finisher"],
        rules_snapshot: {
          roles: [
            { id: "opener", label: "Powerplay Opener" },
            { id: "finisher", label: "Death Finisher" },
          ],
        },
        participant_count: 2,
        winner_seat_index: 1,
        created_at: "2026-12-01T10:00:00.000Z",
      },
      {
        id: QUICK_MATCH_2_ID,
        host_user_id: HOST_ID,
        tournament_id: null,
        tournament_match_index: null,
        mode: "quick",
        scoring_version: "1.0.0",
        role_ids: ["opener"],
        rules_snapshot: null,
        participant_count: 2,
        winner_seat_index: 0,
        created_at: "2026-12-02T10:00:00.000Z",
      },
      {
        id: TOURNAMENT_MATCH_1_ID,
        host_user_id: HOST_ID,
        tournament_id: TOURNAMENT_ID,
        tournament_match_index: 1,
        mode: "tournament",
        scoring_version: "1.0.0",
        role_ids: ["opener"],
        rules_snapshot: { roles: [{ id: "opener", label: "Opener" }] },
        participant_count: 2,
        winner_seat_index: 0,
        created_at: "2026-12-03T10:00:00.000Z",
      },
      {
        id: TOURNAMENT_MATCH_2_ID,
        host_user_id: HOST_ID,
        tournament_id: TOURNAMENT_ID,
        tournament_match_index: 2,
        mode: "tournament",
        scoring_version: "1.0.0",
        role_ids: ["opener"],
        rules_snapshot: { roles: [{ id: "opener", label: "Opener" }] },
        participant_count: 2,
        winner_seat_index: 1,
        created_at: "2026-12-03T11:00:00.000Z",
      },
      {
        id: TOURNAMENT_MATCH_3_ID,
        host_user_id: HOST_ID,
        tournament_id: TOURNAMENT_ID,
        tournament_match_index: 3,
        mode: "tournament",
        scoring_version: "1.0.0",
        role_ids: ["opener"],
        rules_snapshot: { roles: [{ id: "opener", label: "Opener" }] },
        participant_count: 2,
        winner_seat_index: 1,
        created_at: "2026-12-03T12:00:00.000Z",
      },
    ],
    tournaments: [
      {
        id: TOURNAMENT_ID,
        host_user_id: HOST_ID,
        status: "completed",
        participant_count: 2,
        champion_seat_index: 1,
        created_at: "2026-12-03T09:50:00.000Z",
        completed_at: "2026-12-03T12:05:00.000Z",
        role_ids: ["opener"],
      },
    ],
    tournament_seats: [
      {
        tournament_id: TOURNAMENT_ID,
        seat_index: 0,
        display_name: "Host Skipper",
        crest_id: "india",
        user_id: HOST_ID,
        participant_kind: "registered_host",
      },
      {
        tournament_id: TOURNAMENT_ID,
        seat_index: 1,
        display_name: "Claimed Friend",
        crest_id: "australia",
        user_id: CLAIMED_USER_ID,
        participant_kind: "registered_claimed",
      },
    ],
    match_participants: [
      // Quick Match 1: Seat 1 claimed by CLAIMED_USER_ID and won!
      {
        id: "mp-qm1-0",
        match_id: QUICK_MATCH_1_ID,
        seat_index: 0,
        user_id: HOST_ID,
        participant_kind: "registered_host",
        display_name: "Host Skipper",
        crest_id: "india",
        skill_score: 78.5,
        final_score: 82.0,
        rank: 2,
        is_winner: false,
        claimed_at: null,
      },
      {
        id: "mp-qm1-1",
        match_id: QUICK_MATCH_1_ID,
        seat_index: 1,
        user_id: CLAIMED_USER_ID,
        participant_kind: "registered_claimed",
        display_name: "Claimed Friend",
        crest_id: "australia",
        skill_score: 86.0,
        final_score: 91.5,
        rank: 1,
        is_winner: true,
        claimed_at: "2026-12-01T12:00:00.000Z",
      },
      // Quick Match 2: Seat 1 is STILL an unclaimed local_guest (pending invitee has NOT accepted)
      {
        id: "mp-qm2-0",
        match_id: QUICK_MATCH_2_ID,
        seat_index: 0,
        user_id: HOST_ID,
        participant_kind: "registered_host",
        display_name: "Host Skipper",
        crest_id: "india",
        skill_score: 88.0,
        final_score: 94.0,
        rank: 1,
        is_winner: true,
        claimed_at: null,
      },
      {
        id: "mp-qm2-1",
        match_id: QUICK_MATCH_2_ID,
        seat_index: 1,
        user_id: null,
        participant_kind: "local_guest",
        display_name: "Guest Pending",
        crest_id: "england",
        skill_score: 70.0,
        final_score: 72.0,
        rank: 2,
        is_winner: false,
        claimed_at: null,
      },
      // Tournament Match 1
      {
        id: "mp-tm1-0",
        match_id: TOURNAMENT_MATCH_1_ID,
        seat_index: 0,
        user_id: HOST_ID,
        participant_kind: "registered_host",
        display_name: "Host Skipper",
        crest_id: "india",
        skill_score: 80.0,
        final_score: 85.0,
        rank: 1,
        is_winner: true,
        claimed_at: null,
      },
      {
        id: "mp-tm1-1",
        match_id: TOURNAMENT_MATCH_1_ID,
        seat_index: 1,
        user_id: CLAIMED_USER_ID,
        participant_kind: "registered_claimed",
        display_name: "Claimed Friend",
        crest_id: "australia",
        skill_score: 75.0,
        final_score: 79.0,
        rank: 2,
        is_winner: false,
        claimed_at: "2026-12-04T09:00:00.000Z",
      },
      // Tournament Match 2
      {
        id: "mp-tm2-0",
        match_id: TOURNAMENT_MATCH_2_ID,
        seat_index: 0,
        user_id: HOST_ID,
        participant_kind: "registered_host",
        display_name: "Host Skipper",
        crest_id: "india",
        skill_score: 77.0,
        final_score: 80.0,
        rank: 2,
        is_winner: false,
        claimed_at: null,
      },
      {
        id: "mp-tm2-1",
        match_id: TOURNAMENT_MATCH_2_ID,
        seat_index: 1,
        user_id: CLAIMED_USER_ID,
        participant_kind: "registered_claimed",
        display_name: "Claimed Friend",
        crest_id: "australia",
        skill_score: 89.0,
        final_score: 96.0,
        rank: 1,
        is_winner: true,
        claimed_at: "2026-12-04T09:00:00.000Z",
      },
      // Tournament Match 3
      {
        id: "mp-tm3-0",
        match_id: TOURNAMENT_MATCH_3_ID,
        seat_index: 0,
        user_id: HOST_ID,
        participant_kind: "registered_host",
        display_name: "Host Skipper",
        crest_id: "india",
        skill_score: 79.0,
        final_score: 83.0,
        rank: 2,
        is_winner: false,
        claimed_at: null,
      },
      {
        id: "mp-tm3-1",
        match_id: TOURNAMENT_MATCH_3_ID,
        seat_index: 1,
        user_id: CLAIMED_USER_ID,
        participant_kind: "registered_claimed",
        display_name: "Claimed Friend",
        crest_id: "australia",
        skill_score: 85.0,
        final_score: 92.0,
        rank: 1,
        is_winner: true,
        claimed_at: "2026-12-04T09:00:00.000Z",
      },
    ],
    match_picks: [
      {
        match_participant_id: "mp-qm1-1",
        pick_order: 1,
        role_id: "opener",
        role_label: "Powerplay Opener",
        player_id: 101,
        player_snapshot: { name: "Virat Kohli", country: "India" },
        suitability: 94,
        contribution: 48.5,
      },
      {
        match_participant_id: "mp-qm2-0",
        pick_order: 1,
        role_id: "opener",
        role_label: "Opener",
        player_id: 102,
        player_snapshot: null,
        suitability: 88,
        contribution: 44.0,
      },
    ],
  };
}

describe("Phase 1B.5b.3 Match History — Validation & Auth", () => {
  it("validates overview, match detail, and tournament detail inputs strictly", () => {
    assert.equal(historyOverviewInputSchema.safeParse({}).success, true);
    assert.equal(historyOverviewInputSchema.parse({}).quickMatchLimit, 20);
    assert.equal(historyOverviewInputSchema.safeParse({ quickMatchLimit: 0 }).success, false);
    assert.equal(historyOverviewInputSchema.safeParse({ quickMatchLimit: 101 }).success, false);

    assert.equal(
      matchHistoryDetailInputSchema.safeParse({ matchId: QUICK_MATCH_1_ID }).success,
      true,
    );
    assert.equal(matchHistoryDetailInputSchema.safeParse({ matchId: "not-a-uuid" }).success, false);

    assert.equal(
      tournamentHistoryDetailInputSchema.safeParse({ tournamentId: TOURNAMENT_ID }).success,
      true,
    );
    assert.equal(
      tournamentHistoryDetailInputSchema.safeParse({ tournamentId: "bad-id" }).success,
      false,
    );
  });

  it("rejects unauthenticated callers and missing Supabase clients safely", async () => {
    const client = createMockUserClient(buildSampleTables());
    const unauth = await getMatchHistoryOverview(
      {},
      { authenticatedUserId: null, userClient: client },
    );
    assert.deepEqual(unauth, {
      ok: false,
      code: "UNAUTHENTICATED",
      error: "You must be signed in to view your Match History.",
    });

    const notConfigured = await getMatchHistoryDetail(
      { matchId: QUICK_MATCH_1_ID },
      { authenticatedUserId: HOST_ID, userClient: null },
    );
    assert.equal(notConfigured.ok, false);
    if (!notConfigured.ok) {
      assert.equal(notConfigured.code, "NOT_CONFIGURED");
    }
  });
});

describe("Phase 1B.5b.3 Match History — Overview, Detail & Access Isolation", () => {
  it("returns host career summary, quick matches, pagination, and tournaments", async () => {
    const client = createMockUserClient(buildSampleTables());
    const res = await getMatchHistoryOverview(
      { quickMatchLimit: 1 },
      { authenticatedUserId: HOST_ID, userClient: client },
    );

    assert.equal(res.ok, true);
    if (!res.ok) return;

    assert.equal(res.overview.summary.totalCompletedMatches, 5);
    assert.equal(res.overview.summary.totalCompletedTournaments, 1);
    assert.equal(res.overview.summary.matchWins, 2);
    assert.equal(res.overview.summary.tournamentWins, 0);
    assert.equal(res.overview.summary.bestSingleMatchScore, 94.0);

    assert.equal(res.overview.quickMatches.length, 1);
    assert.equal(res.overview.hasMoreQuickMatches, true);
    assert.equal(res.overview.quickMatches[0]?.matchId, QUICK_MATCH_2_ID);
    assert.equal(res.overview.tournaments.length, 1);
    assert.equal(res.overview.tournaments[0]?.championName, "Claimed Friend");
  });

  it("surfaces claimed quick matches and claimed tournaments for the claiming user", async () => {
    const client = createMockUserClient(buildSampleTables());
    const overview = await getMatchHistoryOverview(
      {},
      { authenticatedUserId: CLAIMED_USER_ID, userClient: client },
    );

    assert.equal(overview.ok, true);
    if (!overview.ok) return;

    // Claimed user participated in Quick Match 1 + 3 Tournament matches = 4 matches
    assert.equal(overview.overview.summary.totalCompletedMatches, 4);
    assert.equal(overview.overview.summary.totalCompletedTournaments, 1);
    assert.equal(overview.overview.summary.matchWins, 3);
    assert.equal(overview.overview.summary.tournamentWins, 1);
    assert.equal(overview.overview.summary.bestSingleMatchScore, 96.0);
    assert.equal(overview.overview.quickMatches.length, 1);
    assert.equal(overview.overview.quickMatches[0]?.isHost, false);
    assert.equal(overview.overview.tournaments[0]?.userWonTournament, true);

    const matchDetail = await getMatchHistoryDetail(
      { matchId: QUICK_MATCH_1_ID },
      { authenticatedUserId: CLAIMED_USER_ID, userClient: client },
    );
    assert.equal(matchDetail.ok, true);
    if (matchDetail.ok) {
      assert.equal(matchDetail.detail.userSeatIndex, 1);
      const claimedSeat = matchDetail.detail.participants.find((p) => p.isCurrentUser);
      assert.equal(claimedSeat?.picks[0]?.playerName, "Virat Kohli");
      assert.equal(claimedSeat?.picks[0]?.contribution, 48.5);
    }

    const tournDetail = await getTournamentHistoryDetail(
      { tournamentId: TOURNAMENT_ID },
      { authenticatedUserId: CLAIMED_USER_ID, userClient: client },
    );
    assert.equal(tournDetail.ok, true);
    if (tournDetail.ok) {
      assert.equal(tournDetail.detail.matches.length, 3);
      assert.equal(tournDetail.detail.leaderboard[0]?.displayName, "Claimed Friend");
      assert.equal(tournDetail.detail.leaderboard[0]?.cumulativeScore, 267.0);
      assert.equal(tournDetail.detail.leaderboard[0]?.isChampion, true);
    }
  });

  it("excludes unaccepted pending claim invitees and unrelated users", async () => {
    const client = createMockUserClient(buildSampleTables());

    for (const outsiderId of [PENDING_INVITEE_ID, UNRELATED_USER_ID]) {
      const ov = await getMatchHistoryOverview(
        {},
        { authenticatedUserId: outsiderId, userClient: client },
      );
      assert.equal(ov.ok, true);
      if (ov.ok) {
        assert.equal(ov.overview.summary.totalCompletedMatches, 0);
        assert.equal(ov.overview.quickMatches.length, 0);
        assert.equal(ov.overview.tournaments.length, 0);
      }

      const md = await getMatchHistoryDetail(
        { matchId: QUICK_MATCH_2_ID },
        { authenticatedUserId: outsiderId, userClient: client },
      );
      assert.equal(md.ok, false);
      if (!md.ok) assert.equal(md.code, "NOT_FOUND");

      const td = await getTournamentHistoryDetail(
        { tournamentId: TOURNAMENT_ID },
        { authenticatedUserId: outsiderId, userClient: client },
      );
      assert.equal(td.ok, false);
      if (!td.ok) assert.equal(td.code, "NOT_FOUND");
    }
  });

  it("handles missing optional snapshots and DB errors safely without leaking internals", async () => {
    const client = createMockUserClient(buildSampleTables());
    const md = await getMatchHistoryDetail(
      { matchId: QUICK_MATCH_2_ID },
      { authenticatedUserId: HOST_ID, userClient: client },
    );
    assert.equal(md.ok, true);
    if (md.ok) {
      assert.equal(md.detail.participants[0]?.picks[0]?.playerName, "Player");
      assert.equal(md.detail.roleLabels[0]?.label, "opener");
    }

    const failingClient = createMockUserClient(buildSampleTables(), {
      errorOnTable: "match_participants",
    });
    const errRes = await getMatchHistoryOverview(
      {},
      { authenticatedUserId: HOST_ID, userClient: failingClient },
    );
    assert.equal(errRes.ok, false);
    if (!errRes.ok) {
      assert.equal(errRes.code, "ACTION_ERROR");
      assert.equal(errRes.error.includes("permission denied"), false);
    }
  });
});

describe("Phase 1B.5b.3 Match History — Security & UI Integration Checks", () => {
  it("never uses adminClient or service_role in src/lib/history", () => {
    const historyDir = path.join(REPO_ROOT, "src", "lib", "history");
    const files = fs.readdirSync(historyDir);
    for (const file of files) {
      const content = fs.readFileSync(path.join(historyDir, file), "utf8");
      assert.equal(content.includes("getSupabaseAdminClient"), false, `${file} uses adminClient`);
      assert.equal(content.includes("service_role"), false, `${file} references service_role`);
    }
  });

  it("wires global navigation, sign-out cache clearing, and claim acceptance invalidation", () => {
    const navigation = fs.readFileSync(path.join(REPO_ROOT, "src", "lib", "navigation.ts"), "utf8");
    assert.equal(navigation.includes('to: "/match-history"'), true);

    const accountMenu = fs.readFileSync(
      path.join(REPO_ROOT, "src", "components", "auth", "account-menu.tsx"),
      "utf8",
    );
    assert.equal(accountMenu.includes("historyKeys.all"), true);

    const claimQueries = fs.readFileSync(
      path.join(REPO_ROOT, "src", "lib", "claims", "queries.ts"),
      "utf8",
    );
    assert.equal(claimQueries.includes("historyKeys.all"), true);

    const routesDir = path.join(REPO_ROOT, "src", "routes", "match-history");
    assert.equal(fs.existsSync(path.join(routesDir, "index.tsx")), true);
    assert.equal(fs.existsSync(path.join(routesDir, "match.$matchId.tsx")), true);
    assert.equal(fs.existsSync(path.join(routesDir, "tournament.$tournamentId.tsx")), true);
  });
});
