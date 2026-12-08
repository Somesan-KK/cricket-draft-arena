import { useCallback, useEffect, useRef, useSyncExternalStore } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/components/auth/auth-provider";
import type { DraftState } from "@/engine/draft-xi/types";
import { historyKeys } from "@/lib/history/queries";
import { leaderboardKeys } from "@/lib/leaderboards/queries";
import { profileKeys } from "@/lib/profile/queries";
import { vaultKeys } from "@/lib/vault/queries";
import {
  buildMatchSubmissionPayload,
  createMatchSaveController,
  type MatchSaveController,
  type MatchSaveEntry,
} from "@/lib/matches/save-controller";
import { saveCompletedMatchFn } from "@/lib/matches/server-fns";

const defaultMatchSaveController = createMatchSaveController((input) =>
  saveCompletedMatchFn({ data: input }),
);

export interface UseMatchAutoSaveResult {
  isEligibleHost: boolean;
  saveState: MatchSaveEntry;
  retrySave: () => void;
}

/**
 * Automatically persists a completed match once per `clientSubmissionId` when
 * an authenticated host session is present, and exposes safe retry controls.
 */
export function useMatchAutoSave(
  draft: DraftState | null | undefined,
  controller: MatchSaveController = defaultMatchSaveController,
): UseMatchAutoSaveResult {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const authenticatedUserId = user?.id ?? null;
  const submissionId = draft?.clientSubmissionId ?? null;
  const invalidatedSubmissionRef = useRef<string | null>(null);

  const isEligibleHost = buildMatchSubmissionPayload(draft, authenticatedUserId) !== null;

  const saveState = useSyncExternalStore(
    controller.subscribe,
    () => controller.getState(submissionId),
    () => controller.getState(submissionId),
  );

  useEffect(() => {
    if (!isEligibleHost) return;
    void controller.autoSaveIfEligible(draft, authenticatedUserId);
  }, [controller, draft, authenticatedUserId, isEligibleHost, submissionId]);

  useEffect(() => {
    if (
      saveState.status === "saved" &&
      submissionId &&
      invalidatedSubmissionRef.current !== submissionId
    ) {
      invalidatedSubmissionRef.current = submissionId;
      void Promise.all([
        queryClient.invalidateQueries({ queryKey: leaderboardKeys.all }),
        queryClient.invalidateQueries({ queryKey: historyKeys.all }),
        queryClient.invalidateQueries({ queryKey: profileKeys.all }),
        queryClient.invalidateQueries({ queryKey: vaultKeys.all }),
      ]);
    }
  }, [queryClient, saveState.status, submissionId]);

  const retrySave = useCallback(() => {
    if (!isEligibleHost) return;
    void controller.retrySave(draft, authenticatedUserId);
  }, [controller, draft, authenticatedUserId, isEligibleHost]);

  return {
    isEligibleHost,
    saveState,
    retrySave,
  };
}
