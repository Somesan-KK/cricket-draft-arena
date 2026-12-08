import { z } from "zod";

export const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export const listNotificationsSchema = z
  .object({
    limit: z
      .number()
      .int("Limit must be a whole number.")
      .min(1, "Limit must be at least 1.")
      .max(100, "Limit must be 100 or fewer.")
      .optional(),
    unreadOnly: z.boolean().optional(),
  })
  .strict();

export const markNotificationReadSchema = z
  .object({
    notificationId: z.string().trim().regex(UUID_REGEX, "Invalid notification identifier."),
  })
  .strict();

export const markAllNotificationsReadSchema = z.object({}).strict();
