import { z } from "zod";

export const USERNAME_REGEX = /^[a-zA-Z0-9_]{3,24}$/;

export const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/**
 * Strip an optional single leading `@` and trim whitespace.
 */
export function stripLeadingAt(raw: string): string {
  const trimmed = raw.trim();
  return trimmed.startsWith("@") ? trimmed.slice(1) : trimmed;
}

export const usernameLookupSchema = z
  .object({
    username: z
      .string()
      .transform(stripLeadingAt)
      .refine(
        (val) => USERNAME_REGEX.test(val),
        "Enter a valid username (3–24 letters, numbers, or underscores).",
      ),
  })
  .strict();

export const sendFriendRequestSchema = z
  .object({
    username: z
      .string()
      .transform(stripLeadingAt)
      .refine(
        (val) => USERNAME_REGEX.test(val),
        "Enter a valid username (3–24 letters, numbers, or underscores).",
      ),
  })
  .strict();

export const friendshipActionSchema = z
  .object({
    friendshipId: z.string().trim().regex(UUID_REGEX, "Invalid friendship identifier."),
  })
  .strict();
