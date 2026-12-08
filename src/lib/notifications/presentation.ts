import type {
  ClaimNotificationItem,
  FriendNotificationItem,
  NotificationActor,
  NotificationInvitationStatus,
  NotificationItem,
} from "./types";

export type NotificationFilterTab = "all" | "unread";

export type NotificationStatusTone = "gold" | "forest" | "leather" | "muted";

export interface NotificationStatusBadge {
  label: string;
  tone: NotificationStatusTone;
}

export type NotificationActionAffordance =
  | {
      kind: "navigate_friends";
      to: "/friends";
      tab: "incoming" | "friends";
      label: string;
    }
  | {
      kind: "claim_preview";
      isActionable: true;
      label: string;
      helperText: string;
    }
  | {
      kind: "claim_resolved";
      isActionable: false;
      label: string;
      helperText: string;
    }
  | {
      kind: "claim_summary";
      isActionable: false;
      label: null;
      helperText: string;
    };

export interface NotificationPresentation {
  categoryLabel: string;
  title: string;
  description: string;
  statusBadge: NotificationStatusBadge;
  action: NotificationActionAffordance;
}

export function formatUnreadBadgeCount(count: number): string | null {
  if (!Number.isFinite(count) || count <= 0) {
    return null;
  }
  const normalized = Math.floor(count);
  return normalized > 99 ? "99+" : String(normalized);
}

export function getActorInitials(actor: NotificationActor | null): string {
  const source = (actor?.displayName || actor?.username || "WP").trim();
  const words = source.split(/[\s_]+/).filter(Boolean);
  if (words.length >= 2) {
    return `${words[0]!.charAt(0)}${words[1]!.charAt(0)}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

export function getActorDisplayLabel(actor: NotificationActor | null): {
  displayName: string;
  handle: string | null;
} {
  if (!actor) {
    return { displayName: "Pavilion Member", handle: null };
  }
  const displayName = actor.displayName?.trim() || actor.username || "Pavilion Member";
  const handle = actor.username ? `@${actor.username}` : null;
  return { displayName, handle };
}

export function formatNotificationAbsoluteDate(iso: string | null | undefined): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

export function formatNotificationRelativeTime(
  iso: string | null | undefined,
  nowMs: number = Date.now(),
): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const diffMs = nowMs - date.getTime();
  if (diffMs < 0) {
    return "Just now";
  }
  if (diffMs < 60_000) {
    return "Just now";
  }
  if (diffMs < 60 * 60 * 1000) {
    const mins = Math.floor(diffMs / 60_000);
    return `${mins}m ago`;
  }
  if (diffMs < 24 * 60 * 60 * 1000) {
    const hours = Math.floor(diffMs / 3_600_000);
    return `${hours}h ago`;
  }
  if (diffMs < 7 * 24 * 60 * 60 * 1000) {
    const days = Math.floor(diffMs / 86_400_000);
    return days === 1 ? "Yesterday" : `${days}d ago`;
  }
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(date);
}

export function getInvitationStatusBadge(
  status: NotificationInvitationStatus,
): NotificationStatusBadge {
  switch (status) {
    case "pending":
      return { label: "Pending", tone: "gold" };
    case "accepted":
      return { label: "Accepted", tone: "forest" };
    case "declined":
      return { label: "Declined", tone: "muted" };
    case "revoked":
      return { label: "Revoked", tone: "muted" };
    case "expired":
      return { label: "Expired", tone: "leather" };
    default:
      return { label: "Unavailable", tone: "muted" };
  }
}

function formatSeatLabel(seatIndex: number | null): string {
  if (seatIndex === null || !Number.isInteger(seatIndex) || seatIndex < 0) {
    return "a guest seat";
  }
  return `Seat ${seatIndex + 1}`;
}

function formatScopeLabel(scope: "match" | "tournament" | null): string {
  return scope === "tournament" ? "tournament" : "match";
}

function presentFriendNotification(item: FriendNotificationItem): NotificationPresentation {
  const { displayName } = getActorDisplayLabel(item.actor);

  if (item.kind === "friend_request_received") {
    const status = item.friendship.status;
    const statusBadge: NotificationStatusBadge =
      status === "pending"
        ? { label: "Pending", tone: "gold" }
        : status === "accepted"
          ? { label: "Accepted", tone: "forest" }
          : status === "rejected"
            ? { label: "Declined", tone: "muted" }
            : status === "cancelled"
              ? { label: "Cancelled", tone: "muted" }
              : status === "removed"
                ? { label: "Removed", tone: "muted" }
                : { label: "Updated", tone: "muted" };

    return {
      categoryLabel: "Pavilion Circle",
      title: "Friend Request",
      description: `${displayName} sent you a Pavilion Circle invitation.`,
      statusBadge,
      action: {
        kind: "navigate_friends",
        to: "/friends",
        tab: "incoming",
        label: status === "pending" ? "Review Request" : "Open Incoming",
      },
    };
  }

  return {
    categoryLabel: "Pavilion Circle",
    title: "Circle Request Accepted",
    description: `${displayName} accepted your friend request and joined your Pavilion Circle.`,
    statusBadge:
      item.friendship.status === "removed"
        ? { label: "Removed", tone: "muted" }
        : { label: "Connected", tone: "forest" },
    action: {
      kind: "navigate_friends",
      to: "/friends",
      tab: "friends",
      label: "View Friends",
    },
  };
}

function presentClaimNotification(item: ClaimNotificationItem): NotificationPresentation {
  const { displayName } = getActorDisplayLabel(item.actor);
  const scopeLabel = formatScopeLabel(item.invitation.scope);
  const seatLabel = formatSeatLabel(item.invitation.seatIndex);
  const statusBadge = getInvitationStatusBadge(item.invitation.status);
  const categoryLabel = item.invitation.scope === "tournament" ? "Tournament Claim" : "Match Claim";

  if (item.kind === "match_claim_invite") {
    const isPending = item.invitation.status === "pending";
    return {
      categoryLabel,
      title: "Seat Claim Invitation",
      description: `${displayName} invited you to claim ${seatLabel} in a saved ${scopeLabel}.`,
      statusBadge,
      action: isPending
        ? {
            kind: "claim_preview",
            isActionable: true,
            label: "Preview & Respond",
            helperText: `Inspect your ${scopeLabel} ${seatLabel.toLowerCase()} picks and score before accepting.`,
          }
        : {
            kind: "claim_resolved",
            isActionable: false,
            label: `Invitation ${statusBadge.label}`,
            helperText: `This invitation is ${statusBadge.label.toLowerCase()} and is no longer actionable.`,
          },
    };
  }

  if (item.kind === "match_claim_accepted") {
    return {
      categoryLabel,
      title: "Seat Claim Accepted",
      description: `${displayName} claimed ${seatLabel} in your ${scopeLabel}.`,
      statusBadge,
      action: {
        kind: "claim_summary",
        isActionable: false,
        label: null,
        helperText: `Seat ownership is now linked in your saved ${scopeLabel}.`,
      },
    };
  }

  return {
    categoryLabel,
    title: "Seat Claim Declined",
    description: `${displayName} declined the invitation for ${seatLabel} in your ${scopeLabel}.`,
    statusBadge,
    action: {
      kind: "claim_summary",
      isActionable: false,
      label: null,
      helperText: `The ${seatLabel.toLowerCase()} remains available as a local guest seat.`,
    },
  };
}

export function getNotificationPresentation(item: NotificationItem): NotificationPresentation {
  if ("friendship" in item) {
    return presentFriendNotification(item);
  }
  return presentClaimNotification(item);
}

export function filterNotifications(
  items: NotificationItem[],
  filter: NotificationFilterTab,
): NotificationItem[] {
  if (filter === "unread") {
    return items.filter((item) => !item.isRead);
  }
  return items;
}
