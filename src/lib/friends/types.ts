export type FriendshipRelationship =
  "none" | "self" | "friends" | "incoming_pending" | "outgoing_pending";

export interface PublicFriendProfile {
  id: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
}

export interface FriendListItem {
  friendshipId: string;
  user: PublicFriendProfile;
  acceptedAt: string | null;
}

export interface FriendRequestItem {
  friendshipId: string;
  direction: "incoming" | "outgoing";
  user: PublicFriendProfile;
  /** Latest request activity timestamp (`updated_at`, refreshed on reactivation). */
  requestedAt: string;
  /** Original friendship pair creation timestamp (`created_at`). */
  createdAt: string;
  /** Last status transition timestamp (`updated_at`). */
  updatedAt: string;
}

export interface FriendsOverview {
  friends: FriendListItem[];
  incomingRequests: FriendRequestItem[];
  outgoingRequests: FriendRequestItem[];
}

export type FriendErrorCode =
  | "UNAUTHENTICATED"
  | "NOT_CONFIGURED"
  | "VALIDATION_ERROR"
  | "RATE_LIMITED"
  | "NOT_FOUND"
  | "CONFLICT"
  | "ACTION_ERROR";

export type UsernameLookupResult =
  | {
      ok: true;
      profile: PublicFriendProfile;
      relationship: FriendshipRelationship;
      friendshipId: string | null;
    }
  | {
      ok: false;
      code: FriendErrorCode;
      error: string;
    };

export type FriendsOverviewResult =
  | {
      ok: true;
      overview: FriendsOverview;
    }
  | {
      ok: false;
      code: FriendErrorCode;
      error: string;
    };

export type FriendMutationResult =
  | {
      ok: true;
      friendshipId: string;
      status: string;
    }
  | {
      ok: false;
      code: FriendErrorCode;
      error: string;
    };
