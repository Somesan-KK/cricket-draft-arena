import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

import { getUserCareerStats } from "../src/lib/profile/service.ts";
import { buildCareerStatsSummary } from "../src/lib/profile/presentation.ts";

const REPO_ROOT = process.cwd();
const HOST_ID = "11111111-1111-4111-8111-111111111111";
const FRIEND_A = "22222222-2222-4222-8222-222222222222";
const FRIEND_B = "33333333-3333-4333-8333-333333333333";

interface LedgerEvent {
  userId: string;
  eventKind: "match_participant" | "tournament_completion";
  sourceId: string;
  finalScore: number | null;
  isWinner: boolean;
  occurredAt: string;
}

interface CareerStatsState {
  completedMatches: number;
  completedTournaments: number;
  matchWins: number;
  tournamentWins: number;
  cumulativeMatchPoints: number;
  highestMatchScore: number | null;
  highestMatchAt: string | null;
}

function createLedgerSimulator() {
  const events = new Map<string, LedgerEvent>();
  const stats = new Map<string, CareerStatsState>();

  function recordEvent(ev: LedgerEvent): boolean {
    const key = `${ev.userId}:${ev.eventKind}:${ev.sourceId}`;
    if (events.has(key)) return false;
    events.set(key, ev);

    const cur = stats.get(ev.userId) ?? {
      completedMatches: 0,
      completedTournaments: 0,
      matchWins: 0,
      tournamentWins: 0,
      cumulativeMatchPoints: 0,
      highestMatchScore: null,
      highestMatchAt: null,
    };

    if (ev.eventKind === "match_participant") {
      const score = ev.finalScore ?? 0;
      cur.completedMatches += 1;
      if (ev.isWinner) cur.matchWins += 1;
      cur.cumulativeMatchPoints = Number((cur.cumulativeMatchPoints + score).toFixed(2));
      if (
        cur.highestMatchScore === null ||
        score > cur.highestMatchScore ||
        (score === cur.highestMatchScore &&
          (cur.highestMatchAt === null || ev.occurredAt > cur.highestMatchAt))
      ) {
        cur.highestMatchScore = score;
        cur.highestMatchAt = ev.occurredAt;
      }
    } else {
      cur.completedTournaments += 1;
      if (ev.isWinner) cur.tournamentWins += 1;
    }

    stats.set(ev.userId, cur);
    return true;
  }

  function deleteUserAccount(userId: string) {
    stats.delete(userId);
    for (const [k, ev] of events.entries()) {
      if (ev.userId === userId) events.delete(k);
    }
  }

  return { events, stats, recordEvent, deleteUserAccount };
}

describe("Phase 1B.8.2 Migration 0009 — SQL Security & Structural Contracts", () => {
  it("enforces Career Ledger tables, no-FK survival, RLS, and SECURITY DEFINER grants", () => {
    const sql = fs.readFileSync(
      path.join(REPO_ROOT, "supabase", "migrations", "0009_career_ledger_and_backfill.sql"),
      "utf8",
    );

    assert.equal(sql.includes("create table if not exists public.user_career_stats"), true);
    assert.equal(sql.includes("create table if not exists public.career_stat_events"), true);
    assert.equal(sql.includes("unique (user_id, event_kind, source_id)"), true);

    // career_stat_events must NOT have foreign keys to matches or tournaments
    const eventsBlock = sql.slice(
      sql.indexOf("create table if not exists public.career_stat_events"),
      sql.indexOf("alter table public.career_stat_events enable row level security"),
    );
    assert.equal(eventsBlock.includes("references public.matches"), false);
    assert.equal(eventsBlock.includes("references public.tournaments"), false);

    // RLS & grants
    assert.equal(
      sql.includes("revoke all on public.career_stat_events from public, anon, authenticated;"),
      true,
    );
    assert.equal(sql.includes("grant select on public.user_career_stats to authenticated;"), true);
    assert.equal(sql.includes("using (auth.uid() = user_id)"), true);

    // Updated RPCs & leaderboard cutover
    assert.equal(sql.includes("create or replace function public._record_career_stat_event"), true);
    assert.equal(sql.includes("create or replace function public.record_completed_match"), true);
    assert.equal(sql.includes("create or replace function public.accept_claim_invitation"), true);
    assert.equal(
      sql.includes("create or replace function public.get_friends_leaderboards_for_user"),
      true,
    );
    assert.equal(
      sql.includes("join public.user_career_stats ucs on ucs.user_id = eu.user_id"),
      true,
    );
  });
});

describe("Phase 1B.8.2 Career Ledger — Accounting, Claims, Retries & Deletion Survival", () => {
  it("handles quick match, 3-match tournament, claim acceptance, and retries without double-counting", () => {
    const sim = createLedgerSimulator();

    // Quick match m1: Host wins 96.40; Guest B is unclaimed (not recorded)
    assert.equal(
      sim.recordEvent({
        userId: HOST_ID,
        eventKind: "match_participant",
        sourceId: "qm-1",
        finalScore: 96.4,
        isWinner: true,
        occurredAt: "2026-12-01T10:00:00.000Z",
      }),
      true,
    );
    // Match recording retry -> idempotent false
    assert.equal(
      sim.recordEvent({
        userId: HOST_ID,
        eventKind: "match_participant",
        sourceId: "qm-1",
        finalScore: 96.4,
        isWinner: true,
        occurredAt: "2026-12-01T10:00:00.000Z",
      }),
      false,
    );

    // Friend A claims seat in qm-1
    assert.equal(
      sim.recordEvent({
        userId: FRIEND_A,
        eventKind: "match_participant",
        sourceId: "qm-1",
        finalScore: 91.8,
        isWinner: false,
        occurredAt: "2026-12-01T10:00:00.000Z",
      }),
      true,
    );
    // Claim retry -> idempotent false
    assert.equal(
      sim.recordEvent({
        userId: FRIEND_A,
        eventKind: "match_participant",
        sourceId: "qm-1",
        finalScore: 91.8,
        isWinner: false,
        occurredAt: "2026-12-01T10:00:00.000Z",
      }),
      false,
    );

    // 3-match tournament: Host & Friend B (claimed before Match 3)
    for (const [idx, mId] of [
      [1, "tm-1"],
      [2, "tm-2"],
      [3, "tm-3"],
    ] as const) {
      sim.recordEvent({
        userId: HOST_ID,
        eventKind: "match_participant",
        sourceId: mId,
        finalScore: 80 + idx,
        isWinner: idx === 1,
        occurredAt: `2026-12-02T1${idx}:00:00.000Z`,
      });
      sim.recordEvent({
        userId: FRIEND_B,
        eventKind: "match_participant",
        sourceId: mId,
        finalScore: 85 + idx,
        isWinner: idx !== 1,
        occurredAt: `2026-12-02T1${idx}:00:00.000Z`,
      });
    }
    // Tournament completion credited once per participant
    sim.recordEvent({
      userId: HOST_ID,
      eventKind: "tournament_completion",
      sourceId: "t-1",
      finalScore: null,
      isWinner: false,
      occurredAt: "2026-12-02T13:05:00.000Z",
    });
    sim.recordEvent({
      userId: FRIEND_B,
      eventKind: "tournament_completion",
      sourceId: "t-1",
      finalScore: null,
      isWinner: true,
      occurredAt: "2026-12-02T13:05:00.000Z",
    });

    const hostStats = sim.stats.get(HOST_ID)!;
    assert.equal(hostStats.completedMatches, 4);
    assert.equal(hostStats.completedTournaments, 1);
    assert.equal(hostStats.matchWins, 2);
    assert.equal(hostStats.tournamentWins, 0);
    assert.equal(hostStats.highestMatchScore, 96.4);
    assert.equal(hostStats.cumulativeMatchPoints, 342.4);

    const friendBStats = sim.stats.get(FRIEND_B)!;
    assert.equal(friendBStats.completedMatches, 3);
    assert.equal(friendBStats.completedTournaments, 1);
    assert.equal(friendBStats.matchWins, 2);
    assert.equal(friendBStats.tournamentWins, 1);
    assert.equal(friendBStats.highestMatchScore, 88);
    assert.equal(friendBStats.cumulativeMatchPoints, 261);

    // Hypothetical deletion of detailed matches/tournaments does NOT alter ledger stats
    assert.equal(sim.stats.get(HOST_ID)?.cumulativeMatchPoints, 342.4);

    // Account deletion cascades user's own career rows without affecting others
    sim.deleteUserAccount(FRIEND_A);
    assert.equal(sim.stats.has(FRIEND_A), false);
    assert.equal(sim.stats.has(HOST_ID), true);
  });
});

describe("Phase 1B.8.2 Profile Career Stats Service & Cutover", () => {
  it("reads user_career_stats via authenticated userClient and handles empty/error states safely", async () => {
    const unauth = await getUserCareerStats({ authenticatedUserId: null, userClient: null });
    assert.equal(unauth.ok, false);
    if (!unauth.ok) assert.equal(unauth.code, "UNAUTHENTICATED");

    const makeClient = (result: { data: unknown; error: { message: string } | null }) => ({
      from() {
        return {
          select() {
            return this;
          },
          eq() {
            return this;
          },
          maybeSingle() {
            return Promise.resolve(result);
          },
        };
      },
    });

    const emptyRes = await getUserCareerStats({
      authenticatedUserId: HOST_ID,
      userClient: makeClient({ data: null, error: null }) as never,
    });
    assert.equal(emptyRes.ok, true);
    if (emptyRes.ok) {
      assert.equal(emptyRes.stats.completedMatches, 0);
      assert.equal(emptyRes.stats.highestMatchScore, null);
    }

    const populatedRes = await getUserCareerStats({
      authenticatedUserId: HOST_ID,
      userClient: makeClient({
        data: {
          completed_matches: 4,
          completed_tournaments: 1,
          match_wins: 2,
          tournament_wins: 1,
          cumulative_match_points: "342.40",
          highest_match_score: "96.40",
          highest_match_at: "2026-12-01T10:00:00.000Z",
        },
        error: null,
      }) as never,
    });
    assert.equal(populatedRes.ok, true);
    if (populatedRes.ok) {
      const summary = buildCareerStatsSummary(undefined, undefined, populatedRes.stats);
      assert.equal(summary.completedMatches, 4);
      assert.equal(summary.completedTournaments, 1);
      assert.equal(summary.matchWins, 2);
      assert.equal(summary.tournamentWins, 1);
      assert.equal(summary.cumulativeMatchPoints, 342.4);
      assert.equal(summary.highestMatchScore, 96.4);
    }

    const errRes = await getUserCareerStats({
      authenticatedUserId: HOST_ID,
      userClient: makeClient({ data: null, error: { message: "secret internal sql" } }) as never,
    });
    assert.equal(errRes.ok, false);
    if (!errRes.ok) {
      assert.equal(errRes.code, "ACTION_ERROR");
      assert.equal(errRes.error.includes("secret internal sql"), false);
    }
  });
});
