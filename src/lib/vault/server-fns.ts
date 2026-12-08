import { createServerFn } from "@tanstack/react-start";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import {
  getUserMatchVault,
  getUserRetentionOverview,
  removeFromMatchVault,
  saveToMatchVault,
  type VaultServiceDeps,
} from "./service";
import type {
  GetRetentionOverviewResult,
  GetVaultResult,
  RemoveFromVaultResult,
  SaveToVaultResult,
} from "./types";

async function resolveVaultDeps(): Promise<VaultServiceDeps> {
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

export const getMatchVaultFn = createServerFn({ method: "POST" }).handler(
  async (): Promise<GetVaultResult> => {
    const deps = await resolveVaultDeps();
    return getUserMatchVault(deps);
  },
);

export const getRetentionOverviewFn = createServerFn({ method: "POST" }).handler(
  async (): Promise<GetRetentionOverviewResult> => {
    const deps = await resolveVaultDeps();
    return getUserRetentionOverview(deps);
  },
);

export const saveToMatchVaultFn = createServerFn({ method: "POST" })
  .validator((data: unknown) => data)
  .handler(async ({ data }): Promise<SaveToVaultResult> => {
    const deps = await resolveVaultDeps();
    return saveToMatchVault(data, deps);
  });

export const removeFromMatchVaultFn = createServerFn({ method: "POST" })
  .validator((data: unknown) => data)
  .handler(async ({ data }): Promise<RemoveFromVaultResult> => {
    const deps = await resolveVaultDeps();
    return removeFromMatchVault(data, deps);
  });
