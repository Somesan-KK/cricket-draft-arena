import { z } from "zod";

export const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const uuidSchema = z.string().trim().regex(UUID_REGEX, "Invalid UUID identifier.");

export const historyOverviewInputSchema = z
  .object({
    quickMatchLimit: z.number().int().min(1).max(50).optional().default(20),
  })
  .strict();

export const matchHistoryDetailInputSchema = z
  .object({
    matchId: uuidSchema,
  })
  .strict();

export const tournamentHistoryDetailInputSchema = z
  .object({
    tournamentId: uuidSchema,
  })
  .strict();
