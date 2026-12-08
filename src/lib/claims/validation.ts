import { z } from "zod";

export const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const uuidStringSchema = z.string().trim().regex(UUID_REGEX, "Invalid UUID identifier.");

export const createClaimInvitationSchema = z
  .object({
    scope: z.enum(["match", "tournament"]),
    targetId: uuidStringSchema,
    seatIndex: z
      .number()
      .int("Seat index must be an integer.")
      .min(0, "Seat index cannot be negative.")
      .max(7, "Seat index cannot exceed 7."),
    recipientUserId: uuidStringSchema,
  })
  .strict();

export const listOutgoingClaimInvitationsSchema = z
  .object({
    scope: z.enum(["match", "tournament"]).optional(),
    targetId: uuidStringSchema.optional(),
  })
  .strict()
  .refine(
    (value) => (value.scope === undefined) === (value.targetId === undefined),
    "Both scope and targetId must be provided together when filtering.",
  );

export const claimInvitationIdSchema = z
  .object({
    invitationId: uuidStringSchema,
  })
  .strict();

export type CreateClaimInvitationInput = z.infer<typeof createClaimInvitationSchema>;
export type ListOutgoingClaimInvitationsInput = z.infer<typeof listOutgoingClaimInvitationsSchema>;
export type ClaimInvitationIdInput = z.infer<typeof claimInvitationIdSchema>;
