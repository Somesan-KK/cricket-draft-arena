import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  ClaimNotificationKind,
  FriendNotificationKind,
  MarkAllNotificationsReadResult,
  MarkNotificationReadResult,
  NotificationActor,
  NotificationClaimScope,
  NotificationFriendshipStatus,
  NotificationInvitationStatus,
  NotificationItem,
  NotificationKind,
  NotificationsListResult,
  UnreadNotificationCountResult,
} from "./types";
import {
  listNotificationsSchema,
  markAllNotificationsReadSchema,
  markNotificationReadSchema,
  UUID_REGEX,
} from "./validation";

export interface NotificationsReadDeps {
  authenticatedUserId: string | null;
  adminClient: Pick<SupabaseClient, "rpc"> | null;
}

export interface NotificationsWriteDeps {
  authenticatedUserId: string | null;
  userClient: Pick<SupabaseClient, "from"> | null;
}

interface NotificationRpcRow {
  id: string;
  kind: string;
  read_at: string | null;
  created_at: string;
  friendship_id: string | null;
  friendship_status: string | null;
  invitation_id: string | null;
  invitation_scope: string | null;
  invitation_match_id: string | null;
  invitation_tournament_id: string | null;
  invitation_seat_index: number | null;
  invitation_status: string | null;
  invitation_expires_at: string | null;
  actor_user_id: string | null;
  actor_username: string | null;
  actor_display_name: string | null;
  actor_avatar_url: string | null;
}

const FRIEND_KINDS = new Set<FriendNotificationKind>([
  "friend_request_received",
  "friend_request_accepted",
]);

const CLAIM_KINDS = new Set<ClaimNotificationKind>([
  "match_claim_invite",
  "match_claim_accepted",
  "match_claim_declined",
]);

const FRIENDSHIP_STATUSES = new Set<NotificationFriendshipStatus>([
  "pending",
  "accepted",
  "rejected",
  "cancelled",
  "removed",
]);

const INVITATION_STATUSES = new Set<NotificationInvitationStatus>([
  "pending",
  "accepted",
  "declined",
  "expired",
  "revoked",
]);

function isAuthenticatedUuid(userId: string | null): userId is string {
  return Boolean(userId && UUID_REGEX.test(userId));
}

function toNotificationActor(row: NotificationRpcRow): NotificationActor | null {
  if (!row.actor_user_id || !row.actor_username || !row.actor_display_name) {
    return null;
  }
  return {
    id: row.actor_user_id,
    username: row.actor_username,
    displayName: row.actor_display_name,
    avatarUrl: row.actor_avatar_url ?? null,
  };
}

function normalizeFriendshipStatus(raw: string | null): NotificationFriendshipStatus {
  if (raw && FRIENDSHIP_STATUSES.has(raw as NotificationFriendshipStatus)) {
    return raw as NotificationFriendshipStatus;
  }
  return "unknown";
}

function normalizeInvitationStatus(raw: string | null): NotificationInvitationStatus {
  if (raw && INVITATION_STATUSES.has(raw as NotificationInvitationStatus)) {
    return raw as NotificationInvitationStatus;
  }
  return "unknown";
}

function normalizeClaimScope(raw: string | null): NotificationClaimScope | null {
  if (raw === "match" || raw === "tournament") {
    return raw;
  }
  return null;
}

function mapNotificationRow(row: NotificationRpcRow): NotificationItem | null {
  const kind = row.kind as NotificationKind;
  const actor = toNotificationActor(row);
  const isRead = Boolean(row.read_at);

  if (FRIEND_KINDS.has(kind as FriendNotificationKind)) {
    const friendKind = kind as FriendNotificationKind;
    const friendshipId = row.friendship_id ?? null;
    return {
      id: row.id,
      kind: friendKind,
      isRead,
      readAt: row.read_at ?? null,
      createdAt: row.created_at,
      actor,
      friendship: {
        friendshipId,
        status: normalizeFriendshipStatus(row.friendship_status),
      },
      target: {
        kind: "friends_route",
        path: "/friends",
        tab: friendKind === "friend_request_received" ? "incoming" : "friends",
        friendshipId,
      },
    };
  }

  if (CLAIM_KINDS.has(kind as ClaimNotificationKind)) {
    const claimKind = kind as ClaimNotificationKind;
    const invitationId = row.invitation_id ?? null;
    const scope = normalizeClaimScope(row.invitation_scope);
    const matchId = row.invitation_match_id ?? null;
    const tournamentId = row.invitation_tournament_id ?? null;
    const seatIndex =
      typeof row.invitation_seat_index === "number" ? row.invitation_seat_index : null;

    return {
      id: row.id,
      kind: claimKind,
      isRead,
      readAt: row.read_at ?? null,
      createdAt: row.created_at,
      actor,
      invitation: {
        invitationId,
        scope,
        matchId,
        tournamentId,
        seatIndex,
        status: normalizeInvitationStatus(row.invitation_status),
        expiresAt: row.invitation_expires_at ?? null,
      },
      target: {
        kind: "claim_invitation",
        invitationId,
        scope,
        matchId,
        tournamentId,
        seatIndex,
      },
    };
  }

  return null;
}

/**
 * Retrieve the signed-in user's unread notification count via the narrow `service_role`-only RPC.
 */
export async function getUnreadNotificationCount(
  deps: NotificationsReadDeps,
): Promise<UnreadNotificationCountResult> {
  if (!isAuthenticatedUuid(deps.authenticatedUserId)) {
    return {
      ok: false,
      code: "UNAUTHENTICATED",
      error: "Sign in to view notifications.",
    };
  }
  if (!deps.adminClient) {
    return {
      ok: false,
      code: "NOT_CONFIGURED",
      error: "Notifications service is not configured in this environment.",
    };
  }

  const { data, error } = await deps.adminClient.rpc("get_unread_notification_count_for_user", {
    p_user_id: deps.authenticatedUserId,
  });

  if (error) {
    return {
      ok: false,
      code: "ACTION_ERROR",
      error: "Unable to load unread notifications right now.",
    };
  }

  const count =
    typeof data === "number" && Number.isFinite(data) && data >= 0 ? Math.floor(data) : 0;
  return { ok: true, unreadCount: count };
}

/**
 * Retrieve authoritative notifications for the signed-in user, enriched with live relationship statuses.
 */
export async function listNotifications(
  rawInput: unknown,
  deps: NotificationsReadDeps,
): Promise<NotificationsListResult> {
  if (!isAuthenticatedUuid(deps.authenticatedUserId)) {
    return {
      ok: false,
      code: "UNAUTHENTICATED",
      error: "Sign in to view notifications.",
    };
  }
  if (!deps.adminClient) {
    return {
      ok: false,
      code: "NOT_CONFIGURED",
      error: "Notifications service is not configured in this environment.",
    };
  }

  const normalizedInput = rawInput === undefined || rawInput === null ? {} : rawInput;
  const parsed = listNotificationsSchema.safeParse(normalizedInput);
  if (!parsed.success) {
    return {
      ok: false,
      code: "VALIDATION_ERROR",
      error: parsed.error.issues[0]?.message ?? "Invalid notification query options.",
    };
  }

  const limit = parsed.data.limit ?? 30;
  const unreadOnly = parsed.data.unreadOnly ?? false;

  const { data, error } = await deps.adminClient.rpc("get_notifications_for_user", {
    p_user_id: deps.authenticatedUserId,
    p_limit: limit,
    p_unread_only: unreadOnly,
  });

  if (error) {
    return {
      ok: false,
      code: "ACTION_ERROR",
      error: "Unable to load notifications right now.",
    };
  }

  const rows = Array.isArray(data) ? (data as NotificationRpcRow[]) : [];
  const notifications = rows
    .map(mapNotificationRow)
    .filter((item): item is NotificationItem => item !== null);

  return { ok: true, notifications };
}

/**
 * Mark a single notification as read using the caller's RLS-enforced `authenticated` client
 * (`UPDATE (read_at)` column privilege only). Idempotent when already read.
 */
export async function markNotificationRead(
  rawInput: unknown,
  deps: NotificationsWriteDeps,
): Promise<MarkNotificationReadResult> {
  if (!isAuthenticatedUuid(deps.authenticatedUserId)) {
    return {
      ok: false,
      code: "UNAUTHENTICATED",
      error: "Sign in to update notifications.",
    };
  }
  if (!deps.userClient) {
    return {
      ok: false,
      code: "NOT_CONFIGURED",
      error: "Notifications service is not configured in this environment.",
    };
  }

  const parsed = markNotificationReadSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      code: "VALIDATION_ERROR",
      error: parsed.error.issues[0]?.message ?? "Invalid notification identifier.",
    };
  }

  const notificationId = parsed.data.notificationId;
  const nowIso = new Date().toISOString();

  const { data: updated, error: updateError } = await deps.userClient
    .from("notifications")
    .update({ read_at: nowIso })
    .eq("id", notificationId)
    .eq("user_id", deps.authenticatedUserId)
    .is("read_at", null)
    .select("id, read_at")
    .maybeSingle<{ id: string; read_at: string | null }>();

  if (updateError) {
    return {
      ok: false,
      code: "ACTION_ERROR",
      error: "Unable to mark notification as read.",
    };
  }

  if (updated) {
    return {
      ok: true,
      notificationId: updated.id,
      readAt: updated.read_at ?? nowIso,
      alreadyRead: false,
    };
  }

  const { data: existing, error: fetchError } = await deps.userClient
    .from("notifications")
    .select("id, read_at")
    .eq("id", notificationId)
    .eq("user_id", deps.authenticatedUserId)
    .maybeSingle<{ id: string; read_at: string | null }>();

  if (fetchError) {
    return {
      ok: false,
      code: "ACTION_ERROR",
      error: "Unable to verify notification status.",
    };
  }

  if (!existing) {
    return {
      ok: false,
      code: "NOT_FOUND",
      error: "Notification was not found.",
    };
  }

  return {
    ok: true,
    notificationId: existing.id,
    readAt: existing.read_at ?? nowIso,
    alreadyRead: true,
  };
}

/**
 * Mark all unread notifications for the signed-in user as read using the caller's RLS-enforced
 * `authenticated` client (`UPDATE (read_at)` column privilege only). Safely idempotent.
 */
export async function markAllNotificationsRead(
  rawInput: unknown,
  deps: NotificationsWriteDeps,
): Promise<MarkAllNotificationsReadResult> {
  if (!isAuthenticatedUuid(deps.authenticatedUserId)) {
    return {
      ok: false,
      code: "UNAUTHENTICATED",
      error: "Sign in to update notifications.",
    };
  }
  if (!deps.userClient) {
    return {
      ok: false,
      code: "NOT_CONFIGURED",
      error: "Notifications service is not configured in this environment.",
    };
  }

  const normalizedInput = rawInput === undefined || rawInput === null ? {} : rawInput;
  const parsed = markAllNotificationsReadSchema.safeParse(normalizedInput);
  if (!parsed.success) {
    return {
      ok: false,
      code: "VALIDATION_ERROR",
      error: "Unexpected parameters for mark-all-read.",
    };
  }

  const nowIso = new Date().toISOString();
  const { data, error } = await deps.userClient
    .from("notifications")
    .update({ read_at: nowIso })
    .eq("user_id", deps.authenticatedUserId)
    .is("read_at", null)
    .select("id");

  if (error) {
    return {
      ok: false,
      code: "ACTION_ERROR",
      error: "Unable to mark notifications as read.",
    };
  }

  const updatedRows = Array.isArray(data) ? data : [];
  return {
    ok: true,
    updatedCount: updatedRows.length,
    readAt: nowIso,
  };
}
