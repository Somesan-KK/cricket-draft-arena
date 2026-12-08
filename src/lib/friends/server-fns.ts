import { createServerFn } from "@tanstack/react-start";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import { defaultFriendsRateLimiter } from "./rate-limit";
import {
  getFriendsOverview,
  lookupUserByExactUsername,
  mutateFriendship,
  sendFriendRequest,
  type FriendsServiceDeps,
} from "./service";
import type { FriendMutationResult, FriendsOverviewResult, UsernameLookupResult } from "./types";

async function resolveAuthenticatedDeps(): Promise<FriendsServiceDeps> {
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
    rateLimiter: defaultFriendsRateLimiter,
  };
}

export const getFriendsOverviewFn = createServerFn({ method: "GET" }).handler(
  async (): Promise<FriendsOverviewResult> => {
    const deps = await resolveAuthenticatedDeps();
    return getFriendsOverview(deps);
  },
);

export const lookupFriendByUsernameFn = createServerFn({ method: "POST" })
  .validator((data: unknown) => data)
  .handler(async ({ data }): Promise<UsernameLookupResult> => {
    const deps = await resolveAuthenticatedDeps();
    return lookupUserByExactUsername(data, deps);
  });

export const sendFriendRequestFn = createServerFn({ method: "POST" })
  .validator((data: unknown) => data)
  .handler(async ({ data }): Promise<FriendMutationResult> => {
    const deps = await resolveAuthenticatedDeps();
    return sendFriendRequest(data, deps);
  });

export const acceptFriendRequestFn = createServerFn({ method: "POST" })
  .validator((data: unknown) => data)
  .handler(async ({ data }): Promise<FriendMutationResult> => {
    const deps = await resolveAuthenticatedDeps();
    return mutateFriendship("accept", data, deps);
  });

export const rejectFriendRequestFn = createServerFn({ method: "POST" })
  .validator((data: unknown) => data)
  .handler(async ({ data }): Promise<FriendMutationResult> => {
    const deps = await resolveAuthenticatedDeps();
    return mutateFriendship("reject", data, deps);
  });

export const cancelFriendRequestFn = createServerFn({ method: "POST" })
  .validator((data: unknown) => data)
  .handler(async ({ data }): Promise<FriendMutationResult> => {
    const deps = await resolveAuthenticatedDeps();
    return mutateFriendship("cancel", data, deps);
  });

export const removeFriendFn = createServerFn({ method: "POST" })
  .validator((data: unknown) => data)
  .handler(async ({ data }): Promise<FriendMutationResult> => {
    const deps = await resolveAuthenticatedDeps();
    return mutateFriendship("remove", data, deps);
  });
