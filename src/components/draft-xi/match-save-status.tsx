import { AlertCircle, CheckCircle2, Loader2, RotateCw } from "lucide-react";
import type { MatchSaveEntry } from "@/lib/matches/save-controller";

interface MatchSaveStatusProps {
  isEligibleHost: boolean;
  saveState: MatchSaveEntry;
  onRetry: () => void;
}

/**
 * Restrained save-status pill for authenticated match hosts on the Draft XI results screen.
 * Renders nothing for unauthenticated guest matches.
 */
export function MatchSaveStatus({
  isEligibleHost,
  saveState,
  onRetry,
}: MatchSaveStatusProps) {
  if (!isEligibleHost || saveState.status === "idle") {
    return null;
  }

  if (saveState.status === "saving") {
    return (
      <div
        role="status"
        aria-live="polite"
        className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-3 py-1.5 text-xs font-medium text-text-muted"
      >
        <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />
        <span>Saving match...</span>
      </div>
    );
  }

  if (saveState.status === "saved") {
    return (
      <div
        role="status"
        aria-live="polite"
        className="inline-flex items-center gap-1.5 rounded-full border border-primary/30 bg-primary/10 px-3 py-1.5 text-xs font-semibold text-primary"
      >
        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
        <span>Match saved</span>
      </div>
    );
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="inline-flex flex-wrap items-center gap-2 rounded-full border border-accent-live/35 bg-accent-live/10 px-3 py-1 text-xs text-text"
      title={saveState.error ?? undefined}
    >
      <span className="inline-flex items-center gap-1.5 font-medium">
        <AlertCircle className="h-3.5 w-3.5 text-accent-live shrink-0" />
        <span>Couldn&apos;t save match</span>
      </span>
      <button
        type="button"
        onClick={onRetry}
        className="inline-flex items-center gap-1 rounded-full border border-border bg-surface px-2.5 py-0.5 text-[11px] font-bold text-text hover:bg-surface-raised cursor-pointer transition-colors"
      >
        <RotateCw className="h-3 w-3" />
        <span>Retry saving</span>
      </button>
    </div>
  );
}
