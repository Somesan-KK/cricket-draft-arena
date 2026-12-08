import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

import {
  filterNotifications,
  formatNotificationRelativeTime,
  formatUnreadBadgeCount,
  getActorDisplayLabel,
  getActorInitials,
  getInvitationStatusBadge,
  getNotificationPresentation,
} from "../src/lib/notifications/presentation.ts";
import { applyMarkAllReadToList, applyMarkReadToList } from "../src/lib/notifications/queries.ts";
import type {
  ClaimNotificationItem,
  FriendNotificationItem,
  NotificationInvitationStatus,
  NotificationItem,
} from "../src/lib/notifications/types.ts";

const REPO_ROOT = process.cwd();

function makeFriendNotification(
  overrides: Partial<FriendNotificationItem> = {},
): FriendNotificationItem {
  return {
    id: "notif-friend-1",
    kind: "friend_request_received",
    isRead: false,
    readAt: null,
    createdAt: "2026-12-07T03:00:00.000Z",
    actor: {
      id: "user-beta",
      username: "wp_test_beta",
      displayName: "Willow Test Beta",
      avatarUrl: null,
    },
    friendship: {
      friendshipId: "friend-1",
      status: "pending",
    },
    target: {
      kind: "friends_route",
      path: "/friends",
      tab: "incoming",
      friendshipId: "friend-1",
    },
    ...overrides,
  };
}

function makeClaimNotification(
  overrides: Partial<ClaimNotificationItem> = {},
): ClaimNotificationItem {
  return {
    id: "notif-claim-1",
    kind: "match_claim_invite",
    isRead: false,
    readAt: null,
    createdAt: "2026-12-07T03:00:00.000Z",
    actor: {
      id: "user-alpha",
      username: "wp_test_alpha",
      displayName: "Willow Test Alpha",
      avatarUrl: null,
    },
    invitation: {
      invitationId: "inv-1",
      scope: "match",
      matchId: "match-1",
      tournamentId: null,
      seatIndex: 1,
      status: "pending",
      expiresAt: "2026-12-14T03:00:00.000Z",
    },
    target: {
      kind: "claim_invitation",
      invitationId: "inv-1",
      scope: "match",
      matchId: "match-1",
      tournamentId: null,
      seatIndex: 1,
    },
    ...overrides,
  };
}

describe("Phase 1B.5b.2.1 — Notifications Centre & AccountMenu Integration", () => {
  it("formats unread badge counts and hides badge when count is zero or negative", () => {
    assert.equal(formatUnreadBadgeCount(0), null);
    assert.equal(formatUnreadBadgeCount(-2), null);
    assert.equal(formatUnreadBadgeCount(Number.NaN), null);
    assert.equal(formatUnreadBadgeCount(1), "1");
    assert.equal(formatUnreadBadgeCount(14), "14");
    assert.equal(formatUnreadBadgeCount(99), "99");
    assert.equal(formatUnreadBadgeCount(100), "99+");
  });

  it("maps friend_request_received and friend_request_accepted to the correct /friends tabs", () => {
    const incoming = makeFriendNotification({ kind: "friend_request_received" });
    const incomingPres = getNotificationPresentation(incoming);
    assert.equal(incomingPres.title, "Friend Request");
    assert.equal(incomingPres.statusBadge.label, "Pending");
    assert.deepEqual(incomingPres.action, {
      kind: "navigate_friends",
      to: "/friends",
      tab: "incoming",
      label: "Review Request",
    });

    const accepted = makeFriendNotification({
      id: "notif-friend-2",
      kind: "friend_request_accepted",
      friendship: { friendshipId: "friend-1", status: "accepted" },
      target: {
        kind: "friends_route",
        path: "/friends",
        tab: "friends",
        friendshipId: "friend-1",
      },
    });
    const acceptedPres = getNotificationPresentation(accepted);
    assert.equal(acceptedPres.title, "Circle Request Accepted");
    assert.equal(acceptedPres.statusBadge.label, "Connected");
    assert.deepEqual(acceptedPres.action, {
      kind: "navigate_friends",
      to: "/friends",
      tab: "friends",
      label: "View Friends",
    });
  });

  it("presents authoritative claim invitation statuses and never marks non-pending invites actionable", () => {
    const statuses: Array<{ status: NotificationInvitationStatus; expectedLabel: string }> = [
      { status: "pending", expectedLabel: "Pending" },
      { status: "accepted", expectedLabel: "Accepted" },
      { status: "declined", expectedLabel: "Declined" },
      { status: "revoked", expectedLabel: "Revoked" },
      { status: "expired", expectedLabel: "Expired" },
      { status: "unknown", expectedLabel: "Unavailable" },
    ];

    for (const { status, expectedLabel } of statuses) {
      const badge = getInvitationStatusBadge(status);
      assert.equal(badge.label, expectedLabel);

      const item = makeClaimNotification({
        kind: "match_claim_invite",
        invitation: {
          invitationId: "inv-1",
          scope: "tournament",
          matchId: null,
          tournamentId: "tourn-1",
          seatIndex: 2,
          status,
          expiresAt: "2026-12-14T03:00:00.000Z",
        },
      });
      const pres = getNotificationPresentation(item);
      assert.equal(pres.categoryLabel, "Tournament Claim");
      assert.equal(pres.statusBadge.label, expectedLabel);
      assert.match(pres.description, /Seat 3/);
      assert.match(pres.description, /tournament/);

      if (status === "pending") {
        assert.equal(pres.action.kind, "claim_preview");
        assert.equal(pres.action.isActionable, true);
      } else {
        assert.equal(pres.action.kind, "claim_resolved");
        assert.equal(pres.action.isActionable, false);
      }
    }

    const claimAcceptedPres = getNotificationPresentation(
      makeClaimNotification({
        kind: "match_claim_accepted",
        invitation: {
          invitationId: "inv-2",
          scope: "match",
          matchId: "m-1",
          tournamentId: null,
          seatIndex: 1,
          status: "accepted",
          expiresAt: null,
        },
      }),
    );
    assert.equal(claimAcceptedPres.title, "Seat Claim Accepted");
    assert.equal(claimAcceptedPres.action.kind, "claim_summary");

    const claimDeclinedPres = getNotificationPresentation(
      makeClaimNotification({
        kind: "match_claim_declined",
        invitation: {
          invitationId: "inv-3",
          scope: "match",
          matchId: "m-1",
          tournamentId: null,
          seatIndex: 1,
          status: "declined",
          expiresAt: null,
        },
      }),
    );
    assert.equal(claimDeclinedPres.title, "Seat Claim Declined");
    assert.equal(claimDeclinedPres.action.kind, "claim_summary");
  });

  it("updates read state cleanly for single mark-read, mark-all-read, and unread filtering", () => {
    const n1 = makeFriendNotification({ id: "n1", isRead: false, readAt: null });
    const n2 = makeClaimNotification({
      id: "n2",
      isRead: true,
      readAt: "2026-12-07T02:00:00.000Z",
    });
    const n3 = makeClaimNotification({ id: "n3", isRead: false, readAt: null });
    const initial: NotificationItem[] = [n1, n2, n3];

    assert.equal(filterNotifications(initial, "all").length, 3);
    assert.deepEqual(
      filterNotifications(initial, "unread").map((n) => n.id),
      ["n1", "n3"],
    );

    const afterSingle = applyMarkReadToList(initial, "n1", "2026-12-07T03:15:00.000Z")!;
    assert.equal(afterSingle[0]!.isRead, true);
    assert.equal(afterSingle[0]!.readAt, "2026-12-07T03:15:00.000Z");
    assert.equal(afterSingle[2]!.isRead, false);

    // Re-marking an already-read notification preserves its original readAt
    const afterReMark = applyMarkReadToList(afterSingle, "n2", "2026-12-07T03:20:00.000Z")!;
    assert.equal(afterReMark[1]!.readAt, "2026-12-07T02:00:00.000Z");

    const afterAll = applyMarkAllReadToList(afterSingle, "2026-12-07T03:25:00.000Z")!;
    assert.ok(afterAll.every((item) => item.isRead));
    assert.equal(afterAll[1]!.readAt, "2026-12-07T02:00:00.000Z");
    assert.equal(afterAll[2]!.readAt, "2026-12-07T03:25:00.000Z");
    assert.equal(filterNotifications(afterAll, "unread").length, 0);
  });

  it("formats actor initials, actor fallback labels, and relative timestamps cleanly", () => {
    assert.equal(
      getActorInitials({
        id: "1",
        username: "alpha",
        displayName: "Willow Alpha",
        avatarUrl: null,
      }),
      "WA",
    );
    assert.equal(getActorInitials(null), "WP");
    assert.deepEqual(getActorDisplayLabel(null), {
      displayName: "Pavilion Member",
      handle: null,
    });

    const baseNow = Date.parse("2026-12-07T10:00:00.000Z");
    assert.equal(formatNotificationRelativeTime("2026-12-07T09:59:30.000Z", baseNow), "Just now");
    assert.equal(formatNotificationRelativeTime("2026-12-07T09:45:00.000Z", baseNow), "15m ago");
    assert.equal(formatNotificationRelativeTime("2026-12-07T07:00:00.000Z", baseNow), "3h ago");
    assert.equal(formatNotificationRelativeTime("2026-12-06T09:00:00.000Z", baseNow), "Yesterday");
  });

  it("enforces guest gating, theme tokens, responsive classes, and no fake claim route in UI files", () => {
    const accountMenuSrc = fs.readFileSync(
      path.join(REPO_ROOT, "src", "components", "auth", "account-menu.tsx"),
      "utf8",
    );
    const notificationsRouteSrc = fs.readFileSync(
      path.join(REPO_ROOT, "src", "routes", "notifications.tsx"),
      "utf8",
    );
    const queriesSrc = fs.readFileSync(
      path.join(REPO_ROOT, "src", "lib", "notifications", "queries.ts"),
      "utf8",
    );

    // Guest gating & no polling
    assert.match(queriesSrc, /enabled:\s*Boolean\(userId\)/);
    assert.match(queriesSrc, /refetchInterval:\s*false/);
    assert.match(accountMenuSrc, /if\s*\(!user\)/);
    assert.match(notificationsRouteSrc, /if\s*\(!user\)/);
    assert.match(notificationsRouteSrc, /AuthCardShell/);

    // Badge hidden when zero
    assert.match(accountMenuSrc, /badgeLabel\s*!==\s*null/);

    // Loading, error + retry, empty states
    assert.match(notificationsRouteSrc, /NotificationsSkeletonList/);
    assert.match(notificationsRouteSrc, /listQuery\.isError/);
    assert.match(notificationsRouteSrc, /Retry/);
    assert.match(notificationsRouteSrc, /No dispatches yet/);
    assert.match(notificationsRouteSrc, /No unread dispatches/);

    // Pavilion Day & Floodlit Night semantic tokens + responsive classes
    assert.match(notificationsRouteSrc, /bg-bg/);
    assert.match(notificationsRouteSrc, /bg-surface-raised/);
    assert.match(notificationsRouteSrc, /text-text-muted/);
    assert.match(notificationsRouteSrc, /border-accent-gold/);
    assert.match(notificationsRouteSrc, /sm:flex-row/);

    // No direct browser table queries or fake claim actions
    assert.doesNotMatch(notificationsRouteSrc, /\.from\(\s*["']notifications/);
    assert.doesNotMatch(queriesSrc, /\.from\(\s*["']notifications/);
    assert.doesNotMatch(notificationsRouteSrc, /accept_claim_invitation/);
    assert.doesNotMatch(notificationsRouteSrc, /decline_claim_invitation/);
  });
});
