// ============================================================
// Draft XI — Core Types
// ============================================================

export interface Player {
  id?: number | string | undefined;
  name: string;
  country: string;
  overall: number;
  bat: number;
  power: number;
  anchor: number;
  keep: number;
  seam: number;
  spin: number;
  death: number;
  captaincy: number;
  fielding: number;
  /** Optional: path to player photo. null = show placeholder. */
  image?: string | null | undefined;
  imageUrl?: string | null | undefined;
}

export interface RoleDefinition {
  id: string;
  label: string;
  weights: Partial<Record<keyof Omit<Player, "name" | "country" | "overall" | "image" | "imageUrl" | "id">, number>>;
}

export interface ManagerColor {
  id: string;
  name: string;
  bg: string;
  text: string;
  border: string;
}

/** 8 Distinct manager franchise hues (strictly excludes Gold and Leather/Ember) */
export const MANAGER_PALETTE: ManagerColor[] = [
  { id: "lion", name: "Sapphire Lions", bg: "#3B6EDB", text: "#FFFFFF", border: "#60A5FA" },
  { id: "falcon", name: "Amethyst Falcons", bg: "#8452D6", text: "#FFFFFF", border: "#A78BFA" },
  { id: "wolf", name: "Teal Wolves", bg: "#1FA39A", text: "#FFFFFF", border: "#2DD4BF" },
  { id: "bull", name: "Rose Bulls", bg: "#D6477F", text: "#FFFFFF", border: "#F472B6" },
  { id: "dragon", name: "Cyan Dragons", bg: "#2BA6D6", text: "#FFFFFF", border: "#38BDF8" },
  { id: "panther", name: "Lime Panthers", bg: "#7FB62E", text: "#FFFFFF", border: "#A3E635" },
  { id: "shark", name: "Indigo Sharks", bg: "#4B4FC7", text: "#FFFFFF", border: "#818CF8" },
  { id: "phoenix", name: "Slate Phoenixes", bg: "#6B7C8F", text: "#FFFFFF", border: "#94A3B8" },
];

export interface ManagerProfile {
  id: string;
  name: string;
  crestId: string;
}

export type ParticipantKind = "registered_host" | "local_guest";

export interface Participant {
  id: string;
  seatIndex: number;
  name: string;
  crestId: string;
  colorIndex?: number | undefined;
  userId?: string | null | undefined;
  participantKind?: ParticipantKind | undefined;
  /** Maps role id → assigned Player (null = not yet filled) */
  board: Record<string, Player | null>;
  /** The player dealt to this participant this round */
  currentPick: Player | null;
  /** Has this participant placed their pick this round? */
  placedThisRound: boolean;
}

export interface RoleContribution {
  roleId: string;
  roleLabel: string;
  player: Player;
  suitability: number;
  contribution: number;
}

export interface ParticipantScore {
  id: string;
  name: string;
  crestId: string;
  colorIndex?: number | undefined;
  rows: RoleContribution[];
  skillScore: number;
  finalScore: number;
  rank?: number | undefined;
}

export interface MatchResult {
  scores: ParticipantScore[];
  winner: ParticipantScore;
  scoringVersion: string;
}

export interface TournamentResult {
  matchResults: MatchResult[];
  cumulativeScores: ParticipantScore[];
  champion: ParticipantScore;
}

export interface TournamentState {
  currentMatchIndex: number; // 0, 1, 2
  results: MatchResult[];
  isComplete: boolean;
  cumulativeScores: ParticipantScore[];
  /** Stable client-generated UUID for the 3-match tournament series */
  tournamentSubmissionId: string;
  scoringVersion: string;
  hostUserId: string | null;
  hostSeatIndex: number | null;
}

export interface DraftState {
  /** Stable client-generated UUID for this match submission (idempotency key) */
  clientSubmissionId: string;
  /** Canonical scoring algorithm version */
  scoringVersion: string;
  /** Authenticated host user ID (null for guest matches) */
  hostUserId: string | null;
  /** Authoritative 0-based seat index of the signed-in host (null for guest matches) */
  hostSeatIndex: number | null;
  /** Ordered list of selected role ids for this match */
  roleIds: string[];
  /** Current round (1-indexed) */
  round: number;
  /** Total rounds = number of selected roles */
  maxRounds: number;
  /** Shuffled draw pile of regular players */
  deck: Player[];
  /** All participants */
  participants: Participant[];
  /** Index of whose turn it is within the current round */
  turnIndex: number;
  /** Match mode */
  mode: "quick" | "tournament";
  /** Final results once all rounds are done */
  result: MatchResult | null;
  /** Link to tournament state if part of a tournament */
  tournamentState?: TournamentState | null | undefined;
}

export interface SetupConfig {
  mode: "quick" | "tournament";
  participantNames?: string[] | undefined;
  managerColors?: number[] | undefined;
  managers?: ManagerProfile[] | undefined;
  selectedRoleIds: string[];
  hostUserId?: string | null | undefined;
  hostSeatIndex?: number | null | undefined;
}
