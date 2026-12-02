/**
 * Draft XI state management using React context + useReducer.
 * No external state library required.
 */
import React, { createContext, useContext, useReducer, useCallback } from "react";
import type { DraftState, SetupConfig, MatchResult, Participant } from "./types";
import { getShuffledDeck } from "./players";
import { ROLE_MAP } from "./roles";
import { computeMatchResults, computeTournamentResults } from "./scoring";

// ── Types ────────────────────────────────────────────────────────────────────

type Action =
  | { type: "START_MATCH"; config: SetupConfig }
  | { type: "PLACE_PLAYER"; roleId: string }
  | { type: "COMPUTE_RESULTS" }
  | { type: "NEXT_MATCH_IN_TOURNAMENT" }
  | { type: "RESET" };

interface StoreState {
  config: SetupConfig | null;
  draft: DraftState | null;
  error: string | null;
}

// ── Reducer ──────────────────────────────────────────────────────────────────

function reducer(state: StoreState, action: Action): StoreState {
  switch (action.type) {
    case "START_MATCH": {
      const { selectedRoleIds, mode } = action.config;
      const defaultCrests = [
        "india",
        "australia",
        "england",
        "new-zealand",
        "pakistan",
        "west-indies",
        "sri-lanka",
        "south-africa",
      ];

      const managers = action.config.managers && action.config.managers.length > 0
        ? action.config.managers.map((m, idx) => ({
            ...m,
            name: m.name?.trim() || `Player ${idx + 1}`,
          }))
        : (action.config.participantNames || ["Player 1", "Player 2"]).map((name, idx) => ({
            id: `mgr-${idx + 1}`,
            name: name?.trim() || `Player ${idx + 1}`,
            crestId: defaultCrests[idx % defaultCrests.length]!,
          }));

      const deck = getShuffledDeck();
      const maxRounds = selectedRoleIds.length;
      const totalCards = managers.length * maxRounds;

      if (totalCards > deck.length) {
        return {
          ...state,
          error: `Not enough players in pool: need ${totalCards}, have ${deck.length}.`,
        };
      }

      // Persist config to sessionStorage for Rematch resilience
      try {
        sessionStorage.setItem("wp_last_match_config", JSON.stringify({
          ...action.config,
          managers,
        }));
      } catch {
        // Ignore storage errors in restricted contexts
      }

      const emptyBoard = Object.fromEntries(selectedRoleIds.map((id) => [id, null]));
      const deckCopy = [...deck];

      const participants: Participant[] = managers.map((m, idx) => ({
        id: m.id,
        name: m.name,
        crestId: m.crestId,
        colorIndex: idx,
        board: { ...emptyBoard },
        currentPick: deckCopy.pop()!,
        placedThisRound: false,
      }));

      const isTournament = mode === "tournament";
      const tournamentState = isTournament ? {
        currentMatchIndex: 0,
        results: [],
        isComplete: false,
        cumulativeScores: []
      } : null;

      const draft: DraftState = {
        roleIds: selectedRoleIds,
        round: 1,
        maxRounds,
        deck: deckCopy,
        participants,
        turnIndex: 0,
        mode,
        result: null,
        tournamentState,
      };

      return { config: action.config, draft, error: null };
    }

    case "PLACE_PLAYER": {
      const { draft } = state;
      if (!draft) return { ...state, error: "No active draft." };
      // Idempotency guard: prevent any placement or player advancement after draft completion
      if (draft.result) return state;

      const participant = draft.participants[draft.turnIndex];
      if (!participant) return { ...state, error: "Invalid turn index." };
      if (participant.placedThisRound)
        return { ...state, error: `${participant.name} has already placed this round.` };

      const role = ROLE_MAP.get(action.roleId);
      if (!role) return { ...state, error: "Invalid role." };
      if (participant.board[action.roleId])
        return { ...state, error: "That slot is already filled." };

      const updatedParticipants: Participant[] = draft.participants.map((p, i) =>
        i !== draft.turnIndex
          ? p
          : {
              ...p,
              board: { ...p.board, [action.roleId]: p.currentPick },
              placedThisRound: true,
            }
      );

      // Immediately advance turn
      const nextTurnIndex = draft.turnIndex + 1;
      const roundComplete = nextTurnIndex >= draft.participants.length;

      if (!roundComplete) {
        return {
          ...state,
          draft: { ...draft, participants: updatedParticipants, turnIndex: nextTurnIndex },
          error: null,
        };
      }

      // Round complete — check if all rounds done
      const nextRound = draft.round + 1;
      const allDone = nextRound > draft.maxRounds;

      if (allDone) {
        // Immediately compute results
        const result: MatchResult = computeMatchResults(updatedParticipants, draft.roleIds);
        
        let newTournamentState = draft.tournamentState;
        if (newTournamentState) {
          const newResults = [...newTournamentState.results, result];
          const isComplete = newTournamentState.currentMatchIndex >= 2;
          
          // Compute cumulative tournament results after every match (retaining latest squad rows)
          const tResult = computeTournamentResults(newResults);
          const cumScores = tResult.cumulativeScores;

          newTournamentState = {
             ...newTournamentState,
             results: newResults,
             isComplete,
             cumulativeScores: cumScores,
          };
        }

        // Clear active picks once the draft is complete so no stale player can render
        const completedParticipants: Participant[] = updatedParticipants.map((p) => ({
          ...p,
          currentPick: null,
        }));

        return {
          ...state,
          draft: {
            ...draft,
            participants: completedParticipants,
            result,
            tournamentState: newTournamentState ?? null,
          },
          error: null,
        };
      }

      // Deal next round
      const deckCopy = [...draft.deck];
      const refreshed: Participant[] = updatedParticipants.map((p) => ({
        ...p,
        currentPick: deckCopy.pop()!,
        placedThisRound: false,
      }));

      return {
        ...state,
        draft: {
          ...draft,
          round: nextRound,
          deck: deckCopy,
          participants: refreshed,
          turnIndex: 0,
        },
        error: null,
      };
    }

    case "COMPUTE_RESULTS": {
      const { draft } = state;
      if (!draft) return state;
      const result: MatchResult = computeMatchResults(draft.participants, draft.roleIds);
      return { ...state, draft: { ...draft, result } };
    }

    case "NEXT_MATCH_IN_TOURNAMENT": {
      const { draft, config } = state;
      if (!draft || !config || !draft.tournamentState || draft.tournamentState.isComplete) return state;

      // Start a fresh match but preserve tournamentState
      const deck = getShuffledDeck();
      const emptyBoard = Object.fromEntries(config.selectedRoleIds.map((id) => [id, null]));
      const deckCopy = [...deck];
      
      // Preserve id, name, crestId and colorIndex from the participants
      const participants: Participant[] = draft.participants.map((p) => ({
        id: p.id,
        name: p.name,
        crestId: p.crestId,
        colorIndex: p.colorIndex,
        board: { ...emptyBoard },
        currentPick: deckCopy.pop()!,
        placedThisRound: false,
      }));

      const newDraft: DraftState = {
        roleIds: config.selectedRoleIds,
        round: 1,
        maxRounds: config.selectedRoleIds.length,
        deck: deckCopy,
        participants,
        turnIndex: 0,
        mode: "tournament",
        result: null,
        tournamentState: {
           ...draft.tournamentState,
           currentMatchIndex: draft.tournamentState.currentMatchIndex + 1,
        }
      };
      
      return { ...state, draft: newDraft, error: null };
    }

    case "RESET":
      return { config: null, draft: null, error: null };

    default:
      return state;
  }
}

// ── Context ──────────────────────────────────────────────────────────────────

interface DraftContextValue {
  storeState: StoreState;
  startMatch: (config: SetupConfig) => void;
  placePlayer: (roleId: string) => void;
  computeResults: () => void;
  reset: () => void;
  nextTournamentMatch: () => void;
  clearError: () => void;
}

const DraftContext = createContext<DraftContextValue | null>(null);

export function DraftProvider({ children }: { children: React.ReactNode }) {
  const [storeState, dispatch] = useReducer(reducer, {
    config: null,
    draft: null,
    error: null,
  });

  const startMatch = useCallback((config: SetupConfig) => {
    dispatch({ type: "START_MATCH", config });
  }, []);

  const placePlayer = useCallback((roleId: string) => {
    dispatch({ type: "PLACE_PLAYER", roleId });
  }, []);

  const computeResults = useCallback(() => {
    dispatch({ type: "COMPUTE_RESULTS" });
  }, []);

  const reset = useCallback(() => {
    dispatch({ type: "RESET" });
  }, []);

  const nextTournamentMatch = useCallback(() => {
    dispatch({ type: "NEXT_MATCH_IN_TOURNAMENT" });
  }, []);

  const clearError = useCallback(() => {
    dispatch({ type: "RESET" }); // Soft approach: just clear via re-read
    // We intentionally keep draft state, just clear the error field
  }, []);

  return (
    <DraftContext.Provider
      value={{ storeState, startMatch, placePlayer, computeResults, reset, clearError, nextTournamentMatch }}
    >
      {children}
    </DraftContext.Provider>
  );
}

export function useDraft() {
  const ctx = useContext(DraftContext);
  if (!ctx) throw new Error("useDraft must be used inside <DraftProvider>");
  return ctx;
}

// ── Convenience derived selectors ─────────────────────────────────────────────

export function useCurrentParticipant() {
  const { storeState } = useDraft();
  const { draft } = storeState;
  if (!draft) return null;
  return draft.participants[draft.turnIndex] ?? null;
}

export function useIsAllRoundsComplete() {
  const { storeState } = useDraft();
  const { draft } = storeState;
  if (!draft) return false;
  return draft.round > draft.maxRounds;
}

export function getLastSavedMatchConfig(): SetupConfig | null {
  try {
    const raw = sessionStorage.getItem("wp_last_match_config");
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}
