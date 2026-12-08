import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  GetRetentionOverviewResult,
  GetVaultResult,
  RemoveFromVaultResult,
  RetentionMatchItem,
  RetentionTournamentItem,
  SaveToVaultResult,
  VaultErrorCode,
  VaultScope,
  VaultSlotItem,
  VaultSlotNumber,
} from "./types";
import { removeFromVaultInputSchema, saveToVaultInputSchema, UUID_REGEX } from "./validation";

export interface VaultServiceDeps {
  authenticatedUserId: string | null;
  adminClient: Pick<SupabaseClient, "rpc"> | null;
}

interface RawVaultSlotRow {
  slot_number: number;
  is_empty: boolean;
  scope: string | null;
  target_id: string | null;
  saved_at: string | null;
  created_at: string | null;
  completed_at: string | null;
  participant_count: number | null;
  user_score: number | string | null;
  user_rank: number | null;
  user_won: boolean | null;
  winner_name: string | null;
  user_display_name: string | null;
}

interface RawRetentionRow {
  section: "recent_match" | "preserved_match" | "preserved_tournament";
  target_id: string;
  mode: "quick" | "tournament";
  tournament_id: string | null;
  tournament_match_index: number | null;
  created_at: string;
  completed_at: string | null;
  participant_count: number;
  role_count: number;
  winner_name: string | null;
  user_display_name: string;
  user_crest_id: string;
  user_participant_kind: "registered_host" | "registered_claimed";
  user_score: number | string | null;
  user_skill_score: number | string | null;
  user_rank: number | null;
  user_won: boolean;
  is_host: boolean;
  preserved_by_participant: boolean;
}

interface RawSaveRpcRow {
  ok: boolean;
  status: string;
  error_code: string | null;
  replaced_scope: string | null;
  replaced_target_id: string | null;
}

interface RawRemoveRpcRow {
  ok: boolean;
  status: string;
  error_code: string | null;
}

function mapVaultRpcError(code: string | null | undefined): {
  code: VaultErrorCode;
  error: string;
} {
  switch (code) {
    case "INVALID_SLOT":
      return { code: "INVALID_SLOT", error: "Please choose a valid Vault slot (1, 2, or 3)." };
    case "INVALID_SCOPE":
      return { code: "INVALID_SCOPE", error: "Invalid Vault item type." };
    case "MATCH_NOT_FOUND":
      return { code: "MATCH_NOT_FOUND", error: "That match could not be found." };
    case "TOURNAMENT_NOT_FOUND":
      return { code: "TOURNAMENT_NOT_FOUND", error: "That tournament could not be found." };
    case "TOURNAMENT_MATCH_REQUIRES_TOURNAMENT_SAVE":
      return {
        code: "TOURNAMENT_MATCH_REQUIRES_TOURNAMENT_SAVE",
        error:
          "Individual tournament matches cannot be saved alone. Save the completed tournament instead.",
      };
    case "TOURNAMENT_NOT_COMPLETED":
      return {
        code: "TOURNAMENT_NOT_COMPLETED",
        error: "Only completed three-match tournaments can be saved to your Vault.",
      };
    case "USER_NOT_PARTICIPANT":
      return {
        code: "USER_NOT_PARTICIPANT",
        error: "You can only save matches or tournaments in which you participated.",
      };
    case "ALREADY_IN_VAULT":
      return {
        code: "ALREADY_IN_VAULT",
        error: "This match or tournament is already saved in another Vault slot.",
      };
    case "SLOT_OCCUPIED":
      return {
        code: "SLOT_OCCUPIED",
        error: "This Vault slot is already occupied. Confirm replacement to overwrite it.",
      };
    case "MATCH_NOT_ELIGIBLE":
      return {
        code: "MATCH_NOT_ELIGIBLE",
        error: "This match is not eligible for Vault preservation.",
      };
    default:
      return {
        code: "ACTION_ERROR",
        error: "Unable to update your Personal Match Vault right now.",
      };
  }
}

function normalizeSlotItem(row: RawVaultSlotRow): VaultSlotItem {
  const slotNum = (Number(row.slot_number) as VaultSlotNumber) || 1;
  const scope: VaultScope | null =
    row.scope === "match" || row.scope === "tournament" ? row.scope : null;

  return {
    slotNumber: slotNum,
    isEmpty: Boolean(row.is_empty),
    scope,
    targetId: row.target_id ?? null,
    savedAt: row.saved_at ?? null,
    createdAt: row.created_at ?? null,
    completedAt: row.completed_at ?? null,
    participantCount:
      row.participant_count !== null && row.participant_count !== undefined
        ? Number(row.participant_count)
        : null,
    userScore:
      row.user_score !== null && row.user_score !== undefined ? Number(row.user_score) : null,
    userRank: row.user_rank !== null && row.user_rank !== undefined ? Number(row.user_rank) : null,
    userWon: Boolean(row.user_won),
    winnerName: row.winner_name ?? null,
    userDisplayName: row.user_display_name ?? null,
  };
}

function normalizeRetentionMatch(row: RawRetentionRow): RetentionMatchItem {
  return {
    matchId: row.target_id,
    mode: row.mode === "tournament" ? "tournament" : "quick",
    tournamentId: row.tournament_id ?? null,
    tournamentMatchIndex:
      row.tournament_match_index !== null && row.tournament_match_index !== undefined
        ? Number(row.tournament_match_index)
        : null,
    createdAt: row.created_at,
    participantCount: Number(row.participant_count ?? 2),
    roleCount: Number(row.role_count ?? 0),
    winnerName: row.winner_name ?? null,
    userDisplayName: row.user_display_name,
    userCrestId: row.user_crest_id || "lion",
    userParticipantKind:
      row.user_participant_kind === "registered_claimed" ? "registered_claimed" : "registered_host",
    userFinalScore: Number(row.user_score ?? 0),
    userSkillScore: Number(row.user_skill_score ?? 0),
    userRank: Number(row.user_rank ?? 1),
    userWon: Boolean(row.user_won),
    isHost: Boolean(row.is_host),
    preservedByParticipant: Boolean(row.preserved_by_participant),
  };
}

function normalizeRetentionTournament(row: RawRetentionRow): RetentionTournamentItem {
  return {
    tournamentId: row.target_id,
    createdAt: row.created_at,
    completedAt: row.completed_at ?? null,
    participantCount: Number(row.participant_count ?? 2),
    roleCount: Number(row.role_count ?? 0),
    championName: row.winner_name ?? null,
    userDisplayName: row.user_display_name,
    userCrestId: row.user_crest_id || "lion",
    userParticipantKind:
      row.user_participant_kind === "registered_claimed" ? "registered_claimed" : "registered_host",
    userCumulativeScore:
      row.user_score !== null && row.user_score !== undefined ? Number(row.user_score) : null,
    userSkillScore:
      row.user_skill_score !== null && row.user_skill_score !== undefined
        ? Number(row.user_skill_score)
        : null,
    userRank: row.user_rank !== null && row.user_rank !== undefined ? Number(row.user_rank) : null,
    userWon: Boolean(row.user_won),
    isHost: Boolean(row.is_host),
    preservedByParticipant: Boolean(row.preserved_by_participant),
  };
}

export async function getUserMatchVault(deps: VaultServiceDeps): Promise<GetVaultResult> {
  if (!deps.authenticatedUserId || !UUID_REGEX.test(deps.authenticatedUserId)) {
    return {
      ok: false,
      code: "UNAUTHENTICATED",
      error: "Please sign in to view your Personal Match Vault.",
    };
  }

  if (!deps.adminClient) {
    return {
      ok: false,
      code: "NOT_CONFIGURED",
      error: "Personal Match Vault is unavailable in this environment.",
    };
  }

  const { data, error } = await deps.adminClient.rpc("get_user_match_vault", {
    p_user_id: deps.authenticatedUserId,
  });

  if (error) {
    return {
      ok: false,
      code: "ACTION_ERROR",
      error: "Unable to load your Personal Match Vault right now.",
    };
  }

  const rows = Array.isArray(data) ? (data as RawVaultSlotRow[]) : [];
  return {
    ok: true,
    slots: rows.map(normalizeSlotItem),
  };
}

export async function getUserRetentionOverview(
  deps: VaultServiceDeps,
): Promise<GetRetentionOverviewResult> {
  if (!deps.authenticatedUserId || !UUID_REGEX.test(deps.authenticatedUserId)) {
    return {
      ok: false,
      code: "UNAUTHENTICATED",
      error: "Please sign in to view your Match History.",
    };
  }

  if (!deps.adminClient) {
    return {
      ok: false,
      code: "NOT_CONFIGURED",
      error: "Match History is unavailable in this environment.",
    };
  }

  const [vaultRes, retRes] = await Promise.all([
    deps.adminClient.rpc("get_user_match_vault", { p_user_id: deps.authenticatedUserId }),
    deps.adminClient.rpc("get_user_retention_overview", { p_user_id: deps.authenticatedUserId }),
  ]);

  if (vaultRes.error || retRes.error) {
    return {
      ok: false,
      code: "ACTION_ERROR",
      error: "Unable to load your retention overview right now.",
    };
  }

  const vaultSlots = (Array.isArray(vaultRes.data) ? (vaultRes.data as RawVaultSlotRow[]) : []).map(
    normalizeSlotItem,
  );

  const retRows = Array.isArray(retRes.data) ? (retRes.data as RawRetentionRow[]) : [];
  const recentMatches: RetentionMatchItem[] = [];
  const preservedMatches: RetentionMatchItem[] = [];
  const preservedTournaments: RetentionTournamentItem[] = [];

  for (const row of retRows) {
    if (row.section === "recent_match") {
      recentMatches.push(normalizeRetentionMatch(row));
    } else if (row.section === "preserved_match") {
      preservedMatches.push(normalizeRetentionMatch(row));
    } else if (row.section === "preserved_tournament") {
      preservedTournaments.push(normalizeRetentionTournament(row));
    }
  }

  return {
    ok: true,
    overview: {
      recentMatches,
      vaultSlots,
      preservedMatches,
      preservedTournaments,
    },
  };
}

export async function saveToMatchVault(
  rawInput: unknown,
  deps: VaultServiceDeps,
): Promise<SaveToVaultResult> {
  if (!deps.authenticatedUserId || !UUID_REGEX.test(deps.authenticatedUserId)) {
    return {
      ok: false,
      code: "UNAUTHENTICATED",
      error: "Please sign in to save to your Personal Match Vault.",
    };
  }

  if (!deps.adminClient) {
    return {
      ok: false,
      code: "NOT_CONFIGURED",
      error: "Personal Match Vault is unavailable in this environment.",
    };
  }

  const parsed = saveToVaultInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      code: "VALIDATION_ERROR",
      error: parsed.error.issues[0]?.message ?? "Invalid Vault save request.",
    };
  }

  const { data, error } = await deps.adminClient.rpc("save_to_match_vault", {
    p_user_id: deps.authenticatedUserId,
    p_slot_number: parsed.data.slotNumber,
    p_scope: parsed.data.scope,
    p_target_id: parsed.data.targetId,
    p_replace_existing: parsed.data.replaceExisting,
  });

  if (error) {
    return {
      ok: false,
      code: "ACTION_ERROR",
      error: "Unable to save to your Personal Match Vault right now.",
    };
  }

  const row = (Array.isArray(data) ? data[0] : data) as RawSaveRpcRow | undefined;
  if (!row) {
    return {
      ok: false,
      code: "ACTION_ERROR",
      error: "Unable to save to your Personal Match Vault right now.",
    };
  }

  if (!row.ok) {
    const mapped = mapVaultRpcError(row.error_code);
    return {
      ok: false,
      code: mapped.code,
      error: mapped.error,
      occupiedScope:
        row.replaced_scope === "match" || row.replaced_scope === "tournament"
          ? row.replaced_scope
          : null,
      occupiedTargetId: row.replaced_target_id ?? null,
    };
  }

  const status = row.status === "replaced" || row.status === "already_saved" ? row.status : "saved";

  return {
    ok: true,
    status,
    replacedScope:
      row.replaced_scope === "match" || row.replaced_scope === "tournament"
        ? row.replaced_scope
        : null,
    replacedTargetId: row.replaced_target_id ?? null,
  };
}

export async function removeFromMatchVault(
  rawInput: unknown,
  deps: VaultServiceDeps,
): Promise<RemoveFromVaultResult> {
  if (!deps.authenticatedUserId || !UUID_REGEX.test(deps.authenticatedUserId)) {
    return {
      ok: false,
      code: "UNAUTHENTICATED",
      error: "Please sign in to manage your Personal Match Vault.",
    };
  }

  if (!deps.adminClient) {
    return {
      ok: false,
      code: "NOT_CONFIGURED",
      error: "Personal Match Vault is unavailable in this environment.",
    };
  }

  const parsed = removeFromVaultInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      code: "VALIDATION_ERROR",
      error: parsed.error.issues[0]?.message ?? "Invalid Vault slot.",
    };
  }

  const { data, error } = await deps.adminClient.rpc("remove_from_match_vault", {
    p_user_id: deps.authenticatedUserId,
    p_slot_number: parsed.data.slotNumber,
  });

  if (error) {
    return {
      ok: false,
      code: "ACTION_ERROR",
      error: "Unable to remove from your Personal Match Vault right now.",
    };
  }

  const row = (Array.isArray(data) ? data[0] : data) as RawRemoveRpcRow | undefined;
  if (!row || !row.ok) {
    const mapped = mapVaultRpcError(row?.error_code);
    return {
      ok: false,
      code: mapped.code,
      error: mapped.error,
    };
  }

  return {
    ok: true,
    status: row.status === "already_empty" ? "already_empty" : "removed",
  };
}
