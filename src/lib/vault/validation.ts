import { z } from "zod";

export const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export const vaultSlotNumberSchema = z.union([z.literal(1), z.literal(2), z.literal(3)]);

export const saveToVaultInputSchema = z
  .object({
    slotNumber: vaultSlotNumberSchema,
    scope: z.enum(["match", "tournament"]),
    targetId: z.string().regex(UUID_REGEX, "Target ID must be a valid UUID."),
    replaceExisting: z.boolean().optional().default(false),
  })
  .strict();

export const removeFromVaultInputSchema = z
  .object({
    slotNumber: vaultSlotNumberSchema,
  })
  .strict();
