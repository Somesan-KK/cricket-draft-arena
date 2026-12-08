import { createServerFn } from "@tanstack/react-start";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import {
  getUnreadNotificationCount,
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  type NotificationsReadDeps,
  type NotificationsWriteDeps,
} from "./service";
import type {
  MarkAllNotificationsReadResult,
  MarkNotificationReadResult,
  NotificationsListResult,
  UnreadNotificationCountResult,
} from "./types";

async function resolveSessionUser(): Promise<{
  authenticatedUserId: string | null;
  serverClient: SupabaseClient | null;
}> {
  const serverClient = getSupabaseServerClient();
  if (!serverClient) {
    return { authenticatedUserId: null, serverClient: null };
  }

  const {
    data: { user },
    error,
  } = await serverClient.auth.getUser();

  if (error || !user) {
    return { authenticatedUserId: null, serverClient };
  }

  return { authenticatedUserId: user.id, serverClient };
}

async function resolveReadDeps(): Promise<NotificationsReadDeps> {
  const { authenticatedUserId } = await resolveSessionUser();
  if (!authenticatedUserId) {
    return { authenticatedUserId: null, adminClient: null };
  }

  let adminClient: SupabaseClient | null = null;
  try {
    adminClient = getSupabaseAdminClient();
  } catch {
    adminClient = null;
  }

  return { authenticatedUserId, adminClient };
}

async function resolveWriteDeps(): Promise<NotificationsWriteDeps> {
  const { authenticatedUserId, serverClient } = await resolveSessionUser();
  return { authenticatedUserId, userClient: serverClient };
}

export const getUnreadNotificationCountFn = createServerFn({ method: "GET" }).handler(
  async (): Promise<UnreadNotificationCountResult> => {
    const deps = await resolveReadDeps();
    return getUnreadNotificationCount(deps);
  },
);

export const listNotificationsFn = createServerFn({ method: "POST" })
  .validator((data: unknown) => data)
  .handler(async ({ data }): Promise<NotificationsListResult> => {
    const deps = await resolveReadDeps();
    return listNotifications(data, deps);
  });

export const markNotificationReadFn = createServerFn({ method: "POST" })
  .validator((data: unknown) => data)
  .handler(async ({ data }): Promise<MarkNotificationReadResult> => {
    const deps = await resolveWriteDeps();
    return markNotificationRead(data, deps);
  });

export const markAllNotificationsReadFn = createServerFn({ method: "POST" })
  .validator((data: unknown) => data)
  .handler(async ({ data }): Promise<MarkAllNotificationsReadResult> => {
    const deps = await resolveWriteDeps();
    return markAllNotificationsRead(data, deps);
  });
