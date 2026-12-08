import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

import {
  consumeDurableFriendRateLimit,
  createFriendsRateLimiter,
} from "../src/lib/friends/rate-limit.ts";
import {
  getFriendsOverview,
  lookupUserByExactUsername,
  mutateFriendship,
  sendFriendRequest,
} from "../src/lib/friends/service.ts";

const USER_A = "11111111-1111-4111-8111-111111111111";
const USER_B = "22222222-2222-4222-8222-222222222222";
const USER_C = "33333333-3333-4333-8333-333333333333";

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
  created_at: string;
  updated_at: string;
  accepted_at: string | null;
}

interface MockNotification {
  id: string;
  user_id: string;
  kind:
    | "match_claim_invite"
    | "match_claim_accepted"
    | "match_claim_declined"
    | "friend_request_received"
    | "friend_request_accepted";
  invitation_id: string | null;
  friendship_id: string | null;
  payload: Record<string, unknown>;
}

interface MockClaimInvitation {
  id: string;
  scope: "match" | "tournament";
  host_user_id: string;
  recipient_user_id: string;
  seat_index: number;
  status: "pending" | "accepted" | "declined" | "expired" | "revoked";
}

function createInMemoryFriendsBackend(options?: {
  initialNowMs?: number;
  durableRateLimits?: { username_lookup: number; friend_request: number; windowMs: number };
}) {
  let nowMs = options?.initialNowMs ?? Date.UTC(2026, 11, 5, 10, 0, 0);
  const advanceTime = (ms: number) => {
    nowMs += ms;
  };
  const isoNow = () => new Date(nowMs).toISOString();

  const limits = options?.durableRateLimits ?? {
    username_lookup: 20,
    friend_request: 15,
    windowMs: 60_000,
  };

  const profiles: MockProfile[] = [
    {
      id: USER_A,
      username: "pavilion_skipper",
      display_name: "Skipper A",
      avatar_url: null,
      email: "skipper@private.test",
    },
    {
      id: USER_B,
      username: "Willow_Batter",
      display_name: "Batter B",
      avatar_url: "https://example.com/b.png",
      email: "batter@private.test",
    },
    {
      id: USER_C,
      username: "WillowxBatter",
      display_name: "Lookalike C",
      avatar_url: null,
      email: "lookalike@private.test",
    },
  ];

  const friendships: MockFriendship[] = [];
  const notifications: MockNotification[] = [];
  const claimInvitations: MockClaimInvitation[] = [];
  const rateBuckets = new Map<string, { windowStartMs: number; count: number }>();

  let friendshipSeq = 1;
  let notificationSeq = 1;
  let invitationSeq = 1;

  const pair = (a: string, b: string): [string, string] => (a < b ? [a, b] : [b, a]);

  const areFriends = (a: string, b: string): boolean => {
    const [low, high] = pair(a, b);
    const row = friendships.find((f) => f.user_low_id === low && f.user_high_id === high);
    return row?.status === "accepted";
  };

  const buildPublicPayload = (friendshipId: string, actor: MockProfile) => ({
    friendship_id: friendshipId,
    actor_user_id: actor.id,
    actor_username: actor.username,
    actor_display_name: actor.display_name,
    actor_avatar_url: actor.avatar_url,
  });

  const adminClient = {
    rpc: async (fnName: string, params: Record<string, unknown>) => {
      if (fnName === "consume_friend_rate_limit") {
        const userId = String(params["p_user_id"] ?? "");
        const bucket = String(params["p_bucket"] ?? "");
        const max =
          bucket === "username_lookup"
            ? limits.username_lookup
            : bucket === "friend_request"
              ? limits.friend_request
              : 0;
        if (!max) {
          return { data: null, error: { message: `Invalid friend rate-limit bucket: ${bucket}` } };
        }
        const key = `${userId}:${bucket}`;
        const existing = rateBuckets.get(key);
        if (!existing || existing.windowStartMs <= nowMs - limits.windowMs) {
          rateBuckets.set(key, { windowStartMs: nowMs, count: 1 });
          return {
            data: [{ allowed: true, remaining: Math.max(0, max - 1), retry_after_seconds: 0 }],
            error: null,
          };
        }
        if (existing.count >= max) {
          const retryAfterSeconds = Math.max(
            1,
            Math.ceil((existing.windowStartMs + limits.windowMs - nowMs) / 1000),
          );
          return {
            data: [{ allowed: false, remaining: 0, retry_after_seconds: retryAfterSeconds }],
            error: null,
          };
        }
        existing.count += 1;
        return {
          data: [
            {
              allowed: true,
              remaining: Math.max(0, max - existing.count),
              retry_after_seconds: 0,
            },
          ],
          error: null,
        };
      }

      if (fnName === "lookup_profile_by_exact_username") {
        const raw = String(params["p_username"] ?? "")
          .trim()
          .replace(/^@/, "");
        const match = profiles.find((p) => p.username.toLowerCase() === raw.toLowerCase());
        return {
          data: match
            ? [
                {
                  id: match.id,
                  username: match.username,
                  display_name: match.display_name,
                  avatar_url: match.avatar_url,
                },
              ]
            : [],
          error: null,
        };
      }

      if (fnName === "send_friend_request") {
        const reqId = String(params["p_requester_id"]);
        const addId = String(params["p_addressee_id"]);
        if (reqId === addId) {
          return {
            data: [
              {
                ok: false,
                friendship_id: null,
                status: "invalid",
                error_code: "CANNOT_FRIEND_SELF",
              },
            ],
            error: null,
          };
        }
        const requester = profiles.find((p) => p.id === reqId);
        const addressee = profiles.find((p) => p.id === addId);
        if (!requester || !addressee) {
          return {
            data: [
              { ok: false, friendship_id: null, status: "not_found", error_code: "USER_NOT_FOUND" },
            ],
            error: null,
          };
        }

        const [low, high] = pair(reqId, addId);
        const existing = friendships.find((f) => f.user_low_id === low && f.user_high_id === high);
        if (!existing) {
          const ts = isoNow();
          const row: MockFriendship = {
            id: `aaaaaaaa-aaaa-4aaa-8aaa-${String(friendshipSeq++).padStart(12, "0")}`,
            user_low_id: low,
            user_high_id: high,
            requester_id: reqId,
            addressee_id: addId,
            status: "pending",
            created_at: ts,
            updated_at: ts,
            accepted_at: null,
          };
          friendships.push(row);
          notifications.push({
            id: `nnnnnnnn-nnnn-4nnn-8nnn-${String(notificationSeq++).padStart(12, "0")}`,
            user_id: addId,
            kind: "friend_request_received",
            invitation_id: null,
            friendship_id: row.id,
            payload: buildPublicPayload(row.id, requester),
          });
          return {
            data: [{ ok: true, friendship_id: row.id, status: "pending", error_code: null }],
            error: null,
          };
        }

        if (existing.status === "accepted") {
          return {
            data: [
              {
                ok: false,
                friendship_id: existing.id,
                status: "accepted",
                error_code: "ALREADY_FRIENDS",
              },
            ],
            error: null,
          };
        }

        if (existing.status === "pending") {
          return {
            data: [
              {
                ok: false,
                friendship_id: existing.id,
                status: "pending",
                error_code:
                  existing.requester_id === reqId
                    ? "REQUEST_ALREADY_SENT"
                    : "INCOMING_REQUEST_EXISTS",
              },
            ],
            error: null,
          };
        }

        // Reactivate preserving created_at while refreshing updated_at
        existing.requester_id = reqId;
        existing.addressee_id = addId;
        existing.status = "pending";
        existing.accepted_at = null;
        existing.updated_at = isoNow();
        notifications.push({
          id: `nnnnnnnn-nnnn-4nnn-8nnn-${String(notificationSeq++).padStart(12, "0")}`,
          user_id: addId,
          kind: "friend_request_received",
          invitation_id: null,
          friendship_id: existing.id,
          payload: buildPublicPayload(existing.id, requester),
        });
        return {
          data: [{ ok: true, friendship_id: existing.id, status: "pending", error_code: null }],
          error: null,
        };
      }

      if (fnName === "accept_friend_request") {
        const id = String(params["p_friendship_id"]);
        const actorId = String(params["p_actor_id"]);
        const row = friendships.find((f) => f.id === id);
        if (!row || row.addressee_id !== actorId) {
          return {
            data: [
              {
                ok: false,
                friendship_id: null,
                status: "not_found",
                error_code: "REQUEST_NOT_FOUND",
              },
            ],
            error: null,
          };
        }
        if (row.status !== "pending") {
          return {
            data: [
              {
                ok: false,
                friendship_id: row.id,
                status: row.status,
                error_code: "REQUEST_NOT_PENDING",
              },
            ],
            error: null,
          };
        }
        const actor = profiles.find((p) => p.id === actorId)!;
        const ts = isoNow();
        row.status = "accepted";
        row.accepted_at = ts;
        row.updated_at = ts;
        notifications.push({
          id: `nnnnnnnn-nnnn-4nnn-8nnn-${String(notificationSeq++).padStart(12, "0")}`,
          user_id: row.requester_id,
          kind: "friend_request_accepted",
          invitation_id: null,
          friendship_id: row.id,
          payload: buildPublicPayload(row.id, actor),
        });
        return {
          data: [{ ok: true, friendship_id: row.id, status: "accepted", error_code: null }],
          error: null,
        };
      }

      if (fnName === "reject_friend_request") {
        const id = String(params["p_friendship_id"]);
        const actorId = String(params["p_actor_id"]);
        const row = friendships.find((f) => f.id === id);
        if (!row || row.addressee_id !== actorId) {
          return {
            data: [
              {
                ok: false,
                friendship_id: null,
                status: "not_found",
                error_code: "REQUEST_NOT_FOUND",
              },
            ],
            error: null,
          };
        }
        if (row.status !== "pending") {
          return {
            data: [
              {
                ok: false,
                friendship_id: row.id,
                status: row.status,
                error_code: "REQUEST_NOT_PENDING",
              },
            ],
            error: null,
          };
        }
        row.status = "rejected";
        row.accepted_at = null;
        row.updated_at = isoNow();
        return {
          data: [{ ok: true, friendship_id: row.id, status: "rejected", error_code: null }],
          error: null,
        };
      }

      if (fnName === "cancel_friend_request") {
        const id = String(params["p_friendship_id"]);
        const actorId = String(params["p_actor_id"]);
        const row = friendships.find((f) => f.id === id);
        if (!row || row.requester_id !== actorId) {
          return {
            data: [
              {
                ok: false,
                friendship_id: null,
                status: "not_found",
                error_code: "REQUEST_NOT_FOUND",
              },
            ],
            error: null,
          };
        }
        if (row.status !== "pending") {
          return {
            data: [
              {
                ok: false,
                friendship_id: row.id,
                status: row.status,
                error_code: "REQUEST_NOT_PENDING",
              },
            ],
            error: null,
          };
        }
        row.status = "cancelled";
        row.accepted_at = null;
        row.updated_at = isoNow();
        return {
          data: [{ ok: true, friendship_id: row.id, status: "cancelled", error_code: null }],
          error: null,
        };
      }

      if (fnName === "remove_friend") {
        const id = String(params["p_friendship_id"]);
        const actorId = String(params["p_actor_id"]);
        const row = friendships.find((f) => f.id === id);
        if (!row || (row.user_low_id !== actorId && row.user_high_id !== actorId)) {
          return {
            data: [
              {
                ok: false,
                friendship_id: null,
                status: "not_found",
                error_code: "FRIENDSHIP_NOT_FOUND",
              },
            ],
            error: null,
          };
        }
        if (row.status !== "accepted") {
          return {
            data: [
              { ok: false, friendship_id: row.id, status: row.status, error_code: "NOT_FRIENDS" },
            ],
            error: null,
          };
        }
        row.status = "removed";
        row.accepted_at = null;
        row.updated_at = isoNow();

        // Revoke any pending claim invitations between the pair in either direction
        for (const inv of claimInvitations) {
          const samePair =
            (inv.host_user_id === row.user_low_id && inv.recipient_user_id === row.user_high_id) ||
            (inv.host_user_id === row.user_high_id && inv.recipient_user_id === row.user_low_id);
          if (samePair && inv.status === "pending") {
            inv.status = "revoked";
          }
        }

        return {
          data: [{ ok: true, friendship_id: row.id, status: "removed", error_code: null }],
          error: null,
        };
      }

      if (fnName === "create_or_resend_claim_invitation") {
        const host = String(params["p_host_user_id"]);
        const recipient = String(params["p_recipient_user_id"]);
        const scope = (params["p_scope"] as "match" | "tournament") ?? "match";
        const seatIndex = Number(params["p_seat_index"] ?? 1);
        if (!areFriends(host, recipient)) {
          return {
            data: null,
            error: { message: "Claim invitations can only be sent to accepted friends" },
          };
        }
        const inv: MockClaimInvitation = {
          id: `bbbbbbbb-bbbb-4bbb-8bbb-${String(invitationSeq++).padStart(12, "0")}`,
          scope,
          host_user_id: host,
          recipient_user_id: recipient,
          seat_index: seatIndex,
          status: "pending",
        };
        claimInvitations.push(inv);
        notifications.push({
          id: `nnnnnnnn-nnnn-4nnn-8nnn-${String(notificationSeq++).padStart(12, "0")}`,
          user_id: recipient,
          kind: "match_claim_invite",
          invitation_id: inv.id,
          friendship_id: null,
          payload: { scope, seat_index: seatIndex },
        });
        return { data: inv.id, error: null };
      }

      if (fnName === "accept_claim_invitation") {
        const invId = String(params["p_invitation_id"]);
        const recipientId = String(params["p_recipient_user_id"]);
        const inv = claimInvitations.find((c) => c.id === invId);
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
        if (!areFriends(inv.host_user_id, recipientId)) {
          return {
            data: [{ ok: false, status: inv.status, error_code: "NOT_FRIENDS" }],
            error: null,
          };
        }
        inv.status = "accepted";
        notifications.push({
          id: `nnnnnnnn-nnnn-4nnn-8nnn-${String(notificationSeq++).padStart(12, "0")}`,
          user_id: inv.host_user_id,
          kind: "match_claim_accepted",
          invitation_id: inv.id,
          friendship_id: null,
          payload: { scope: inv.scope, seat_index: inv.seat_index, recipient_user_id: recipientId },
        });
        return {
          data: [{ ok: true, status: "accepted", error_code: null }],
          error: null,
        };
      }

      if (fnName === "get_friendship_status_for_pair") {
        const actorId = String(params["p_actor_id"] ?? "");
        const otherId = String(params["p_other_user_id"] ?? "");
        if (!actorId || !otherId) {
          return { data: [{ friendship_id: null, relationship: "none" }], error: null };
        }
        if (actorId === otherId) {
          return { data: [{ friendship_id: null, relationship: "self" }], error: null };
        }
        const [low, high] = pair(actorId, otherId);
        const row = friendships.find((f) => f.user_low_id === low && f.user_high_id === high);
        if (!row) {
          return { data: [{ friendship_id: null, relationship: "none" }], error: null };
        }
        if (row.status === "accepted") {
          return { data: [{ friendship_id: row.id, relationship: "friends" }], error: null };
        }
        if (row.status === "pending") {
          return {
            data: [
              {
                friendship_id: row.id,
                relationship:
                  row.requester_id === actorId ? "outgoing_pending" : "incoming_pending",
              },
            ],
            error: null,
          };
        }
        return { data: [{ friendship_id: null, relationship: "none" }], error: null };
      }

      if (fnName === "get_friends_overview_for_user") {
        const userId = String(params["p_user_id"] ?? "");
        const selfExists = profiles.some((p) => p.id === userId);
        if (!userId || !selfExists) {
          return { data: [], error: null };
        }
        const rows = friendships
          .filter(
            (f) =>
              (f.user_low_id === userId || f.user_high_id === userId) &&
              (f.status === "pending" || f.status === "accepted"),
          )
          .sort((a, b) => (a.updated_at < b.updated_at ? 1 : -1))
          .map((f) => {
            const otherId = f.user_low_id === userId ? f.user_high_id : f.user_low_id;
            const other = profiles.find((p) => p.id === otherId)!;
            return {
              friendship_id: f.id,
              status: f.status,
              requester_id: f.requester_id,
              addressee_id: f.addressee_id,
              created_at: f.created_at,
              updated_at: f.updated_at,
              accepted_at: f.accepted_at,
              other_user_id: other.id,
              other_username: other.username,
              other_display_name: other.display_name,
              other_avatar_url: other.avatar_url,
            };
          });
        return { data: rows, error: null };
      }

      throw new Error(`Unexpected RPC ${fnName}`);
    },
    from: (table: string) => {
      throw new Error(`Direct table access to "${table}" is forbidden; use narrow read RPCs`);
    },
  };

  return { adminClient, friendships, notifications, claimInvitations, areFriends, advanceTime };
}

describe("Phase 1B.5a — Friends Foundation, Notifications, Claims & Durable Rate Limits", () => {
  it("supports exact case-insensitive username lookup with optional @ and hides private fields", async () => {
    const { adminClient } = createInMemoryFriendsBackend();

    const res = await lookupUserByExactUsername(
      { username: " @willow_batter " },
      { authenticatedUserId: USER_A, adminClient: adminClient as never },
    );

    assert.equal(res.ok, true);
    if (res.ok) {
      assert.equal(res.profile.id, USER_B);
      assert.equal(res.profile.username, "Willow_Batter");
      assert.equal(res.profile.displayName, "Batter B");
      assert.equal(res.relationship, "none");
      assert.equal((res.profile as unknown as Record<string, unknown>)["email"], undefined);
    }

    // Underscore must not act as wildcard matching WillowxBatter
    const exactCheck = await lookupUserByExactUsername(
      { username: "willow_batter" },
      { authenticatedUserId: USER_A, adminClient: adminClient as never },
    );
    assert.equal(exactCheck.ok, true);
    if (exactCheck.ok) {
      assert.equal(exactCheck.profile.id, USER_B);
    }
  });

  it("rejects invalid usernames, extra fields, and unauthenticated callers", async () => {
    const { adminClient } = createInMemoryFriendsBackend();

    const unauth = await lookupUserByExactUsername(
      { username: "Willow_Batter" },
      { authenticatedUserId: null, adminClient: adminClient as never },
    );
    assert.equal(unauth.ok, false);
    if (!unauth.ok) assert.equal(unauth.code, "UNAUTHENTICATED");

    const unauthOverview = await getFriendsOverview({
      authenticatedUserId: null,
      adminClient: adminClient as never,
    });
    assert.equal(unauthOverview.ok, false);

    for (const bad of [
      "ab",
      "@ab",
      "@ space",
      "bad name",
      "wild%card",
      "a@b",
      "@@double",
      "x".repeat(25),
    ]) {
      const res = await lookupUserByExactUsername(
        { username: bad },
        { authenticatedUserId: USER_A, adminClient: adminClient as never },
      );
      assert.equal(res.ok, false, `Expected "${bad}" to be rejected`);
    }

    const extraField = await sendFriendRequest(
      { username: "Willow_Batter", requesterId: USER_C },
      { authenticatedUserId: USER_A, adminClient: adminClient as never },
    );
    assert.equal(extraField.ok, false);
  });

  it("rejects self-requests and duplicate/conflicting pending requests", async () => {
    const { adminClient, friendships } = createInMemoryFriendsBackend();

    const selfReq = await sendFriendRequest(
      { username: "@pavilion_skipper" },
      { authenticatedUserId: USER_A, adminClient: adminClient as never },
    );
    assert.equal(selfReq.ok, false);
    if (!selfReq.ok) assert.equal(selfReq.code, "VALIDATION_ERROR");

    const first = await sendFriendRequest(
      { username: "willow_batter" },
      { authenticatedUserId: USER_A, adminClient: adminClient as never },
    );
    assert.equal(first.ok, true);
    assert.equal(friendships.length, 1);

    const dup = await sendFriendRequest(
      { username: "Willow_Batter" },
      { authenticatedUserId: USER_A, adminClient: adminClient as never },
    );
    assert.equal(dup.ok, false);
    if (!dup.ok) assert.equal(dup.code, "CONFLICT");

    const reverse = await sendFriendRequest(
      { username: "pavilion_skipper" },
      { authenticatedUserId: USER_B, adminClient: adminClient as never },
    );
    assert.equal(reverse.ok, false);
    if (!reverse.ok) assert.equal(reverse.code, "CONFLICT");
    assert.equal(friendships.length, 1);
  });

  it("creates safe friend request & acceptance notifications and suppresses rejection notifications", async () => {
    const { adminClient, notifications } = createInMemoryFriendsBackend();

    const sent = await sendFriendRequest(
      { username: "Willow_Batter" },
      { authenticatedUserId: USER_A, adminClient: adminClient as never },
    );
    assert.equal(sent.ok, true);
    if (!sent.ok) return;

    assert.equal(notifications.length, 1);
    const reqNotif = notifications[0]!;
    assert.equal(reqNotif.user_id, USER_B);
    assert.equal(reqNotif.kind, "friend_request_received");
    assert.equal(reqNotif.friendship_id, sent.friendshipId);
    assert.equal(reqNotif.invitation_id, null);
    assert.equal(reqNotif.payload["actor_user_id"], USER_A);
    assert.equal(reqNotif.payload["actor_username"], "pavilion_skipper");
    assert.equal(reqNotif.payload["email"], undefined);

    // Reject creates NO notification
    await mutateFriendship(
      "reject",
      { friendshipId: sent.friendshipId },
      { authenticatedUserId: USER_B, adminClient: adminClient as never },
    );
    assert.equal(notifications.length, 1);

    // Re-send creates fresh request notification; accept notifies original sender
    const reSent = await sendFriendRequest(
      { username: "Willow_Batter" },
      { authenticatedUserId: USER_A, adminClient: adminClient as never },
    );
    assert.equal(reSent.ok, true);
    assert.equal(notifications.length, 2);

    await mutateFriendship(
      "accept",
      { friendshipId: sent.friendshipId },
      { authenticatedUserId: USER_B, adminClient: adminClient as never },
    );
    assert.equal(notifications.length, 3);
    const accNotif = notifications[2]!;
    assert.equal(accNotif.user_id, USER_A);
    assert.equal(accNotif.kind, "friend_request_accepted");
    assert.equal(accNotif.friendship_id, sent.friendshipId);
    assert.equal(accNotif.payload["actor_user_id"], USER_B);
    assert.equal(accNotif.payload["actor_username"], "Willow_Batter");
    assert.equal(accNotif.payload["email"], undefined);
  });

  it("preserves created_at on reactivation while surfacing updated_at as requestedAt and acceptedAt when accepted", async () => {
    const { adminClient, friendships, advanceTime } = createInMemoryFriendsBackend();

    const first = await sendFriendRequest(
      { username: "Willow_Batter" },
      { authenticatedUserId: USER_A, adminClient: adminClient as never },
    );
    assert.equal(first.ok, true);
    if (!first.ok) return;

    const initialCreatedAt = friendships[0]!.created_at;

    advanceTime(60_000);
    await mutateFriendship(
      "reject",
      { friendshipId: first.friendshipId },
      { authenticatedUserId: USER_B, adminClient: adminClient as never },
    );

    advanceTime(3_600_000);
    const second = await sendFriendRequest(
      { username: "Willow_Batter" },
      { authenticatedUserId: USER_A, adminClient: adminClient as never },
    );
    assert.equal(second.ok, true);

    assert.equal(friendships[0]!.created_at, initialCreatedAt);
    assert.notEqual(friendships[0]!.updated_at, initialCreatedAt);

    const overviewA = await getFriendsOverview({
      authenticatedUserId: USER_A,
      adminClient: adminClient as never,
    });
    assert.equal(overviewA.ok, true);
    if (overviewA.ok) {
      const outItem = overviewA.overview.outgoingRequests[0]!;
      assert.equal(outItem.createdAt, initialCreatedAt);
      assert.equal(outItem.requestedAt, friendships[0]!.updated_at);
      assert.equal(outItem.updatedAt, friendships[0]!.updated_at);
      assert.notEqual(outItem.requestedAt, outItem.createdAt);
    }

    advanceTime(600_000);
    await mutateFriendship(
      "accept",
      { friendshipId: first.friendshipId },
      { authenticatedUserId: USER_B, adminClient: adminClient as never },
    );

    const acceptedOverview = await getFriendsOverview({
      authenticatedUserId: USER_A,
      adminClient: adminClient as never,
    });
    assert.equal(acceptedOverview.ok, true);
    if (acceptedOverview.ok) {
      assert.equal(acceptedOverview.overview.friends[0]!.acceptedAt, friendships[0]!.accepted_at);
    }
  });

  it("enforces mutual friendship on claim creation, revokes pending claim invitations on unfriend, and blocks stale accept", async () => {
    const { adminClient, claimInvitations, areFriends } = createInMemoryFriendsBackend();

    // Non-friend rejected
    const nonFriendInvite = await adminClient.rpc("create_or_resend_claim_invitation", {
      p_host_user_id: USER_A,
      p_scope: "match",
      p_seat_index: 1,
      p_recipient_user_id: USER_B,
    });
    assert.ok(nonFriendInvite.error);
    assert.match(nonFriendInvite.error.message, /accepted friends/i);

    const sent = await sendFriendRequest(
      { username: "Willow_Batter" },
      { authenticatedUserId: USER_A, adminClient: adminClient as never },
    );
    assert.equal(sent.ok, true);
    if (!sent.ok) return;

    await mutateFriendship(
      "accept",
      { friendshipId: sent.friendshipId },
      { authenticatedUserId: USER_B, adminClient: adminClient as never },
    );
    assert.equal(areFriends(USER_A, USER_B), true);

    // Pending claim invitations created in both directions while friends
    const invAB = await adminClient.rpc("create_or_resend_claim_invitation", {
      p_host_user_id: USER_A,
      p_scope: "match",
      p_seat_index: 1,
      p_recipient_user_id: USER_B,
    });
    const invBA = await adminClient.rpc("create_or_resend_claim_invitation", {
      p_host_user_id: USER_B,
      p_scope: "tournament",
      p_seat_index: 2,
      p_recipient_user_id: USER_A,
    });
    assert.equal(invAB.error, null);
    assert.equal(invBA.error, null);

    // Also add an unrelated accepted friendship & invitation between A and C (must NOT be revoked)
    const sentAC = await sendFriendRequest(
      { username: "WillowxBatter" },
      { authenticatedUserId: USER_A, adminClient: adminClient as never },
    );
    if (sentAC.ok) {
      await mutateFriendship(
        "accept",
        { friendshipId: sentAC.friendshipId },
        { authenticatedUserId: USER_C, adminClient: adminClient as never },
      );
    }
    const invAC = await adminClient.rpc("create_or_resend_claim_invitation", {
      p_host_user_id: USER_A,
      p_scope: "match",
      p_seat_index: 1,
      p_recipient_user_id: USER_C,
    });
    assert.equal(invAC.error, null);

    // Removing friendship A<->B revokes pending A->B and B->A invitations, preserves A->C
    const removed = await mutateFriendship(
      "remove",
      { friendshipId: sent.friendshipId },
      { authenticatedUserId: USER_A, adminClient: adminClient as never },
    );
    assert.equal(removed.ok, true);
    assert.equal(areFriends(USER_A, USER_B), false);

    assert.equal(claimInvitations.find((c) => c.id === invAB.data)?.status, "revoked");
    assert.equal(claimInvitations.find((c) => c.id === invBA.data)?.status, "revoked");
    assert.equal(claimInvitations.find((c) => c.id === invAC.data)?.status, "pending");

    // Subsequent accept fails after unfriend
    const lateAccept = await adminClient.rpc("accept_claim_invitation", {
      p_invitation_id: invAB.data,
      p_recipient_user_id: USER_B,
    });
    assert.equal(lateAccept.data[0].ok, false);
    assert.equal(lateAccept.data[0].error_code, "INVITATION_NOT_PENDING");

    // Creating a new invitation after unfriend fails
    const removedInvite = await adminClient.rpc("create_or_resend_claim_invitation", {
      p_host_user_id: USER_A,
      p_scope: "match",
      p_seat_index: 1,
      p_recipient_user_id: USER_B,
    });
    assert.ok(removedInvite.error);

    // Even if an invitation remained pending artificially without active friendship, accept rejects with NOT_FRIENDS
    claimInvitations[0]!.status = "pending";
    const directAcceptNonFriend = await adminClient.rpc("accept_claim_invitation", {
      p_invitation_id: claimInvitations[0]!.id,
      p_recipient_user_id: USER_B,
    });
    assert.equal(directAcceptNonFriend.data[0].ok, false);
    assert.equal(directAcceptNonFriend.data[0].error_code, "NOT_FRIENDS");

    // Active friends (A & C) can still accept
    const activeAccept = await adminClient.rpc("accept_claim_invitation", {
      p_invitation_id: invAC.data,
      p_recipient_user_id: USER_C,
    });
    assert.equal(activeAccept.data[0].ok, true);
  });

  it("enforces durable shared Postgres rate limiting across serverless cold starts and fails closed on RPC error", async () => {
    const { adminClient, advanceTime } = createInMemoryFriendsBackend({
      durableRateLimits: { username_lookup: 3, friend_request: 2, windowMs: 60_000 },
    });

    // Simulate separate serverless cold-start instances (fresh local Maps each time, no shared memory)
    const worker1Limiter = createFriendsRateLimiter();
    const worker2Limiter = createFriendsRateLimiter();

    const r1 = await lookupUserByExactUsername(
      { username: "Willow_Batter" },
      {
        authenticatedUserId: USER_A,
        adminClient: adminClient as never,
        rateLimiter: worker1Limiter,
      },
    );
    const r2 = await lookupUserByExactUsername(
      { username: "Willow_Batter" },
      {
        authenticatedUserId: USER_A,
        adminClient: adminClient as never,
        rateLimiter: worker2Limiter,
      },
    );
    const r3 = await lookupUserByExactUsername(
      { username: "Willow_Batter" },
      {
        authenticatedUserId: USER_A,
        adminClient: adminClient as never,
        rateLimiter: createFriendsRateLimiter(),
      },
    );
    // 4th attempt from a fresh worker hits shared durable Postgres limit (max 3)
    const r4 = await lookupUserByExactUsername(
      { username: "Willow_Batter" },
      {
        authenticatedUserId: USER_A,
        adminClient: adminClient as never,
        rateLimiter: createFriendsRateLimiter(),
      },
    );

    assert.equal(r1.ok, true);
    assert.equal(r2.ok, true);
    assert.equal(r3.ok, true);
    assert.equal(r4.ok, false);
    if (!r4.ok) {
      assert.equal(r4.code, "RATE_LIMITED");
    }

    // Separate user still has full independent durable quota
    const otherUserLookup = await lookupUserByExactUsername(
      { username: "pavilion_skipper" },
      { authenticatedUserId: USER_B, adminClient: adminClient as never },
    );
    assert.equal(otherUserLookup.ok, true);

    // Durable window resets after 60s
    advanceTime(61_000);
    const afterWindow = await lookupUserByExactUsername(
      { username: "Willow_Batter" },
      { authenticatedUserId: USER_A, adminClient: adminClient as never },
    );
    assert.equal(afterWindow.ok, true);

    // Durable rate limit on friend requests (max 2 in test backend)
    const req1 = await sendFriendRequest(
      { username: "Willow_Batter" },
      { authenticatedUserId: USER_A, adminClient: adminClient as never },
    );
    const req2 = await sendFriendRequest(
      { username: "WillowxBatter" },
      { authenticatedUserId: USER_A, adminClient: adminClient as never },
    );
    const req3 = await sendFriendRequest(
      { username: "Willow_Batter" },
      { authenticatedUserId: USER_A, adminClient: adminClient as never },
    );
    assert.equal(req1.ok, true);
    assert.equal(req2.ok, true);
    assert.equal(req3.ok, false);
    if (!req3.ok) assert.equal(req3.code, "RATE_LIMITED");

    // Durable rate limiter fails closed on DB RPC failure
    const failingAdmin = {
      rpc: async () => ({ data: null, error: { message: "connection failure" } }),
    };
    const failClosed = await consumeDurableFriendRateLimit(failingAdmin as never, USER_A, "lookup");
    assert.equal(failClosed.ok, false);
    assert.equal(failClosed.allowed, false);

    const lookupFailClosed = await lookupUserByExactUsername(
      { username: "Willow_Batter" },
      { authenticatedUserId: USER_A, adminClient: failingAdmin as never },
    );
    assert.equal(lookupFailClosed.ok, false);
    if (!lookupFailClosed.ok) assert.equal(lookupFailClosed.code, "ACTION_ERROR");
  });

  it("verifies migration 0003 SQL security contracts for notifications, claims, locks, and durable limits", () => {
    const sqlPath = path.resolve("supabase/migrations/0003_create_friends.sql");
    const sql = fs.readFileSync(sqlPath, "utf8");

    assert.match(sql, /'friend_request_received'/);
    assert.match(sql, /'friend_request_accepted'/);
    assert.match(
      sql,
      /add column if not exists friendship_id uuid references public\.friendships/i,
    );
    assert.match(sql, /notifications_reference_consistent/);

    assert.match(sql, /create table if not exists public\.friend_rate_limits/i);
    assert.match(sql, /alter table public\.friend_rate_limits enable row level security/i);
    assert.match(sql, /revoke all on public\.friend_rate_limits from public, anon, authenticated/i);
    assert.match(sql, /create or replace function public\.consume_friend_rate_limit/i);
    assert.match(
      sql,
      /grant execute on function public\.consume_friend_rate_limit\(uuid, text\) to service_role/i,
    );

    assert.match(sql, /create or replace function public\.lock_user_pair/i);
    assert.match(sql, /create or replace function public\.accept_claim_invitation/i);
    assert.match(sql, /NOT_FRIENDS/);

    // reject_friend_request must NOT insert notifications
    const rejectBlock = sql.match(
      /create or replace function public\.reject_friend_request[\s\S]*?grant execute on function public\.reject_friend_request/,
    );
    assert.ok(rejectBlock);
    assert.equal(/insert into public\.notifications/i.test(rejectBlock[0]!), false);
  });

  it("uses narrow read RPCs for overview and pair status without direct table reads or private data exposure", async () => {
    const { adminClient } = createInMemoryFriendsBackend();

    // Self lookup returns relationship="self" without calling pair-status or table selects
    const selfLookup = await lookupUserByExactUsername(
      { username: "pavilion_skipper" },
      { authenticatedUserId: USER_A, adminClient: adminClient as never },
    );
    assert.equal(selfLookup.ok, true);
    if (selfLookup.ok) {
      assert.equal(selfLookup.relationship, "self");
      assert.equal(selfLookup.friendshipId, null);
    }

    // Outgoing & incoming pending status via get_friendship_status_for_pair
    const sent = await sendFriendRequest(
      { username: "Willow_Batter" },
      { authenticatedUserId: USER_A, adminClient: adminClient as never },
    );
    assert.equal(sent.ok, true);
    if (!sent.ok) return;

    const lookupFromA = await lookupUserByExactUsername(
      { username: "Willow_Batter" },
      { authenticatedUserId: USER_A, adminClient: adminClient as never },
    );
    assert.equal(lookupFromA.ok, true);
    if (lookupFromA.ok) {
      assert.equal(lookupFromA.relationship, "outgoing_pending");
      assert.equal(lookupFromA.friendshipId, sent.friendshipId);
    }

    const lookupFromB = await lookupUserByExactUsername(
      { username: "pavilion_skipper" },
      { authenticatedUserId: USER_B, adminClient: adminClient as never },
    );
    assert.equal(lookupFromB.ok, true);
    if (lookupFromB.ok) {
      assert.equal(lookupFromB.relationship, "incoming_pending");
      assert.equal(lookupFromB.friendshipId, sent.friendshipId);
    }

    // Unrelated USER_C sees empty overview (cannot see A<->B relationship)
    const overviewC = await getFriendsOverview({
      authenticatedUserId: USER_C,
      adminClient: adminClient as never,
    });
    assert.equal(overviewC.ok, true);
    if (overviewC.ok) {
      assert.equal(overviewC.overview.friends.length, 0);
      assert.equal(overviewC.overview.incomingRequests.length, 0);
      assert.equal(overviewC.overview.outgoingRequests.length, 0);
    }

    // Safe RPC error handling without exposing DB internals
    const rpcErrorClient = {
      rpc: async (fn: string) => {
        if (fn === "consume_friend_rate_limit") {
          return { data: [{ allowed: true, remaining: 19, retry_after_seconds: 0 }], error: null };
        }
        if (fn === "lookup_profile_by_exact_username") {
          return {
            data: [
              { id: USER_B, username: "Willow_Batter", display_name: "Batter B", avatar_url: null },
            ],
            error: null,
          };
        }
        return { data: null, error: { message: "internal relation error details" } };
      },
    };
    const overviewErr = await getFriendsOverview({
      authenticatedUserId: USER_A,
      adminClient: rpcErrorClient as never,
    });
    assert.equal(overviewErr.ok, false);
    if (!overviewErr.ok) {
      assert.equal(overviewErr.code, "ACTION_ERROR");
      assert.equal(overviewErr.error, "Unable to load friends list.");
    }

    const pairErr = await lookupUserByExactUsername(
      { username: "Willow_Batter" },
      { authenticatedUserId: USER_A, adminClient: rpcErrorClient as never },
    );
    assert.equal(pairErr.ok, false);
    if (!pairErr.ok) {
      assert.equal(pairErr.code, "ACTION_ERROR");
      assert.equal(pairErr.error, "Unable to check friendship status.");
    }
  });

  it("verifies migration 0004 SQL security contracts and preserves zero direct service_role table SELECT", () => {
    const sqlPath = path.resolve("supabase/migrations/0004_friends_read_rpcs.sql");
    const sql = fs.readFileSync(sqlPath, "utf8");

    assert.match(sql, /create or replace function public\.get_friends_overview_for_user/i);
    assert.match(sql, /create or replace function public\.get_friendship_status_for_pair/i);
    assert.match(sql, /security definer/i);
    assert.match(sql, /set search_path = ''/i);
    assert.match(
      sql,
      /revoke all on function public\.get_friends_overview_for_user\(uuid\) from public, anon, authenticated/i,
    );
    assert.match(
      sql,
      /grant execute on function public\.get_friends_overview_for_user\(uuid\) to service_role/i,
    );
    assert.match(
      sql,
      /revoke all on function public\.get_friendship_status_for_pair\(uuid, uuid\) from public, anon, authenticated/i,
    );
    assert.match(
      sql,
      /grant execute on function public\.get_friendship_status_for_pair\(uuid, uuid\) to service_role/i,
    );

    // Must NOT grant direct table SELECT to service_role, authenticated, anon, or public
    assert.equal(/grant\s+select\s+on\s+public\.(profiles|friendships)/i.test(sql), false);
    assert.equal(/\bemail\b/i.test(sql), false);
  });
});
