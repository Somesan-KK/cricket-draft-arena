import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  ClaimErrorCode,
  ClaimInvitationItem,
  ClaimInvitationPreviewResult,
  ClaimInvitationStatus,
  ClaimParticipantKind,
  ClaimPartyProfile,
  ClaimPreviewMatchResult,
  ClaimPreviewPick,
  ClaimScope,
  CreateClaimInvitationResult,
  ListClaimInvitationsResult,
  MutateClaimInvitationResult,
} from "./types";
import {
  claimInvitationIdSchema,
  createClaimInvitationSchema,
  listOutgoingClaimInvitationsSchema,
  UUID_REGEX,
} from "./validation";

export interface ClaimsRpcDeps {
  authenticatedUserId: string | null;
  adminClient: Pick<SupabaseClient, "rpc"> | null;
  userClient?: Pick<SupabaseClient, "from"> | null;
}

export interface ClaimsReadDeps {
  authenticatedUserId: string | null;
  userClient: Pick<SupabaseClient, "from"> | null;
  adminClient: Pick<SupabaseClient, "rpc"> | null;
}

interface InvitationRow {
  id: string;
  scope: string;
  match_id: string | null;
  tournament_id: string | null;
  seat_index: number;
  host_user_id: string | null;
  recipient_user_id: string | null;
  status: string;
  expires_at: string;
  responded_at: string | null;
  resend_count: number;
  created_at: string;
  updated_at: string;
}

interface ClaimPartyProfileRow {
  invitation_id: string;
  counterparty_user_id: string;
  username: string;
  display_name: string;
  avatar_url: string | null;
}

interface ClaimMutationRpcRow {
  ok: boolean;
  status: string;
  error_code: string | null;
}

interface DurableRateLimitRow {
  allowed: boolean;
  remaining: number;
  retry_after_seconds: number;
}

interface MatchRow {
  id: string;
  mode: string;
  scoring_version: string;
  participant_count: number;
  winner_seat_index: number;
  tournament_match_index: number | null;
  created_at: string;
}

interface TournamentRow {
  id: string;
  status: "in_progress" | "completed";
  participant_count: number;
  champion_seat_index: number | null;
}

interface MatchParticipantRow {
  id: string;
  match_id: string;
  seat_index: number;
  user_id: string | null;
  participant_kind: string;
  display_name: string;
  crest_id: string;
  skill_score: number | string;
  final_score: number | string;
  rank: number;
  is_winner: boolean;
}

interface MatchPickRow {
  match_participant_id: string;
  pick_order: number;
  role_id: string;
  role_label: string;
  player_id: number;
  player_snapshot: {
    name?: unknown;
    country?: unknown;
  } | null;
  suitability: number;
  contribution: number;
}

const VALID_STATUSES = new Set<ClaimInvitationStatus>([
  "pending",
  "accepted",
  "declined",
  "expired",
  "revoked",
]);

function isAuthenticatedUuid(userId: string | null): userId is string {
  return Boolean(userId && UUID_REGEX.test(userId));
}

function normalizeInvitationStatus(
  rawStatus: string,
  expiresAt: string,
  nowMs: number = Date.now(),
): ClaimInvitationStatus {
  const base: ClaimInvitationStatus = VALID_STATUSES.has(rawStatus as ClaimInvitationStatus)
    ? (rawStatus as ClaimInvitationStatus)
    : "expired";

  if (base === "pending") {
    const expMs = Date.parse(expiresAt);
    if (!Number.isFinite(expMs) || expMs <= nowMs) {
      return "expired";
    }
  }
  return base;
}

function normalizeScope(rawScope: string): ClaimScope {
  return rawScope === "tournament" ? "tournament" : "match";
}

function normalizeParticipantKind(rawKind: string): ClaimParticipantKind {
  if (rawKind === "registered_host" || rawKind === "registered_claimed") {
    return rawKind;
  }
  return "local_guest";
}

function mapCreateRpcError(rawMessage: string | undefined): {
  code: ClaimErrorCode;
  error: string;
} {
  const msg = rawMessage ?? "";
  if (msg.includes("accepted friends")) {
    return {
      code: "NOT_FRIENDS",
      error: "You can only invite accepted Pavilion Circle friends to claim a seat.",
    };
  }
  if (msg.includes("already claimed") || msg.includes("belongs to the host")) {
    return {
      code: "SEAT_ALREADY_CLAIMED",
      error: "This participant seat is already claimed or belongs to the host.",
    };
  }
  if (msg.includes("not found") || msg.includes("Only the")) {
    return {
      code: "SEAT_UNAVAILABLE",
      error: "This seat or match could not be found for invitation.",
    };
  }
  if (msg.includes("tournament-scope invitations")) {
    return {
      code: "VALIDATION_ERROR",
      error: "Tournament matches must use tournament-scope invitations.",
    };
  }
  return {
    code: "ACTION_ERROR",
    error: "Unable to send the claim invitation right now. Please try again.",
  };
}

function mapClaimRpcErrorCode(
  dbCode: string | null,
  action: "accept" | "decline" | "revoke",
): { code: ClaimErrorCode; error: string } {
  switch (dbCode) {
    case "INVALID_INPUT":
      return { code: "VALIDATION_ERROR", error: "Invalid invitation request." };
    case "INVITATION_NOT_FOUND":
      return {
        code: "INVITATION_NOT_FOUND",
        error: "Claim invitation not found or you are not authorized for this action.",
      };
    case "INVITATION_NOT_PENDING":
      return {
        code: "INVITATION_NOT_PENDING",
        error: "This invitation is no longer pending.",
      };
    case "INVITATION_EXPIRED":
      return {
        code: "INVITATION_EXPIRED",
        error: "This claim invitation has expired.",
      };
    case "CANNOT_CLAIM_OWN_HOST_SEAT":
      return {
        code: "CANNOT_CLAIM_OWN_HOST_SEAT",
        error: "You cannot claim a seat in a match you hosted.",
      };
    case "NOT_FRIENDS":
      return {
        code: "NOT_FRIENDS",
        error: "You must be accepted Pavilion Circle friends with the host to claim this seat.",
      };
    case "USER_ALREADY_IN_MATCH":
      return {
        code: "USER_ALREADY_IN_MATCH",
        error: "You already own a participant seat in this match.",
      };
    case "USER_ALREADY_IN_TOURNAMENT":
      return {
        code: "USER_ALREADY_IN_TOURNAMENT",
        error: "You already own a participant seat in this tournament.",
      };
    case "SEAT_ALREADY_CLAIMED":
      return {
        code: "SEAT_ALREADY_CLAIMED",
        error: "This seat has already been claimed.",
      };
    default:
      return {
        code: "ACTION_ERROR",
        error:
          action === "accept"
            ? "Unable to accept this claim invitation."
            : action === "decline"
              ? "Unable to decline this claim invitation."
              : "Unable to revoke this claim invitation.",
      };
  }
}

async function consumeClaimInviteRateLimit(
  adminClient: Pick<SupabaseClient, "rpc">,
  userId: string,
): Promise<
  | { ok: true }
  | { ok: false; code: "RATE_LIMITED" | "ACTION_ERROR"; error: string; retryAfterSeconds?: number }
> {
  const { data, error } = await adminClient.rpc("consume_friend_rate_limit", {
    p_user_id: userId,
    p_bucket: "claim_invite",
  });

  if (error) {
    return {
      ok: false,
      code: "ACTION_ERROR",
      error: "Unable to process claim invitation right now.",
    };
  }

  const row = (Array.isArray(data) ? data[0] : data) as DurableRateLimitRow | null;
  if (!row || typeof row.allowed !== "boolean") {
    return {
      ok: false,
      code: "ACTION_ERROR",
      error: "Unable to process claim invitation right now.",
    };
  }

  if (!row.allowed) {
    const retryAfter = Math.max(1, Number(row.retry_after_seconds) || 60);
    return {
      ok: false,
      code: "RATE_LIMITED",
      retryAfterSeconds: retryAfter,
      error: `Too many claim invitations sent. Please wait ${retryAfter}s before trying again.`,
    };
  }

  return { ok: true };
}

async function fetchPartyProfilesMap(
  adminClient: Pick<SupabaseClient, "rpc"> | null,
  userId: string,
  invitationIds: string[],
): Promise<Map<string, ClaimPartyProfile>> {
  const map = new Map<string, ClaimPartyProfile>();
  if (!adminClient || invitationIds.length === 0) {
    return map;
  }

  const { data, error } = await adminClient.rpc("get_claim_party_profiles_for_user", {
    p_user_id: userId,
    p_invitation_ids: invitationIds,
  });

  if (error || !Array.isArray(data)) {
    return map;
  }

  for (const raw of data as ClaimPartyProfileRow[]) {
    if (!raw?.invitation_id || !raw.counterparty_user_id) continue;
    map.set(raw.invitation_id, {
      id: raw.counterparty_user_id,
      username: raw.username,
      displayName: raw.display_name,
      avatarUrl: raw.avatar_url ?? null,
    });
  }

  return map;
}

function mapInvitationRow(
  row: InvitationRow,
  counterparty: ClaimPartyProfile | null,
  nowMs?: number,
): ClaimInvitationItem {
  return {
    id: row.id,
    scope: normalizeScope(row.scope),
    matchId: row.match_id ?? null,
    tournamentId: row.tournament_id ?? null,
    seatIndex: row.seat_index,
    hostUserId: row.host_user_id ?? null,
    recipientUserId: row.recipient_user_id ?? null,
    status: normalizeInvitationStatus(row.status, row.expires_at, nowMs),
    expiresAt: row.expires_at,
    respondedAt: row.responded_at ?? null,
    resendCount: Number(row.resend_count ?? 0),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    counterparty,
  };
}

export async function createClaimInvitation(
  rawInput: unknown,
  deps: ClaimsRpcDeps,
): Promise<CreateClaimInvitationResult> {
  if (!isAuthenticatedUuid(deps.authenticatedUserId)) {
    return {
      ok: false,
      code: "UNAUTHENTICATED",
      error: "You must be signed in to send a claim invitation.",
    };
  }

  const parsed = createClaimInvitationSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      code: "VALIDATION_ERROR",
      error: parsed.error.issues[0]?.message ?? "Invalid claim invitation input.",
    };
  }

  const { scope, targetId, seatIndex, recipientUserId } = parsed.data;

  if (recipientUserId === deps.authenticatedUserId) {
    return {
      ok: false,
      code: "VALIDATION_ERROR",
      error: "You cannot invite yourself to claim your own seat.",
    };
  }

  if (!deps.adminClient) {
    return {
      ok: false,
      code: "NOT_CONFIGURED",
      error: "Claim service is not configured in this environment.",
    };
  }

  // 1. Durable rate limit (10 attempts / 60s, fail-closed)
  const limit = await consumeClaimInviteRateLimit(deps.adminClient, deps.authenticatedUserId);
  if (!limit.ok) {
    return limit;
  }

  // 2. Trusted server-side accepted friendship check
  const { data: pairData, error: pairError } = await deps.adminClient.rpc(
    "get_friendship_status_for_pair",
    {
      p_actor_id: deps.authenticatedUserId,
      p_other_user_id: recipientUserId,
    },
  );
  if (pairError) {
    return {
      ok: false,
      code: "ACTION_ERROR",
      error: "Unable to verify Pavilion Circle friendship right now.",
    };
  }
  const pairRow = (Array.isArray(pairData) ? pairData[0] : pairData) as {
    relationship?: string;
  } | null;
  if (pairRow?.relationship !== "friends") {
    return {
      ok: false,
      code: "NOT_FRIENDS",
      error: "You can only invite accepted Pavilion Circle friends to claim a seat.",
    };
  }

  // 3. Friendly pre-check via RLS-protected userClient (seat availability & 1-seat-per-user)
  if (deps.userClient) {
    if (scope === "match") {
      const { data: matchRow, error: matchErr } = await deps.userClient
        .from("matches")
        .select("id, host_user_id, tournament_id")
        .eq("id", targetId)
        .maybeSingle();

      if (matchErr) {
        return {
          ok: false,
          code: "ACTION_ERROR",
          error: "Unable to verify match seat eligibility.",
        };
      }
      const typedMatch = matchRow as {
        id: string;
        host_user_id: string | null;
        tournament_id: string | null;
      } | null;
      if (!typedMatch || typedMatch.host_user_id !== deps.authenticatedUserId) {
        return {
          ok: false,
          code: "SEAT_UNAVAILABLE",
          error: "Only the match host can send claim invitations for this match.",
        };
      }
      if (typedMatch.tournament_id !== null) {
        return {
          ok: false,
          code: "VALIDATION_ERROR",
          error: "Tournament matches must use tournament-scope invitations.",
        };
      }

      const { data: participants, error: partErr } = await deps.userClient
        .from("match_participants")
        .select("seat_index, user_id, participant_kind")
        .eq("match_id", targetId);

      if (partErr || !Array.isArray(participants)) {
        return {
          ok: false,
          code: "ACTION_ERROR",
          error: "Unable to verify match participant seats.",
        };
      }

      const typedParts = participants as Array<{
        seat_index: number;
        user_id: string | null;
        participant_kind: string;
      }>;
      const targetSeat = typedParts.find((p) => p.seat_index === seatIndex);
      if (
        !targetSeat ||
        targetSeat.participant_kind !== "local_guest" ||
        targetSeat.user_id !== null
      ) {
        return {
          ok: false,
          code: "SEAT_ALREADY_CLAIMED",
          error: "This participant seat is already claimed or belongs to the host.",
        };
      }
      if (typedParts.some((p) => p.user_id === recipientUserId)) {
        return {
          ok: false,
          code: "USER_ALREADY_IN_MATCH",
          error: "This friend already owns a participant seat in this match.",
        };
      }
    } else {
      const { data: tournRow, error: tournErr } = await deps.userClient
        .from("tournaments")
        .select("id, host_user_id")
        .eq("id", targetId)
        .maybeSingle();

      if (tournErr) {
        return {
          ok: false,
          code: "ACTION_ERROR",
          error: "Unable to verify tournament eligibility.",
        };
      }
      const typedTourn = tournRow as { id: string; host_user_id: string | null } | null;
      if (!typedTourn || typedTourn.host_user_id !== deps.authenticatedUserId) {
        return {
          ok: false,
          code: "SEAT_UNAVAILABLE",
          error: "Only the tournament host can send claim invitations for this tournament.",
        };
      }

      const { data: seats, error: seatErr } = await deps.userClient
        .from("tournament_seats")
        .select("seat_index, user_id, participant_kind")
        .eq("tournament_id", targetId);

      if (seatErr || !Array.isArray(seats)) {
        return {
          ok: false,
          code: "ACTION_ERROR",
          error: "Unable to verify tournament seats.",
        };
      }

      const typedSeats = seats as Array<{
        seat_index: number;
        user_id: string | null;
        participant_kind: string;
      }>;
      const targetSeat = typedSeats.find((s) => s.seat_index === seatIndex);
      if (
        !targetSeat ||
        targetSeat.participant_kind !== "local_guest" ||
        targetSeat.user_id !== null
      ) {
        return {
          ok: false,
          code: "SEAT_ALREADY_CLAIMED",
          error: "This tournament seat is already claimed or belongs to the host.",
        };
      }
      if (typedSeats.some((s) => s.user_id === recipientUserId)) {
        return {
          ok: false,
          code: "USER_ALREADY_IN_TOURNAMENT",
          error: "This friend already owns a seat in this tournament.",
        };
      }
    }
  }

  // 4. Authoritative service_role RPC create or resend
  const { data: invitationId, error: rpcError } = await deps.adminClient.rpc(
    "create_or_resend_claim_invitation",
    {
      p_host_user_id: deps.authenticatedUserId,
      p_scope: scope,
      p_target_id: targetId,
      p_seat_index: seatIndex,
      p_recipient_user_id: recipientUserId,
      p_notification_payload: {
        actor_user_id: deps.authenticatedUserId,
      },
    },
  );

  if (rpcError || typeof invitationId !== "string" || !UUID_REGEX.test(invitationId)) {
    const mapped = mapCreateRpcError(rpcError?.message);
    return {
      ok: false,
      code: mapped.code,
      error: mapped.error,
    };
  }

  return {
    ok: true,
    invitationId,
    status: "pending",
  };
}

export async function listOutgoingClaimInvitations(
  rawInput: unknown,
  deps: ClaimsReadDeps,
): Promise<ListClaimInvitationsResult> {
  if (!isAuthenticatedUuid(deps.authenticatedUserId)) {
    return {
      ok: false,
      code: "UNAUTHENTICATED",
      error: "You must be signed in to view sent claim invitations.",
    };
  }

  const normalizedInput = rawInput === undefined || rawInput === null ? {} : rawInput;
  const parsed = listOutgoingClaimInvitationsSchema.safeParse(normalizedInput);
  if (!parsed.success) {
    return {
      ok: false,
      code: "VALIDATION_ERROR",
      error: parsed.error.issues[0]?.message ?? "Invalid outgoing invitations filter.",
    };
  }

  if (!deps.userClient) {
    return {
      ok: false,
      code: "NOT_CONFIGURED",
      error: "Claim invitations service is not configured in this environment.",
    };
  }

  let query = deps.userClient
    .from("match_claim_invitations")
    .select(
      "id, scope, match_id, tournament_id, seat_index, host_user_id, recipient_user_id, status, expires_at, responded_at, resend_count, created_at, updated_at",
    )
    .eq("host_user_id", deps.authenticatedUserId);

  if (parsed.data.scope && parsed.data.targetId) {
    query = query
      .eq("scope", parsed.data.scope)
      .eq(parsed.data.scope === "match" ? "match_id" : "tournament_id", parsed.data.targetId);
  }

  const { data, error } = await query.order("created_at", { ascending: false });
  if (error) {
    return {
      ok: false,
      code: "ACTION_ERROR",
      error: "Unable to load sent claim invitations.",
    };
  }

  const rows = Array.isArray(data) ? (data as InvitationRow[]) : [];
  const profileMap = await fetchPartyProfilesMap(
    deps.adminClient,
    deps.authenticatedUserId,
    rows.map((r) => r.id),
  );

  return {
    ok: true,
    invitations: rows.map((row) => mapInvitationRow(row, profileMap.get(row.id) ?? null)),
  };
}

export async function listIncomingClaimInvitations(
  deps: ClaimsReadDeps,
): Promise<ListClaimInvitationsResult> {
  if (!isAuthenticatedUuid(deps.authenticatedUserId)) {
    return {
      ok: false,
      code: "UNAUTHENTICATED",
      error: "You must be signed in to view incoming claim invitations.",
    };
  }

  if (!deps.userClient) {
    return {
      ok: false,
      code: "NOT_CONFIGURED",
      error: "Claim invitations service is not configured in this environment.",
    };
  }

  const { data, error } = await deps.userClient
    .from("match_claim_invitations")
    .select(
      "id, scope, match_id, tournament_id, seat_index, host_user_id, recipient_user_id, status, expires_at, responded_at, resend_count, created_at, updated_at",
    )
    .eq("recipient_user_id", deps.authenticatedUserId)
    .order("created_at", { ascending: false });

  if (error) {
    return {
      ok: false,
      code: "ACTION_ERROR",
      error: "Unable to load incoming claim invitations.",
    };
  }

  const rows = Array.isArray(data) ? (data as InvitationRow[]) : [];
  const profileMap = await fetchPartyProfilesMap(
    deps.adminClient,
    deps.authenticatedUserId,
    rows.map((r) => r.id),
  );

  return {
    ok: true,
    invitations: rows.map((row) => mapInvitationRow(row, profileMap.get(row.id) ?? null)),
  };
}

function mapPickRows(rows: MatchPickRow[]): ClaimPreviewPick[] {
  return rows.map((row) => ({
    pickOrder: row.pick_order,
    roleId: row.role_id,
    roleLabel: row.role_label,
    playerId: row.player_id,
    playerName: typeof row.player_snapshot?.name === "string" ? row.player_snapshot.name : "Player",
    playerCountry:
      typeof row.player_snapshot?.country === "string" ? row.player_snapshot.country : "",
    suitability: Number(row.suitability ?? 0),
    contribution: Number(row.contribution ?? 0),
  }));
}

export async function getClaimInvitationPreview(
  rawInput: unknown,
  deps: ClaimsReadDeps,
): Promise<ClaimInvitationPreviewResult> {
  if (!isAuthenticatedUuid(deps.authenticatedUserId)) {
    return {
      ok: false,
      code: "UNAUTHENTICATED",
      error: "You must be signed in to inspect this claim invitation.",
    };
  }

  const parsed = claimInvitationIdSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      code: "VALIDATION_ERROR",
      error: parsed.error.issues[0]?.message ?? "Invalid invitation ID.",
    };
  }

  if (!deps.userClient) {
    return {
      ok: false,
      code: "NOT_CONFIGURED",
      error: "Claim preview service is not configured in this environment.",
    };
  }

  const { invitationId } = parsed.data;
  const { data: invData, error: invError } = await deps.userClient
    .from("match_claim_invitations")
    .select(
      "id, scope, match_id, tournament_id, seat_index, host_user_id, recipient_user_id, status, expires_at, responded_at, resend_count, created_at, updated_at",
    )
    .eq("id", invitationId)
    .maybeSingle();

  if (invError) {
    return {
      ok: false,
      code: "ACTION_ERROR",
      error: "Unable to load claim invitation preview.",
    };
  }

  const invRow = invData as InvitationRow | null;
  if (
    !invRow ||
    (invRow.recipient_user_id !== deps.authenticatedUserId &&
      invRow.host_user_id !== deps.authenticatedUserId)
  ) {
    return {
      ok: false,
      code: "INVITATION_NOT_FOUND",
      error: "Claim invitation not found.",
    };
  }

  const profileMap = await fetchPartyProfilesMap(deps.adminClient, deps.authenticatedUserId, [
    invRow.id,
  ]);
  const invitation = mapInvitationRow(invRow, profileMap.get(invRow.id) ?? null);
  const isRecipient = invitation.recipientUserId === deps.authenticatedUserId;
  const isPending = invitation.status === "pending";
  const isActionable = isRecipient && isPending;

  let tournamentStatus: "in_progress" | "completed" | null = null;
  let tournamentChampionSeatIndex: number | null = null;
  let participantCount: number | null = null;
  const previewMatches: ClaimPreviewMatchResult[] = [];
  let seatClaimable = false;

  if (isPending) {
    if (invitation.scope === "match" && invitation.matchId) {
      const { data: matchData, error: matchErr } = await deps.userClient
        .from("matches")
        .select(
          "id, mode, scoring_version, participant_count, winner_seat_index, tournament_match_index, created_at",
        )
        .eq("id", invitation.matchId)
        .maybeSingle();

      if (matchErr) {
        return {
          ok: false,
          code: "ACTION_ERROR",
          error: "Unable to load match preview right now.",
        };
      }

      const matchRow = matchData as MatchRow | null;
      if (matchRow) {
        participantCount = matchRow.participant_count;
        const { data: partData, error: partErr } = await deps.userClient
          .from("match_participants")
          .select(
            "id, match_id, seat_index, user_id, participant_kind, display_name, crest_id, skill_score, final_score, rank, is_winner",
          )
          .eq("match_id", matchRow.id)
          .eq("seat_index", invitation.seatIndex)
          .maybeSingle();

        if (partErr) {
          return {
            ok: false,
            code: "ACTION_ERROR",
            error: "Unable to load invited participant preview right now.",
          };
        }

        const partRow = partData as MatchParticipantRow | null;
        if (partRow && partRow.seat_index === invitation.seatIndex) {
          const { data: pickData, error: pickErr } = await deps.userClient
            .from("match_picks")
            .select(
              "match_participant_id, pick_order, role_id, role_label, player_id, player_snapshot, suitability, contribution",
            )
            .eq("match_id", matchRow.id)
            .eq("match_participant_id", partRow.id)
            .order("pick_order", { ascending: true });

          if (pickErr) {
            return {
              ok: false,
              code: "ACTION_ERROR",
              error: "Unable to load invited player picks right now.",
            };
          }

          seatClaimable = partRow.participant_kind === "local_guest" && partRow.user_id === null;
          const picks = Array.isArray(pickData) ? mapPickRows(pickData as MatchPickRow[]) : [];
          previewMatches.push({
            matchId: matchRow.id,
            tournamentMatchIndex: matchRow.tournament_match_index ?? null,
            mode: "match",
            scoringVersion: matchRow.scoring_version,
            participantCount: matchRow.participant_count,
            winnerSeatIndex: matchRow.winner_seat_index,
            createdAt: matchRow.created_at,
            invitedSeat: {
              seatIndex: partRow.seat_index,
              displayName: partRow.display_name,
              crestId: partRow.crest_id,
              participantKind: normalizeParticipantKind(partRow.participant_kind),
              skillScore: Number(partRow.skill_score),
              finalScore: Number(partRow.final_score),
              rank: partRow.rank,
              isWinner: Boolean(partRow.is_winner),
              picks,
            },
          });
        }
      }
    } else if (invitation.scope === "tournament" && invitation.tournamentId) {
      const { data: tournData, error: tournErr } = await deps.userClient
        .from("tournaments")
        .select("id, status, participant_count, champion_seat_index")
        .eq("id", invitation.tournamentId)
        .maybeSingle();

      if (tournErr) {
        return {
          ok: false,
          code: "ACTION_ERROR",
          error: "Unable to load tournament preview right now.",
        };
      }

      const tournRow = tournData as TournamentRow | null;
      if (tournRow) {
        tournamentStatus = tournRow.status;
        tournamentChampionSeatIndex = tournRow.champion_seat_index ?? null;
        participantCount = tournRow.participant_count;
      }

      const { data: tournSeatData, error: tournSeatErr } = await deps.userClient
        .from("tournament_seats")
        .select("seat_index, user_id, participant_kind")
        .eq("tournament_id", invitation.tournamentId)
        .eq("seat_index", invitation.seatIndex)
        .maybeSingle();

      if (tournSeatErr) {
        return {
          ok: false,
          code: "ACTION_ERROR",
          error: "Unable to load tournament seat preview right now.",
        };
      }

      const tournSeatRow = tournSeatData as {
        seat_index: number;
        user_id: string | null;
        participant_kind: string;
      } | null;

      const { data: matchesData, error: matchesErr } = await deps.userClient
        .from("matches")
        .select(
          "id, mode, scoring_version, participant_count, winner_seat_index, tournament_match_index, created_at",
        )
        .eq("tournament_id", invitation.tournamentId)
        .order("tournament_match_index", { ascending: true });

      if (matchesErr) {
        return {
          ok: false,
          code: "ACTION_ERROR",
          error: "Unable to load tournament matches preview right now.",
        };
      }

      const matchRows = Array.isArray(matchesData) ? (matchesData as MatchRow[]) : [];
      let allMatchSeatsClaimable = false;

      if (matchRows.length > 0) {
        const matchIds = matchRows.map((m) => m.id);
        const { data: partsData, error: partsErr } = await deps.userClient
          .from("match_participants")
          .select(
            "id, match_id, seat_index, user_id, participant_kind, display_name, crest_id, skill_score, final_score, rank, is_winner",
          )
          .in("match_id", matchIds)
          .eq("seat_index", invitation.seatIndex);

        if (partsErr) {
          return {
            ok: false,
            code: "ACTION_ERROR",
            error: "Unable to load tournament participant seats right now.",
          };
        }

        const partRows = (
          Array.isArray(partsData) ? (partsData as MatchParticipantRow[]) : []
        ).filter((p) => p.seat_index === invitation.seatIndex);

        const partByMatchId = new Map<string, MatchParticipantRow>(
          partRows.map((p) => [p.match_id, p]),
        );

        const participantIds = partRows.map((p) => p.id);
        const picksByParticipantId = new Map<string, ClaimPreviewPick[]>();
        if (participantIds.length > 0) {
          const { data: picksData, error: picksErr } = await deps.userClient
            .from("match_picks")
            .select(
              "match_participant_id, pick_order, role_id, role_label, player_id, player_snapshot, suitability, contribution",
            )
            .in("match_participant_id", participantIds)
            .order("pick_order", { ascending: true });

          if (picksErr) {
            return {
              ok: false,
              code: "ACTION_ERROR",
              error: "Unable to load tournament player picks right now.",
            };
          }

          if (Array.isArray(picksData)) {
            for (const row of picksData as MatchPickRow[]) {
              const existing = picksByParticipantId.get(row.match_participant_id) ?? [];
              existing.push(...mapPickRows([row]));
              picksByParticipantId.set(row.match_participant_id, existing);
            }
          }
        }

        allMatchSeatsClaimable = true;
        for (const matchRow of matchRows) {
          const partRow = partByMatchId.get(matchRow.id);
          if (!partRow) {
            allMatchSeatsClaimable = false;
            continue;
          }
          if (partRow.participant_kind !== "local_guest" || partRow.user_id !== null) {
            allMatchSeatsClaimable = false;
          }
          previewMatches.push({
            matchId: matchRow.id,
            tournamentMatchIndex: matchRow.tournament_match_index ?? null,
            mode: "tournament",
            scoringVersion: matchRow.scoring_version,
            participantCount: matchRow.participant_count,
            winnerSeatIndex: matchRow.winner_seat_index,
            createdAt: matchRow.created_at,
            invitedSeat: {
              seatIndex: partRow.seat_index,
              displayName: partRow.display_name,
              crestId: partRow.crest_id,
              participantKind: normalizeParticipantKind(partRow.participant_kind),
              skillScore: Number(partRow.skill_score),
              finalScore: Number(partRow.final_score),
              rank: partRow.rank,
              isWinner: Boolean(partRow.is_winner),
              picks: picksByParticipantId.get(partRow.id) ?? [],
            },
          });
        }
      }

      seatClaimable =
        Boolean(tournRow) &&
        Boolean(tournSeatRow) &&
        tournSeatRow!.seat_index === invitation.seatIndex &&
        tournSeatRow!.participant_kind === "local_guest" &&
        tournSeatRow!.user_id === null &&
        matchRows.length >= 1 &&
        allMatchSeatsClaimable;
    }
  }

  const finalIsActionable = isActionable && seatClaimable;

  return {
    ok: true,
    preview: {
      invitation,
      isActionable: finalIsActionable,
      context: {
        scope: invitation.scope,
        matchId: invitation.matchId,
        tournamentId: invitation.tournamentId,
        seatIndex: invitation.seatIndex,
        tournamentStatus,
        tournamentChampionSeatIndex,
        participantCount,
        matches: previewMatches,
      },
    },
  };
}

async function mutateClaimInvitation(
  action: "accept" | "decline" | "revoke",
  rawInput: unknown,
  deps: ClaimsRpcDeps,
): Promise<MutateClaimInvitationResult> {
  if (!isAuthenticatedUuid(deps.authenticatedUserId)) {
    return {
      ok: false,
      code: "UNAUTHENTICATED",
      error: "You must be signed in to manage claim invitations.",
    };
  }

  const parsed = claimInvitationIdSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      code: "VALIDATION_ERROR",
      error: parsed.error.issues[0]?.message ?? "Invalid invitation ID.",
    };
  }

  if (!deps.adminClient) {
    return {
      ok: false,
      code: "NOT_CONFIGURED",
      error: "Claim service is not configured in this environment.",
    };
  }

  const rpcName =
    action === "accept"
      ? "accept_claim_invitation"
      : action === "decline"
        ? "decline_claim_invitation"
        : "revoke_claim_invitation";

  const rpcParams =
    action === "revoke"
      ? {
          p_invitation_id: parsed.data.invitationId,
          p_host_user_id: deps.authenticatedUserId,
        }
      : {
          p_invitation_id: parsed.data.invitationId,
          p_recipient_user_id: deps.authenticatedUserId,
        };

  const { data, error } = await deps.adminClient.rpc(rpcName, rpcParams);
  if (error) {
    return {
      ok: false,
      code: "ACTION_ERROR",
      error:
        action === "accept"
          ? "Unable to accept this claim invitation right now."
          : action === "decline"
            ? "Unable to decline this claim invitation right now."
            : "Unable to revoke this claim invitation right now.",
    };
  }

  const row = (Array.isArray(data) ? data[0] : data) as ClaimMutationRpcRow | null;
  if (!row || typeof row.ok !== "boolean") {
    return {
      ok: false,
      code: "ACTION_ERROR",
      error: "Unexpected response from claim invitation service.",
    };
  }

  if (!row.ok) {
    const mapped = mapClaimRpcErrorCode(row.error_code, action);
    return {
      ok: false,
      code: mapped.code,
      status: row.status,
      error: mapped.error,
    };
  }

  return {
    ok: true,
    invitationId: parsed.data.invitationId,
    status: action === "accept" ? "accepted" : action === "decline" ? "declined" : "revoked",
  };
}

export async function acceptClaimInvitation(
  rawInput: unknown,
  deps: ClaimsRpcDeps,
): Promise<MutateClaimInvitationResult> {
  return mutateClaimInvitation("accept", rawInput, deps);
}

export async function declineClaimInvitation(
  rawInput: unknown,
  deps: ClaimsRpcDeps,
): Promise<MutateClaimInvitationResult> {
  return mutateClaimInvitation("decline", rawInput, deps);
}

export async function revokeClaimInvitation(
  rawInput: unknown,
  deps: ClaimsRpcDeps,
): Promise<MutateClaimInvitationResult> {
  return mutateClaimInvitation("revoke", rawInput, deps);
}
