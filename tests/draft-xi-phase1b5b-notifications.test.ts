import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

import {
  getUnreadNotificationCount,
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from "../src/lib/notifications/service.ts";

const USER_A = "11111111-1111-4111-8111-111111111111";
const USER_B = "22222222-2222-4222-8222-222222222222";
const USER_C = "33333333-3333-4333-8333-333333333333";

const FRIENDSHIP_1 = "aaaaaaaa-aaaa-4aaa-8aaa-000000000001";
const FRIENDSHIP_2 = "aaaaaaaa-aaaa-4aaa-8aaa-000000000002";
const INV_1 = "bbbbbbbb-bbbb-4bbb-8bbb-000000000001";
const INV_2 = "bbbbbbbb-bbbb-4bbb-8bbb-000000000002";
const MATCH_1 = "cccccccc-cccc-4ccc-8ccc-000000000001";
const TOURN_1 = "dddddddd-dddd-4ddd-8ddd-000000000001";

interface MockProfile {
  id: string;
  username: string;
  display_name: string;
  avatar_url: string | null;
  email: string;
}

interface MockFriendship {
  id: string;
  user_low_id: string;
  user_high_id: string;
  requester_id: string;
  addressee_id: string;
  status: "pending" | "accepted" | "rejected" | "cancelled" | "removed";
}

interface MockInvitation {
  id: string;
  scope: "match" | "tournament";
  match_id: string | null;
  tournament_id: string | null;
  seat_index: number;
  host_user_id: string;
  recipient_user_id: string;
  status: "pending" | "accepted" | "declined" | "expired" | "revoked";
  expires_at: string;
}

interface MockNotification {
  id: string;
  user_id: string;
  kind:
    | "friend_request_received"
    | "friend_request_accepted"
    | "match_claim_invite"
    | "match_claim_accepted"
    | "match_claim_declined";
  friendship_id: string | null;
  invitation_id: string | null;
  // Untrusted payload (may even contain spoofed fields; SQL RPC must ignore them)
  payload: Record<string, unknown>;
  read_at: string | null;
  created_at: string;
}

function createNotificationsTestBackend() {
  const profiles: MockProfile[] = [
    {
      id: USER_A,
      username: "alpha_skipper",
      display_name: "Alpha Skipper",
      avatar_url: null,
      email: "alpha@private.test",
    },
    {
      id: USER_B,
      username: "beta_batter",
      display_name: "Beta Batter",
      avatar_url: "https://example.com/beta.png",
      email: "beta@private.test",
    },
    {
      id: USER_C,
      username: "charlie_bowler",
      display_name: "Charlie Bowler",
      avatar_url: null,
      email: "charlie@private.test",
    },
  ];

  const friendships: MockFriendship[] = [
    {
      id: FRIENDSHIP_1,
      user_low_id: USER_A,
      user_high_id: USER_B,
      requester_id: USER_B,
      addressee_id: USER_A,
      status: "pending",
    },
    {
      id: FRIENDSHIP_2,
      user_low_id: USER_A,
      user_high_id: USER_C,
      requester_id: USER_A,
      addressee_id: USER_C,
      status: "accepted",
    },
  ];

  const invitations: MockInvitation[] = [
    {
      id: INV_1,
      scope: "match",
      match_id: MATCH_1,
      tournament_id: null,
      seat_index: 1,
      host_user_id: USER_B,
      recipient_user_id: USER_A,
      status: "revoked",
      expires_at: "2030-01-01T00:00:00.000Z",
    },
    {
      id: INV_2,
      scope: "tournament",
      match_id: null,
      tournament_id: TOURN_1,
      seat_index: 2,
      host_user_id: USER_A,
      recipient_user_id: USER_C,
      status: "accepted",
      expires_at: "2030-01-01T00:00:00.000Z",
    },
  ];

  const notifications: MockNotification[] = [
    {
      id: "e0000000-0000-4000-8000-000000000001",
      user_id: USER_A,
      kind: "friend_request_received",
      friendship_id: FRIENDSHIP_1,
      invitation_id: null,
      // Tampered payload attempting to spoof actor and status
      payload: {
        actor_user_id: USER_C,
        actor_username: "spoofed_user",
        friendship_status: "accepted",
        email: "leak@private.test",
      },
      read_at: null,
      created_at: "2026-12-07T08:01:00.000Z",
    },
    {
      id: "e0000000-0000-4000-8000-000000000002",
      user_id: USER_A,
      kind: "friend_request_accepted",
      friendship_id: FRIENDSHIP_2,
      invitation_id: null,
      payload: {},
      read_at: "2026-12-07T08:02:00.000Z",
      created_at: "2026-12-07T08:02:00.000Z",
    },
    // Two notifications sharing INV_1 (resent invitation)
    {
      id: "e0000000-0000-4000-8000-000000000003",
      user_id: USER_A,
      kind: "match_claim_invite",
      friendship_id: null,
      invitation_id: INV_1,
      payload: { scope: "tournament", seat_index: 7, invitation_status: "pending" },
      read_at: null,
      created_at: "2026-12-07T08:03:00.000Z",
    },
    {
      id: "e0000000-0000-4000-8000-000000000004",
      user_id: USER_A,
      kind: "match_claim_invite",
      friendship_id: null,
      invitation_id: INV_1,
      payload: {},
      read_at: null,
      created_at: "2026-12-07T08:04:00.000Z",
    },
    {
      id: "e0000000-0000-4000-8000-000000000005",
      user_id: USER_A,
      kind: "match_claim_accepted",
      friendship_id: null,
      invitation_id: INV_2,
      payload: { scope: "tournament", seat_index: 2, recipient_user_id: USER_C },
      read_at: null,
      created_at: "2026-12-07T08:05:00.000Z",
    },
    {
      id: "e0000000-0000-4000-8000-000000000006",
      user_id: USER_A,
      kind: "match_claim_declined",
      friendship_id: null,
      invitation_id: INV_2,
      payload: { scope: "tournament", seat_index: 2, recipient_user_id: USER_C },
      read_at: "2026-12-07T08:06:00.000Z",
      created_at: "2026-12-07T08:06:00.000Z",
    },
    // Notification belonging to USER_B (must stay isolated from USER_A)
    {
      id: "e0000000-0000-4000-8000-000000000007",
      user_id: USER_B,
      kind: "friend_request_accepted",
      friendship_id: FRIENDSHIP_1,
      invitation_id: null,
      payload: {},
      read_at: null,
      created_at: "2026-12-07T08:07:00.000Z",
    },
  ];

  const adminClient = {
    rpc: async (fnName: string, params: Record<string, unknown>) => {
      if (fnName === "get_unread_notification_count_for_user") {
        const uid = String(params["p_user_id"] ?? "");
        const selfExists = profiles.some((p) => p.id === uid);
        if (!uid || !selfExists) return { data: 0, error: null };
        const cnt = notifications.filter((n) => n.user_id === uid && n.read_at === null).length;
        return { data: cnt, error: null };
      }

      if (fnName === "get_notifications_for_user") {
        const uid = String(params["p_user_id"] ?? "");
        const rawLimit = Number(params["p_limit"] ?? 30);
        const clampedLimit = Math.min(Math.max(Number.isFinite(rawLimit) ? rawLimit : 30, 1), 100);
        const unreadOnly = Boolean(params["p_unread_only"]);
        const selfExists = profiles.some((p) => p.id === uid);
        if (!uid || !selfExists) return { data: [], error: null };

        const rows = notifications
          .filter((n) => n.user_id === uid && (!unreadOnly || n.read_at === null))
          .sort((a, b) => (a.created_at < b.created_at ? 1 : a.created_at > b.created_at ? -1 : 0))
          .slice(0, clampedLimit)
          .map((n) => {
            const f = friendships.find(
              (fr) =>
                fr.id === n.friendship_id && (fr.user_low_id === uid || fr.user_high_id === uid),
            );
            const inv = invitations.find(
              (iv) =>
                iv.id === n.invitation_id &&
                (iv.host_user_id === uid || iv.recipient_user_id === uid),
            );
            let actorId: string | null = null;
            if (
              f &&
              (n.kind === "friend_request_received" || n.kind === "friend_request_accepted")
            ) {
              actorId = f.user_low_id === uid ? f.user_high_id : f.user_low_id;
            } else if (inv && n.kind === "match_claim_invite") {
              actorId = inv.host_user_id;
            } else if (
              inv &&
              (n.kind === "match_claim_accepted" || n.kind === "match_claim_declined")
            ) {
              actorId = inv.recipient_user_id;
            }
            const actor = actorId ? (profiles.find((p) => p.id === actorId) ?? null) : null;

            return {
              id: n.id,
              kind: n.kind,
              read_at: n.read_at,
              created_at: n.created_at,
              friendship_id: f ? f.id : null,
              friendship_status: f ? f.status : null,
              invitation_id: inv ? inv.id : null,
              invitation_scope: inv ? inv.scope : null,
              invitation_match_id: inv ? inv.match_id : null,
              invitation_tournament_id: inv ? inv.tournament_id : null,
              invitation_seat_index: inv ? inv.seat_index : null,
              invitation_status: inv ? inv.status : null,
              invitation_expires_at: inv ? inv.expires_at : null,
              actor_user_id: actor ? actor.id : null,
              actor_username: actor ? actor.username : null,
              actor_display_name: actor ? actor.display_name : null,
              actor_avatar_url: actor ? actor.avatar_url : null,
            };
          });

        return { data: rows, error: null };
      }

      throw new Error(`Unexpected RPC ${fnName}`);
    },
    from: (table: string) => {
      throw new Error(`Direct service_role table read on "${table}" is forbidden`);
    },
  };

  function createUserClient(actingUserId: string) {
    return {
      from: (table: string) => {
        if (table !== "notifications") {
          throw new Error(`Unexpected user table access: ${table}`);
        }
        const filters: { id?: string; userId?: string; readAtIsNull?: boolean } = {};
        let updatePayload: { read_at?: string } | null = null;

        const builder = {
          update: (vals: { read_at: string }) => {
            updatePayload = vals;
            return builder;
          },
          select: (_cols?: string) => {
            if (!updatePayload) {
              return builder;
            }
            // If update + select without maybeSingle, return promise-like via thenable
            const execUpdate = () => {
              const matched = notifications.filter((n) => {
                // Enforce RLS: actingUserId === n.user_id
                if (n.user_id !== actingUserId) return false;
                if (filters.userId && n.user_id !== filters.userId) return false;
                if (filters.id && n.id !== filters.id) return false;
                if (filters.readAtIsNull && n.read_at !== null) return false;
                return true;
              });
              for (const row of matched) {
                row.read_at = updatePayload!.read_at ?? row.read_at;
              }
              return {
                data: matched.map((m) => ({ id: m.id, read_at: m.read_at })),
                error: null,
              };
            };
            return {
              maybeSingle: async () => {
                const res = execUpdate();
                return { data: res.data[0] ?? null, error: null };
              },
              then: (
                resolve: (val: {
                  data: Array<{ id: string; read_at: string | null }>;
                  error: null;
                }) => void,
              ) => resolve(execUpdate()),
            };
          },
          eq: (col: string, val: string) => {
            if (col === "id") filters.id = val;
            if (col === "user_id") filters.userId = val;
            return builder;
          },
          is: (col: string, val: null) => {
            if (col === "read_at" && val === null) filters.readAtIsNull = true;
            return builder;
          },
          maybeSingle: async () => {
            const found =
              notifications.find((n) => {
                if (n.user_id !== actingUserId) return false;
                if (filters.id && n.id !== filters.id) return false;
                if (filters.userId && n.user_id !== filters.userId) return false;
                return true;
              }) ?? null;
            return {
              data: found ? { id: found.id, read_at: found.read_at } : null,
              error: null,
            };
          },
        };
        return builder;
      },
    };
  }

  return { adminClient, createUserClient, notifications };
}

describe("Phase 1B.5b.1 — Notifications Foundation", () => {
  it("rejects unauthenticated callers on all read and mark-read functions", async () => {
    const { adminClient, createUserClient } = createNotificationsTestBackend();

    const unread = await getUnreadNotificationCount({
      authenticatedUserId: null,
      adminClient: adminClient as never,
    });
    assert.equal(unread.ok, false);
    if (!unread.ok) assert.equal(unread.code, "UNAUTHENTICATED");

    const listed = await listNotifications(
      { limit: 10 },
      { authenticatedUserId: null, adminClient: adminClient as never },
    );
    assert.equal(listed.ok, false);
    if (!listed.ok) assert.equal(listed.code, "UNAUTHENTICATED");

    const markOne = await markNotificationRead(
      { notificationId: "e0000000-0000-4000-8000-000000000001" },
      { authenticatedUserId: null, userClient: createUserClient(USER_A) as never },
    );
    assert.equal(markOne.ok, false);
    if (!markOne.ok) assert.equal(markOne.code, "UNAUTHENTICATED");

    const markAll = await markAllNotificationsRead(
      {},
      { authenticatedUserId: null, userClient: createUserClient(USER_A) as never },
    );
    assert.equal(markAll.ok, false);
    if (!markAll.ok) assert.equal(markAll.code, "UNAUTHENTICATED");
  });

  it("rejects extra/spoofed user ID fields and validates list limits", async () => {
    const { adminClient, createUserClient } = createNotificationsTestBackend();

    const spoofList = await listNotifications(
      { limit: 10, userId: USER_B },
      { authenticatedUserId: USER_A, adminClient: adminClient as never },
    );
    assert.equal(spoofList.ok, false);
    if (!spoofList.ok) assert.equal(spoofList.code, "VALIDATION_ERROR");

    const spoofMarkOne = await markNotificationRead(
      {
        notificationId: "e0000000-0000-4000-8000-000000000001",
        authenticatedUserId: USER_B,
      },
      { authenticatedUserId: USER_A, userClient: createUserClient(USER_A) as never },
    );
    assert.equal(spoofMarkOne.ok, false);
    if (!spoofMarkOne.ok) assert.equal(spoofMarkOne.code, "VALIDATION_ERROR");

    const spoofMarkAll = await markAllNotificationsRead(
      { userId: USER_B },
      { authenticatedUserId: USER_A, userClient: createUserClient(USER_A) as never },
    );
    assert.equal(spoofMarkAll.ok, false);
    if (!spoofMarkAll.ok) assert.equal(spoofMarkAll.code, "VALIDATION_ERROR");

    for (const badLimit of [0, -5, 101, 2.5, "20"]) {
      const bad = await listNotifications(
        { limit: badLimit },
        { authenticatedUserId: USER_A, adminClient: adminClient as never },
      );
      assert.equal(bad.ok, false, `Expected limit ${String(badLimit)} to fail`);
      if (!bad.ok) assert.equal(bad.code, "VALIDATION_ERROR");
    }

    const badId = await markNotificationRead(
      { notificationId: "not-a-uuid" },
      { authenticatedUserId: USER_A, userClient: createUserClient(USER_A) as never },
    );
    assert.equal(badId.ok, false);
    if (!badId.ok) assert.equal(badId.code, "VALIDATION_ERROR");
  });

  it("maps all 5 notification kinds, preserves resent invites, ignores tampered payloads, and strips private info", async () => {
    const { adminClient } = createNotificationsTestBackend();

    const countRes = await getUnreadNotificationCount({
      authenticatedUserId: USER_A,
      adminClient: adminClient as never,
    });
    assert.equal(countRes.ok, true);
    if (countRes.ok) assert.equal(countRes.unreadCount, 4);

    const listRes = await listNotifications(undefined, {
      authenticatedUserId: USER_A,
      adminClient: adminClient as never,
    });
    assert.equal(listRes.ok, true);
    if (!listRes.ok) return;

    assert.equal(listRes.notifications.length, 6);

    // Check unreadOnly filtering
    const unreadRes = await listNotifications(
      { unreadOnly: true, limit: 10 },
      { authenticatedUserId: USER_A, adminClient: adminClient as never },
    );
    assert.equal(unreadRes.ok, true);
    if (unreadRes.ok) {
      assert.equal(unreadRes.notifications.length, 4);
      assert.ok(unreadRes.notifications.every((n) => !n.isRead && n.readAt === null));
    }

    // Verify no email or private fields appear anywhere in mapped notifications
    const serialized = JSON.stringify(listRes.notifications);
    assert.equal(serialized.includes("private.test"), false);
    assert.equal(serialized.includes("spoofed_user"), false);

    const byId = new Map(listRes.notifications.map((n) => [n.id, n]));

    // 1. friend_request_received ignores tampered payload and resolves USER_B + pending
    const n1 = byId.get("e0000000-0000-4000-8000-000000000001")!;
    assert.equal(n1.kind, "friend_request_received");
    if (n1.kind === "friend_request_received") {
      assert.equal(n1.actor?.id, USER_B);
      assert.equal(n1.actor?.username, "beta_batter");
      assert.equal(n1.friendship.status, "pending");
      assert.equal(n1.target.kind, "friends_route");
      assert.equal(n1.target.path, "/friends");
      assert.equal(n1.target.tab, "incoming");
    }

    // 2. friend_request_accepted resolves USER_C + accepted + friends tab
    const n2 = byId.get("e0000000-0000-4000-8000-000000000002")!;
    assert.equal(n2.kind, "friend_request_accepted");
    if (n2.kind === "friend_request_accepted") {
      assert.equal(n2.actor?.id, USER_C);
      assert.equal(n2.friendship.status, "accepted");
      assert.equal(n2.target.kind, "friends_route");
      assert.equal(n2.target.tab, "friends");
    }

    // 3 & 4. Resent invitations preserve both rows sharing INV_1 and expose authoritative status='revoked'
    const n3 = byId.get("e0000000-0000-4000-8000-000000000003")!;
    const n4 = byId.get("e0000000-0000-4000-8000-000000000004")!;
    assert.equal(n3.kind, "match_claim_invite");
    assert.equal(n4.kind, "match_claim_invite");
    if (n3.kind === "match_claim_invite" && n4.kind === "match_claim_invite") {
      assert.equal(n3.invitation.invitationId, INV_1);
      assert.equal(n4.invitation.invitationId, INV_1);
      // Authoritative DB says match/seat 1/revoked, NOT payload's tournament/seat 7/pending
      assert.equal(n3.invitation.scope, "match");
      assert.equal(n3.invitation.matchId, MATCH_1);
      assert.equal(n3.invitation.seatIndex, 1);
      assert.equal(n3.invitation.status, "revoked");
      assert.equal(n3.actor?.id, USER_B);
      assert.equal(n3.target.kind, "claim_invitation");
    }

    // 5. match_claim_accepted resolves recipient USER_C + tournament target
    const n5 = byId.get("e0000000-0000-4000-8000-000000000005")!;
    assert.equal(n5.kind, "match_claim_accepted");
    if (n5.kind === "match_claim_accepted") {
      assert.equal(n5.actor?.id, USER_C);
      assert.equal(n5.invitation.scope, "tournament");
      assert.equal(n5.invitation.tournamentId, TOURN_1);
      assert.equal(n5.invitation.status, "accepted");
    }

    // 6. match_claim_declined
    const n6 = byId.get("e0000000-0000-4000-8000-000000000006")!;
    assert.equal(n6.kind, "match_claim_declined");
    if (n6.kind === "match_claim_declined") {
      assert.equal(n6.actor?.id, USER_C);
      assert.equal(n6.isRead, true);
    }

    // User C has zero notifications and cannot see A's notifications
    const listC = await listNotifications(undefined, {
      authenticatedUserId: USER_C,
      adminClient: adminClient as never,
    });
    assert.equal(listC.ok, true);
    if (listC.ok) assert.equal(listC.notifications.length, 0);
  });

  it("supports idempotent single mark-read and user-isolated mark-all-read", async () => {
    const { adminClient, createUserClient, notifications } = createNotificationsTestBackend();
    const userClientA = createUserClient(USER_A);

    // Cannot mark another user's notification
    const crossUser = await markNotificationRead(
      { notificationId: "e0000000-0000-4000-8000-000000000007" },
      { authenticatedUserId: USER_A, userClient: userClientA as never },
    );
    assert.equal(crossUser.ok, false);
    if (!crossUser.ok) assert.equal(crossUser.code, "NOT_FOUND");

    // First single mark-read updates read_at
    const firstMark = await markNotificationRead(
      { notificationId: "e0000000-0000-4000-8000-000000000001" },
      { authenticatedUserId: USER_A, userClient: userClientA as never },
    );
    assert.equal(firstMark.ok, true);
    if (firstMark.ok) {
      assert.equal(firstMark.alreadyRead, false);
      assert.ok(firstMark.readAt);
    }

    // Second single mark-read is idempotent
    const secondMark = await markNotificationRead(
      { notificationId: "e0000000-0000-4000-8000-000000000001" },
      { authenticatedUserId: USER_A, userClient: userClientA as never },
    );
    assert.equal(secondMark.ok, true);
    if (secondMark.ok && firstMark.ok) {
      assert.equal(secondMark.alreadyRead, true);
      assert.equal(secondMark.readAt, firstMark.readAt);
    }

    // Mark-all-read marks remaining 3 unread notifications for USER_A, leaving USER_B untouched
    const markAll = await markAllNotificationsRead(undefined, {
      authenticatedUserId: USER_A,
      userClient: userClientA as never,
    });
    assert.equal(markAll.ok, true);
    if (markAll.ok) assert.equal(markAll.updatedCount, 3);

    // Repeating mark-all-read is idempotent (0 updated)
    const markAllAgain = await markAllNotificationsRead(
      {},
      { authenticatedUserId: USER_A, userClient: userClientA as never },
    );
    assert.equal(markAllAgain.ok, true);
    if (markAllAgain.ok) assert.equal(markAllAgain.updatedCount, 0);

    // USER_B's unread notification remains unread
    const userBUnread = await getUnreadNotificationCount({
      authenticatedUserId: USER_B,
      adminClient: adminClient as never,
    });
    assert.equal(userBUnread.ok, true);
    if (userBUnread.ok) assert.equal(userBUnread.unreadCount, 1);
    assert.equal(notifications.find((n) => n.user_id === USER_B)?.read_at, null);
  });

  it("masks database errors safely without leaking SQL internals", async () => {
    const failingAdmin = {
      rpc: async () => ({
        data: null,
        error: { message: "ERROR: 42501 relation public.notifications permission denied" },
      }),
    };
    const failingUserClient = {
      from: () => {
        const builder = {
          update: () => builder,
          eq: () => builder,
          is: () => builder,
          select: () => ({
            maybeSingle: async () => ({
              data: null,
              error: { message: "pg_catalog raw error details" },
            }),
            then: (resolve: (v: { data: null; error: { message: string } }) => void) =>
              resolve({ data: null, error: { message: "pg_catalog raw error details" } }),
          }),
        };
        return builder;
      },
    };

    const unreadErr = await getUnreadNotificationCount({
      authenticatedUserId: USER_A,
      adminClient: failingAdmin as never,
    });
    assert.equal(unreadErr.ok, false);
    if (!unreadErr.ok) {
      assert.equal(unreadErr.code, "ACTION_ERROR");
      assert.equal(unreadErr.error.includes("42501"), false);
    }

    const listErr = await listNotifications(
      {},
      { authenticatedUserId: USER_A, adminClient: failingAdmin as never },
    );
    assert.equal(listErr.ok, false);
    if (!listErr.ok) {
      assert.equal(listErr.code, "ACTION_ERROR");
      assert.equal(listErr.error.includes("notifications permission"), false);
    }

    const markErr = await markNotificationRead(
      { notificationId: "e0000000-0000-4000-8000-000000000001" },
      { authenticatedUserId: USER_A, userClient: failingUserClient as never },
    );
    assert.equal(markErr.ok, false);
    if (!markErr.ok) {
      assert.equal(markErr.code, "ACTION_ERROR");
      assert.equal(markErr.error.includes("pg_catalog"), false);
    }

    const markAllErr = await markAllNotificationsRead(
      {},
      { authenticatedUserId: USER_A, userClient: failingUserClient as never },
    );
    assert.equal(markAllErr.ok, false);
    if (!markAllErr.ok) {
      assert.equal(markAllErr.code, "ACTION_ERROR");
      assert.equal(markAllErr.error.includes("pg_catalog"), false);
    }
  });

  it("verifies migration 0005 SQL security contracts and unchanged table/RLS privileges", () => {
    const sqlPath = path.resolve("supabase/migrations/0005_notifications_read_rpcs.sql");
    const sql = fs.readFileSync(sqlPath, "utf8");

    assert.match(sql, /create or replace function public\.get_unread_notification_count_for_user/i);
    assert.match(sql, /create or replace function public\.get_notifications_for_user/i);
    assert.match(sql, /security definer/i);
    assert.match(sql, /set search_path = ''/i);
    assert.match(sql, /least\(greatest\(coalesce\(p_limit, 30\), 1\), 100\)/i);

    assert.match(
      sql,
      /revoke all on function public\.get_unread_notification_count_for_user\(uuid\) from public, anon, authenticated/i,
    );
    assert.match(
      sql,
      /grant execute on function public\.get_unread_notification_count_for_user\(uuid\) to service_role/i,
    );
    assert.match(
      sql,
      /revoke all on function public\.get_notifications_for_user\(uuid, integer, boolean\) from public, anon, authenticated/i,
    );
    assert.match(
      sql,
      /grant execute on function public\.get_notifications_for_user\(uuid, integer, boolean\) to service_role/i,
    );

    // No table grants, policy changes, email fields, or raw payload leakage
    assert.equal(/grant\s+(select|insert|update|delete|all)\s+on\s+/i.test(sql), false);
    assert.equal(/alter\s+table|create\s+policy|drop\s+policy/i.test(sql), false);
    assert.equal(/\bemail\b/i.test(sql), false);
    assert.equal(/\bn\.payload\b/i.test(sql), false);

    // Service must not use adminClient.from(...)
    const serviceSrc = fs.readFileSync(path.resolve("src/lib/notifications/service.ts"), "utf8");
    assert.equal(/adminClient\.from\s*\(/i.test(serviceSrc), false);
  });
});
