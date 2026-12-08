import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

import { formatLeaderboardScore, getFriendsLeaderboards } from "../src/lib/leaderboards/service.ts";
import { getFriendsLeaderboardsInputSchema } from "../src/lib/leaderboards/validation.ts";

const REPO_ROOT = process.cwd();
const VIEWER_ID = "11111111-1111-4111-8111-111111111111";
const FRIEND_A_ID = "22222222-2222-4222-8222-222222222222";
const FRIEND_B_ID = "33333333-3333-4333-8333-333333333333";
const FRIEND_C_ID = "44444444-4444-4444-8444-444444444444";
const PENDING_ID = "55555555-5555-4555-8555-555555555555";
const REMOVED_ID = "66666666-6666-4666-8666-666666666666";
const STRANGER_ID = "77777777-7777-4777-8777-777777777777";

interface SimProfile {
  id: string;
  username: string;
  display_name: string;
  avatar_url: string | null;
}

interface SimFriendship {
  user_low_id: string;
  user_high_id: string;
  status: "pending" | "accepted" | "rejected" | "cancelled" | "removed";
}

interface SimMatch {
  id: string;
  mode: "quick" | "tournament";
  created_at: string;
}

interface SimParticipant {
  match_id: string;
  user_id: string | null;
  participant_kind: "registered_host" | "registered_claimed" | "local_guest";
  final_score: number;
}

function simulateLeaderboardRpc(
  params: { p_user_id: string; p_limit?: number },
  db: {
    profiles: SimProfile[];
    friendships: SimFriendship[];
    matches: SimMatch[];
    participants: SimParticipant[];
  },
) {
  const viewerExists = db.profiles.some((p) => p.id === params.p_user_id);
  if (!viewerExists) return [];

  const eligibleIds = new Set<string>([params.p_user_id]);
  for (const f of db.friendships) {
    if (f.status !== "accepted") continue;
    if (f.user_low_id === params.p_user_id) eligibleIds.add(f.user_high_id);
    if (f.user_high_id === params.p_user_id) eligibleIds.add(f.user_low_id);
  }

  const matchById = new Map(db.matches.map((m) => [m.id, m]));
  const stats = new Map<
    string,
    { highest: number; cumulative: number; count: number; bestAt: string | null }
  >();

  for (const mp of db.participants) {
    if (!mp.user_id || !eligibleIds.has(mp.user_id)) continue;
    if (mp.participant_kind === "local_guest") continue;
    const match = matchById.get(mp.match_id);
    if (!match) continue;

    const prev = stats.get(mp.user_id);
    const score = Number(mp.final_score.toFixed(2));
    if (!prev) {
      stats.set(mp.user_id, {
        highest: score,
        cumulative: score,
        count: 1,
        bestAt: match.created_at,
      });
    } else {
      const isNewBest =
        score > prev.highest || (score === prev.highest && match.created_at > (prev.bestAt ?? ""));
      stats.set(mp.user_id, {
        highest: Math.max(prev.highest, score),
        cumulative: Number((prev.cumulative + score).toFixed(2)),
        count: prev.count + 1,
        bestAt: isNewBest ? match.created_at : prev.bestAt,
      });
    }
  }

  const profileById = new Map(db.profiles.map((p) => [p.id, p]));
  const items = Array.from(stats.entries()).map(([userId, s]) => ({
    userId,
    profile: profileById.get(userId)!,
    ...s,
  }));

  const withCompetitionRanks = (
    sorted: typeof items,
    getScore: (item: (typeof items)[number]) => number,
    category: "highest" | "cumulative",
  ) => {
    let lastScore: number | null = null;
    let currentRank = 0;
    return sorted.map((item, idx) => {
      const val = getScore(item);
      if (lastScore === null || val < lastScore) {
        currentRank = idx + 1;
        lastScore = val;
      }
      return {
        category,
        rank: currentRank,
        username: item.profile.username,
        display_name: item.profile.display_name,
        avatar_url: item.profile.avatar_url,
        is_current_user: item.userId === params.p_user_id,
        score: val.toFixed(2),
        matches_played: item.count,
        best_match_at: category === "highest" ? item.bestAt : null,
      };
    });
  };

  const highestSorted = [...items].sort((a, b) => b.highest - a.highest);
  const cumulativeSorted = [...items].sort((a, b) => b.cumulative - a.cumulative);

  return [
    ...withCompetitionRanks(highestSorted, (i) => i.highest, "highest"),
    ...withCompetitionRanks(cumulativeSorted, (i) => i.cumulative, "cumulative"),
  ];
}

function buildSampleDb() {
  return {
    profiles: [
      { id: VIEWER_ID, username: "willow_ace", display_name: "Willow Ace", avatar_url: null },
      { id: FRIEND_A_ID, username: "cover_drive", display_name: "Cover Drive", avatar_url: null },
      { id: FRIEND_B_ID, username: "pavilion_pro", display_name: "Pavilion Pro", avatar_url: null },
      { id: FRIEND_C_ID, username: "spin_master", display_name: "Spin Master", avatar_url: null },
      { id: PENDING_ID, username: "pending_pal", display_name: "Pending Pal", avatar_url: null },
      { id: REMOVED_ID, username: "removed_pal", display_name: "Removed Pal", avatar_url: null },
      { id: STRANGER_ID, username: "stranger_xi", display_name: "Stranger XI", avatar_url: null },
    ],
    friendships: [
      { user_low_id: VIEWER_ID, user_high_id: FRIEND_A_ID, status: "accepted" as const },
      { user_low_id: VIEWER_ID, user_high_id: FRIEND_B_ID, status: "accepted" as const },
      { user_low_id: VIEWER_ID, user_high_id: FRIEND_C_ID, status: "accepted" as const },
      { user_low_id: VIEWER_ID, user_high_id: PENDING_ID, status: "pending" as const },
      { user_low_id: VIEWER_ID, user_high_id: REMOVED_ID, status: "removed" as const },
    ],
    matches: [
      { id: "m1", mode: "quick" as const, created_at: "2026-12-01T10:00:00.000Z" },
      { id: "m2", mode: "tournament" as const, created_at: "2026-12-02T10:00:00.000Z" },
      { id: "m3", mode: "tournament" as const, created_at: "2026-12-02T11:00:00.000Z" },
      { id: "m4", mode: "tournament" as const, created_at: "2026-12-02T12:00:00.000Z" },
    ],
    participants: [
      // Viewer: 96.40 (m1 quick) + 50.00 (m2 tournament) = 146.40 cumulative, 2 matches
      {
        match_id: "m1",
        user_id: VIEWER_ID,
        participant_kind: "registered_host" as const,
        final_score: 96.4,
      },
      {
        match_id: "m2",
        user_id: VIEWER_ID,
        participant_kind: "registered_host" as const,
        final_score: 50.0,
      },
      // Friend A (Cover Drive): 91.80 (claimed guest in m1!) + 60.00 (m3) = 151.80 cumulative, 2 matches
      {
        match_id: "m1",
        user_id: FRIEND_A_ID,
        participant_kind: "registered_claimed" as const,
        final_score: 91.8,
      },
      {
        match_id: "m3",
        user_id: FRIEND_A_ID,
        participant_kind: "registered_host" as const,
        final_score: 60.0,
      },
      // Friend B (Pavilion Pro): 91.80 (m4) -> TIED with Friend A on Highest (rank 2, rank 2, next rank 4!)
      {
        match_id: "m4",
        user_id: FRIEND_B_ID,
        participant_kind: "registered_host" as const,
        final_score: 91.8,
      },
      // Friend C (Spin Master): 87.20 (m2) -> Rank 4 on Highest!
      {
        match_id: "m2",
        user_id: FRIEND_C_ID,
        participant_kind: "registered_claimed" as const,
        final_score: 87.2,
      },
      // Unclaimed local_guest seat (must be excluded)
      {
        match_id: "m1",
        user_id: null,
        participant_kind: "local_guest" as const,
        final_score: 99.99,
      },
      // Pending, Removed, and Stranger (must all be excluded!)
      {
        match_id: "m1",
        user_id: PENDING_ID,
        participant_kind: "registered_host" as const,
        final_score: 99.5,
      },
      {
        match_id: "m2",
        user_id: REMOVED_ID,
        participant_kind: "registered_host" as const,
        final_score: 99.4,
      },
      {
        match_id: "m3",
        user_id: STRANGER_ID,
        participant_kind: "registered_host" as const,
        final_score: 99.3,
      },
    ],
  };
}

describe("Phase 1B.5c Friends Leaderboards — Validation & Auth", () => {
  it("rejects spoofed userId / extra input fields and invalid limits", () => {
    assert.equal(getFriendsLeaderboardsInputSchema.safeParse({}).success, true);
    assert.equal(getFriendsLeaderboardsInputSchema.safeParse({ limit: 50 }).success, true);
    assert.equal(
      getFriendsLeaderboardsInputSchema.safeParse({ userId: FRIEND_A_ID }).success,
      false,
    );
    assert.equal(getFriendsLeaderboardsInputSchema.safeParse({ limit: 0 }).success, false);
    assert.equal(getFriendsLeaderboardsInputSchema.safeParse({ limit: 201 }).success, false);
  });

  it("rejects unauthenticated callers, missing adminClient, and spoofed inputs", async () => {
    const mockAdmin = { rpc: async () => ({ data: [], error: null }) };

    const unauth = await getFriendsLeaderboards(
      {},
      { authenticatedUserId: null, adminClient: mockAdmin },
    );
    assert.equal(unauth.ok, false);
    if (!unauth.ok) assert.equal(unauth.code, "UNAUTHENTICATED");

    const noCfg = await getFriendsLeaderboards(
      {},
      { authenticatedUserId: VIEWER_ID, adminClient: null },
    );
    assert.equal(noCfg.ok, false);
    if (!noCfg.ok) assert.equal(noCfg.code, "NOT_CONFIGURED");

    const spoof = await getFriendsLeaderboards(
      { userId: FRIEND_A_ID },
      { authenticatedUserId: VIEWER_ID, adminClient: mockAdmin },
    );
    assert.equal(spoof.ok, false);
    if (!spoof.ok) assert.equal(spoof.code, "VALIDATION_ERROR");
  });
});

describe("Phase 1B.5c Friends Leaderboards — Ranking, Privacy & Precision", () => {
  it("computes Highest Match Score, Cumulative Match Points, competition ties (1, 2, 2, 4), and excludes non-friends/guests", async () => {
    const db = buildSampleDb();
    let capturedRpcUserId: string | null = null;

    const mockAdmin = {
      async rpc(fn: string, args: { p_user_id: string; p_limit?: number }) {
        assert.equal(fn, "get_friends_leaderboards_for_user");
        capturedRpcUserId = args.p_user_id;
        return { data: simulateLeaderboardRpc(args, db), error: null };
      },
    };

    const res = await getFriendsLeaderboards(
      {},
      { authenticatedUserId: VIEWER_ID, adminClient: mockAdmin },
    );
    assert.equal(capturedRpcUserId, VIEWER_ID);
    assert.equal(res.ok, true);
    if (!res.ok) return;

    const highest = res.leaderboards.highestMatchScore;
    assert.equal(highest.length, 4);
    assert.deepEqual(
      highest.map((e) => ({ rank: e.rank, username: e.username, score: e.scoreDisplay })),
      [
        { rank: 1, username: "willow_ace", score: "96.40" },
        { rank: 2, username: "cover_drive", score: "91.80" },
        { rank: 2, username: "pavilion_pro", score: "91.80" },
        { rank: 4, username: "spin_master", score: "87.20" },
      ],
    );
    assert.equal(highest[0]?.isCurrentUser, true);
    assert.equal(highest[0]?.bestMatchAt, "2026-12-01T10:00:00.000Z");

    const cumulative = res.leaderboards.cumulativeMatchPoints;
    assert.deepEqual(
      cumulative.map((e) => ({
        rank: e.rank,
        username: e.username,
        score: e.scoreDisplay,
        matches: e.matchesPlayed,
      })),
      [
        { rank: 1, username: "cover_drive", score: "151.80", matches: 2 },
        { rank: 2, username: "willow_ace", score: "146.40", matches: 2 },
        { rank: 3, username: "pavilion_pro", score: "91.80", matches: 1 },
        { rank: 4, username: "spin_master", score: "87.20", matches: 1 },
      ],
    );

    // Ensure no private fields (email, userId) leak onto returned entries
    for (const entry of [...highest, ...cumulative]) {
      assert.equal("email" in entry, false);
      assert.equal("userId" in entry, false);
      assert.equal("user_id" in entry, false);
    }
  });

  it("shows solo viewer with no friends and excludes friends after removal", async () => {
    const db = buildSampleDb();
    db.friendships = []; // No accepted friends

    const mockAdmin = {
      async rpc(_fn: string, args: { p_user_id: string; p_limit?: number }) {
        return { data: simulateLeaderboardRpc(args, db), error: null };
      },
    };

    const res = await getFriendsLeaderboards(
      {},
      { authenticatedUserId: VIEWER_ID, adminClient: mockAdmin },
    );
    assert.equal(res.ok, true);
    if (!res.ok) return;

    assert.equal(res.leaderboards.highestMatchScore.length, 1);
    assert.equal(res.leaderboards.highestMatchScore[0]?.username, "willow_ace");
    assert.equal(res.leaderboards.highestMatchScore[0]?.isCurrentUser, true);
  });

  it("returns empty leaderboards without fabricated zero-score rows when nobody has completed matches", async () => {
    const db = buildSampleDb();
    db.matches = [];
    db.participants = [];

    const mockAdmin = {
      async rpc(_fn: string, args: { p_user_id: string; p_limit?: number }) {
        return { data: simulateLeaderboardRpc(args, db), error: null };
      },
    };

    const res = await getFriendsLeaderboards(
      {},
      { authenticatedUserId: VIEWER_ID, adminClient: mockAdmin },
    );
    assert.equal(res.ok, true);
    if (!res.ok) return;

    assert.equal(res.leaderboards.highestMatchScore.length, 0);
    assert.equal(res.leaderboards.cumulativeMatchPoints.length, 0);
  });

  it("masks database RPC errors safely and formats canonical score precision", async () => {
    assert.equal(formatLeaderboardScore("96.4"), "96.40");
    assert.equal(formatLeaderboardScore(91.85), "91.85");

    const mockAdmin = {
      async rpc() {
        return { data: null, error: { message: "permission denied for relation friendships" } };
      },
    };

    const res = await getFriendsLeaderboards(
      {},
      { authenticatedUserId: VIEWER_ID, adminClient: mockAdmin },
    );
    assert.equal(res.ok, false);
    if (!res.ok) {
      assert.equal(res.code, "ACTION_ERROR");
      assert.equal(res.error.includes("friendships"), false);
    }
  });
});

describe("Phase 1B.5c Friends Leaderboards — Migration Security & Cache Integration", () => {
  it("verifies migration 0008 SQL security contracts, grants, and aggregation rules", () => {
    const sql = fs.readFileSync(
      path.join(REPO_ROOT, "supabase", "migrations", "0008_friends_leaderboard_rpc.sql"),
      "utf8",
    );

    assert.equal(sql.includes("security definer"), true);
    assert.equal(sql.includes("set search_path = ''"), true);
    assert.equal(
      sql.includes(
        "revoke all on function public.get_friends_leaderboards_for_user(uuid, integer) from public, anon, authenticated;",
      ),
      true,
    );
    assert.equal(
      sql.includes(
        "grant execute on function public.get_friends_leaderboards_for_user(uuid, integer) to service_role;",
      ),
      true,
    );
    assert.equal(sql.includes("f.status = 'accepted'"), true);
    assert.equal(
      sql.includes("mp.participant_kind in ('registered_host', 'registered_claimed')"),
      true,
    );
    assert.equal(sql.includes("rank() over (order by"), true);
    const sqlBody = sql.slice(sql.indexOf("as $$"));
    assert.equal(sqlBody.includes("email"), false);
  });

  it("wires cache invalidation on match save, claim accept, friend accept/remove, and sign-out", () => {
    const autoSave = fs.readFileSync(
      path.join(REPO_ROOT, "src", "components", "draft-xi", "use-match-auto-save.ts"),
      "utf8",
    );
    assert.equal(autoSave.includes("leaderboardKeys.all"), true);

    const claimQueries = fs.readFileSync(
      path.join(REPO_ROOT, "src", "lib", "claims", "queries.ts"),
      "utf8",
    );
    assert.equal(claimQueries.includes("leaderboardKeys.all"), true);

    const friendsRoute = fs.readFileSync(
      path.join(REPO_ROOT, "src", "routes", "friends.tsx"),
      "utf8",
    );
    assert.equal(friendsRoute.includes("leaderboardKeys.all"), true);
    assert.equal(friendsRoute.includes("FriendsLeaderboardsPanel"), true);
    assert.equal(friendsRoute.includes('"leaderboards"'), true);

    const accountMenu = fs.readFileSync(
      path.join(REPO_ROOT, "src", "components", "auth", "account-menu.tsx"),
      "utf8",
    );
    assert.equal(accountMenu.includes("leaderboardKeys.all"), true);
  });
});
