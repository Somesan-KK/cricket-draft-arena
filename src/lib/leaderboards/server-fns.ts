import { createServerFn } from "@tanstack/react-start";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import { getFriendsLeaderboards, type LeaderboardsServiceDeps } from "./service";
import type { FriendsLeaderboardsResult } from "./types";

async function resolveAuthenticatedDeps(): Promise<LeaderboardsServiceDeps> {
  const serverClient = getSupabaseServerClient();
  if (!serverClient) {
    return { authenticatedUserId: null, adminClient: null };
  }

  const {
    data: { user },
    error,
  } = await serverClient.auth.getUser();

  if (error || !user) {
    return { authenticatedUserId: null, adminClient: null };
  }

  let adminClient: SupabaseClient | null = null;
  try {
    adminClient = getSupabaseAdminClient();
  } catch {
    adminClient = null;
  }

  return {
    authenticatedUserId: user.id,
    adminClient,
  };
}

export const getFriendsLeaderboardsFn = createServerFn({ method: "POST" })
  .validator((data: unknown) => data)
  .handler(async ({ data }): Promise<FriendsLeaderboardsResult> => {
    const deps = await resolveAuthenticatedDeps();
    return getFriendsLeaderboards(data, deps);
  });
