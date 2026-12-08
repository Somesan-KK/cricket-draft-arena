import type { SupabaseClient } from "@supabase/supabase-js";
import {
  consumeDurableFriendRateLimit,
  type FriendRateLimitActionBucket,
  type FriendsRateLimiter,
} from "./rate-limit";
import type {
  FriendListItem,
  FriendMutationResult,
  FriendRequestItem,
  FriendsOverviewResult,
  FriendshipRelationship,
  PublicFriendProfile,
  UsernameLookupResult,
} from "./types";
import {
  friendshipActionSchema,
  sendFriendRequestSchema,
  usernameLookupSchema,
  UUID_REGEX,
} from "./validation";

export interface FriendsServiceDeps {
  authenticatedUserId: string | null;
  adminClient: Pick<SupabaseClient, "rpc"> | null;
  rateLimiter?: FriendsRateLimiter;
}

interface LookupProfileRow {
  id: string;
  username: string;
  display_name: string;
  avatar_url: string | null;
}

interface PairStatusRpcRow {
  friendship_id: string | null;
  relationship: string;
}

interface FriendsOverviewRpcRow {
  friendship_id: string;
  status: string;
  requester_id: string;
  addressee_id: string;
  created_at: string;
  updated_at: string;
  accepted_at: string | null;
  other_user_id: string;
  other_username: string;
  other_display_name: string;
  other_avatar_url: string | null;
}

interface FriendRpcRow {
  ok: boolean;
  friendship_id: string | null;
  status: string;
  error_code: string | null;
}

function toPublicProfile(row: LookupProfileRow): PublicFriendProfile {
  return {
    id: row.id,
    username: row.username,
    displayName: row.display_name,
    avatarUrl: row.avatar_url ?? null,
  };
}

function mapRpcError(
  code: string | null | undefined,
  action: string,
): {
  code: "VALIDATION_ERROR" | "NOT_FOUND" | "CONFLICT" | "ACTION_ERROR";
  error: string;
} {
  switch (code) {
    case "CANNOT_FRIEND_SELF":
      return { code: "VALIDATION_ERROR", error: "You cannot send a friend request to yourself." };
    case "USER_NOT_FOUND":
      return { code: "NOT_FOUND", error: "No player found with that exact username." };
    case "ALREADY_FRIENDS":
      return { code: "CONFLICT", error: "You are already friends with this player." };
    case "REQUEST_ALREADY_SENT":
      return {
        code: "CONFLICT",
        error: "You already have a pending friend request to this player.",
      };
    case "INCOMING_REQUEST_EXISTS":
      return {
        code: "CONFLICT",
        error: "This player has already sent you a friend request. Check your incoming requests.",
      };
    case "REQUEST_NOT_FOUND":
    case "FRIENDSHIP_NOT_FOUND":
      return { code: "NOT_FOUND", error: "Friend request or friendship was not found." };
    case "REQUEST_NOT_PENDING":
      return { code: "CONFLICT", error: "This friend request is no longer pending." };
    case "NOT_FRIENDS":
      return { code: "CONFLICT", error: "You are no longer friends with this player." };
    default:
      return { code: "ACTION_ERROR", error: `Unable to ${action}. Please try again.` };
  }
}

function isAuthenticatedUuid(userId: string | null): userId is string {
  return Boolean(userId && UUID_REGEX.test(userId));
}

async function enforceRateLimit(
  userId: string,
  bucket: FriendRateLimitActionBucket,
  deps: FriendsServiceDeps,
  limitPrefix: string,
): Promise<{ ok: true } | { ok: false; code: "RATE_LIMITED" | "ACTION_ERROR"; error: string }> {
  if (deps.rateLimiter) {
    const localLimit = deps.rateLimiter.consume(userId, bucket);
    if (!localLimit.allowed) {
      return {
        ok: false,
        code: "RATE_LIMITED",
        error: `${limitPrefix} Try again in ${localLimit.retryAfterSeconds}s.`,
      };
    }
  }

  if (!deps.adminClient) {
    return {
      ok: false,
      code: "ACTION_ERROR",
      error: "Unable to verify request rate limit right now.",
    };
  }

  const durableLimit = await consumeDurableFriendRateLimit(deps.adminClient, userId, bucket);
  if (!durableLimit.ok) {
    return {
      ok: false,
      code: "ACTION_ERROR",
      error: "Unable to verify request rate limit right now.",
    };
  }
  if (!durableLimit.allowed) {
    return {
      ok: false,
      code: "RATE_LIMITED",
      error: `${limitPrefix} Try again in ${durableLimit.retryAfterSeconds}s.`,
    };
  }

  return { ok: true };
}

/**
 * Exact case-insensitive username lookup returning only public profile fields.
 */
export async function lookupUserByExactUsername(
  rawInput: unknown,
  deps: FriendsServiceDeps,
): Promise<UsernameLookupResult> {
  if (!isAuthenticatedUuid(deps.authenticatedUserId)) {
    return { ok: false, code: "UNAUTHENTICATED", error: "Sign in to search for friends." };
  }
  if (!deps.adminClient) {
    return {
      ok: false,
      code: "NOT_CONFIGURED",
      error: "Friends service is not configured in this environment.",
    };
  }

  const limit = await enforceRateLimit(
    deps.authenticatedUserId,
    "lookup",
    deps,
    "Too many username searches.",
  );
  if (!limit.ok) {
    return limit;
  }

  const parsed = usernameLookupSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      code: "VALIDATION_ERROR",
      error: parsed.error.issues[0]?.message ?? "Invalid username.",
    };
  }

  const { data, error } = await deps.adminClient.rpc("lookup_profile_by_exact_username", {
    p_username: parsed.data.username,
  });

  if (error) {
    return { ok: false, code: "ACTION_ERROR", error: "Unable to look up username right now." };
  }

  const row = (Array.isArray(data) ? data[0] : data) as LookupProfileRow | null | undefined;
  if (!row) {
    return {
      ok: false,
      code: "NOT_FOUND",
      error: "No player found with that exact username.",
    };
  }

  const profile = toPublicProfile(row);
  if (profile.id === deps.authenticatedUserId) {
    return {
      ok: true,
      profile,
      relationship: "self",
      friendshipId: null,
    };
  }

  const { data: relData, error: relError } = await deps.adminClient.rpc(
    "get_friendship_status_for_pair",
    {
      p_actor_id: deps.authenticatedUserId,
      p_other_user_id: profile.id,
    },
  );

  if (relError) {
    return { ok: false, code: "ACTION_ERROR", error: "Unable to check friendship status." };
  }

  const relRow = (Array.isArray(relData) ? relData[0] : relData) as
    PairStatusRpcRow | null | undefined;

  const validRelationships: readonly FriendshipRelationship[] = [
    "none",
    "self",
    "friends",
    "incoming_pending",
    "outgoing_pending",
  ];
  const relationship: FriendshipRelationship =
    relRow && validRelationships.includes(relRow.relationship as FriendshipRelationship)
      ? (relRow.relationship as FriendshipRelationship)
      : "none";
  const friendshipId =
    relationship === "friends" ||
    relationship === "incoming_pending" ||
    relationship === "outgoing_pending"
      ? (relRow?.friendship_id ?? null)
      : null;

  return {
    ok: true,
    profile,
    relationship,
    friendshipId,
  };
}

/**
 * Retrieve the signed-in user's accepted friends, incoming requests, and outgoing requests.
 */
export async function getFriendsOverview(deps: FriendsServiceDeps): Promise<FriendsOverviewResult> {
  if (!isAuthenticatedUuid(deps.authenticatedUserId)) {
    return { ok: false, code: "UNAUTHENTICATED", error: "Sign in to view your friends." };
  }
  if (!deps.adminClient) {
    return {
      ok: false,
      code: "NOT_CONFIGURED",
      error: "Friends service is not configured in this environment.",
    };
  }

  const uid = deps.authenticatedUserId;
  const { data: rows, error } = await deps.adminClient.rpc("get_friends_overview_for_user", {
    p_user_id: uid,
  });

  if (error) {
    return { ok: false, code: "ACTION_ERROR", error: "Unable to load friends list." };
  }

  const visibleRows = ((Array.isArray(rows) ? rows : []) as FriendsOverviewRpcRow[]).filter(
    (r) =>
      (r.requester_id === uid || r.addressee_id === uid) &&
      (r.status === "pending" || r.status === "accepted"),
  );

  const friends: FriendListItem[] = [];
  const incomingRequests: FriendRequestItem[] = [];
  const outgoingRequests: FriendRequestItem[] = [];

  for (const row of visibleRows) {
    const otherProfile: PublicFriendProfile = {
      id: row.other_user_id,
      username: row.other_username,
      displayName: row.other_display_name,
      avatarUrl: row.other_avatar_url ?? null,
    };

    if (row.status === "accepted") {
      friends.push({
        friendshipId: row.friendship_id,
        user: otherProfile,
        acceptedAt: row.accepted_at,
      });
    } else if (row.status === "pending") {
      const updatedAt = row.updated_at || row.created_at;
      if (row.addressee_id === uid) {
        incomingRequests.push({
          friendshipId: row.friendship_id,
          direction: "incoming",
          user: otherProfile,
          requestedAt: updatedAt,
          createdAt: row.created_at,
          updatedAt,
        });
      } else if (row.requester_id === uid) {
        outgoingRequests.push({
          friendshipId: row.friendship_id,
          direction: "outgoing",
          user: otherProfile,
          requestedAt: updatedAt,
          createdAt: row.created_at,
          updatedAt,
        });
      }
    }
  }

  return {
    ok: true,
    overview: { friends, incomingRequests, outgoingRequests },
  };
}

/**
 * Send a friend request to an exact registered username.
 */
export async function sendFriendRequest(
  rawInput: unknown,
  deps: FriendsServiceDeps,
): Promise<FriendMutationResult> {
  if (!isAuthenticatedUuid(deps.authenticatedUserId)) {
    return { ok: false, code: "UNAUTHENTICATED", error: "Sign in to send friend requests." };
  }
  if (!deps.adminClient) {
    return {
      ok: false,
      code: "NOT_CONFIGURED",
      error: "Friends service is not configured in this environment.",
    };
  }

  const limit = await enforceRateLimit(
    deps.authenticatedUserId,
    "request",
    deps,
    "Too many friend requests.",
  );
  if (!limit.ok) {
    return limit;
  }

  const parsed = sendFriendRequestSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      code: "VALIDATION_ERROR",
      error: parsed.error.issues[0]?.message ?? "Invalid username.",
    };
  }

  const { data: targetData, error: lookupError } = await deps.adminClient.rpc(
    "lookup_profile_by_exact_username",
    { p_username: parsed.data.username },
  );

  if (lookupError) {
    return { ok: false, code: "ACTION_ERROR", error: "Unable to resolve recipient username." };
  }

  const target = (Array.isArray(targetData) ? targetData[0] : targetData) as
    LookupProfileRow | null | undefined;
  if (!target) {
    return {
      ok: false,
      code: "NOT_FOUND",
      error: "No player found with that exact username.",
    };
  }

  if (target.id === deps.authenticatedUserId) {
    return {
      ok: false,
      code: "VALIDATION_ERROR",
      error: "You cannot send a friend request to yourself.",
    };
  }

  const { data, error } = await deps.adminClient.rpc("send_friend_request", {
    p_requester_id: deps.authenticatedUserId,
    p_addressee_id: target.id,
  });

  if (error) {
    return { ok: false, code: "ACTION_ERROR", error: "Unable to send friend request." };
  }

  const row = (Array.isArray(data) ? data[0] : data) as FriendRpcRow | null | undefined;
  if (!row) {
    return { ok: false, code: "ACTION_ERROR", error: "Unexpected response sending request." };
  }
  if (!row.ok || !row.friendship_id) {
    const mapped = mapRpcError(row.error_code, "send friend request");
    return { ok: false, code: mapped.code, error: mapped.error };
  }

  return {
    ok: true,
    friendshipId: row.friendship_id,
    status: row.status,
  };
}

export type FriendshipMutationKind = "accept" | "reject" | "cancel" | "remove";

const RPC_BY_ACTION: Record<FriendshipMutationKind, string> = {
  accept: "accept_friend_request",
  reject: "reject_friend_request",
  cancel: "cancel_friend_request",
  remove: "remove_friend",
};

/**
 * Execute an authenticated friendship state transition (accept, reject, cancel, or remove).
 */
export async function mutateFriendship(
  action: FriendshipMutationKind,
  rawInput: unknown,
  deps: FriendsServiceDeps,
): Promise<FriendMutationResult> {
  if (!isAuthenticatedUuid(deps.authenticatedUserId)) {
    return { ok: false, code: "UNAUTHENTICATED", error: "Sign in to manage friends." };
  }
  if (!deps.adminClient) {
    return {
      ok: false,
      code: "NOT_CONFIGURED",
      error: "Friends service is not configured in this environment.",
    };
  }

  const parsed = friendshipActionSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      code: "VALIDATION_ERROR",
      error: parsed.error.issues[0]?.message ?? "Invalid friendship identifier.",
    };
  }

  const rpcName = RPC_BY_ACTION[action];
  const { data, error } = await deps.adminClient.rpc(rpcName, {
    p_friendship_id: parsed.data.friendshipId,
    p_actor_id: deps.authenticatedUserId,
  });

  if (error) {
    return { ok: false, code: "ACTION_ERROR", error: `Unable to ${action} friend request.` };
  }

  const row = (Array.isArray(data) ? data[0] : data) as FriendRpcRow | null | undefined;
  if (!row) {
    return { ok: false, code: "ACTION_ERROR", error: "Unexpected response updating friendship." };
  }
  if (!row.ok || !row.friendship_id) {
    const mapped = mapRpcError(row.error_code, `${action} friendship`);
    return { ok: false, code: mapped.code, error: mapped.error };
  }

  return {
    ok: true,
    friendshipId: row.friendship_id,
    status: row.status,
  };
}
