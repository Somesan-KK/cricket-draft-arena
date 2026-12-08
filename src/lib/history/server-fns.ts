import { createServerFn } from "@tanstack/react-start";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import {
  getMatchHistoryDetail,
  getMatchHistoryOverview,
  getTournamentHistoryDetail,
  type HistoryReadDeps,
} from "./service";
import type {
  MatchHistoryOverviewResult,
  QuickMatchHistoryDetailResult,
  TournamentHistoryDetailResult,
} from "./types";

async function resolveHistoryDeps(): Promise<HistoryReadDeps> {
  const serverClient = getSupabaseServerClient();
  if (!serverClient) {
    return { authenticatedUserId: null, userClient: null };
  }

  const {
    data: { user },
    error,
  } = await serverClient.auth.getUser();

  if (error || !user) {
    return { authenticatedUserId: null, userClient: serverClient };
  }

  return { authenticatedUserId: user.id, userClient: serverClient };
}

export const getMatchHistoryOverviewFn = createServerFn({ method: "POST" })
  .validator((data: unknown) => data)
  .handler(async ({ data }): Promise<MatchHistoryOverviewResult> => {
    const deps = await resolveHistoryDeps();
    return getMatchHistoryOverview(data, deps);
  });

export const getMatchHistoryDetailFn = createServerFn({ method: "POST" })
  .validator((data: unknown) => data)
  .handler(async ({ data }): Promise<QuickMatchHistoryDetailResult> => {
    const deps = await resolveHistoryDeps();
    return getMatchHistoryDetail(data, deps);
  });

export const getTournamentHistoryDetailFn = createServerFn({ method: "POST" })
  .validator((data: unknown) => data)
  .handler(async ({ data }): Promise<TournamentHistoryDetailResult> => {
    const deps = await resolveHistoryDeps();
    return getTournamentHistoryDetail(data, deps);
  });
