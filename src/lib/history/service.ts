import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  HistoryParticipantDetail,
  HistoryParticipantKind,
  HistoryPickDetail,
  HistoryQuickMatchItem,
  HistoryRecentMatchItem,
  HistoryRoleInfo,
  HistoryTournamentItem,
  MatchHistoryOverviewResult,
  QuickMatchHistoryDetail,
  QuickMatchHistoryDetailResult,
  TournamentHistoryDetailResult,
  TournamentLeaderboardEntry,
} from "./types";
import {
  historyOverviewInputSchema,
  matchHistoryDetailInputSchema,
  tournamentHistoryDetailInputSchema,
  UUID_REGEX,
} from "./validation";

export interface HistoryReadDeps {
  authenticatedUserId: string | null;
  userClient: Pick<SupabaseClient, "from"> | null;
}

interface MatchRow {
  id: string;
  host_user_id: string | null;
  tournament_id: string | null;
  tournament_match_index: number | null;
  mode: string;
  scoring_version: string;
  role_ids: string[] | null;
  rules_snapshot: {
    roles?: Array<{ id?: unknown; label?: unknown }>;
  } | null;
  participant_count: number;
  winner_seat_index: number;
  created_at: string;
}

interface TournamentRow {
  id: string;
  host_user_id: string | null;
  status: string;
  participant_count: number;
  champion_seat_index: number | null;
  created_at: string;
  completed_at: string | null;
  role_ids: string[] | null;
}

interface TournamentSeatRow {
  tournament_id: string;
  seat_index: number;
  display_name: string;
  crest_id: string;
  user_id: string | null;
  participant_kind: string;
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
  claimed_at: string | null;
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

function isAuthenticatedUuid(userId: string | null): userId is string {
  return Boolean(userId && UUID_REGEX.test(userId));
}

function normalizeParticipantKind(raw: string): HistoryParticipantKind {
  if (raw === "registered_host" || raw === "registered_claimed") {
    return raw;
  }
  return "local_guest";
}

function extractRoleLabels(
  matchRow: Pick<MatchRow, "role_ids" | "rules_snapshot">,
): HistoryRoleInfo[] {
  const snapshotRoles = Array.isArray(matchRow.rules_snapshot?.roles)
    ? matchRow.rules_snapshot!.roles
    : [];
  if (snapshotRoles.length > 0) {
    return snapshotRoles
      .map((r) => ({
        id: typeof r.id === "string" ? r.id : "",
        label: typeof r.label === "string" ? r.label : typeof r.id === "string" ? r.id : "Role",
      }))
      .filter((r) => r.id.length > 0);
  }
  const ids = Array.isArray(matchRow.role_ids) ? matchRow.role_ids : [];
  return ids.map((id) => ({ id, label: id }));
}

function mapPickRow(row: MatchPickRow): HistoryPickDetail {
  return {
    pickOrder: Number(row.pick_order ?? 1),
    roleId: row.role_id,
    roleLabel: row.role_label || row.role_id,
    playerId: Number(row.player_id ?? 0),
    playerName:
      typeof row.player_snapshot?.name === "string" && row.player_snapshot.name.trim()
        ? row.player_snapshot.name
        : "Player",
    playerCountry:
      typeof row.player_snapshot?.country === "string" ? row.player_snapshot.country : "",
    suitability: Number(row.suitability ?? 0),
    contribution: Number(row.contribution ?? 0),
  };
}

function mapParticipantRow(
  row: MatchParticipantRow,
  authenticatedUserId: string,
  picks: HistoryPickDetail[],
): HistoryParticipantDetail {
  return {
    id: row.id,
    seatIndex: row.seat_index,
    displayName: row.display_name || `Seat ${row.seat_index + 1}`,
    crestId: row.crest_id || "lion",
    participantKind: normalizeParticipantKind(row.participant_kind),
    isCurrentUser: row.user_id === authenticatedUserId,
    skillScore: Number(row.skill_score ?? 0),
    finalScore: Number(row.final_score ?? 0),
    rank: Number(row.rank ?? row.seat_index + 1),
    isWinner: Boolean(row.is_winner),
    claimedAt: row.claimed_at ?? null,
    picks,
  };
}

export async function getMatchHistoryOverview(
  rawInput: unknown,
  deps: HistoryReadDeps,
): Promise<MatchHistoryOverviewResult> {
  if (!isAuthenticatedUuid(deps.authenticatedUserId)) {
    return {
      ok: false,
      code: "UNAUTHENTICATED",
      error: "You must be signed in to view your Match History.",
    };
  }

  const normalizedInput = rawInput === undefined || rawInput === null ? {} : rawInput;
  const parsed = historyOverviewInputSchema.safeParse(normalizedInput);
  if (!parsed.success) {
    return {
      ok: false,
      code: "VALIDATION_ERROR",
      error: parsed.error.issues[0]?.message ?? "Invalid history filter.",
    };
  }

  if (!deps.userClient) {
    return {
      ok: false,
      code: "NOT_CONFIGURED",
      error: "Match History is not configured in this environment.",
    };
  }

  const userId = deps.authenticatedUserId;
  const quickLimit = parsed.data.quickMatchLimit;

  // Query ONLY rows explicitly owned/claimed by the authenticated user.
  // Pending unaccepted claim invitees have user_id = NULL on guest seats and are strictly excluded.
  const [{ data: myPartRows, error: myPartErr }, { data: myTournSeatRows, error: myTournSeatErr }] =
    await Promise.all([
      deps.userClient
        .from("match_participants")
        .select(
          "id, match_id, seat_index, user_id, participant_kind, display_name, crest_id, skill_score, final_score, rank, is_winner, claimed_at",
        )
        .eq("user_id", userId),
      deps.userClient
        .from("tournament_seats")
        .select("tournament_id, seat_index, display_name, crest_id, user_id, participant_kind")
        .eq("user_id", userId),
    ]);

  if (myPartErr || myTournSeatErr) {
    return {
      ok: false,
      code: "ACTION_ERROR",
      error: "Unable to load your match history right now.",
    };
  }

  const typedMyParts = Array.isArray(myPartRows) ? (myPartRows as MatchParticipantRow[]) : [];
  const typedMyTournSeats = Array.isArray(myTournSeatRows)
    ? (myTournSeatRows as TournamentSeatRow[])
    : [];

  const myMatchIds = Array.from(new Set(typedMyParts.map((p) => p.match_id)));
  const myTournamentIds = Array.from(new Set(typedMyTournSeats.map((s) => s.tournament_id)));

  let matchRows: MatchRow[] = [];
  if (myMatchIds.length > 0) {
    const { data: mData, error: mErr } = await deps.userClient
      .from("matches")
      .select(
        "id, host_user_id, tournament_id, tournament_match_index, mode, scoring_version, role_ids, rules_snapshot, participant_count, winner_seat_index, created_at",
      )
      .in("id", myMatchIds)
      .order("created_at", { ascending: false });

    if (mErr) {
      return {
        ok: false,
        code: "ACTION_ERROR",
        error: "Unable to load completed match records.",
      };
    }
    matchRows = Array.isArray(mData) ? (mData as MatchRow[]) : [];
  }

  let tournamentRows: TournamentRow[] = [];
  if (myTournamentIds.length > 0) {
    const { data: tData, error: tErr } = await deps.userClient
      .from("tournaments")
      .select(
        "id, host_user_id, status, participant_count, champion_seat_index, created_at, completed_at, role_ids",
      )
      .in("id", myTournamentIds)
      .order("created_at", { ascending: false });

    if (tErr) {
      return {
        ok: false,
        code: "ACTION_ERROR",
        error: "Unable to load completed tournament records.",
      };
    }
    tournamentRows = Array.isArray(tData) ? (tData as TournamentRow[]) : [];
  }

  // Filter strictly to matches/tournaments where user is registered participant or host
  const myPartByMatchId = new Map<string, MatchParticipantRow>(
    typedMyParts.map((p) => [p.match_id, p]),
  );
  const mySeatByTournamentId = new Map<string, TournamentSeatRow>(
    typedMyTournSeats.map((s) => [s.tournament_id, s]),
  );

  // Load light participant summaries (without picks!) for winner/champion names & cumulative scores
  const relevantMatchIds = matchRows.map((m) => m.id);
  const allMatchParticipantsByMatchId = new Map<string, MatchParticipantRow[]>();
  if (relevantMatchIds.length > 0) {
    const { data: allPartsData, error: allPartsErr } = await deps.userClient
      .from("match_participants")
      .select(
        "id, match_id, seat_index, user_id, participant_kind, display_name, crest_id, skill_score, final_score, rank, is_winner, claimed_at",
      )
      .in("match_id", relevantMatchIds);

    if (allPartsErr) {
      return {
        ok: false,
        code: "ACTION_ERROR",
        error: "Unable to load match participant summaries.",
      };
    }
    if (Array.isArray(allPartsData)) {
      for (const row of allPartsData as MatchParticipantRow[]) {
        const list = allMatchParticipantsByMatchId.get(row.match_id) ?? [];
        list.push(row);
        allMatchParticipantsByMatchId.set(row.match_id, list);
      }
    }
  }

  const allQuickMatches: HistoryQuickMatchItem[] = [];
  for (const m of matchRows) {
    if (m.mode !== "quick" || m.tournament_id !== null) continue;
    const mySeat = myPartByMatchId.get(m.id);
    if (!mySeat) continue;

    const matchParts = allMatchParticipantsByMatchId.get(m.id) ?? [];
    const winnerPart = matchParts.find((p) => p.seat_index === m.winner_seat_index);

    allQuickMatches.push({
      matchId: m.id,
      createdAt: m.created_at,
      participantCount: m.participant_count,
      roleCount: Array.isArray(m.role_ids) ? m.role_ids.length : 0,
      winnerSeatIndex: m.winner_seat_index,
      winnerName: winnerPart?.display_name ?? null,
      userSeatIndex: mySeat.seat_index,
      userDisplayName: mySeat.display_name || `Seat ${mySeat.seat_index + 1}`,
      userCrestId: mySeat.crest_id || "lion",
      userParticipantKind: normalizeParticipantKind(mySeat.participant_kind),
      userFinalScore: Number(mySeat.final_score ?? 0),
      userSkillScore: Number(mySeat.skill_score ?? 0),
      userRank: Number(mySeat.rank ?? mySeat.seat_index + 1),
      userWon: Boolean(mySeat.is_winner),
      isHost: m.host_user_id === userId || mySeat.participant_kind === "registered_host",
    });
  }

  // Group tournament matches & compute authoritative tournament summaries
  const completedTournaments: HistoryTournamentItem[] = [];
  let completedTournamentMatchCount = 0;
  let completedTournamentMatchWins = 0;
  let bestScore: number | null = null;

  for (const qm of allQuickMatches) {
    if (bestScore === null || qm.userFinalScore > bestScore) {
      bestScore = qm.userFinalScore;
    }
  }

  for (const t of tournamentRows) {
    const mySeat = mySeatByTournamentId.get(t.id);
    if (!mySeat) continue;
    const tMatches = matchRows.filter((m) => m.tournament_id === t.id);

    // Only completed 3-match tournaments count as completed tournaments in overview
    if (t.status !== "completed" || tMatches.length < 3) {
      continue;
    }

    const scoreBySeat = new Map<number, { name: string; total: number }>();
    for (const tm of tMatches) {
      const tParts = allMatchParticipantsByMatchId.get(tm.id) ?? [];
      for (const p of tParts) {
        const prev = scoreBySeat.get(p.seat_index) ?? {
          name: p.display_name || `Seat ${p.seat_index + 1}`,
          total: 0,
        };
        prev.total += Number(p.final_score ?? 0);
        scoreBySeat.set(p.seat_index, prev);
      }

      const myTMatchPart = myPartByMatchId.get(tm.id);
      if (myTMatchPart) {
        completedTournamentMatchCount += 1;
        if (myTMatchPart.is_winner) {
          completedTournamentMatchWins += 1;
        }
        const fScore = Number(myTMatchPart.final_score ?? 0);
        if (bestScore === null || fScore > bestScore) {
          bestScore = fScore;
        }
      }
    }

    const sortedSeats = Array.from(scoreBySeat.entries()).sort((a, b) => {
      if (t.champion_seat_index !== null) {
        if (a[0] === t.champion_seat_index) return -1;
        if (b[0] === t.champion_seat_index) return 1;
      }
      return b[1].total - a[1].total;
    });

    const userRankIdx = sortedSeats.findIndex(([idx]) => idx === mySeat.seat_index);
    const userCumulative = scoreBySeat.get(mySeat.seat_index)?.total ?? null;
    const championName =
      t.champion_seat_index !== null
        ? (scoreBySeat.get(t.champion_seat_index)?.name ?? null)
        : null;

    completedTournaments.push({
      tournamentId: t.id,
      status: "completed",
      matchCount: tMatches.length,
      createdAt: t.created_at,
      completedAt: t.completed_at,
      participantCount: t.participant_count,
      championSeatIndex: t.champion_seat_index,
      championName,
      userSeatIndex: mySeat.seat_index,
      userDisplayName: mySeat.display_name || `Seat ${mySeat.seat_index + 1}`,
      userCrestId: mySeat.crest_id || "lion",
      userParticipantKind: normalizeParticipantKind(mySeat.participant_kind),
      userCumulativeScore: userCumulative !== null ? Number(userCumulative.toFixed(2)) : null,
      userTournamentRank: userRankIdx >= 0 ? userRankIdx + 1 : null,
      userWonTournament:
        t.champion_seat_index !== null && t.champion_seat_index === mySeat.seat_index,
      isHost: t.host_user_id === userId || mySeat.participant_kind === "registered_host",
    });
  }

  const quickMatchWins = allQuickMatches.filter((m) => m.userWon).length;
  const tournamentWins = completedTournaments.filter((t) => t.userWonTournament).length;

  const recentMatches: HistoryRecentMatchItem[] = [];
  for (const m of matchRows) {
    if (recentMatches.length >= 5) break;
    const mySeat = myPartByMatchId.get(m.id);
    if (!mySeat) continue;
    recentMatches.push({
      matchId: m.id,
      createdAt: m.created_at,
      mode: m.mode === "tournament" ? "tournament" : "quick",
      tournamentId: m.tournament_id,
      tournamentMatchIndex: m.tournament_match_index,
      participantCount: m.participant_count,
      userFinalScore: Number(mySeat.final_score ?? 0),
      userRank: Number(mySeat.rank ?? mySeat.seat_index + 1),
      userWon: Boolean(mySeat.is_winner),
      isHost: m.host_user_id === userId || mySeat.participant_kind === "registered_host",
    });
  }

  return {
    ok: true,
    overview: {
      summary: {
        totalCompletedMatches: allQuickMatches.length + completedTournamentMatchCount,
        totalCompletedTournaments: completedTournaments.length,
        matchWins: quickMatchWins + completedTournamentMatchWins,
        tournamentWins,
        bestSingleMatchScore: bestScore !== null ? Number(bestScore.toFixed(2)) : null,
      },
      quickMatches: allQuickMatches.slice(0, quickLimit),
      tournaments: completedTournaments,
      recentMatches,
      hasMoreQuickMatches: allQuickMatches.length > quickLimit,
    },
  };
}

export async function getMatchHistoryDetail(
  rawInput: unknown,
  deps: HistoryReadDeps,
): Promise<QuickMatchHistoryDetailResult> {
  if (!isAuthenticatedUuid(deps.authenticatedUserId)) {
    return {
      ok: false,
      code: "UNAUTHENTICATED",
      error: "You must be signed in to view match details.",
    };
  }

  const parsed = matchHistoryDetailInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      code: "VALIDATION_ERROR",
      error: parsed.error.issues[0]?.message ?? "Invalid match ID.",
    };
  }

  if (!deps.userClient) {
    return {
      ok: false,
      code: "NOT_CONFIGURED",
      error: "Match History is not configured in this environment.",
    };
  }

  const userId = deps.authenticatedUserId;
  const { matchId } = parsed.data;

  const { data: matchData, error: matchErr } = await deps.userClient
    .from("matches")
    .select(
      "id, host_user_id, tournament_id, tournament_match_index, mode, scoring_version, role_ids, rules_snapshot, participant_count, winner_seat_index, created_at",
    )
    .eq("id", matchId)
    .maybeSingle();

  if (matchErr) {
    return {
      ok: false,
      code: "ACTION_ERROR",
      error: "Unable to load match details right now.",
    };
  }

  const matchRow = matchData as MatchRow | null;
  if (!matchRow) {
    return {
      ok: false,
      code: "NOT_FOUND",
      error: "Match record not found.",
    };
  }

  const { data: partData, error: partErr } = await deps.userClient
    .from("match_participants")
    .select(
      "id, match_id, seat_index, user_id, participant_kind, display_name, crest_id, skill_score, final_score, rank, is_winner, claimed_at",
    )
    .eq("match_id", matchRow.id)
    .order("seat_index", { ascending: true });

  if (partErr) {
    return {
      ok: false,
      code: "ACTION_ERROR",
      error: "Unable to load match participants right now.",
    };
  }

  const partRows = Array.isArray(partData) ? (partData as MatchParticipantRow[]) : [];
  const myPart = partRows.find((p) => p.user_id === userId);
  const isHostOrParticipant = matchRow.host_user_id === userId || Boolean(myPart);

  // Exclude unaccepted pending claim invitees from full match history detail
  if (!isHostOrParticipant) {
    return {
      ok: false,
      code: "NOT_FOUND",
      error: "Match record not found.",
    };
  }

  const participantIds = partRows.map((p) => p.id);
  const picksByParticipantId = new Map<string, HistoryPickDetail[]>();
  if (participantIds.length > 0) {
    const { data: pickData, error: pickErr } = await deps.userClient
      .from("match_picks")
      .select(
        "match_participant_id, pick_order, role_id, role_label, player_id, player_snapshot, suitability, contribution",
      )
      .in("match_participant_id", participantIds)
      .order("pick_order", { ascending: true });

    if (pickErr) {
      return {
        ok: false,
        code: "ACTION_ERROR",
        error: "Unable to load match picks right now.",
      };
    }

    if (Array.isArray(pickData)) {
      for (const row of pickData as MatchPickRow[]) {
        const list = picksByParticipantId.get(row.match_participant_id) ?? [];
        list.push(mapPickRow(row));
        picksByParticipantId.set(row.match_participant_id, list);
      }
    }
  }

  const participants = partRows
    .map((row) => mapParticipantRow(row, userId, picksByParticipantId.get(row.id) ?? []))
    .sort((a, b) => a.rank - b.rank || a.seatIndex - b.seatIndex);

  return {
    ok: true,
    detail: {
      matchId: matchRow.id,
      createdAt: matchRow.created_at,
      scoringVersion: matchRow.scoring_version,
      mode: matchRow.mode === "tournament" ? "tournament" : "quick",
      tournamentId: matchRow.tournament_id ?? null,
      tournamentMatchIndex: matchRow.tournament_match_index ?? null,
      participantCount: matchRow.participant_count,
      winnerSeatIndex: matchRow.winner_seat_index,
      roleLabels: extractRoleLabels(matchRow),
      userSeatIndex: myPart?.seat_index ?? 0,
      participants,
    },
  };
}

export async function getTournamentHistoryDetail(
  rawInput: unknown,
  deps: HistoryReadDeps,
): Promise<TournamentHistoryDetailResult> {
  if (!isAuthenticatedUuid(deps.authenticatedUserId)) {
    return {
      ok: false,
      code: "UNAUTHENTICATED",
      error: "You must be signed in to view tournament details.",
    };
  }

  const parsed = tournamentHistoryDetailInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      code: "VALIDATION_ERROR",
      error: parsed.error.issues[0]?.message ?? "Invalid tournament ID.",
    };
  }

  if (!deps.userClient) {
    return {
      ok: false,
      code: "NOT_CONFIGURED",
      error: "Match History is not configured in this environment.",
    };
  }

  const userId = deps.authenticatedUserId;
  const { tournamentId } = parsed.data;

  const { data: tournData, error: tournErr } = await deps.userClient
    .from("tournaments")
    .select(
      "id, host_user_id, status, participant_count, champion_seat_index, created_at, completed_at, role_ids",
    )
    .eq("id", tournamentId)
    .maybeSingle();

  if (tournErr) {
    return {
      ok: false,
      code: "ACTION_ERROR",
      error: "Unable to load tournament details right now.",
    };
  }

  const tournRow = tournData as TournamentRow | null;
  if (!tournRow) {
    return {
      ok: false,
      code: "NOT_FOUND",
      error: "Tournament record not found.",
    };
  }

  const { data: seatData, error: seatErr } = await deps.userClient
    .from("tournament_seats")
    .select("tournament_id, seat_index, display_name, crest_id, user_id, participant_kind")
    .eq("tournament_id", tournRow.id)
    .order("seat_index", { ascending: true });

  if (seatErr) {
    return {
      ok: false,
      code: "ACTION_ERROR",
      error: "Unable to load tournament seats right now.",
    };
  }

  const seatRows = Array.isArray(seatData) ? (seatData as TournamentSeatRow[]) : [];
  const mySeat = seatRows.find((s) => s.user_id === userId);
  const isHostOrSeatOwner = tournRow.host_user_id === userId || Boolean(mySeat);

  if (!isHostOrSeatOwner) {
    return {
      ok: false,
      code: "NOT_FOUND",
      error: "Tournament record not found.",
    };
  }

  const { data: matchesData, error: matchesErr } = await deps.userClient
    .from("matches")
    .select(
      "id, host_user_id, tournament_id, tournament_match_index, mode, scoring_version, role_ids, rules_snapshot, participant_count, winner_seat_index, created_at",
    )
    .eq("tournament_id", tournRow.id)
    .order("tournament_match_index", { ascending: true });

  if (matchesErr) {
    return {
      ok: false,
      code: "ACTION_ERROR",
      error: "Unable to load tournament matches right now.",
    };
  }

  const matchRows = Array.isArray(matchesData) ? (matchesData as MatchRow[]) : [];
  const matchIds = matchRows.map((m) => m.id);

  let partRows: MatchParticipantRow[] = [];
  if (matchIds.length > 0) {
    const { data: partsData, error: partsErr } = await deps.userClient
      .from("match_participants")
      .select(
        "id, match_id, seat_index, user_id, participant_kind, display_name, crest_id, skill_score, final_score, rank, is_winner, claimed_at",
      )
      .in("match_id", matchIds)
      .order("seat_index", { ascending: true });

    if (partsErr) {
      return {
        ok: false,
        code: "ACTION_ERROR",
        error: "Unable to load tournament participant scores right now.",
      };
    }
    partRows = Array.isArray(partsData) ? (partsData as MatchParticipantRow[]) : [];
  }

  const participantIds = partRows.map((p) => p.id);
  const picksByParticipantId = new Map<string, HistoryPickDetail[]>();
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
        const list = picksByParticipantId.get(row.match_participant_id) ?? [];
        list.push(mapPickRow(row));
        picksByParticipantId.set(row.match_participant_id, list);
      }
    }
  }

  const matchDetails: QuickMatchHistoryDetail[] = matchRows.map((m) => {
    const mParts = partRows
      .filter((p) => p.match_id === m.id)
      .map((p) => mapParticipantRow(p, userId, picksByParticipantId.get(p.id) ?? []))
      .sort((a, b) => a.rank - b.rank || a.seatIndex - b.seatIndex);

    return {
      matchId: m.id,
      createdAt: m.created_at,
      scoringVersion: m.scoring_version,
      mode: "tournament",
      tournamentId: tournRow.id,
      tournamentMatchIndex: m.tournament_match_index ?? null,
      participantCount: m.participant_count,
      winnerSeatIndex: m.winner_seat_index,
      roleLabels: extractRoleLabels(m),
      userSeatIndex: mySeat?.seat_index ?? 0,
      participants: mParts,
    };
  });

  // Aggregate canonical saved scores per seat for tournament leaderboard
  const leaderboardBase = seatRows.map((seat) => {
    const seatParts = partRows.filter((p) => p.seat_index === seat.seat_index);
    const cumulativeScore = seatParts.reduce((acc, p) => acc + Number(p.final_score ?? 0), 0);
    const totalSkillScore = seatParts.reduce((acc, p) => acc + Number(p.skill_score ?? 0), 0);
    const matchWins = seatParts.filter((p) => p.is_winner).length;
    const isChampion =
      tournRow.champion_seat_index !== null && tournRow.champion_seat_index === seat.seat_index;

    return {
      seatIndex: seat.seat_index,
      displayName: seat.display_name || `Seat ${seat.seat_index + 1}`,
      crestId: seat.crest_id || "lion",
      participantKind: normalizeParticipantKind(seat.participant_kind),
      isCurrentUser: seat.user_id === userId,
      cumulativeScore: Number(cumulativeScore.toFixed(2)),
      totalSkillScore: Number(totalSkillScore.toFixed(2)),
      matchWins,
      isChampion,
    };
  });

  leaderboardBase.sort((a, b) => {
    if (a.isChampion !== b.isChampion) return a.isChampion ? -1 : 1;
    if (b.cumulativeScore !== a.cumulativeScore) return b.cumulativeScore - a.cumulativeScore;
    return a.seatIndex - b.seatIndex;
  });

  const leaderboard: TournamentLeaderboardEntry[] = leaderboardBase.map((entry, idx) => ({
    ...entry,
    rank: idx + 1,
  }));

  const roleLabels =
    matchDetails[0]?.roleLabels ??
    (Array.isArray(tournRow.role_ids) ? tournRow.role_ids.map((id) => ({ id, label: id })) : []);

  return {
    ok: true,
    detail: {
      tournamentId: tournRow.id,
      status: tournRow.status === "completed" ? "completed" : "in_progress",
      createdAt: tournRow.created_at,
      completedAt: tournRow.completed_at,
      participantCount: tournRow.participant_count,
      championSeatIndex: tournRow.champion_seat_index,
      userSeatIndex: mySeat?.seat_index ?? 0,
      roleLabels,
      leaderboard,
      matches: matchDetails,
    },
  };
}
