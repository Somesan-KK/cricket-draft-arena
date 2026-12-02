import type { RoleDefinition } from "./types";

/**
 * The 11 canonical Draft XI role definitions.
 * Names are per the master prompt specification.
 * Weights are sourced from draft-xi-reference/script.js (read-only).
 *
 * Both Opening Batsman — Striker and Opening Batsman — Non-Striker use the same
 * Opening Batsman weighting: bat 50%, anchor 30%, power 20%.
 */
export const ROLES: RoleDefinition[] = [
  {
    id: "captain",
    label: "Captain",
    weights: { captaincy: 0.5, bat: 0.3, anchor: 0.2 },
  },
  {
    id: "opener-striker",
    label: "Opening Batsman — Striker",
    weights: { bat: 0.5, anchor: 0.3, power: 0.2 },
  },
  {
    id: "opener-non-striker",
    label: "Opening Batsman — Non-Striker",
    weights: { bat: 0.5, anchor: 0.3, power: 0.2 },
  },
  {
    id: "middle-order",
    label: "Middle Order",
    weights: { anchor: 0.5, bat: 0.3, fielding: 0.2 },
  },
  {
    id: "finisher",
    label: "Finisher",
    weights: { power: 0.6, bat: 0.2, fielding: 0.2 },
  },
  {
    id: "spinner",
    label: "Spinner",
    weights: { spin: 0.7, fielding: 0.2, captaincy: 0.1 },
  },
  {
    id: "seamer",
    label: "Seamer",
    weights: { seam: 0.65, death: 0.2, fielding: 0.15 },
  },
  {
    id: "death-bowler",
    label: "Death Bowler",
    weights: { death: 0.6, seam: 0.3, fielding: 0.1 },
  },
  {
    id: "wicketkeeper",
    label: "Wicketkeeper",
    weights: { keep: 0.7, bat: 0.2, fielding: 0.1 },
  },
  {
    id: "all-rounder",
    label: "All-Rounder",
    weights: { bat: 0.3, seam: 0.2, spin: 0.2, power: 0.2, fielding: 0.1 },
  },
  {
    id: "fielder",
    label: "Fielder",
    weights: { fielding: 0.7, power: 0.2, bat: 0.1 },
  },
];

export const ROLE_MAP = new Map<string, RoleDefinition>(
  ROLES.map((r) => [r.id, r])
);

export const MIN_ROLES = 3;
export const MAX_ROLES = 11;
export const MIN_PARTICIPANTS = 2;
export const MAX_PARTICIPANTS = 8;

/** Default role selection (5 roles) matching original DEFAULT_SLOTS spirit */
export const DEFAULT_ROLE_IDS = [
  "captain",
  "opener-striker",
  "middle-order",
  "spinner",
  "death-bowler",
];
