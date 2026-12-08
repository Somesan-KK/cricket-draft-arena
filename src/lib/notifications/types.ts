export type FriendNotificationKind = "friend_request_received" | "friend_request_accepted";

export type ClaimNotificationKind =
  "match_claim_invite" | "match_claim_accepted" | "match_claim_declined";

export type NotificationKind = FriendNotificationKind | ClaimNotificationKind;

export type NotificationFriendshipStatus =
  "pending" | "accepted" | "rejected" | "cancelled" | "removed" | "unknown";

export type NotificationInvitationStatus =
  "pending" | "accepted" | "declined" | "expired" | "revoked" | "unknown";

export type NotificationClaimScope = "match" | "tournament";

export interface NotificationActor {
  id: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
}

export interface FriendsNotificationTarget {
  kind: "friends_route";
  path: "/friends";
  tab: "incoming" | "friends";
  friendshipId: string | null;
}

export interface ClaimNotificationTarget {
  kind: "claim_invitation";
  invitationId: string | null;
  scope: NotificationClaimScope | null;
  matchId: string | null;
  tournamentId: string | null;
  seatIndex: number | null;
}

export interface FriendNotificationMetadata {
  friendshipId: string | null;
  status: NotificationFriendshipStatus;
}

export interface ClaimNotificationMetadata {
  invitationId: string | null;
  scope: NotificationClaimScope | null;
  matchId: string | null;
  tournamentId: string | null;
  seatIndex: number | null;
  status: NotificationInvitationStatus;
  expiresAt: string | null;
}

interface NotificationItemBase {
  id: string;
  isRead: boolean;
  readAt: string | null;
  createdAt: string;
  actor: NotificationActor | null;
}

export interface FriendNotificationItem extends NotificationItemBase {
  kind: FriendNotificationKind;
  friendship: FriendNotificationMetadata;
  target: FriendsNotificationTarget;
}

export interface ClaimNotificationItem extends NotificationItemBase {
  kind: ClaimNotificationKind;
  invitation: ClaimNotificationMetadata;
  target: ClaimNotificationTarget;
}

export type NotificationItem = FriendNotificationItem | ClaimNotificationItem;

export type NotificationErrorCode =
  "UNAUTHENTICATED" | "NOT_CONFIGURED" | "VALIDATION_ERROR" | "NOT_FOUND" | "ACTION_ERROR";

export type NotificationsListResult =
  | {
      ok: true;
      notifications: NotificationItem[];
    }
  | {
      ok: false;
      code: NotificationErrorCode;
      error: string;
    };

export type UnreadNotificationCountResult =
  | {
      ok: true;
      unreadCount: number;
    }
  | {
      ok: false;
      code: NotificationErrorCode;
      error: string;
    };

export type MarkNotificationReadResult =
  | {
      ok: true;
      notificationId: string;
      readAt: string;
      alreadyRead: boolean;
    }
  | {
      ok: false;
      code: NotificationErrorCode;
      error: string;
    };

export type MarkAllNotificationsReadResult =
  | {
      ok: true;
      updatedCount: number;
      readAt: string;
    }
  | {
      ok: false;
      code: NotificationErrorCode;
      error: string;
    };
