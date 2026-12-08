import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  getUnreadNotificationCountFn,
  listNotificationsFn,
  markAllNotificationsReadFn,
  markNotificationReadFn,
} from "./server-fns";
import type {
  MarkAllNotificationsReadResult,
  MarkNotificationReadResult,
  NotificationItem,
  NotificationsListResult,
} from "./types";

export const notificationKeys = {
  all: ["notifications"] as const,
  unreadCount: (userId: string) => ["notifications", "unread-count", userId] as const,
  list: (userId: string) => ["notifications", "list", userId] as const,
};

export const DEFAULT_NOTIFICATIONS_LIMIT = 50;

export function applyMarkReadToList(
  items: NotificationItem[] | undefined,
  notificationId: string,
  readAt: string,
): NotificationItem[] | undefined {
  if (!items) return items;
  return items.map((item) =>
    item.id === notificationId ? { ...item, isRead: true, readAt: item.readAt ?? readAt } : item,
  );
}

export function applyMarkAllReadToList(
  items: NotificationItem[] | undefined,
  readAt: string,
): NotificationItem[] | undefined {
  if (!items) return items;
  return items.map((item) => (item.isRead ? item : { ...item, isRead: true, readAt }));
}

export function useUnreadNotificationCountQuery(userId: string | null | undefined) {
  return useQuery<number>({
    queryKey: userId
      ? notificationKeys.unreadCount(userId)
      : ["notifications", "unread-count", "guest"],
    enabled: Boolean(userId),
    queryFn: async () => {
      const res = await getUnreadNotificationCountFn();
      if (!res.ok) {
        return 0;
      }
      return res.unreadCount;
    },
    staleTime: 30_000,
    refetchOnWindowFocus: true,
    refetchOnMount: true,
    refetchInterval: false,
    retry: 1,
  });
}

export function useNotificationsListQuery(
  userId: string | null | undefined,
  limit: number = DEFAULT_NOTIFICATIONS_LIMIT,
) {
  return useQuery<NotificationItem[], Error>({
    queryKey: userId ? notificationKeys.list(userId) : ["notifications", "list", "guest"],
    enabled: Boolean(userId),
    queryFn: async () => {
      const res: NotificationsListResult = await listNotificationsFn({
        data: { limit },
      });
      if (!res.ok) {
        throw new Error(res.error);
      }
      return res.notifications;
    },
    staleTime: 15_000,
    refetchOnWindowFocus: true,
    refetchOnMount: "always",
    refetchInterval: false,
    retry: 1,
  });
}

export function useMarkNotificationReadMutation(userId: string | null | undefined) {
  const queryClient = useQueryClient();

  return useMutation<MarkNotificationReadResult, Error, string>({
    mutationFn: async (notificationId: string) => {
      const res = await markNotificationReadFn({ data: { notificationId } });
      if (!res.ok) {
        throw new Error(res.error);
      }
      return res;
    },
    onSuccess: async (res) => {
      if (!userId || !res.ok) return;

      queryClient.setQueryData<NotificationItem[]>(notificationKeys.list(userId), (prev) =>
        applyMarkReadToList(prev, res.notificationId, res.readAt),
      );

      if (!res.alreadyRead) {
        queryClient.setQueryData<number>(notificationKeys.unreadCount(userId), (prev) =>
          typeof prev === "number" ? Math.max(0, prev - 1) : 0,
        );
      }

      await queryClient.invalidateQueries({
        queryKey: notificationKeys.unreadCount(userId),
      });
    },
  });
}

export function useMarkAllNotificationsReadMutation(userId: string | null | undefined) {
  const queryClient = useQueryClient();

  return useMutation<MarkAllNotificationsReadResult, Error, void>({
    mutationFn: async () => {
      const res = await markAllNotificationsReadFn({ data: {} });
      if (!res.ok) {
        throw new Error(res.error);
      }
      return res;
    },
    onSuccess: async (res) => {
      if (!userId || !res.ok) return;

      queryClient.setQueryData<NotificationItem[]>(notificationKeys.list(userId), (prev) =>
        applyMarkAllReadToList(prev, res.readAt),
      );
      queryClient.setQueryData<number>(notificationKeys.unreadCount(userId), 0);

      await Promise.all([
        queryClient.invalidateQueries({ queryKey: notificationKeys.unreadCount(userId) }),
        queryClient.invalidateQueries({ queryKey: notificationKeys.list(userId) }),
      ]);
    },
  });
}
