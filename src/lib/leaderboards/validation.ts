import { z } from "zod";

export const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export const getFriendsLeaderboardsInputSchema = z
  .object({
    limit: z.number().int().min(1).max(200).optional(),
  })
  .strict()
  .default({});

export const leaderboardRpcRowSchema = z.object({
  category: z.enum(["highest", "cumulative"]),
  rank: z.coerce.number().int().min(1),
  username: z.string().min(1),
  display_name: z.string(),
  avatar_url: z.string().nullable(),
  is_current_user: z.boolean(),
  score: z.union([z.number(), z.string()]),
  matches_played: z.coerce.number().int().min(1),
  best_match_at: z.string().nullable(),
});

export type LeaderboardRpcRow = z.infer<typeof leaderboardRpcRowSchema>;
