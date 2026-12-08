import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

import {
  acceptClaimInvitation,
  createClaimInvitation,
  declineClaimInvitation,
  getClaimInvitationPreview,
  listIncomingClaimInvitations,
  listOutgoingClaimInvitations,
  revokeClaimInvitation,
  type ClaimsReadDeps,
  type ClaimsRpcDeps,
} from "../src/lib/claims/service.ts";

const REPO_ROOT = process.cwd();
const HOST_ID = "11111111-1111-4111-8111-111111111111";
const RECIPIENT_ID = "22222222-2222-4222-8222-222222222222";
const OTHER_ID = "33333333-3333-4333-8333-333333333333";
const MATCH_1 = "aaaaaaaa-aaaa-4aaa-8aaa-000000000001";
const TOURN_1 = "bbbbbbbb-bbbb-4bbb-8bbb-000000000001";
const TMATCH_1 = "cccccccc-cccc-4ccc-8ccc-000000000001";
const TMATCH_2 = "cccccccc-cccc-4ccc-8ccc-000000000002";
const TMATCH_3 = "cccccccc-cccc-4ccc-8ccc-000000000003";

interface SimProfile {
  id: string;
  username: string;
  display_name: string;
  avatar_url: string | null;
  email: string;
}

interface SimInvitation {
  id: string;
  scope: "match" | "tournament";
  match_id: string | null;
  tournament_id: string | null;
  seat_index: number;
  host_user_id: string;
  recipient_user_id: string;
  status: "pending" | "accepted" | "declined" | "expired" | "revoked";
  expires_at: string;
  responded_at: string | null;
  resend_count: number;
  created_at: string;
  updated_at: string;
}

interface SimMatch {
  id: string;
  host_user_id: string;
  tournament_id: string | null;
  tournament_match_index: number | null;
  mode: "match" | "tournament";
  scoring_version: string;
  participant_count: number;
  winner_seat_index: number;
  created_at: string;
}

interface SimParticipant {
  id: string;
  match_id: string;
  seat_index: number;
  user_id: string | null;
  participant_kind: "registered_host" | "registered_claimed" | "local_guest";
  display_name: string;
  crest_id: string;
  skill_score: number;
  final_score: number;
  rank: number;
  is_winner: boolean;
}

interface SimPick {
  id: string;
  match_id: string;
  match_participant_id: string;
  pick_order: number;
  role_id: string;
  role_label: string;
  player_id: number;
  player_snapshot: { name: string; country: string };
  suitability: number;
  contribution: number;
}

function createClaimsMockHarness(
  options: { failRateLimitRpc?: boolean; failRpcError?: string; failTableQuery?: string } = {},
) {
  let invSeq = 1;
  let rateAttempts = 0;

  const profiles = new Map<string, SimProfile>([
    [
      HOST_ID,
      {
        id: HOST_ID,
        username: "wp_test_alpha",
        display_name: "Willow Test Alpha",
        avatar_url: "https://example.com/alpha.png",
        email: "alpha-private@example.test",
      },
    ],
    [
      RECIPIENT_ID,
      {
        id: RECIPIENT_ID,
        username: "wp_test_beta",
        display_name: "Willow Test Beta",
        avatar_url: null,
        email: "beta-private@example.test",
      },
    ],
    [
      OTHER_ID,
      {
        id: OTHER_ID,
        username: "wp_other",
        display_name: "Other Player",
        avatar_url: null,
        email: "other-private@example.test",
      },
    ],
  ]);

  let areFriends = true;
  const matches: SimMatch[] = [
    {
      id: MATCH_1,
      host_user_id: HOST_ID,
      tournament_id: null,
      tournament_match_index: null,
      mode: "match",
      scoring_version: "draft_xi_v1",
      participant_count: 3,
      winner_seat_index: 0,
      created_at: "2026-12-07T08:00:00.000Z",
    },
    ...[TMATCH_1, TMATCH_2, TMATCH_3].map((id, idx) => ({
      id,
      host_user_id: HOST_ID,
      tournament_id: TOURN_1,
      tournament_match_index: idx + 1,
      mode: "tournament" as const,
      scoring_version: "draft_xi_v1",
      participant_count: 3,
      winner_seat_index: 0,
      created_at: "2026-12-07T08:10:00.000Z",
    })),
  ];

  const tournaments = [
    {
      id: TOURN_1,
      host_user_id: HOST_ID,
      status: "completed" as const,
      participant_count: 3,
      champion_seat_index: 0,
    },
  ];

  const tournamentSeats = [
    {
      tournament_id: TOURN_1,
      seat_index: 0,
      user_id: HOST_ID,
      participant_kind: "registered_host",
    },
    {
      tournament_id: TOURN_1,
      seat_index: 1,
      user_id: null as string | null,
      participant_kind: "local_guest",
    },
    {
      tournament_id: TOURN_1,
      seat_index: 2,
      user_id: null as string | null,
      participant_kind: "local_guest",
    },
  ];

  const participants: SimParticipant[] = [
    {
      id: "mp-m1-0",
      match_id: MATCH_1,
      seat_index: 0,
      user_id: HOST_ID,
      participant_kind: "registered_host",
      display_name: "Alpha Host",
      crest_id: "india",
      skill_score: 88,
      final_score: 91,
      rank: 1,
      is_winner: true,
    },
    {
      id: "mp-m1-1",
      match_id: MATCH_1,
      seat_index: 1,
      user_id: null,
      participant_kind: "local_guest",
      display_name: "Beta Invited Seat",
      crest_id: "australia",
      skill_score: 84,
      final_score: 84,
      rank: 2,
      is_winner: false,
    },
    {
      id: "mp-m1-2",
      match_id: MATCH_1,
      seat_index: 2,
      user_id: null,
      participant_kind: "local_guest",
      display_name: "Secret Third Seat",
      crest_id: "england",
      skill_score: 79,
      final_score: 79,
      rank: 3,
      is_winner: false,
    },
    ...[TMATCH_1, TMATCH_2, TMATCH_3].flatMap((mid, idx) => [
      {
        id: `mp-t-${idx}-0`,
        match_id: mid,
        seat_index: 0,
        user_id: HOST_ID,
        participant_kind: "registered_host" as const,
        display_name: "Alpha Host",
        crest_id: "india",
        skill_score: 90,
        final_score: 90,
        rank: 1,
        is_winner: true,
      },
      {
        id: `mp-t-${idx}-1`,
        match_id: mid,
        seat_index: 1,
        user_id: null,
        participant_kind: "local_guest" as const,
        display_name: "Beta Tournament Seat",
        crest_id: "australia",
        skill_score: 85,
        final_score: 85,
        rank: 2,
        is_winner: false,
      },
    ]),
  ];

  const picks: SimPick[] = [
    {
      id: "pk-host-secret",
      match_id: MATCH_1,
      match_participant_id: "mp-m1-0",
      pick_order: 1,
      role_id: "opener",
      role_label: "Opener",
      player_id: 99,
      player_snapshot: { name: "Host Secret Pick", country: "IND" },
      suitability: 95,
      contribution: 95,
    },
    {
      id: "pk-beta-1",
      match_id: MATCH_1,
      match_participant_id: "mp-m1-1",
      pick_order: 1,
      role_id: "opener",
      role_label: "Opener",
      player_id: 1,
      player_snapshot: { name: "Invited Player Pick", country: "AUS" },
      suitability: 90,
      contribution: 92,
    },
    ...[TMATCH_1, TMATCH_2, TMATCH_3].map((_, idx) => ({
      id: `pk-t-${idx}-1`,
      match_id: [TMATCH_1, TMATCH_2, TMATCH_3][idx]!,
      match_participant_id: `mp-t-${idx}-1`,
      pick_order: 1,
      role_id: "opener",
      role_label: "Opener",
      player_id: 10 + idx,
      player_snapshot: { name: `Tournament Pick ${idx + 1}`, country: "AUS" },
      suitability: 88,
      contribution: 88,
    })),
  ];

  const invitations: SimInvitation[] = [];
  const notifications: Array<{ user_id: string; kind: string; invitation_id: string }> = [];

  function canViewInvitation(actorId: string, inv: SimInvitation): boolean {
    return inv.host_user_id === actorId || inv.recipient_user_id === actorId;
  }

  function makeUserClient(actorId: string) {
    return {
      from(table: string) {
        const filters: Array<(row: Record<string, unknown>) => boolean> = [];
        let orderCol: string | null = null;
        let orderAsc = true;

        function getTableRows(): Array<Record<string, unknown>> {
          if (table === "match_claim_invitations") {
            return invitations.filter((inv) => canViewInvitation(actorId, inv)) as unknown as Array<
              Record<string, unknown>
            >;
          }
          if (table === "matches") {
            return matches.filter((m) => {
              if (m.host_user_id === actorId) return true;
              const matchPending = invitations.some(
                (i) =>
                  i.scope === "match" &&
                  i.match_id === m.id &&
                  i.recipient_user_id === actorId &&
                  i.status === "pending" &&
                  Date.parse(i.expires_at) > Date.now(),
              );
              const tournPending =
                m.tournament_id &&
                invitations.some(
                  (i) =>
                    i.scope === "tournament" &&
                    i.tournament_id === m.tournament_id &&
                    i.recipient_user_id === actorId &&
                    i.status === "pending" &&
                    Date.parse(i.expires_at) > Date.now(),
                );
              return Boolean(matchPending || tournPending);
            }) as unknown as Array<Record<string, unknown>>;
          }
          if (table === "tournaments") {
            return tournaments.filter((t) => {
              if (t.host_user_id === actorId) return true;
              return invitations.some(
                (i) =>
                  i.scope === "tournament" &&
                  i.tournament_id === t.id &&
                  i.recipient_user_id === actorId &&
                  i.status === "pending" &&
                  Date.parse(i.expires_at) > Date.now(),
              );
            }) as unknown as Array<Record<string, unknown>>;
          }
          if (table === "tournament_seats") {
            return tournamentSeats.filter((s) => {
              const t = tournaments.find((tr) => tr.id === s.tournament_id);
              if (t?.host_user_id === actorId) return true;
              return invitations.some(
                (i) =>
                  i.scope === "tournament" &&
                  i.tournament_id === s.tournament_id &&
                  i.seat_index === s.seat_index &&
                  i.recipient_user_id === actorId &&
                  i.status === "pending" &&
                  Date.parse(i.expires_at) > Date.now(),
              );
            }) as unknown as Array<Record<string, unknown>>;
          }
          if (table === "match_participants") {
            // RLS: host sees all; pending invitee sees ONLY invited seat_index
            return participants.filter((p) => {
              const m = matches.find((mr) => mr.id === p.match_id);
              if (m?.host_user_id === actorId) return true;
              if (p.user_id === actorId) return true;
              const matchPending = invitations.some(
                (i) =>
                  i.scope === "match" &&
                  i.match_id === p.match_id &&
                  i.seat_index === p.seat_index &&
                  i.recipient_user_id === actorId &&
                  i.status === "pending" &&
                  Date.parse(i.expires_at) > Date.now(),
              );
              const tournPending =
                m?.tournament_id &&
                invitations.some(
                  (i) =>
                    i.scope === "tournament" &&
                    i.tournament_id === m.tournament_id &&
                    i.seat_index === p.seat_index &&
                    i.recipient_user_id === actorId &&
                    i.status === "pending" &&
                    Date.parse(i.expires_at) > Date.now(),
                );
              return Boolean(matchPending || tournPending);
            }) as unknown as Array<Record<string, unknown>>;
          }
          if (table === "match_picks") {
            const visibleParts = new Set(
              participants
                .filter((p) => {
                  const m = matches.find((mr) => mr.id === p.match_id);
                  if (m?.host_user_id === actorId) return true;
                  return invitations.some(
                    (i) =>
                      ((i.scope === "match" && i.match_id === p.match_id) ||
                        (i.scope === "tournament" && i.tournament_id === m?.tournament_id)) &&
                      i.seat_index === p.seat_index &&
                      i.recipient_user_id === actorId &&
                      i.status === "pending" &&
                      Date.parse(i.expires_at) > Date.now(),
                  );
                })
                .map((p) => p.id),
            );
            return picks.filter((pk) =>
              visibleParts.has(pk.match_participant_id),
            ) as unknown as Array<Record<string, unknown>>;
          }
          throw new Error(`Unexpected direct query on table ${table}`);
        }

        function runRows() {
          let rows = getTableRows().filter((r) => filters.every((fn) => fn(r)));
          if (orderCol) {
            const col = orderCol;
            rows = [...rows].sort((a, b) => {
              const av = String(a[col] ?? "");
              const bv = String(b[col] ?? "");
              return orderAsc ? av.localeCompare(bv) : bv.localeCompare(av);
            });
          }
          return rows;
        }

        const builder = {
          select() {
            return builder;
          },
          eq(col: string, val: unknown) {
            filters.push((r) => r[col] === val);
            return builder;
          },
          in(col: string, vals: unknown[]) {
            const set = new Set(vals);
            filters.push((r) => set.has(r[col]));
            return builder;
          },
          order(col: string, opts?: { ascending?: boolean }) {
            orderCol = col;
            orderAsc = opts?.ascending ?? true;
            if (options.failTableQuery === table) {
              return Promise.resolve({
                data: null,
                error: { message: `ERROR: relation "public.${table}" permission denied` },
              });
            }
            return Promise.resolve({ data: runRows(), error: null });
          },
          maybeSingle() {
            if (options.failTableQuery === table) {
              return Promise.resolve({
                data: null,
                error: { message: `ERROR: relation "public.${table}" permission denied` },
              });
            }
            const rows = runRows();
            return Promise.resolve({ data: rows[0] ?? null, error: null });
          },
          then(
            resolve: (res: { data: unknown[] | null; error: { message: string } | null }) => void,
          ) {
            if (options.failTableQuery === table) {
              resolve({
                data: null,
                error: { message: `ERROR: relation "public.${table}" permission denied` },
              });
              return;
            }
            resolve({ data: runRows(), error: null });
          },
        };
        return builder;
      },
    };
  }

  const adminClient = {
    async rpc(fnName: string, params: Record<string, unknown> = {}) {
      if (options.failRpcError) {
        return { data: null, error: { message: options.failRpcError } };
      }

      if (fnName === "consume_friend_rate_limit") {
        if (options.failRateLimitRpc) {
          return { data: null, error: { message: "db connection refused" } };
        }
        assert.equal(params["p_bucket"], "claim_invite");
        rateAttempts += 1;
        if (rateAttempts > 10) {
          return {
            data: [{ allowed: false, remaining: 0, retry_after_seconds: 45 }],
            error: null,
          };
        }
        return {
          data: [{ allowed: true, remaining: 10 - rateAttempts, retry_after_seconds: 0 }],
          error: null,
        };
      }

      if (fnName === "get_friendship_status_for_pair") {
        return {
          data: [{ friendship_id: "fr-1", relationship: areFriends ? "friends" : "none" }],
          error: null,
        };
      }

      if (fnName === "get_claim_party_profiles_for_user") {
        const userId = String(params["p_user_id"]);
        const ids = new Set((params["p_invitation_ids"] as string[]) ?? []);
        const out = invitations
          .filter((inv) => ids.has(inv.id) && canViewInvitation(userId, inv))
          .map((inv) => {
            const otherId = inv.host_user_id === userId ? inv.recipient_user_id : inv.host_user_id;
            const prof = profiles.get(otherId)!;
            return {
              invitation_id: inv.id,
              counterparty_user_id: prof.id,
              username: prof.username,
              display_name: prof.display_name,
              avatar_url: prof.avatar_url,
            };
          });
        return { data: out, error: null };
      }

      if (fnName === "create_or_resend_claim_invitation") {
        const scope = String(params["p_scope"]) as "match" | "tournament";
        const targetId = String(params["p_target_id"]);
        const seatIndex = Number(params["p_seat_index"]);
        const hostId = String(params["p_host_user_id"]);
        const recipientId = String(params["p_recipient_user_id"]);

        if (!areFriends) {
          return {
            data: null,
            error: { message: "Claim invitations can only be sent to accepted friends" },
          };
        }

        const existing = invitations.find(
          (i) =>
            i.scope === scope &&
            (scope === "match" ? i.match_id === targetId : i.tournament_id === targetId) &&
            i.seat_index === seatIndex &&
            i.recipient_user_id === recipientId &&
            (i.status === "pending" || i.status === "expired"),
        );
        const sevenDaysLater = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
        if (existing) {
          existing.status = "pending";
          existing.expires_at = sevenDaysLater;
          existing.responded_at = null;
          existing.resend_count += 1;
          existing.updated_at = new Date().toISOString();
          notifications.push({
            user_id: recipientId,
            kind: "match_claim_invite",
            invitation_id: existing.id,
          });
          return { data: existing.id, error: null };
        }

        const newId = `eeeeeeee-eeee-4eee-8eee-${String(invSeq++).padStart(12, "0")}`;
        invitations.push({
          id: newId,
          scope,
          match_id: scope === "match" ? targetId : null,
          tournament_id: scope === "tournament" ? targetId : null,
          seat_index: seatIndex,
          host_user_id: hostId,
          recipient_user_id: recipientId,
          status: "pending",
          expires_at: sevenDaysLater,
          responded_at: null,
          resend_count: 0,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        });
        notifications.push({
          user_id: recipientId,
          kind: "match_claim_invite",
          invitation_id: newId,
        });
        return { data: newId, error: null };
      }

      if (fnName === "accept_claim_invitation") {
        const invId = String(params["p_invitation_id"]);
        const recipientId = String(params["p_recipient_user_id"]);
        const inv = invitations.find((i) => i.id === invId);
        if (!inv || inv.recipient_user_id !== recipientId) {
          return {
            data: [{ ok: false, status: "not_found", error_code: "INVITATION_NOT_FOUND" }],
            error: null,
          };
        }
        if (inv.status !== "pending") {
          return {
            data: [{ ok: false, status: inv.status, error_code: "INVITATION_NOT_PENDING" }],
            error: null,
          };
        }
        if (Date.parse(inv.expires_at) <= Date.now()) {
          inv.status = "expired";
          return {
            data: [{ ok: false, status: "expired", error_code: "INVITATION_EXPIRED" }],
            error: null,
          };
        }
        if (!areFriends) {
          return {
            data: [{ ok: false, status: inv.status, error_code: "NOT_FRIENDS" }],
            error: null,
          };
        }

        if (inv.scope === "match") {
          const mp = participants.find(
            (p) => p.match_id === inv.match_id && p.seat_index === inv.seat_index,
          );
          if (!mp || mp.participant_kind !== "local_guest") {
            return {
              data: [{ ok: false, status: inv.status, error_code: "SEAT_ALREADY_CLAIMED" }],
              error: null,
            };
          }
          mp.user_id = recipientId;
          mp.participant_kind = "registered_claimed";
        } else {
          const ts = tournamentSeats.find(
            (s) => s.tournament_id === inv.tournament_id && s.seat_index === inv.seat_index,
          );
          if (!ts || ts.participant_kind !== "local_guest") {
            return {
              data: [{ ok: false, status: inv.status, error_code: "SEAT_ALREADY_CLAIMED" }],
              error: null,
            };
          }
          ts.user_id = recipientId;
          ts.participant_kind = "registered_claimed";
          const tMatchIds = new Set(
            matches.filter((m) => m.tournament_id === inv.tournament_id).map((m) => m.id),
          );
          for (const mp of participants) {
            if (tMatchIds.has(mp.match_id) && mp.seat_index === inv.seat_index) {
              mp.user_id = recipientId;
              mp.participant_kind = "registered_claimed";
            }
          }
        }
        inv.status = "accepted";
        notifications.push({
          user_id: inv.host_user_id,
          kind: "match_claim_accepted",
          invitation_id: inv.id,
        });
        return { data: [{ ok: true, status: "accepted", error_code: null }], error: null };
      }

      if (fnName === "decline_claim_invitation") {
        const invId = String(params["p_invitation_id"]);
        const recipientId = String(params["p_recipient_user_id"]);
        const inv = invitations.find((i) => i.id === invId);
        if (!inv || inv.recipient_user_id !== recipientId) {
          return {
            data: [{ ok: false, status: "not_found", error_code: "INVITATION_NOT_FOUND" }],
            error: null,
          };
        }
        if (inv.status !== "pending") {
          return {
            data: [{ ok: false, status: inv.status, error_code: "INVITATION_NOT_PENDING" }],
            error: null,
          };
        }
        inv.status = "declined";
        notifications.push({
          user_id: inv.host_user_id,
          kind: "match_claim_declined",
          invitation_id: inv.id,
        });
        return { data: [{ ok: true, status: "declined", error_code: null }], error: null };
      }

      if (fnName === "revoke_claim_invitation") {
        const invId = String(params["p_invitation_id"]);
        const hostId = String(params["p_host_user_id"]);
        const inv = invitations.find((i) => i.id === invId);
        if (!inv || inv.host_user_id !== hostId) {
          return {
            data: [{ ok: false, status: "not_found", error_code: "INVITATION_NOT_FOUND" }],
            error: null,
          };
        }
        if (inv.status !== "pending") {
          return {
            data: [{ ok: false, status: inv.status, error_code: "INVITATION_NOT_PENDING" }],
            error: null,
          };
        }
        inv.status = "revoked";
        return { data: [{ ok: true, status: "revoked", error_code: null }], error: null };
      }

      throw new Error(`Unexpected RPC ${fnName}`);
    },
  };

  return {
    setFriends(val: boolean) {
      areFriends = val;
    },
    invitations,
    participants,
    tournamentSeats,
    notifications,
    rpcDeps(userId: string | null): ClaimsRpcDeps {
      return {
        authenticatedUserId: userId,
        adminClient: adminClient as never,
        userClient: userId ? (makeUserClient(userId) as never) : null,
      };
    },
    readDeps(userId: string | null): ClaimsReadDeps {
      return {
        authenticatedUserId: userId,
        userClient: userId ? (makeUserClient(userId) as never) : null,
        adminClient: adminClient as never,
      };
    },
  };
}

describe("Phase 1B.5b.2.2.2 — Claim Invitation Server Foundation", () => {
  it("1. rejects unauthenticated requests across all claim operations", async () => {
    const h = createClaimsMockHarness();
    const unauthRpc = h.rpcDeps(null);
    const unauthRead = h.readDeps(null);

    const results = await Promise.all([
      createClaimInvitation(
        { scope: "match", targetId: MATCH_1, seatIndex: 1, recipientUserId: RECIPIENT_ID },
        unauthRpc,
      ),
      listOutgoingClaimInvitations({}, unauthRead),
      listIncomingClaimInvitations(unauthRead),
      getClaimInvitationPreview({ invitationId: MATCH_1 }, unauthRead),
      acceptClaimInvitation({ invitationId: MATCH_1 }, unauthRpc),
      declineClaimInvitation({ invitationId: MATCH_1 }, unauthRpc),
      revokeClaimInvitation({ invitationId: MATCH_1 }, unauthRpc),
    ]);

    for (const res of results) {
      assert.equal(res.ok, false);
      if (!res.ok) assert.equal(res.code, "UNAUTHENTICATED");
    }
  });

  it("2-3. enforces strict Zod validation and rejects spoofed host/recipient IDs", async () => {
    const h = createClaimsMockHarness();
    const badUuid = await createClaimInvitation(
      { scope: "match", targetId: "not-a-uuid", seatIndex: 1, recipientUserId: RECIPIENT_ID },
      h.rpcDeps(HOST_ID),
    );
    assert.equal(badUuid.ok, false);
    if (!badUuid.ok) assert.equal(badUuid.code, "VALIDATION_ERROR");

    const badSeat = await createClaimInvitation(
      { scope: "match", targetId: MATCH_1, seatIndex: 9, recipientUserId: RECIPIENT_ID },
      h.rpcDeps(HOST_ID),
    );
    assert.equal(badSeat.ok, false);
    if (!badSeat.ok) assert.equal(badSeat.code, "VALIDATION_ERROR");

    const spoofedHost = await createClaimInvitation(
      {
        scope: "match",
        targetId: MATCH_1,
        seatIndex: 1,
        recipientUserId: RECIPIENT_ID,
        hostUserId: OTHER_ID,
      },
      h.rpcDeps(HOST_ID),
    );
    assert.equal(spoofedHost.ok, false);
    if (!spoofedHost.ok) assert.equal(spoofedHost.code, "VALIDATION_ERROR");

    const spoofedRecipient = await acceptClaimInvitation(
      { invitationId: MATCH_1, recipientUserId: OTHER_ID },
      h.rpcDeps(RECIPIENT_ID),
    );
    assert.equal(spoofedRecipient.ok, false);
    if (!spoofedRecipient.ok) assert.equal(spoofedRecipient.code, "VALIDATION_ERROR");

    const partialFilter = await listOutgoingClaimInvitations(
      { scope: "match" },
      h.readDeps(HOST_ID),
    );
    assert.equal(partialFilter.ok, false);
    if (!partialFilter.ok) assert.equal(partialFilter.code, "VALIDATION_ERROR");
  });

  it("4. enforces accepted-friend requirement on invite creation", async () => {
    const h = createClaimsMockHarness();
    h.setFriends(false);

    const res = await createClaimInvitation(
      { scope: "match", targetId: MATCH_1, seatIndex: 1, recipientUserId: RECIPIENT_ID },
      h.rpcDeps(HOST_ID),
    );
    assert.equal(res.ok, false);
    if (!res.ok) assert.equal(res.code, "NOT_FRIENDS");
  });

  it("5-6. supports create, resend (incrementing resendCount), and 7-day expiry metadata", async () => {
    const h = createClaimsMockHarness();
    const first = await createClaimInvitation(
      { scope: "match", targetId: MATCH_1, seatIndex: 1, recipientUserId: RECIPIENT_ID },
      h.rpcDeps(HOST_ID),
    );
    assert.equal(first.ok, true);

    const resend = await createClaimInvitation(
      { scope: "match", targetId: MATCH_1, seatIndex: 1, recipientUserId: RECIPIENT_ID },
      h.rpcDeps(HOST_ID),
    );
    assert.equal(resend.ok, true);
    if (first.ok && resend.ok) {
      assert.equal(resend.invitationId, first.invitationId);
    }

    const listed = await listOutgoingClaimInvitations(
      { scope: "match", targetId: MATCH_1 },
      h.readDeps(HOST_ID),
    );
    assert.equal(listed.ok, true);
    if (listed.ok) {
      assert.equal(listed.invitations.length, 1);
      assert.equal(listed.invitations[0]!.resendCount, 1);
      const diffDays =
        (Date.parse(listed.invitations[0]!.expiresAt) - Date.now()) / (1000 * 60 * 60 * 24);
      assert.ok(diffDays > 6.9 && diffDays <= 7.1);
    }
  });

  it("7. enforces durable claim invitation rate limit (10/60s) and fails closed on RPC error", async () => {
    const h = createClaimsMockHarness();
    for (let i = 0; i < 10; i++) {
      const okRes = await createClaimInvitation(
        { scope: "match", targetId: MATCH_1, seatIndex: 1, recipientUserId: RECIPIENT_ID },
        h.rpcDeps(HOST_ID),
      );
      assert.equal(okRes.ok, true);
    }

    const blocked = await createClaimInvitation(
      { scope: "match", targetId: MATCH_1, seatIndex: 1, recipientUserId: RECIPIENT_ID },
      h.rpcDeps(HOST_ID),
    );
    assert.equal(blocked.ok, false);
    if (!blocked.ok) {
      assert.equal(blocked.code, "RATE_LIMITED");
      assert.equal(blocked.retryAfterSeconds, 45);
    }

    const failClosedHarness = createClaimsMockHarness({ failRateLimitRpc: true });
    const failedClosed = await createClaimInvitation(
      { scope: "match", targetId: MATCH_1, seatIndex: 1, recipientUserId: RECIPIENT_ID },
      failClosedHarness.rpcDeps(HOST_ID),
    );
    assert.equal(failedClosed.ok, false);
    if (!failedClosed.ok) assert.equal(failedClosed.code, "ACTION_ERROR");
  });

  it("8-11. isolates outgoing/incoming lists, enriches counterparty profiles, and hides emails", async () => {
    const h = createClaimsMockHarness();
    const created = await createClaimInvitation(
      { scope: "match", targetId: MATCH_1, seatIndex: 1, recipientUserId: RECIPIENT_ID },
      h.rpcDeps(HOST_ID),
    );
    assert.equal(created.ok, true);

    const outgoingHost = await listOutgoingClaimInvitations({}, h.readDeps(HOST_ID));
    assert.equal(outgoingHost.ok, true);
    if (outgoingHost.ok) {
      assert.equal(outgoingHost.invitations.length, 1);
      assert.equal(outgoingHost.invitations[0]!.counterparty?.username, "wp_test_beta");
      assert.equal("email" in (outgoingHost.invitations[0]!.counterparty ?? {}), false);
    }

    const incomingRecipient = await listIncomingClaimInvitations(h.readDeps(RECIPIENT_ID));
    assert.equal(incomingRecipient.ok, true);
    if (incomingRecipient.ok) {
      assert.equal(incomingRecipient.invitations.length, 1);
      assert.equal(incomingRecipient.invitations[0]!.counterparty?.username, "wp_test_alpha");
      assert.equal(JSON.stringify(incomingRecipient).includes("alpha-private@"), false);
    }

    // Third user sees neither outgoing nor incoming invitations
    const otherOutgoing = await listOutgoingClaimInvitations({}, h.readDeps(OTHER_ID));
    const otherIncoming = await listIncomingClaimInvitations(h.readDeps(OTHER_ID));
    assert.equal(otherOutgoing.ok && otherOutgoing.invitations.length === 0, true);
    assert.equal(otherIncoming.ok && otherIncoming.invitations.length === 0, true);
  });

  it("12-14. restricts pending preview to invited seat/picks only and handles resolved states", async () => {
    const h = createClaimsMockHarness();
    const created = await createClaimInvitation(
      { scope: "match", targetId: MATCH_1, seatIndex: 1, recipientUserId: RECIPIENT_ID },
      h.rpcDeps(HOST_ID),
    );
    assert.equal(created.ok, true);
    if (!created.ok) return;

    const recipientPreview = await getClaimInvitationPreview(
      { invitationId: created.invitationId },
      h.readDeps(RECIPIENT_ID),
    );
    assert.equal(recipientPreview.ok, true);
    if (recipientPreview.ok) {
      assert.equal(recipientPreview.preview.isActionable, true);
      assert.equal(recipientPreview.preview.context.matches.length, 1);
      const match = recipientPreview.preview.context.matches[0]!;
      assert.equal(match.invitedSeat.seatIndex, 1);
      assert.equal(match.invitedSeat.picks.length, 1);
      assert.equal(match.invitedSeat.picks[0]!.playerName, "Invited Player Pick");
      assert.equal(JSON.stringify(recipientPreview).includes("Host Secret Pick"), false);
      assert.equal(JSON.stringify(recipientPreview).includes("Secret Third Seat"), false);
    }

    // Host viewing preview sees non-actionable status
    const hostPreview = await getClaimInvitationPreview(
      { invitationId: created.invitationId },
      h.readDeps(HOST_ID),
    );
    assert.equal(hostPreview.ok, true);
    if (hostPreview.ok) {
      assert.equal(hostPreview.preview.isActionable, false);
    }

    // Third user cannot view preview
    const thirdPreview = await getClaimInvitationPreview(
      { invitationId: created.invitationId },
      h.readDeps(OTHER_ID),
    );
    assert.equal(thirdPreview.ok, false);
    if (!thirdPreview.ok) assert.equal(thirdPreview.code, "INVITATION_NOT_FOUND");

    // Expired invitation becomes non-actionable
    h.invitations[0]!.expires_at = "2020-01-01T00:00:00.000Z";
    const expiredPreview = await getClaimInvitationPreview(
      { invitationId: created.invitationId },
      h.readDeps(RECIPIENT_ID),
    );
    assert.equal(expiredPreview.ok, true);
    if (expiredPreview.ok) {
      assert.equal(expiredPreview.preview.invitation.status, "expired");
      assert.equal(expiredPreview.preview.isActionable, false);
      assert.equal(expiredPreview.preview.context.matches.length, 0);
    }
  });

  it("15-16. accepts match and 3-match tournament invitations atomically", async () => {
    const h = createClaimsMockHarness();

    // Match accept
    const mInv = await createClaimInvitation(
      { scope: "match", targetId: MATCH_1, seatIndex: 1, recipientUserId: RECIPIENT_ID },
      h.rpcDeps(HOST_ID),
    );
    assert.equal(mInv.ok, true);
    if (!mInv.ok) return;

    const mAccept = await acceptClaimInvitation(
      { invitationId: mInv.invitationId },
      h.rpcDeps(RECIPIENT_ID),
    );
    assert.deepEqual(mAccept, { ok: true, invitationId: mInv.invitationId, status: "accepted" });
    assert.equal(
      h.participants.find((p) => p.match_id === MATCH_1 && p.seat_index === 1)?.user_id,
      RECIPIENT_ID,
    );

    // Tournament accept
    const tInv = await createClaimInvitation(
      { scope: "tournament", targetId: TOURN_1, seatIndex: 1, recipientUserId: RECIPIENT_ID },
      h.rpcDeps(HOST_ID),
    );
    assert.equal(tInv.ok, true);
    if (!tInv.ok) return;

    const tPreview = await getClaimInvitationPreview(
      { invitationId: tInv.invitationId },
      h.readDeps(RECIPIENT_ID),
    );
    assert.equal(tPreview.ok && tPreview.preview.context.matches.length === 3, true);

    const tAccept = await acceptClaimInvitation(
      { invitationId: tInv.invitationId },
      h.rpcDeps(RECIPIENT_ID),
    );
    assert.deepEqual(tAccept, { ok: true, invitationId: tInv.invitationId, status: "accepted" });
    assert.equal(
      h.tournamentSeats.find((s) => s.tournament_id === TOURN_1 && s.seat_index === 1)?.user_id,
      RECIPIENT_ID,
    );
    const claimedMatches = h.participants.filter(
      (p) =>
        [TMATCH_1, TMATCH_2, TMATCH_3].includes(p.match_id) &&
        p.seat_index === 1 &&
        p.user_id === RECIPIENT_ID,
    );
    assert.equal(claimedMatches.length, 3);
  });

  it("17-20. handles decline, revoke, wrong-recipient protection, and masks DB errors", async () => {
    const h = createClaimsMockHarness();
    const inv1 = await createClaimInvitation(
      { scope: "match", targetId: MATCH_1, seatIndex: 1, recipientUserId: RECIPIENT_ID },
      h.rpcDeps(HOST_ID),
    );
    assert.equal(inv1.ok, true);
    if (!inv1.ok) return;

    // Wrong recipient cannot accept or decline; non-host cannot revoke
    const wrongAccept = await acceptClaimInvitation(
      { invitationId: inv1.invitationId },
      h.rpcDeps(OTHER_ID),
    );
    assert.equal(wrongAccept.ok, false);
    if (!wrongAccept.ok) assert.equal(wrongAccept.code, "INVITATION_NOT_FOUND");

    const nonHostRevoke = await revokeClaimInvitation(
      { invitationId: inv1.invitationId },
      h.rpcDeps(RECIPIENT_ID),
    );
    assert.equal(nonHostRevoke.ok, false);
    if (!nonHostRevoke.ok) assert.equal(nonHostRevoke.code, "INVITATION_NOT_FOUND");

    // Decline works
    const declined = await declineClaimInvitation(
      { invitationId: inv1.invitationId },
      h.rpcDeps(RECIPIENT_ID),
    );
    assert.deepEqual(declined, { ok: true, invitationId: inv1.invitationId, status: "declined" });

    // Host revoke works on seat 2
    const inv2 = await createClaimInvitation(
      { scope: "match", targetId: MATCH_1, seatIndex: 2, recipientUserId: RECIPIENT_ID },
      h.rpcDeps(HOST_ID),
    );
    assert.equal(inv2.ok, true);
    if (!inv2.ok) return;

    const revoked = await revokeClaimInvitation(
      { invitationId: inv2.invitationId },
      h.rpcDeps(HOST_ID),
    );
    assert.deepEqual(revoked, { ok: true, invitationId: inv2.invitationId, status: "revoked" });

    // DB errors masked cleanly
    const broken = createClaimsMockHarness({
      failRpcError: 'ERROR: relation "public.secret" failed',
    });
    const errRes = await acceptClaimInvitation(
      { invitationId: inv2.invitationId },
      broken.rpcDeps(RECIPIENT_ID),
    );
    assert.equal(errRes.ok, false);
    if (!errRes.ok) {
      assert.equal(errRes.code, "ACTION_ERROR");
      assert.equal(errRes.error.includes("relation"), false);
    }
  });

  it("static SQL & security audit: migration 0007 and src/lib/claims enforce security boundaries", () => {
    const sql0003 = fs.readFileSync(
      path.join(REPO_ROOT, "supabase", "migrations", "0003_create_friends.sql"),
      "utf8",
    );
    const sql0007 = fs.readFileSync(
      path.join(REPO_ROOT, "supabase", "migrations", "0007_claim_read_rpcs_and_rate_limit.sql"),
      "utf8",
    );

    assert.match(
      sql0007,
      /create or replace function public\.get_claim_party_profiles_for_user\(/i,
    );
    assert.match(sql0007, /security definer/i);
    assert.match(sql0007, /set search_path = ''/i);
    assert.match(
      sql0007,
      /revoke all on function public\.get_claim_party_profiles_for_user\(uuid, uuid\[\]\) from public, anon, authenticated;/i,
    );
    assert.match(
      sql0007,
      /grant execute on function public\.get_claim_party_profiles_for_user\(uuid, uuid\[\]\) to service_role;/i,
    );
    assert.doesNotMatch(sql0007, /\bemail\b/i);
    assert.match(sql0007, /'username_lookup', 'friend_request', 'claim_invite'/i);
    assert.match(
      sql0007,
      /if p_bucket = 'username_lookup' then\s*v_max_attempts := 20;\s*v_window := interval '60 seconds';/i,
    );
    assert.match(
      sql0007,
      /elsif p_bucket = 'friend_request' then\s*v_max_attempts := 15;\s*v_window := interval '60 seconds';/i,
    );
    assert.match(
      sql0007,
      /elsif p_bucket = 'claim_invite' then\s*v_max_attempts := 10;\s*v_window := interval '60 seconds';/i,
    );
    assert.match(sql0007, /for update;/i);
    assert.match(sql0007, /if v_row\.window_start <= \(v_now - v_window\) then/i);
    assert.match(
      sql0007,
      /if not exists \(select 1 from auth\.users u where u\.id = p_user_id\) then/i,
    );
    assert.match(sql0007, /raise exception 'Invalid friend rate-limit bucket:/i);
    assert.match(sql0003, /v_max_attempts := 20;/i);
    assert.match(sql0003, /v_max_attempts := 15;/i);
    assert.match(
      sql0007,
      /revoke all on function public\.consume_friend_rate_limit\(uuid, text\) from public, anon, authenticated;/i,
    );
    assert.match(
      sql0007,
      /grant execute on function public\.consume_friend_rate_limit\(uuid, text\) to service_role;/i,
    );

    const claimsService = fs.readFileSync(
      path.join(REPO_ROOT, "src", "lib", "claims", "service.ts"),
      "utf8",
    );
    const claimsServerFns = fs.readFileSync(
      path.join(REPO_ROOT, "src", "lib", "claims", "server-fns.ts"),
      "utf8",
    );
    assert.doesNotMatch(claimsService, /adminClient\.from\(/);
    assert.doesNotMatch(claimsServerFns, /adminClient\.from\(/);
    assert.match(claimsServerFns, /serverClient\.auth\.getUser\(\)/);
  });

  it("21. returns masked ACTION_ERROR on any preview query failure without leaking SQL", async () => {
    for (const failTable of ["matches", "match_participants", "match_picks"] as const) {
      const h = createClaimsMockHarness();
      const created = await createClaimInvitation(
        { scope: "match", targetId: MATCH_1, seatIndex: 1, recipientUserId: RECIPIENT_ID },
        h.rpcDeps(HOST_ID),
      );
      assert.equal(created.ok, true);
      if (!created.ok) return;

      const failHarness = createClaimsMockHarness({ failTableQuery: failTable });
      failHarness.invitations.push(...h.invitations);
      const res = await getClaimInvitationPreview(
        { invitationId: created.invitationId },
        failHarness.readDeps(RECIPIENT_ID),
      );
      assert.equal(res.ok, false, `Expected failure when ${failTable} query errors`);
      if (!res.ok) {
        assert.equal(res.code, "ACTION_ERROR");
        assert.equal(res.error.includes("permission denied"), false);
        assert.equal(res.error.includes("relation"), false);
      }
    }

    for (const failTable of [
      "tournaments",
      "tournament_seats",
      "matches",
      "match_participants",
      "match_picks",
    ] as const) {
      const h = createClaimsMockHarness();
      const created = await createClaimInvitation(
        { scope: "tournament", targetId: TOURN_1, seatIndex: 1, recipientUserId: RECIPIENT_ID },
        h.rpcDeps(HOST_ID),
      );
      assert.equal(created.ok, true);
      if (!created.ok) return;

      const failHarness = createClaimsMockHarness({ failTableQuery: failTable });
      failHarness.invitations.push(...h.invitations);
      const res = await getClaimInvitationPreview(
        { invitationId: created.invitationId },
        failHarness.readDeps(RECIPIENT_ID),
      );
      assert.equal(res.ok, false, `Expected failure when tournament ${failTable} query errors`);
      if (!res.ok) {
        assert.equal(res.code, "ACTION_ERROR");
        assert.equal(res.error.includes("permission denied"), false);
      }
    }
  });

  it("22. sets isActionable to false for already-claimed match seats and unavailable tournament seats", async () => {
    // Case A: Match seat already claimed while invitation is still pending
    const hMatch = createClaimsMockHarness();
    const mInv = await createClaimInvitation(
      { scope: "match", targetId: MATCH_1, seatIndex: 1, recipientUserId: RECIPIENT_ID },
      hMatch.rpcDeps(HOST_ID),
    );
    assert.equal(mInv.ok, true);
    if (!mInv.ok) return;

    const mp = hMatch.participants.find((p) => p.match_id === MATCH_1 && p.seat_index === 1)!;
    mp.participant_kind = "registered_claimed";
    mp.user_id = OTHER_ID;

    const mPreview = await getClaimInvitationPreview(
      { invitationId: mInv.invitationId },
      hMatch.readDeps(RECIPIENT_ID),
    );
    assert.equal(mPreview.ok, true);
    if (mPreview.ok) {
      assert.equal(mPreview.preview.isActionable, false);
    }

    // Case B: Tournament seat already claimed
    const hTournSeat = createClaimsMockHarness();
    const tInv1 = await createClaimInvitation(
      { scope: "tournament", targetId: TOURN_1, seatIndex: 1, recipientUserId: RECIPIENT_ID },
      hTournSeat.rpcDeps(HOST_ID),
    );
    assert.equal(tInv1.ok, true);
    if (!tInv1.ok) return;

    const tSeat = hTournSeat.tournamentSeats.find(
      (s) => s.tournament_id === TOURN_1 && s.seat_index === 1,
    )!;
    tSeat.participant_kind = "registered_claimed";
    tSeat.user_id = OTHER_ID;

    const tPreviewSeatClaimed = await getClaimInvitationPreview(
      { invitationId: tInv1.invitationId },
      hTournSeat.readDeps(RECIPIENT_ID),
    );
    assert.equal(tPreviewSeatClaimed.ok, true);
    if (tPreviewSeatClaimed.ok) {
      assert.equal(tPreviewSeatClaimed.preview.isActionable, false);
    }

    // Case C: Tournament seat is local_guest, but one of the 3 match participant seats is claimed
    const hTournPartial = createClaimsMockHarness();
    const tInv2 = await createClaimInvitation(
      { scope: "tournament", targetId: TOURN_1, seatIndex: 1, recipientUserId: RECIPIENT_ID },
      hTournPartial.rpcDeps(HOST_ID),
    );
    assert.equal(tInv2.ok, true);
    if (!tInv2.ok) return;

    const tMatch2Seat = hTournPartial.participants.find(
      (p) => p.match_id === TMATCH_2 && p.seat_index === 1,
    )!;
    tMatch2Seat.participant_kind = "registered_claimed";
    tMatch2Seat.user_id = OTHER_ID;

    const tPreviewPartial = await getClaimInvitationPreview(
      { invitationId: tInv2.invitationId },
      hTournPartial.readDeps(RECIPIENT_ID),
    );
    assert.equal(tPreviewPartial.ok, true);
    if (tPreviewPartial.ok) {
      assert.equal(tPreviewPartial.preview.isActionable, false);
    }
  });
});
