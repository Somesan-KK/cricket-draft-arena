import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { getFriendsOverviewFn } from "@/lib/friends/server-fns";
import type { PublicFriendProfile } from "@/lib/friends/types";
import { notificationKeys } from "@/lib/notifications/queries";
import { historyKeys } from "@/lib/history/queries";
import { leaderboardKeys } from "@/lib/leaderboards/queries";
import { profileKeys } from "@/lib/profile/queries";
import { vaultKeys } from "@/lib/vault/queries";
import {
  acceptClaimInvitationFn,
  createClaimInvitationFn,
  declineClaimInvitationFn,
  getClaimInvitationPreviewFn,
  listIncomingClaimInvitationsFn,
  listOutgoingClaimInvitationsFn,
  revokeClaimInvitationFn,
} from "./server-fns";
import type {
  ClaimInvitationItem,
  ClaimInvitationPreview,
  ClaimScope,
  CreateClaimInvitationResult,
  MutateClaimInvitationResult,
} from "./types";
import type { CreateClaimInvitationInput } from "./validation";

export const claimKeys = {
  all: ["claims"] as const,
  outgoing: (userId: string, scope?: ClaimScope, targetId?: string) =>
    ["claims", "outgoing", userId, scope ?? "all", targetId ?? "all"] as const,
  incoming: (userId: string) => ["claims", "incoming", userId] as const,
  preview: (userId: string, invitationId: string) =>
    ["claims", "preview", userId, invitationId] as const,
  friends: (userId: string) => ["claims", "friends", userId] as const,
};

export function useOutgoingClaimInvitationsQuery(
  userId: string | null | undefined,
  scope?: ClaimScope,
  targetId?: string | null,
) {
  const hasFilter = Boolean(scope && targetId);
  return useQuery<ClaimInvitationItem[], Error>({
    queryKey: userId
      ? claimKeys.outgoing(
          userId,
          hasFilter ? scope : undefined,
          hasFilter ? (targetId ?? undefined) : undefined,
        )
      : ["claims", "outgoing", "guest"],
    enabled: Boolean(userId && (!scope || targetId)),
    queryFn: async () => {
      const payload = scope && targetId ? { scope, targetId } : {};
      const res = await listOutgoingClaimInvitationsFn({ data: payload });
      if (!res.ok) {
        throw new Error(res.error);
      }
      return res.invitations;
    },
    staleTime: 15_000,
    refetchOnWindowFocus: true,
    retry: 1,
  });
}

export function useIncomingClaimInvitationsQuery(userId: string | null | undefined) {
  return useQuery<ClaimInvitationItem[], Error>({
    queryKey: userId ? claimKeys.incoming(userId) : ["claims", "incoming", "guest"],
    enabled: Boolean(userId),
    queryFn: async () => {
      const res = await listIncomingClaimInvitationsFn();
      if (!res.ok) {
        throw new Error(res.error);
      }
      return res.invitations;
    },
    staleTime: 15_000,
    refetchOnWindowFocus: true,
    retry: 1,
  });
}

export function useClaimInvitationPreviewQuery(
  userId: string | null | undefined,
  invitationId: string | null | undefined,
) {
  return useQuery<ClaimInvitationPreview, Error>({
    queryKey:
      userId && invitationId
        ? claimKeys.preview(userId, invitationId)
        : ["claims", "preview", "guest"],
    enabled: Boolean(userId && invitationId),
    queryFn: async () => {
      const res = await getClaimInvitationPreviewFn({ data: { invitationId } });
      if (!res.ok) {
        throw new Error(res.error);
      }
      return res.preview;
    },
    staleTime: 10_000,
    refetchOnMount: "always",
    retry: 1,
  });
}

export function useAcceptedFriendsForClaimQuery(userId: string | null | undefined) {
  return useQuery<PublicFriendProfile[], Error>({
    queryKey: userId ? claimKeys.friends(userId) : ["claims", "friends", "guest"],
    enabled: Boolean(userId),
    queryFn: async () => {
      const res = await getFriendsOverviewFn();
      if (!res.ok) {
        throw new Error(res.error);
      }
      return res.overview.friends.map((entry) => entry.user);
    },
    staleTime: 30_000,
    refetchOnWindowFocus: true,
    retry: 1,
  });
}

export function useCreateClaimInvitationMutation(userId: string | null | undefined) {
  const queryClient = useQueryClient();

  return useMutation<CreateClaimInvitationResult, Error, CreateClaimInvitationInput>({
    mutationFn: async (input) => {
      const res = await createClaimInvitationFn({ data: input });
      if (!res.ok) {
        throw new Error(res.error);
      }
      return res;
    },
    onSuccess: async () => {
      if (!userId) return;
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: claimKeys.all }),
        queryClient.invalidateQueries({ queryKey: notificationKeys.all }),
      ]);
    },
  });
}

export function useAcceptClaimInvitationMutation(userId: string | null | undefined) {
  const queryClient = useQueryClient();

  return useMutation<MutateClaimInvitationResult, Error, string>({
    mutationFn: async (invitationId) => {
      const res = await acceptClaimInvitationFn({ data: { invitationId } });
      if (!res.ok) {
        throw new Error(res.error);
      }
      return res;
    },
    onSuccess: async () => {
      if (!userId) return;
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: claimKeys.all }),
        queryClient.invalidateQueries({ queryKey: notificationKeys.all }),
        queryClient.invalidateQueries({ queryKey: historyKeys.all }),
        queryClient.invalidateQueries({ queryKey: leaderboardKeys.all }),
        queryClient.invalidateQueries({ queryKey: profileKeys.all }),
        queryClient.invalidateQueries({ queryKey: vaultKeys.all }),
        queryClient.invalidateQueries({ queryKey: ["matches"] }),
        queryClient.invalidateQueries({ queryKey: ["tournaments"] }),
      ]);
    },
  });
}

export function useDeclineClaimInvitationMutation(userId: string | null | undefined) {
  const queryClient = useQueryClient();

  return useMutation<MutateClaimInvitationResult, Error, string>({
    mutationFn: async (invitationId) => {
      const res = await declineClaimInvitationFn({ data: { invitationId } });
      if (!res.ok) {
        throw new Error(res.error);
      }
      return res;
    },
    onSuccess: async () => {
      if (!userId) return;
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: claimKeys.all }),
        queryClient.invalidateQueries({ queryKey: notificationKeys.all }),
      ]);
    },
  });
}

export function useRevokeClaimInvitationMutation(userId: string | null | undefined) {
  const queryClient = useQueryClient();

  return useMutation<MutateClaimInvitationResult, Error, string>({
    mutationFn: async (invitationId) => {
      const res = await revokeClaimInvitationFn({ data: { invitationId } });
      if (!res.ok) {
        throw new Error(res.error);
      }
      return res;
    },
    onSuccess: async () => {
      if (!userId) return;
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: claimKeys.all }),
        queryClient.invalidateQueries({ queryKey: notificationKeys.all }),
      ]);
    },
  });
}
