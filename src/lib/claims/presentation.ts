import type { Participant } from "@/engine/draft-xi/types";
import type { PublicFriendProfile } from "@/lib/friends/types";
import type { ClaimInvitationItem, ClaimInvitationStatus } from "./types";

export interface EligibleGuestSeat {
  seatIndex: number;
  displayName: string;
  crestId: string;
}

export interface SeatInvitationSummary {
  latestInvitation: ClaimInvitationItem | null;
  status: ClaimInvitationStatus | "unclaimed";
  statusLabel: string;
  isClaimed: boolean;
  canInviteNew: boolean;
  canResend: boolean;
  canRevoke: boolean;
}

export function getEligibleGuestSeats(
  participants: readonly Participant[],
  hostSeatIndex: number | null,
): EligibleGuestSeat[] {
  return participants
    .filter((p) => {
      if (hostSeatIndex !== null && p.seatIndex === hostSeatIndex) return false;
      const kind = p.participantKind ?? "local_guest";
      return kind === "local_guest" && !p.userId;
    })
    .map((p) => ({
      seatIndex: p.seatIndex,
      displayName: p.name,
      crestId: p.crestId,
    }));
}

export function getClaimStatusLabel(status: ClaimInvitationStatus | "unclaimed"): string {
  switch (status) {
    case "pending":
      return "Pending";
    case "accepted":
      return "Claimed";
    case "declined":
      return "Declined";
    case "revoked":
      return "Revoked";
    case "expired":
      return "Expired";
    default:
      return "Unclaimed";
  }
}

export function resolveSeatInvitationSummary(
  seatIndex: number,
  outgoingInvitations: readonly ClaimInvitationItem[],
): SeatInvitationSummary {
  const forSeat = outgoingInvitations.filter((inv) => inv.seatIndex === seatIndex);
  if (forSeat.length === 0) {
    return {
      latestInvitation: null,
      status: "unclaimed",
      statusLabel: "Unclaimed",
      isClaimed: false,
      canInviteNew: true,
      canResend: false,
      canRevoke: false,
    };
  }

  const accepted = forSeat.find((inv) => inv.status === "accepted");
  if (accepted) {
    return {
      latestInvitation: accepted,
      status: "accepted",
      statusLabel: "Claimed",
      isClaimed: true,
      canInviteNew: false,
      canResend: false,
      canRevoke: false,
    };
  }

  const pending = forSeat.find((inv) => inv.status === "pending");
  if (pending) {
    return {
      latestInvitation: pending,
      status: "pending",
      statusLabel: "Pending",
      isClaimed: false,
      canInviteNew: false,
      canResend: true,
      canRevoke: true,
    };
  }

  const latest = [...forSeat].sort(
    (a, b) => Date.parse(b.updatedAt || b.createdAt) - Date.parse(a.updatedAt || a.createdAt),
  )[0]!;

  return {
    latestInvitation: latest,
    status: latest.status,
    statusLabel: getClaimStatusLabel(latest.status),
    isClaimed: false,
    canInviteNew: true,
    canResend: latest.status === "expired",
    canRevoke: false,
  };
}

export function filterEligibleFriendsForClaim(
  friends: readonly PublicFriendProfile[],
  seatIndex: number,
  outgoingInvitations: readonly ClaimInvitationItem[],
): PublicFriendProfile[] {
  const claimedUserIds = new Set(
    outgoingInvitations
      .filter((inv) => inv.status === "accepted" && inv.recipientUserId)
      .map((inv) => inv.recipientUserId!),
  );
  const pendingForThisSeatIds = new Set(
    outgoingInvitations
      .filter(
        (inv) => inv.seatIndex === seatIndex && inv.status === "pending" && inv.recipientUserId,
      )
      .map((inv) => inv.recipientUserId!),
  );

  return friends.filter(
    (friend) => !claimedUserIds.has(friend.id) && !pendingForThisSeatIds.has(friend.id),
  );
}
