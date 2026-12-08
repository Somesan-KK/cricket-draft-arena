import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { historyKeys } from "@/lib/history/queries";
import { profileKeys } from "@/lib/profile/queries";
import {
  getMatchVaultFn,
  getRetentionOverviewFn,
  removeFromMatchVaultFn,
  saveToMatchVaultFn,
} from "./server-fns";
import type {
  RemoveFromVaultResult,
  RetentionOverview,
  SaveToVaultResult,
  VaultScope,
  VaultSlotItem,
  VaultSlotNumber,
} from "./types";

export const vaultKeys = {
  all: ["vault"] as const,
  slots: (userId: string) => [...vaultKeys.all, "slots", userId] as const,
  retention: (userId: string) => [...vaultKeys.all, "retention", userId] as const,
};

export function useMatchVaultQuery(userId: string | null | undefined) {
  return useQuery<VaultSlotItem[], Error>({
    queryKey: userId ? vaultKeys.slots(userId) : [...vaultKeys.all, "anon-slots"],
    enabled: Boolean(userId),
    staleTime: 30_000,
    queryFn: async () => {
      const res = await getMatchVaultFn();
      if (!res.ok) {
        throw new Error(res.error);
      }
      return res.slots;
    },
  });
}

export function useRetentionOverviewQuery(userId: string | null | undefined) {
  return useQuery<RetentionOverview, Error>({
    queryKey: userId ? vaultKeys.retention(userId) : [...vaultKeys.all, "anon-retention"],
    enabled: Boolean(userId),
    staleTime: 30_000,
    queryFn: async () => {
      const res = await getRetentionOverviewFn();
      if (!res.ok) {
        throw new Error(res.error);
      }
      return res.overview;
    },
  });
}

export function useSaveToVaultMutation(userId: string | null | undefined) {
  const queryClient = useQueryClient();

  return useMutation<
    SaveToVaultResult,
    Error,
    {
      slotNumber: VaultSlotNumber;
      scope: VaultScope;
      targetId: string;
      replaceExisting?: boolean;
    }
  >({
    mutationFn: async (input) => saveToMatchVaultFn({ data: input }),
    onSuccess: async (res) => {
      if (!res.ok || !userId) return;
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: vaultKeys.all }),
        queryClient.invalidateQueries({ queryKey: historyKeys.all }),
        queryClient.invalidateQueries({ queryKey: profileKeys.all }),
      ]);
    },
  });
}

export function useRemoveFromVaultMutation(userId: string | null | undefined) {
  const queryClient = useQueryClient();

  return useMutation<RemoveFromVaultResult, Error, { slotNumber: VaultSlotNumber }>({
    mutationFn: async (input) => removeFromMatchVaultFn({ data: input }),
    onSuccess: async (res) => {
      if (!res.ok || !userId) return;
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: vaultKeys.all }),
        queryClient.invalidateQueries({ queryKey: historyKeys.all }),
        queryClient.invalidateQueries({ queryKey: profileKeys.all }),
      ]);
    },
  });
}
