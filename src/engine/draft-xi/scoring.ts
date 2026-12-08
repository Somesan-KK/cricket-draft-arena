import type { Player, RoleDefinition, RoleContribution, ParticipantScore, Participant, MatchResult } from "./types";
import { ROLE_MAP } from "./roles";

/** Canonical scoring algorithm version for Draft XI match persistence. */
export const SCORING_VERSION = "draft_xi_v1" as const;
export type ScoringVersion = typeof SCORING_VERSION;

/**
 * Compute the role suitability score for a player placed in a given role.
 * Formula sourced from draft-xi-reference/script.js (read-only):
 *   score = Σ(player[attr] * weight) / Σ(weight)
 * Returns an integer 0–100.
 */
export function computeSuitability(player: Player, role: RoleDefinition): number {
  let score = 0;
  let wsum = 0;
  for (const [attr, weight] of Object.entries(role.weights)) {
    const val = (player as unknown as Record<string, number>)[attr] ?? 0;
    score += val * weight;
    wsum += weight;
  }
  return Math.round(score / wsum);
}

/**
 * Compute the contribution of a player in a role.
 * Formula: round(player.overall × suitability / 100)
 * +20% wildcard multiplier if player country is 'wildcard'.
 */
export function computeContribution(player: Player, role: RoleDefinition): number {
  const suit = computeSuitability(player, role);
  let contrib = (player.overall * suit) / 100;
  if ((player.country || "").trim().toLowerCase() === "wildcard") {
    contrib *= 1.20;
  }
  return Math.round(contrib);
}

/**
 * Compute the role-by-role breakdown for a single participant.
 */
export function computeParticipantRows(
  participant: Participant,
  roleIds: string[]
): RoleContribution[] {
  return roleIds.map((roleId) => {
    const role = ROLE_MAP.get(roleId);
    const player = participant.board[roleId];
    if (!role || !player) {
      throw new Error(`Missing role or player for roleId="${roleId}" participant="${participant.name}"`);
    }
    const suitability = computeSuitability(player, role);
    const contribution = computeContribution(player, role);
    return {
      roleId,
      roleLabel: role.label,
      player,
      suitability,
      contribution,
    };
  });
}

/**
 * Compute the skill score for a participant.
 * Skill Score = average of all role contributions.
 */
export function computeSkillScore(rows: RoleContribution[]): number {
  if (rows.length === 0) return 0;
  const total = rows.reduce((sum, r) => sum + r.contribution, 0);
  return total / rows.length;
}

/**
 * Compute final results for all participants.
 * 100% Skill-Based Scoring: Final Score = Skill Score
 * Returns participants sorted by final score descending (rank 1 = winner).
 */
export function computeMatchResults(
  participants: Participant[],
  roleIds: string[]
): MatchResult {
  const scores: ParticipantScore[] = participants.map((p) => {
    const rows = computeParticipantRows(p, roleIds);
    const skillScore = computeSkillScore(rows);
    const finalScore = skillScore;
    return {
      id: p.id,
      name: p.name,
      crestId: p.crestId,
      colorIndex: p.colorIndex,
      rows,
      skillScore,
      finalScore,
    };
  });

  scores.sort((a, b) => b.finalScore - a.finalScore);
  scores.forEach((s, i) => { s.rank = i + 1; });

  return {
    scores,
    winner: scores[0] as ParticipantScore,
    scoringVersion: SCORING_VERSION,
  };
}

/**
 * Compute cumulative tournament results across multiple matches.
 * Retains roster rows from the latest match for detailed squad inspection.
 */
export function computeTournamentResults(
  matchResults: MatchResult[]
): { cumulativeScores: ParticipantScore[]; champion: ParticipantScore } {
  const map = new Map<string, ParticipantScore>();
  const lastMatch = matchResults[matchResults.length - 1];
  const lastMatchScoresMap = new Map(
    lastMatch?.scores.map((s) => [s.id || s.name, s]) || []
  );

  for (const match of matchResults) {
    for (const score of match.scores) {
      const key = score.id || score.name;
      if (!map.has(key)) {
        const lastScore = lastMatchScoresMap.get(key);
        map.set(key, {
          id: score.id,
          name: score.name,
          crestId: score.crestId,
          colorIndex: score.colorIndex,
          rows: lastScore ? [...lastScore.rows] : [...score.rows],
          skillScore: 0,
          finalScore: 0,
        });
      }
      const existing = map.get(key)!;
      existing.skillScore += score.skillScore;
      existing.finalScore += score.finalScore;
      if (lastMatchScoresMap.has(key)) {
        existing.rows = [...(lastMatchScoresMap.get(key)!.rows)];
      }
    }
  }

  const cumulativeScores = Array.from(map.values());
  cumulativeScores.sort((a, b) => b.finalScore - a.finalScore);
  cumulativeScores.forEach((s, i) => { s.rank = i + 1; });

  return {
    cumulativeScores,
    champion: cumulativeScores[0] as ParticipantScore,
  };
}
