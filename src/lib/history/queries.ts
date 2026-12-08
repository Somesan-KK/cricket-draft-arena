import { useQuery } from "@tanstack/react-query";
import {
  getMatchHistoryDetailFn,
  getMatchHistoryOverviewFn,
  getTournamentHistoryDetailFn,
} from "./server-fns";
import type {
  MatchHistoryOverview,
  QuickMatchHistoryDetail,
  TournamentHistoryDetail,
} from "./types";

export const historyKeys = {
  all: ["history"] as const,
  overview: (userId: string, quickMatchLimit: number) =>
    ["history", "overview", userId, quickMatchLimit] as const,
  matchDetail: (userId: string, matchId: string) => ["history", "match", userId, matchId] as const,
  tournamentDetail: (userId: string, tournamentId: string) =>
    ["history", "tournament", userId, tournamentId] as const,
};

export function useMatchHistoryOverviewQuery(
  userId: string | null | undefined,
  quickMatchLimit: number = 20,
) {
  return useQuery<MatchHistoryOverview, Error>({
    queryKey: userId
      ? historyKeys.overview(userId, quickMatchLimit)
      : ["history", "overview", "guest"],
    enabled: Boolean(userId),
    queryFn: async () => {
      const res = await getMatchHistoryOverviewFn({ data: { quickMatchLimit } });
      if (!res.ok) {
        throw new Error(res.error);
      }
      return res.overview;
    },
    staleTime: 30_000,
    refetchOnWindowFocus: true,
    retry: 1,
  });
}

export function useMatchHistoryDetailQuery(
  userId: string | null | undefined,
  matchId: string | null | undefined,
) {
  return useQuery<QuickMatchHistoryDetail, Error>({
    queryKey:
      userId && matchId ? historyKeys.matchDetail(userId, matchId) : ["history", "match", "guest"],
    enabled: Boolean(userId && matchId),
    queryFn: async () => {
      const res = await getMatchHistoryDetailFn({ data: { matchId } });
      if (!res.ok) {
        throw new Error(res.error);
      }
      return res.detail;
    },
    staleTime: 60_000,
    retry: 1,
  });
}

export function useTournamentHistoryDetailQuery(
  userId: string | null | undefined,
  tournamentId: string | null | undefined,
) {
  return useQuery<TournamentHistoryDetail, Error>({
    queryKey:
      userId && tournamentId
        ? historyKeys.tournamentDetail(userId, tournamentId)
        : ["history", "tournament", "guest"],
    enabled: Boolean(userId && tournamentId),
    queryFn: async () => {
      const res = await getTournamentHistoryDetailFn({ data: { tournamentId } });
      if (!res.ok) {
        throw new Error(res.error);
      }
      return res.detail;
    },
    staleTime: 60_000,
    retry: 1,
  });
}
