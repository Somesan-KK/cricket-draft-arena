import { createServerFn } from "@tanstack/react-start";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import { getUserCareerStats, type ProfileStatsServiceDeps } from "./service";
import type { UserCareerStatsResult } from "./types";

async function resolveProfileStatsDeps(): Promise<ProfileStatsServiceDeps> {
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

  return {
    authenticatedUserId: user.id,
    userClient: serverClient,
  };
}

export const getUserCareerStatsFn = createServerFn({ method: "POST" }).handler(
  async (): Promise<UserCareerStatsResult> => {
    const deps = await resolveProfileStatsDeps();
    return getUserCareerStats(deps);
  },
);
