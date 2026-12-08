import { createServerFn } from "@tanstack/react-start";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import {
  acceptClaimInvitation,
  createClaimInvitation,
  declineClaimInvitation,
  getClaimInvitationPreview,
  listIncomingClaimInvitations,
  listOutgoingClaimInvitations,
  revokeClaimInvitation,
  type ClaimsReadDeps,
  type ClaimsRpcDeps,
} from "./service";
import type {
  ClaimInvitationPreviewResult,
  CreateClaimInvitationResult,
  ListClaimInvitationsResult,
  MutateClaimInvitationResult,
} from "./types";

async function resolveClaimsDeps(): Promise<ClaimsRpcDeps & ClaimsReadDeps> {
  const serverClient = getSupabaseServerClient();
  if (!serverClient) {
    return {
      authenticatedUserId: null,
      userClient: null,
      adminClient: null,
    };
  }

  const {
    data: { user },
    error,
  } = await serverClient.auth.getUser();

  if (error || !user) {
    return {
      authenticatedUserId: null,
      userClient: serverClient,
      adminClient: null,
    };
  }

  let adminClient: SupabaseClient | null = null;
  try {
    adminClient = getSupabaseAdminClient();
  } catch {
    adminClient = null;
  }

  return {
    authenticatedUserId: user.id,
    userClient: serverClient,
    adminClient,
  };
}

export const createClaimInvitationFn = createServerFn({ method: "POST" })
  .validator((data: unknown) => data)
  .handler(async ({ data }): Promise<CreateClaimInvitationResult> => {
    const deps = await resolveClaimsDeps();
    return createClaimInvitation(data, deps);
  });

export const listOutgoingClaimInvitationsFn = createServerFn({ method: "POST" })
  .validator((data: unknown) => data)
  .handler(async ({ data }): Promise<ListClaimInvitationsResult> => {
    const deps = await resolveClaimsDeps();
    return listOutgoingClaimInvitations(data, deps);
  });

export const listIncomingClaimInvitationsFn = createServerFn({ method: "GET" }).handler(
  async (): Promise<ListClaimInvitationsResult> => {
    const deps = await resolveClaimsDeps();
    return listIncomingClaimInvitations(deps);
  },
);

export const getClaimInvitationPreviewFn = createServerFn({ method: "POST" })
  .validator((data: unknown) => data)
  .handler(async ({ data }): Promise<ClaimInvitationPreviewResult> => {
    const deps = await resolveClaimsDeps();
    return getClaimInvitationPreview(data, deps);
  });

export const acceptClaimInvitationFn = createServerFn({ method: "POST" })
  .validator((data: unknown) => data)
  .handler(async ({ data }): Promise<MutateClaimInvitationResult> => {
    const deps = await resolveClaimsDeps();
    return acceptClaimInvitation(data, deps);
  });

export const declineClaimInvitationFn = createServerFn({ method: "POST" })
  .validator((data: unknown) => data)
  .handler(async ({ data }): Promise<MutateClaimInvitationResult> => {
    const deps = await resolveClaimsDeps();
    return declineClaimInvitation(data, deps);
  });

export const revokeClaimInvitationFn = createServerFn({ method: "POST" })
  .validator((data: unknown) => data)
  .handler(async ({ data }): Promise<MutateClaimInvitationResult> => {
    const deps = await resolveClaimsDeps();
    return revokeClaimInvitation(data, deps);
  });
