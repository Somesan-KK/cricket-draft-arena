import { useQuery } from "@tanstack/react-query";
import { getFriendsLeaderboardsFn } from "./server-fns";
import type { FriendsLeaderboardsData } from "./types";

export const leaderboardKeys = {
  all: ["leaderboards"] as const,
  friends: (userId: string) => [...leaderboardKeys.all, "friends", userId] as const,
};

export function useFriendsLeaderboardsQuery(userId: string | null | undefined) {
  return useQuery<FriendsLeaderboardsData, Error>({
    queryKey: userId ? leaderboardKeys.friends(userId) : [...leaderboardKeys.all, "anon"],
    enabled: Boolean(userId),
    staleTime: 60_000,
    queryFn: async () => {
      const res = await getFriendsLeaderboardsFn({ data: {} });
      if (!res.ok) {
        throw new Error(res.error);
      }
      return res.leaderboards;
    },
  });
}
