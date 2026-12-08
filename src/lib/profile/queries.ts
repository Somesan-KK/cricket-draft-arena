import { useQuery } from "@tanstack/react-query";
import { getUserCareerStatsFn } from "./server-fns";
import type { UserCareerStats } from "./types";

export const profileKeys = {
  all: ["profile"] as const,
  careerStats: (userId: string) => [...profileKeys.all, "career-stats", userId] as const,
};

export function useUserCareerStatsQuery(userId: string | null | undefined) {
  return useQuery<UserCareerStats, Error>({
    queryKey: userId ? profileKeys.careerStats(userId) : [...profileKeys.all, "anon"],
    enabled: Boolean(userId),
    staleTime: 60_000,
    queryFn: async () => {
      const res = await getUserCareerStatsFn();
      if (!res.ok) {
        throw new Error(res.error);
      }
      return res.stats;
    },
  });
}
