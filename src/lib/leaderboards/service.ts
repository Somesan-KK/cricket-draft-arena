import type { SupabaseClient } from "@supabase/supabase-js";
import type { FriendsLeaderboardsData, FriendsLeaderboardsResult, LeaderboardEntry } from "./types";
import {
  getFriendsLeaderboardsInputSchema,
  leaderboardRpcRowSchema,
  UUID_REGEX,
} from "./validation";

export interface LeaderboardsServiceDeps {
  authenticatedUserId: string | null;
  adminClient: Pick<SupabaseClient, "rpc"> | null;
}

/**
 * Formats canonical numeric(12,2) / numeric(6,2) scores with consistent two-decimal precision
 * without rounding before SQL competition ranking.
 */
export function formatLeaderboardScore(raw: number | string): string {
  const parsed = typeof raw === "number" ? raw : Number(raw);
  if (!Number.isFinite(parsed)) return "0.00";
  return parsed.toFixed(2);
}

function toNumericScore(raw: number | string): number {
  const parsed = typeof raw === "number" ? raw : Number(raw);
  return Number.isFinite(parsed) ? parsed : 0;
}

function compareEntries(a: LeaderboardEntry, b: LeaderboardEntry): number {
  if (a.rank !== b.rank) return a.rank - b.rank;
  const nameCmp = a.displayName.localeCompare(b.displayName);
  if (nameCmp !== 0) return nameCmp;
  return a.username.localeCompare(b.username);
}

export async function getFriendsLeaderboards(
  rawInput: unknown,
  deps: LeaderboardsServiceDeps,
): Promise<FriendsLeaderboardsResult> {
  if (!deps.authenticatedUserId || !UUID_REGEX.test(deps.authenticatedUserId)) {
    return {
      ok: false,
      code: "UNAUTHENTICATED",
      error: "Please sign in to view your Friends Leaderboards.",
    };
  }

  if (!deps.adminClient) {
    return {
      ok: false,
      code: "NOT_CONFIGURED",
      error: "Leaderboards are currently unavailable.",
    };
  }

  const parsedInput = getFriendsLeaderboardsInputSchema.safeParse(rawInput ?? {});
  if (!parsedInput.success) {
    return {
      ok: false,
      code: "VALIDATION_ERROR",
      error: "Invalid leaderboard request.",
    };
  }

  const limit = parsedInput.data.limit ?? 100;

  const { data, error } = await deps.adminClient.rpc("get_friends_leaderboards_for_user", {
    p_user_id: deps.authenticatedUserId,
    p_limit: limit,
  });

  if (error) {
    return {
      ok: false,
      code: "ACTION_ERROR",
      error: "Unable to load Friends Leaderboards right now. Please try again.",
    };
  }

  const rows = Array.isArray(data) ? data : [];
  const highestMatchScore: LeaderboardEntry[] = [];
  const cumulativeMatchPoints: LeaderboardEntry[] = [];

  for (const rawRow of rows) {
    const parsedRow = leaderboardRpcRowSchema.safeParse(rawRow);
    if (!parsedRow.success) {
      return {
        ok: false,
        code: "ACTION_ERROR",
        error: "Unable to load Friends Leaderboards right now. Please try again.",
      };
    }

    const row = parsedRow.data;
    const entry: LeaderboardEntry = {
      rank: row.rank,
      username: row.username,
      displayName: row.display_name.trim() || row.username,
      avatarUrl: row.avatar_url,
      isCurrentUser: row.is_current_user,
      score: toNumericScore(row.score),
      scoreDisplay: formatLeaderboardScore(row.score),
      matchesPlayed: row.matches_played,
      bestMatchAt: row.category === "highest" ? row.best_match_at : null,
    };

    if (row.category === "highest") {
      highestMatchScore.push(entry);
    } else {
      cumulativeMatchPoints.push(entry);
    }
  }

  highestMatchScore.sort(compareEntries);
  cumulativeMatchPoints.sort(compareEntries);

  const leaderboards: FriendsLeaderboardsData = {
    highestMatchScore,
    cumulativeMatchPoints,
  };

  return {
    ok: true,
    leaderboards,
  };
}
