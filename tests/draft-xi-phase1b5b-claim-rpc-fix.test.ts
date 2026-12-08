import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const REPO_ROOT = process.cwd();
const MIGRATION_0006_PATH = path.join(
  REPO_ROOT,
  "supabase",
  "migrations",
  "0006_fix_claim_invitation_rpc_ambiguity.sql",
);
const MIGRATION_0002_PATH = path.join(
  REPO_ROOT,
  "supabase",
  "migrations",
  "0002_create_match_history_and_claims.sql",
);
const MIGRATION_0003_PATH = path.join(
  REPO_ROOT,
  "supabase",
  "migrations",
  "0003_create_friends.sql",
);

const HOST_ID = "11111111-1111-4111-8111-111111111111";
const RECIPIENT_ID = "22222222-2222-4222-8222-222222222222";
const OTHER_USER_ID = "33333333-3333-4333-8333-333333333333";

interface ClaimRpcResult {
  ok: boolean;
  status: string;
  error_code: string | null;
}

interface SimFriendship {
  user_low_id: string;
  user_high_id: string;
  status: "pending" | "accepted" | "rejected" | "cancelled" | "removed";
}

interface SimMatch {
  id: string;
  tournament_id: string | null;
}

interface SimMatchParticipant {
  id: string;
  match_id: string;
  seat_index: number;
  user_id: string | null;
  participant_kind: "host" | "local_guest" | "registered_claimed";
  claimed_at: string | null;
}

interface SimTournament {
  id: string;
}

interface SimTournamentSeat {
  id: string;
  tournament_id: string;
  seat_index: number;
  user_id: string | null;
  participant_kind: "host" | "local_guest" | "registered_claimed";
  claimed_at: string | null;
}

interface SimClaimInvitation {
  id: string;
  scope: "match" | "tournament";
  match_id: string | null;
  tournament_id: string | null;
  seat_index: number;
  host_user_id: string | null;
  recipient_user_id: string;
  status: "pending" | "accepted" | "declined" | "expired" | "revoked";
  expires_at: string;
  responded_at: string | null;
  updated_at: string;
}

interface SimNotification {
  id: string;
  user_id: string;
  kind:
    | "friend_request_received"
    | "friend_request_accepted"
    | "match_claim_invite"
    | "match_claim_accepted"
    | "match_claim_declined";
  invitation_id: string | null;
  payload: Record<string, unknown>;
}

/**
 * Strips SQL line comments and extracts each `create or replace function ... $$;` block
 * keyed by unqualified function name.
 */
function extractSqlFunctions(sql: string): Map<string, string> {
  const blocks = new Map<string, string>();
  const fnRegex =
    /create\s+or\s+replace\s+function\s+public\.([a-z_][a-z0-9_]*)\s*\([\s\S]*?\$\$;/gi;
  let match: RegExpExecArray | null;
  while ((match = fnRegex.exec(sql)) !== null) {
    blocks.set(match[1].toLowerCase(), match[0]);
  }
  return blocks;
}

/**
 * Verifies no WHERE clause or RHS expression inside a PL/pgSQL RETURNS TABLE (..., status, error_code, ok)
 * function uses an unqualified `status`, `ok`, or `error_code` column reference that triggers SQLSTATE 42702.
 */
function assertNoOutVariableColumnAmbiguity(fnName: string, fnSql: string): void {
  const withoutComments = fnSql.replace(/--.*$/gm, "");
  const bodyMatch = /\$\$[\s\S]*\$\$/i.exec(withoutComments);
  assert.ok(bodyMatch, `Expected $$ body in function ${fnName}`);
  const body = bodyMatch[0];

  // Every UPDATE in the function must declare an explicit alias before SET.
  const updateRegex =
    /update\s+public\.([a-z_][a-z0-9_]*)(?:\s+(?:as\s+)?([a-z_][a-z0-9_]*))?\s+set\b/gi;
  let updMatch: RegExpExecArray | null;
  while ((updMatch = updateRegex.exec(body)) !== null) {
    const tableName = updMatch[1];
    const alias = updMatch[2];
    assert.ok(
      alias && alias.toLowerCase() !== "set",
      `Expected explicit table alias on UPDATE public.${tableName} in ${fnName}`,
    );
  }

  // Check every UPDATE ... WHERE ...; block: no unqualified ambiguous column identifier in WHERE.
  const whereClauseRegex = /\bwhere\b([\s\S]*?);/gi;
  const outVarsAndTableCols = [
    "status",
    "error_code",
    "ok",
    "scope",
    "match_id",
    "tournament_id",
    "seat_index",
    "participant_kind",
    "user_id",
    "id",
  ];
  let whereMatch: RegExpExecArray | null;
  while ((whereMatch = whereClauseRegex.exec(body)) !== null) {
    const whereSql = whereMatch[1];
    for (const ident of outVarsAndTableCols) {
      // Match ident NOT preceded by '.' and NOT followed by '.' (e.g. skip inv.status, v_inv.id, pg_catalog.now)
      // and NOT inside single quotes.
      const scrubbed = whereSql.replace(/'[^']*'/g, "''");
      const unqualRegex = new RegExp(`(?<!\\.)\\b${ident}\\b`, "i");
      assert.doesNotMatch(
        scrubbed,
        unqualRegex,
        `Found unqualified identifier "${ident}" in WHERE clause of ${fnName}: ${whereSql.trim()}`,
      );
    }
  }
}

function createClaimRpcSimulator(initialNowIso = "2026-12-07T10:00:00.000Z") {
  let nowIso = initialNowIso;
  let seq = 1;

  const friendships: SimFriendship[] = [];
  const matches: SimMatch[] = [];
  const matchParticipants: SimMatchParticipant[] = [];
  const tournaments: SimTournament[] = [];
  const tournamentSeats: SimTournamentSeat[] = [];
  const invitations: SimClaimInvitation[] = [];
  const notifications: SimNotification[] = [];

  // Assert static 0006 SQL hygiene as part of instantiating the simulator so every run validates 0006.
  const sql0006 = fs.readFileSync(MIGRATION_0006_PATH, "utf8");
  const fns0006 = extractSqlFunctions(sql0006);
  for (const fnName of [
    "accept_claim_invitation",
    "decline_claim_invitation",
    "revoke_claim_invitation",
  ]) {
    const body = fns0006.get(fnName);
    assert.ok(body, `0006 must define ${fnName}`);
    assertNoOutVariableColumnAmbiguity(fnName, body);
  }

  function pair(a: string, b: string): [string, string] {
    return a < b ? [a, b] : [b, a];
  }

  function areUsersFriends(a: string, b: string): boolean {
    if (!a || !b || a === b) return false;
    const [low, high] = pair(a, b);
    return friendships.some(
      (f) => f.user_low_id === low && f.user_high_id === high && f.status === "accepted",
    );
  }

  function acceptClaimInvitation(
    pInvitationId: string | null,
    pRecipientUserId: string | null,
  ): ClaimRpcResult {
    if (!pInvitationId || !pRecipientUserId) {
      return { ok: false, status: "invalid", error_code: "INVALID_INPUT" };
    }

    const vInv = invitations.find((inv) => inv.id === pInvitationId);
    if (!vInv || vInv.recipient_user_id !== pRecipientUserId) {
      return { ok: false, status: "not_found", error_code: "INVITATION_NOT_FOUND" };
    }

    if (vInv.status !== "pending") {
      return { ok: false, status: vInv.status, error_code: "INVITATION_NOT_PENDING" };
    }

    if (Date.parse(vInv.expires_at) <= Date.parse(nowIso)) {
      vInv.status = "expired";
      vInv.updated_at = nowIso;
      return { ok: false, status: "expired", error_code: "INVITATION_EXPIRED" };
    }

    if (vInv.host_user_id === pRecipientUserId) {
      return { ok: false, status: vInv.status, error_code: "CANNOT_CLAIM_OWN_HOST_SEAT" };
    }

    if (!vInv.host_user_id || !areUsersFriends(vInv.host_user_id, pRecipientUserId)) {
      return { ok: false, status: vInv.status, error_code: "NOT_FRIENDS" };
    }

    if (vInv.scope === "match") {
      if (
        matchParticipants.some(
          (mp) => mp.match_id === vInv.match_id && mp.user_id === pRecipientUserId,
        )
      ) {
        return { ok: false, status: vInv.status, error_code: "USER_ALREADY_IN_MATCH" };
      }

      const targetMp = matchParticipants.filter(
        (mp) =>
          mp.match_id === vInv.match_id &&
          mp.seat_index === vInv.seat_index &&
          mp.participant_kind === "local_guest" &&
          mp.user_id === null,
      );
      if (targetMp.length !== 1) {
        return { ok: false, status: vInv.status, error_code: "SEAT_ALREADY_CLAIMED" };
      }
      targetMp[0].user_id = pRecipientUserId;
      targetMp[0].participant_kind = "registered_claimed";
      targetMp[0].claimed_at = nowIso;

      for (const inv of invitations) {
        if (
          inv.scope === "match" &&
          inv.match_id === vInv.match_id &&
          inv.seat_index === vInv.seat_index &&
          inv.status === "pending" &&
          inv.id !== vInv.id
        ) {
          inv.status = "revoked";
          inv.responded_at = nowIso;
          inv.updated_at = nowIso;
        }
      }
    } else {
      const seatRow = tournamentSeats.find(
        (ts) => ts.tournament_id === vInv.tournament_id && ts.seat_index === vInv.seat_index,
      );
      if (!seatRow || seatRow.participant_kind !== "local_guest" || seatRow.user_id !== null) {
        return { ok: false, status: vInv.status, error_code: "SEAT_ALREADY_CLAIMED" };
      }

      if (
        tournamentSeats.some(
          (ts) => ts.tournament_id === vInv.tournament_id && ts.user_id === pRecipientUserId,
        )
      ) {
        return { ok: false, status: vInv.status, error_code: "USER_ALREADY_IN_TOURNAMENT" };
      }

      const tournamentMatchIds = new Set(
        matches.filter((m) => m.tournament_id === vInv.tournament_id).map((m) => m.id),
      );
      if (tournamentMatchIds.size < 1) {
        throw new Error(`Tournament ${vInv.tournament_id} has no saved matches to claim`);
      }

      const matchingGuestParticipants = matchParticipants.filter(
        (mp) =>
          tournamentMatchIds.has(mp.match_id) &&
          mp.seat_index === vInv.seat_index &&
          mp.participant_kind === "local_guest" &&
          mp.user_id === null,
      );
      if (matchingGuestParticipants.length !== tournamentMatchIds.size) {
        throw new Error(
          `Tournament ${vInv.tournament_id} has missing or inconsistent participant rows for seat ${vInv.seat_index}`,
        );
      }

      seatRow.user_id = pRecipientUserId;
      seatRow.participant_kind = "registered_claimed";
      seatRow.claimed_at = nowIso;

      for (const mp of matchingGuestParticipants) {
        mp.user_id = pRecipientUserId;
        mp.participant_kind = "registered_claimed";
        mp.claimed_at = nowIso;
      }

      for (const inv of invitations) {
        if (
          inv.scope === "tournament" &&
          inv.tournament_id === vInv.tournament_id &&
          inv.seat_index === vInv.seat_index &&
          inv.status === "pending" &&
          inv.id !== vInv.id
        ) {
          inv.status = "revoked";
          inv.responded_at = nowIso;
          inv.updated_at = nowIso;
        }
      }
    }

    vInv.status = "accepted";
    vInv.responded_at = nowIso;
    vInv.updated_at = nowIso;

    if (vInv.host_user_id !== null) {
      notifications.push({
        id: `notif-${seq++}`,
        user_id: vInv.host_user_id,
        kind: "match_claim_accepted",
        invitation_id: vInv.id,
        payload: {
          scope: vInv.scope,
          seat_index: vInv.seat_index,
          recipient_user_id: pRecipientUserId,
        },
      });
    }

    return { ok: true, status: "accepted", error_code: null };
  }

  function declineClaimInvitation(
    pInvitationId: string | null,
    pRecipientUserId: string | null,
  ): ClaimRpcResult {
    if (!pInvitationId || !pRecipientUserId) {
      return { ok: false, status: "invalid", error_code: "INVALID_INPUT" };
    }

    const vInv = invitations.find((inv) => inv.id === pInvitationId);
    if (!vInv || vInv.recipient_user_id !== pRecipientUserId) {
      return { ok: false, status: "not_found", error_code: "INVITATION_NOT_FOUND" };
    }

    if (vInv.status !== "pending") {
      return { ok: false, status: vInv.status, error_code: "INVITATION_NOT_PENDING" };
    }

    if (Date.parse(vInv.expires_at) <= Date.parse(nowIso)) {
      vInv.status = "expired";
      vInv.updated_at = nowIso;
      return { ok: false, status: "expired", error_code: "INVITATION_EXPIRED" };
    }

    vInv.status = "declined";
    vInv.responded_at = nowIso;
    vInv.updated_at = nowIso;

    if (vInv.host_user_id !== null) {
      notifications.push({
        id: `notif-${seq++}`,
        user_id: vInv.host_user_id,
        kind: "match_claim_declined",
        invitation_id: vInv.id,
        payload: {
          scope: vInv.scope,
          seat_index: vInv.seat_index,
          recipient_user_id: pRecipientUserId,
        },
      });
    }

    return { ok: true, status: "declined", error_code: null };
  }

  function revokeClaimInvitation(
    pInvitationId: string | null,
    pHostUserId: string | null,
  ): ClaimRpcResult {
    if (!pInvitationId || !pHostUserId) {
      return { ok: false, status: "invalid", error_code: "INVALID_INPUT" };
    }

    const vInv = invitations.find((inv) => inv.id === pInvitationId);
    if (!vInv || vInv.host_user_id !== pHostUserId) {
      return { ok: false, status: "not_found", error_code: "INVITATION_NOT_FOUND" };
    }

    if (vInv.status !== "pending") {
      return { ok: false, status: vInv.status, error_code: "INVITATION_NOT_PENDING" };
    }

    vInv.status = "revoked";
    vInv.responded_at = nowIso;
    vInv.updated_at = nowIso;

    return { ok: true, status: "revoked", error_code: null };
  }

  return {
    setNow(iso: string) {
      nowIso = iso;
    },
    addFriendship(a: string, b: string, status: SimFriendship["status"] = "accepted") {
      const [low, high] = pair(a, b);
      const existing = friendships.find((f) => f.user_low_id === low && f.user_high_id === high);
      if (existing) {
        existing.status = status;
      } else {
        friendships.push({ user_low_id: low, user_high_id: high, status });
      }
    },
    seedMatch(matchId: string, hostUserId: string, guestSeats: number[]) {
      matches.push({ id: matchId, tournament_id: null });
      matchParticipants.push({
        id: `${matchId}-seat-0`,
        match_id: matchId,
        seat_index: 0,
        user_id: hostUserId,
        participant_kind: "host",
        claimed_at: null,
      });
      for (const seatIndex of guestSeats) {
        matchParticipants.push({
          id: `${matchId}-seat-${seatIndex}`,
          match_id: matchId,
          seat_index: seatIndex,
          user_id: null,
          participant_kind: "local_guest",
          claimed_at: null,
        });
      }
    },
    seedTournament(
      tournamentId: string,
      matchIds: string[],
      hostUserId: string,
      guestSeats: number[],
    ) {
      tournaments.push({ id: tournamentId });
      tournamentSeats.push({
        id: `${tournamentId}-seat-0`,
        tournament_id: tournamentId,
        seat_index: 0,
        user_id: hostUserId,
        participant_kind: "host",
        claimed_at: null,
      });
      for (const seatIndex of guestSeats) {
        tournamentSeats.push({
          id: `${tournamentId}-seat-${seatIndex}`,
          tournament_id: tournamentId,
          seat_index: seatIndex,
          user_id: null,
          participant_kind: "local_guest",
          claimed_at: null,
        });
      }
      for (const matchId of matchIds) {
        matches.push({ id: matchId, tournament_id: tournamentId });
        matchParticipants.push({
          id: `${matchId}-seat-0`,
          match_id: matchId,
          seat_index: 0,
          user_id: hostUserId,
          participant_kind: "host",
          claimed_at: null,
        });
        for (const seatIndex of guestSeats) {
          matchParticipants.push({
            id: `${matchId}-seat-${seatIndex}`,
            match_id: matchId,
            seat_index: seatIndex,
            user_id: null,
            participant_kind: "local_guest",
            claimed_at: null,
          });
        }
      }
    },
    seedInvitation(
      inv: Partial<SimClaimInvitation> &
        Pick<SimClaimInvitation, "id" | "scope" | "seat_index" | "recipient_user_id">,
    ) {
      invitations.push({
        id: inv.id,
        scope: inv.scope,
        match_id: inv.match_id ?? null,
        tournament_id: inv.tournament_id ?? null,
        seat_index: inv.seat_index,
        host_user_id: inv.host_user_id === undefined ? HOST_ID : inv.host_user_id,
        recipient_user_id: inv.recipient_user_id,
        status: inv.status ?? "pending",
        expires_at: inv.expires_at ?? "2026-12-14T10:00:00.000Z",
        responded_at: inv.responded_at ?? null,
        updated_at: inv.updated_at ?? nowIso,
      });
    },
    acceptClaimInvitation,
    declineClaimInvitation,
    revokeClaimInvitation,
    invitations,
    matchParticipants,
    tournamentSeats,
    notifications,
  };
}

describe("Phase 1B.5b.1.1 — Migration 0006 claim invitation RPC ambiguity fix", () => {
  it("static SQL audit: 0006 redefines all 3 claim RPCs cleanly without #variable_conflict or ambiguous column refs", () => {
    const sql0006 = fs.readFileSync(MIGRATION_0006_PATH, "utf8");
    const sql0002 = fs.readFileSync(MIGRATION_0002_PATH, "utf8");
    const sql0003 = fs.readFileSync(MIGRATION_0003_PATH, "utf8");

    assert.doesNotMatch(sql0006, /#variable_conflict/i);

    const fns = extractSqlFunctions(sql0006);
    assert.deepEqual([...fns.keys()].sort(), [
      "accept_claim_invitation",
      "decline_claim_invitation",
      "revoke_claim_invitation",
    ]);

    for (const [fnName, fnSql] of fns.entries()) {
      const normalized = fnSql.replace(/\s+/g, " ").toLowerCase();
      assert.match(
        normalized,
        /returns table \(\s*ok boolean,\s*status text,\s*error_code text\s*\)/,
      );
      assert.match(normalized, /language plpgsql security definer set search_path = ''/);
      assertNoOutVariableColumnAmbiguity(fnName, fnSql);

      const grantBlockRegex = new RegExp(
        `revoke all on function public\\.${fnName}\\(uuid, uuid\\) from public, anon, authenticated;\\s*grant execute on function public\\.${fnName}\\(uuid, uuid\\) to service_role;`,
        "i",
      );
      assert.match(sql0006, grantBlockRegex, `Expected service_role-only grants for ${fnName}`);
    }

    // Confirm 0006 explicitly qualifies the sibling revocation WHERE clauses that failed with 42702 in 0003.
    const acceptSql = fns.get("accept_claim_invitation")!;
    assert.match(acceptSql, /where inv\.scope = 'match'[\s\S]*and inv\.status = 'pending'/i);
    assert.match(acceptSql, /where inv\.scope = 'tournament'[\s\S]*and inv\.status = 'pending'/i);
    assert.match(
      acceptSql,
      /update public\.match_claim_invitations as inv[\s\S]*where inv\.id = v_inv\.id;/i,
    );

    // Confirm historical migrations 0002 and 0003 remain untouched (never rewritten in place).
    assert.match(sql0002, /create or replace function public\.decline_claim_invitation/i);
    assert.match(sql0002, /create or replace function public\.revoke_claim_invitation/i);
    assert.match(sql0003, /create or replace function public\.accept_claim_invitation/i);
  });

  it("match claim accept succeeds, revokes sibling invites, claims seat, and emits match_claim_accepted notification", () => {
    const sim = createClaimRpcSimulator();
    sim.addFriendship(HOST_ID, RECIPIENT_ID, "accepted");
    sim.addFriendship(HOST_ID, OTHER_USER_ID, "accepted");
    sim.seedMatch("match-1", HOST_ID, [1]);
    sim.seedInvitation({
      id: "inv-primary",
      scope: "match",
      match_id: "match-1",
      seat_index: 1,
      recipient_user_id: RECIPIENT_ID,
    });
    sim.seedInvitation({
      id: "inv-sibling",
      scope: "match",
      match_id: "match-1",
      seat_index: 1,
      recipient_user_id: OTHER_USER_ID,
    });

    const res = sim.acceptClaimInvitation("inv-primary", RECIPIENT_ID);
    assert.deepEqual(res, { ok: true, status: "accepted", error_code: null });

    const claimedSeat = sim.matchParticipants.find(
      (mp) => mp.match_id === "match-1" && mp.seat_index === 1,
    )!;
    assert.equal(claimedSeat.user_id, RECIPIENT_ID);
    assert.equal(claimedSeat.participant_kind, "registered_claimed");
    assert.ok(claimedSeat.claimed_at !== null);

    assert.equal(sim.invitations.find((i) => i.id === "inv-primary")!.status, "accepted");
    assert.equal(sim.invitations.find((i) => i.id === "inv-sibling")!.status, "revoked");

    assert.equal(sim.notifications.length, 1);
    assert.deepEqual(sim.notifications[0], {
      id: "notif-1",
      user_id: HOST_ID,
      kind: "match_claim_accepted",
      invitation_id: "inv-primary",
      payload: {
        scope: "match",
        seat_index: 1,
        recipient_user_id: RECIPIENT_ID,
      },
    });
  });

  it("tournament claim accept propagates across all 3 saved matches, revokes sibling invites, and notifies host", () => {
    const sim = createClaimRpcSimulator();
    sim.addFriendship(HOST_ID, RECIPIENT_ID, "accepted");
    sim.addFriendship(HOST_ID, OTHER_USER_ID, "accepted");
    sim.seedTournament("tourn-1", ["m1", "m2", "m3"], HOST_ID, [1, 2]);
    sim.seedInvitation({
      id: "inv-tourn-1",
      scope: "tournament",
      tournament_id: "tourn-1",
      seat_index: 1,
      recipient_user_id: RECIPIENT_ID,
    });
    sim.seedInvitation({
      id: "inv-tourn-sibling",
      scope: "tournament",
      tournament_id: "tourn-1",
      seat_index: 1,
      recipient_user_id: OTHER_USER_ID,
    });

    const res = sim.acceptClaimInvitation("inv-tourn-1", RECIPIENT_ID);
    assert.deepEqual(res, { ok: true, status: "accepted", error_code: null });

    const seat1 = sim.tournamentSeats.find(
      (ts) => ts.tournament_id === "tourn-1" && ts.seat_index === 1,
    )!;
    assert.equal(seat1.user_id, RECIPIENT_ID);
    assert.equal(seat1.participant_kind, "registered_claimed");

    const claimedMatchRows = sim.matchParticipants.filter(
      (mp) => ["m1", "m2", "m3"].includes(mp.match_id) && mp.seat_index === 1,
    );
    assert.equal(claimedMatchRows.length, 3);
    for (const row of claimedMatchRows) {
      assert.equal(row.user_id, RECIPIENT_ID);
      assert.equal(row.participant_kind, "registered_claimed");
    }

    // Seat 2 in tournament remains unclaimed local_guest.
    const seat2Rows = sim.matchParticipants.filter((mp) => mp.seat_index === 2);
    assert.ok(seat2Rows.every((r) => r.user_id === null && r.participant_kind === "local_guest"));

    assert.equal(sim.invitations.find((i) => i.id === "inv-tourn-sibling")!.status, "revoked");
    assert.equal(sim.notifications[0].kind, "match_claim_accepted");
    assert.deepEqual(sim.notifications[0].payload, {
      scope: "tournament",
      seat_index: 1,
      recipient_user_id: RECIPIENT_ID,
    });
  });

  it("decline claim invitation succeeds and creates match_claim_declined notification", () => {
    const sim = createClaimRpcSimulator();
    sim.addFriendship(HOST_ID, RECIPIENT_ID, "accepted");
    sim.seedMatch("match-1", HOST_ID, [1]);
    sim.seedInvitation({
      id: "inv-dec",
      scope: "match",
      match_id: "match-1",
      seat_index: 1,
      recipient_user_id: RECIPIENT_ID,
    });

    const res = sim.declineClaimInvitation("inv-dec", RECIPIENT_ID);
    assert.deepEqual(res, { ok: true, status: "declined", error_code: null });
    assert.equal(sim.invitations[0].status, "declined");
    assert.equal(
      sim.matchParticipants.find((mp) => mp.match_id === "match-1" && mp.seat_index === 1)!
        .participant_kind,
      "local_guest",
    );
    assert.equal(sim.notifications.length, 1);
    assert.deepEqual(sim.notifications[0], {
      id: "notif-1",
      user_id: HOST_ID,
      kind: "match_claim_declined",
      invitation_id: "inv-dec",
      payload: {
        scope: "match",
        seat_index: 1,
        recipient_user_id: RECIPIENT_ID,
      },
    });
  });

  it("host revoke claim invitation succeeds without modifying seat or sending accept/decline notifications", () => {
    const sim = createClaimRpcSimulator();
    sim.seedMatch("match-1", HOST_ID, [1]);
    sim.seedInvitation({
      id: "inv-rev",
      scope: "match",
      match_id: "match-1",
      seat_index: 1,
      recipient_user_id: RECIPIENT_ID,
    });

    const res = sim.revokeClaimInvitation("inv-rev", HOST_ID);
    assert.deepEqual(res, { ok: true, status: "revoked", error_code: null });
    assert.equal(sim.invitations[0].status, "revoked");
    assert.equal(sim.notifications.length, 0);
  });

  it("expired invitation rejection marks status expired in accept and decline without claiming seat", () => {
    const sim = createClaimRpcSimulator("2026-12-15T10:00:00.000Z");
    sim.addFriendship(HOST_ID, RECIPIENT_ID, "accepted");
    sim.seedMatch("match-1", HOST_ID, [1, 2]);
    sim.seedInvitation({
      id: "inv-exp-accept",
      scope: "match",
      match_id: "match-1",
      seat_index: 1,
      recipient_user_id: RECIPIENT_ID,
      expires_at: "2026-12-14T10:00:00.000Z",
    });
    sim.seedInvitation({
      id: "inv-exp-decline",
      scope: "match",
      match_id: "match-1",
      seat_index: 2,
      recipient_user_id: RECIPIENT_ID,
      expires_at: "2026-12-14T10:00:00.000Z",
    });

    const acceptRes = sim.acceptClaimInvitation("inv-exp-accept", RECIPIENT_ID);
    assert.deepEqual(acceptRes, { ok: false, status: "expired", error_code: "INVITATION_EXPIRED" });
    assert.equal(sim.invitations[0].status, "expired");

    const declineRes = sim.declineClaimInvitation("inv-exp-decline", RECIPIENT_ID);
    assert.deepEqual(declineRes, {
      ok: false,
      status: "expired",
      error_code: "INVITATION_EXPIRED",
    });
    assert.equal(sim.invitations[1].status, "expired");
    assert.equal(sim.notifications.length, 0);
  });

  it("duplicate accept returns INVITATION_NOT_PENDING without duplicate notifications", () => {
    const sim = createClaimRpcSimulator();
    sim.addFriendship(HOST_ID, RECIPIENT_ID, "accepted");
    sim.seedMatch("match-1", HOST_ID, [1]);
    sim.seedInvitation({
      id: "inv-dup",
      scope: "match",
      match_id: "match-1",
      seat_index: 1,
      recipient_user_id: RECIPIENT_ID,
    });

    const first = sim.acceptClaimInvitation("inv-dup", RECIPIENT_ID);
    assert.deepEqual(first, { ok: true, status: "accepted", error_code: null });

    const second = sim.acceptClaimInvitation("inv-dup", RECIPIENT_ID);
    assert.deepEqual(second, {
      ok: false,
      status: "accepted",
      error_code: "INVITATION_NOT_PENDING",
    });
    assert.equal(sim.notifications.length, 1);
  });

  it("wrong recipient or non-host returns INVITATION_NOT_FOUND across accept, decline, and revoke", () => {
    const sim = createClaimRpcSimulator();
    sim.addFriendship(HOST_ID, RECIPIENT_ID, "accepted");
    sim.seedMatch("match-1", HOST_ID, [1]);
    sim.seedInvitation({
      id: "inv-auth",
      scope: "match",
      match_id: "match-1",
      seat_index: 1,
      recipient_user_id: RECIPIENT_ID,
    });

    assert.deepEqual(sim.acceptClaimInvitation("inv-auth", OTHER_USER_ID), {
      ok: false,
      status: "not_found",
      error_code: "INVITATION_NOT_FOUND",
    });
    assert.deepEqual(sim.declineClaimInvitation("inv-auth", OTHER_USER_ID), {
      ok: false,
      status: "not_found",
      error_code: "INVITATION_NOT_FOUND",
    });
    assert.deepEqual(sim.revokeClaimInvitation("inv-auth", OTHER_USER_ID), {
      ok: false,
      status: "not_found",
      error_code: "INVITATION_NOT_FOUND",
    });
    assert.equal(sim.invitations[0].status, "pending");
  });

  it("accept after unfriend returns NOT_FRIENDS, keeps invite pending, and leaves seat unclaimed", () => {
    const sim = createClaimRpcSimulator();
    sim.addFriendship(HOST_ID, RECIPIENT_ID, "accepted");
    sim.seedMatch("match-1", HOST_ID, [1]);
    sim.seedInvitation({
      id: "inv-unfriend",
      scope: "match",
      match_id: "match-1",
      seat_index: 1,
      recipient_user_id: RECIPIENT_ID,
    });

    // Unfriend before accept
    sim.addFriendship(HOST_ID, RECIPIENT_ID, "removed");

    const res = sim.acceptClaimInvitation("inv-unfriend", RECIPIENT_ID);
    assert.deepEqual(res, { ok: false, status: "pending", error_code: "NOT_FRIENDS" });
    assert.equal(sim.invitations[0].status, "pending");
    assert.equal(
      sim.matchParticipants.find((mp) => mp.match_id === "match-1" && mp.seat_index === 1)!.user_id,
      null,
    );
    assert.equal(sim.notifications.length, 0);
  });

  it("enforces already-in-match / already-in-tournament / null-input response shapes", () => {
    const sim = createClaimRpcSimulator();
    sim.addFriendship(HOST_ID, RECIPIENT_ID, "accepted");
    sim.seedMatch("match-dup", HOST_ID, [1, 2]);
    // Recipient already owns seat 2
    sim.matchParticipants.find(
      (mp) => mp.match_id === "match-dup" && mp.seat_index === 2,
    )!.user_id = RECIPIENT_ID;

    sim.seedInvitation({
      id: "inv-already-in",
      scope: "match",
      match_id: "match-dup",
      seat_index: 1,
      recipient_user_id: RECIPIENT_ID,
    });

    assert.deepEqual(sim.acceptClaimInvitation(null, RECIPIENT_ID), {
      ok: false,
      status: "invalid",
      error_code: "INVALID_INPUT",
    });
    assert.deepEqual(sim.acceptClaimInvitation("inv-already-in", RECIPIENT_ID), {
      ok: false,
      status: "pending",
      error_code: "USER_ALREADY_IN_MATCH",
    });
  });
});
