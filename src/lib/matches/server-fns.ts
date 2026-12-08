import { createServerFn } from "@tanstack/react-start";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import { persistCompletedMatch } from "./persistence";
import type { SaveCompletedMatchResult } from "./types";

/**
 * Authenticated TanStack Start server function for persisting a completed Draft XI match.
 * - Authenticates caller from HTTP cookie session (`getSupabaseServerClient()`).
 * - Never trusts client-supplied host IDs or scores.
 * - Recomputes scores independently on the server before calling the `service_role`-only RPC.
 */
export const saveCompletedMatchFn = createServerFn({ method: "POST" })
  .validator((data: unknown) => data)
  .handler(async ({ data }): Promise<SaveCompletedMatchResult> => {
    const serverClient = getSupabaseServerClient();
    if (!serverClient) {
      return {
        ok: false,
        code: "NOT_CONFIGURED",
        error: "Authentication is not configured in this environment.",
      };
    }

    const {
      data: { user },
      error: authError,
    } = await serverClient.auth.getUser();

    if (authError || !user) {
      return {
        ok: false,
        code: "UNAUTHENTICATED",
        error: "You must be signed in to save completed matches.",
      };
    }

    let adminClient: SupabaseClient | null = null;
    try {
      adminClient = getSupabaseAdminClient();
    } catch {
      return {
        ok: false,
        code: "NOT_CONFIGURED",
        error: "Server match persistence is not configured properly.",
      };
    }

    return persistCompletedMatch(data, {
      authenticatedUserId: user.id,
      adminClient,
    });
  });
