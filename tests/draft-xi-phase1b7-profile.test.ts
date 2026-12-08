import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

import type { MatchHistoryOverview } from "../src/lib/history/types.ts";
import type { FriendsLeaderboardsData } from "../src/lib/leaderboards/types.ts";
import {
  buildCareerHighlights,
  buildCareerStatsSummary,
  formatMemberSince,
  formatStatScore,
  getProfileMonogram,
  getRecentMatchesList,
} from "../src/lib/profile/presentation.ts";

const REPO_ROOT = process.cwd();

function makeOverview(overrides: Partial<MatchHistoryOverview> = {}): MatchHistoryOverview {
  return {
    summary: {
      totalCompletedMatches: 4,
      totalCompletedTournaments: 1,
      matchWins: 2,
      tournamentWins: 1,
      bestSingleMatchScore: 96.4,
    },
    quickMatches: [
      {
        matchId: "qm-1",
        createdAt: "2026-12-01T10:00:00.000Z",
        participantCount: 2,
        roleCount: 5,
        winnerSeatIndex: 0,
        winnerName: "Willow Ace",
        userSeatIndex: 0,
        userDisplayName: "Willow Ace",
        userCrestId: "india",
        userParticipantKind: "registered_host",
        userFinalScore: 96.4,
        userSkillScore: 88.0,
        userRank: 1,
        userWon: true,
        isHost: true,
      },
    ],
    tournaments: [
      {
        tournamentId: "t-1",
        status: "completed",
        matchCount: 3,
        createdAt: "2026-12-02T10:00:00.000Z",
        completedAt: "2026-12-02T12:00:00.000Z",
        participantCount: 2,
        championSeatIndex: 0,
        championName: "Willow Ace",
        userSeatIndex: 0,
        userDisplayName: "Willow Ace",
        userCrestId: "india",
        userParticipantKind: "registered_claimed",
        userCumulativeScore: 250.0,
        userTournamentRank: 1,
        userWonTournament: true,
        isHost: false,
      },
    ],
    recentMatches: [
      {
        matchId: "tm-3",
        createdAt: "2026-12-02T12:00:00.000Z",
        mode: "tournament",
        tournamentId: "t-1",
        tournamentMatchIndex: 3,
        participantCount: 2,
        userFinalScore: 90.0,
        userRank: 1,
        userWon: true,
        isHost: false,
      },
      {
        matchId: "qm-1",
        createdAt: "2026-12-01T10:00:00.000Z",
        mode: "quick",
        tournamentId: null,
        tournamentMatchIndex: null,
        participantCount: 2,
        userFinalScore: 96.4,
        userRank: 1,
        userWon: true,
        isHost: true,
      },
    ],
    hasMoreQuickMatches: false,
    ...overrides,
  };
}

function makeLeaderboards(): FriendsLeaderboardsData {
  return {
    highestMatchScore: [
      {
        rank: 1,
        username: "willow_ace",
        displayName: "Willow Ace",
        avatarUrl: null,
        isCurrentUser: true,
        score: 96.4,
        scoreDisplay: "96.40",
        matchesPlayed: 4,
        bestMatchAt: "2026-12-01T10:00:00.000Z",
      },
    ],
    cumulativeMatchPoints: [
      {
        rank: 2,
        username: "willow_ace",
        displayName: "Willow Ace",
        avatarUrl: null,
        isCurrentUser: true,
        score: 346.4,
        scoreDisplay: "346.40",
        matchesPlayed: 4,
        bestMatchAt: null,
      },
    ],
  };
}

describe("Phase 1B.7 Player Profile — Career Stats, Highlights & Formatting", () => {
  it("computes accurate career statistics from verified overview and leaderboard data", () => {
    const overview = makeOverview();
    const leaderboards = makeLeaderboards();
    const stats = buildCareerStatsSummary(overview, leaderboards);

    assert.equal(stats.completedMatches, 4);
    assert.equal(stats.completedTournaments, 1);
    assert.equal(stats.matchWins, 2);
    assert.equal(stats.tournamentWins, 1);
    assert.equal(stats.highestMatchScore, 96.4);
    assert.equal(stats.cumulativeMatchPoints, 346.4);
    assert.equal(stats.bestLeaderboardRank, 1);
    assert.equal(stats.bestMatchAt, "2026-12-01T10:00:00.000Z");
  });

  it("handles empty or missing profile/history data safely without fabricated stats", () => {
    const stats = buildCareerStatsSummary(undefined, undefined);
    assert.equal(stats.completedMatches, 0);
    assert.equal(stats.completedTournaments, 0);
    assert.equal(stats.matchWins, 0);
    assert.equal(stats.tournamentWins, 0);
    assert.equal(stats.highestMatchScore, null);
    assert.equal(stats.cumulativeMatchPoints, null);
    assert.equal(stats.bestLeaderboardRank, null);

    const highlights = buildCareerHighlights(stats, []);
    assert.equal(highlights.length, 0);

    assert.equal(getProfileMonogram(null, null), "P");
    assert.equal(getProfileMonogram("Willow Ace", "willow_ace"), "WA");
    assert.equal(formatStatScore(null), "—");
    assert.equal(formatMemberSince(null), null);
    assert.equal(formatMemberSince("invalid-date"), null);
  });

  it("builds verified highlights and preserves newest-first recent match ordering", () => {
    const overview = makeOverview();
    const leaderboards = makeLeaderboards();
    const stats = buildCareerStatsSummary(overview, leaderboards);
    const recent = getRecentMatchesList(overview);

    assert.equal(recent.length, 2);
    assert.equal(recent[0]?.matchId, "tm-3");
    assert.equal(recent[0]?.mode, "tournament");
    assert.equal(recent[1]?.matchId, "qm-1");
    assert.equal(recent[1]?.mode, "quick");

    const highlights = buildCareerHighlights(stats, recent);
    assert.equal(
      highlights.some((h) => h.id === "highest-score" && h.value === "96.40"),
      true,
    );
    assert.equal(
      highlights.some((h) => h.id === "tournament-wins" && h.value === "1"),
      true,
    );
    assert.equal(
      highlights.some((h) => h.id === "match-wins" && h.value === "2"),
      true,
    );
    assert.equal(
      highlights.some((h) => h.id === "leaderboard-rank" && h.value === "#1"),
      true,
    );
  });
});

describe("Phase 1B.7 Player Profile — Privacy, Editing & Cache Integration", () => {
  it("protects private fields, preserves profile editing, and clears caches on sign-out", () => {
    const profileRoute = fs.readFileSync(
      path.join(REPO_ROOT, "src", "routes", "profile.tsx"),
      "utf8",
    );

    // Must not display private email, provider, or raw user ID
    assert.equal(profileRoute.includes("user.email"), false);
    assert.equal(profileRoute.includes("user.provider"), false);

    // Must preserve guest guard and edit form validation
    assert.equal(profileRoute.includes("AuthCardShell"), true);
    assert.equal(profileRoute.includes("updateProfileFn"), true);
    assert.equal(profileRoute.includes("^[a-zA-Z0-9_]{3,24}$"), true);

    // Must invalidate leaderboards & history on save and remove all caches on sign-out
    assert.equal(profileRoute.includes("leaderboardKeys.all"), true);
    assert.equal(profileRoute.includes("historyKeys.all"), true);
    assert.equal(profileRoute.includes("notificationKeys.all"), true);
    assert.equal(profileRoute.includes("claimKeys.all"), true);
  });
});
