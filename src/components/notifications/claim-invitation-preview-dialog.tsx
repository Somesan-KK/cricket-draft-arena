import React, { useEffect, useState } from "react";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Clock,
  Crown,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Trophy,
  X,
} from "lucide-react";
import { CountryFlag } from "@/components/shared/country-flag";
import { ManagerCrest } from "@/components/shared/manager-crest";
import { getClaimStatusLabel } from "@/lib/claims/presentation";
import {
  useAcceptClaimInvitationMutation,
  useClaimInvitationPreviewQuery,
  useDeclineClaimInvitationMutation,
} from "@/lib/claims/queries";
import {
  formatNotificationAbsoluteDate,
  formatNotificationRelativeTime,
  getActorDisplayLabel,
  getActorInitials,
} from "@/lib/notifications/presentation";
import { cn } from "@/lib/utils";

export interface ClaimInvitationPreviewDialogProps {
  userId: string | null;
  invitationId: string | null;
  onClose: () => void;
  onActionCompleted?: () => Promise<void> | void;
}

export function ClaimInvitationPreviewDialog({
  userId,
  invitationId,
  onClose,
  onActionCompleted,
}: ClaimInvitationPreviewDialogProps) {
  const isOpen = Boolean(userId && invitationId);
  const previewQuery = useClaimInvitationPreviewQuery(userId, invitationId);
  const acceptMutation = useAcceptClaimInvitationMutation(userId);
  const declineMutation = useDeclineClaimInvitationMutation(userId);

  const [confirmingAccept, setConfirmingAccept] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [completedMessage, setCompletedMessage] = useState<string | null>(null);

  useEffect(() => {
    setConfirmingAccept(false);
    setActionError(null);
    setCompletedMessage(null);
  }, [invitationId]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !invitationId) {
    return null;
  }

  const preview = previewQuery.data;
  const isMutating = acceptMutation.isPending || declineMutation.isPending;

  const handleConfirmAccept = async () => {
    if (isMutating) return;
    setActionError(null);
    try {
      await acceptMutation.mutateAsync(invitationId);
      setConfirmingAccept(false);
      await onActionCompleted?.();
      setCompletedMessage(
        preview?.context.scope === "tournament"
          ? "Tournament seat claimed across all saved matches and linked to your profile."
          : "Match seat claimed and linked to your profile.",
      );
      await previewQuery.refetch();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Unable to claim this seat.");
    }
  };

  const handleDecline = async () => {
    if (isMutating) return;
    setActionError(null);
    try {
      await declineMutation.mutateAsync(invitationId);
      setConfirmingAccept(false);
      await onActionCompleted?.();
      setCompletedMessage("Claim invitation declined. The guest seat remains unclaimed.");
      await previewQuery.refetch();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Unable to decline this invitation.");
    }
  };

  const hostProfile = preview?.invitation.counterparty ?? null;
  const { displayName: hostName, handle: hostHandle } = getActorDisplayLabel(
    hostProfile
      ? {
          id: hostProfile.id,
          username: hostProfile.username,
          displayName: hostProfile.displayName,
          avatarUrl: hostProfile.avatarUrl,
        }
      : null,
  );
  const hostInitials = getActorInitials(
    hostProfile
      ? {
          id: hostProfile.id,
          username: hostProfile.username,
          displayName: hostProfile.displayName,
          avatarUrl: hostProfile.avatarUrl,
        }
      : null,
  );

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="claim-preview-dialog-title"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-xs p-0 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative flex max-h-[90dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-2xl sm:rounded-2xl border border-border bg-surface-raised text-text shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-border/70 bg-surface px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-accent-gold/45 bg-accent-gold/12 text-accent-gold">
              <Trophy className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <h2
                id="claim-preview-dialog-title"
                className="font-display text-xs sm:text-sm font-black uppercase tracking-wider text-text truncate"
              >
                Seat Claim Preview
              </h2>
              <p className="font-serif text-[11px] italic text-text-muted truncate">
                Invited seat details &amp; match breakdown
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close claim preview"
            className="rounded-xl border border-border bg-surface-raised p-1.5 text-text-muted hover:text-text cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
          {previewQuery.isLoading ? (
            <div className="space-y-3" aria-busy="true" aria-label="Loading seat preview">
              <div className="h-16 animate-pulse rounded-2xl border border-border/60 bg-surface" />
              <div className="h-36 animate-pulse rounded-2xl border border-border/60 bg-surface" />
            </div>
          ) : previewQuery.isError || !preview ? (
            <div
              role="alert"
              className="flex flex-col items-center gap-3 rounded-2xl border border-accent-live/35 bg-surface p-6 text-center"
            >
              <AlertCircle className="h-6 w-6 text-accent-live" />
              <p className="text-xs font-medium text-text-muted">
                {previewQuery.error?.message || "Unable to load invitation preview."}
              </p>
              <button
                type="button"
                onClick={() => void previewQuery.refetch()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-bold text-on-primary cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Retry</span>
              </button>
            </div>
          ) : (
            <>
              {/* Host & Invitation Status Strip */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-surface p-3.5">
                <div className="flex min-w-0 items-center gap-3">
                  {hostProfile?.avatarUrl ? (
                    <img
                      src={hostProfile.avatarUrl}
                      alt={hostName}
                      className="h-10 w-10 shrink-0 rounded-full border border-accent-gold/45 object-cover"
                    />
                  ) : (
                    <span className="font-display flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-accent-gold/45 bg-primary/12 text-xs font-bold text-primary">
                      {hostInitials}
                    </span>
                  )}
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold text-text">
                      Hosted by {hostName}
                      {hostHandle && (
                        <span className="ml-1.5 font-normal text-text-muted">{hostHandle}</span>
                      )}
                    </p>
                    <p className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-text-muted">
                      <span>
                        {preview.context.scope === "tournament"
                          ? "3-Match Tournament"
                          : "Quick Match"}{" "}
                        · Seat {preview.context.seatIndex + 1}
                      </span>
                      <span
                        title={formatNotificationAbsoluteDate(preview.invitation.expiresAt)}
                        className="inline-flex items-center gap-1 font-serif italic"
                      >
                        <Clock className="h-3 w-3" />
                        <span>
                          {preview.invitation.status === "pending"
                            ? `Expires ${formatNotificationAbsoluteDate(preview.invitation.expiresAt)}`
                            : `Updated ${formatNotificationRelativeTime(preview.invitation.updatedAt)}`}
                        </span>
                      </span>
                    </p>
                  </div>
                </div>

                <span
                  className={cn(
                    "rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider",
                    preview.invitation.status === "pending"
                      ? "border-accent-gold/45 bg-accent-gold/15 text-accent-gold"
                      : preview.invitation.status === "accepted"
                        ? "border-primary/35 bg-primary/12 text-primary"
                        : "border-border bg-surface-raised text-text-muted",
                  )}
                >
                  {getClaimStatusLabel(preview.invitation.status)}
                </span>
              </div>

              {completedMessage && (
                <div
                  role="status"
                  className="flex items-center gap-2.5 rounded-xl border border-primary/35 bg-primary/10 px-4 py-3 text-xs font-semibold text-primary"
                >
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>{completedMessage}</span>
                </div>
              )}

              {actionError && (
                <div
                  role="alert"
                  className="flex items-center gap-2.5 rounded-xl border border-accent-live/40 bg-accent-live/10 px-4 py-3 text-xs font-medium text-accent-live"
                >
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>{actionError}</span>
                </div>
              )}

              {/* Tournament Context Header */}
              {preview.context.scope === "tournament" && preview.context.tournamentStatus && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-accent-gold/35 bg-accent-gold/8 px-3.5 py-2.5 text-xs">
                  <span className="font-semibold text-text">
                    Tournament Status:{" "}
                    <span className="capitalize">
                      {preview.context.tournamentStatus.replace("_", " ")}
                    </span>
                  </span>
                  {preview.context.tournamentChampionSeatIndex !== null && (
                    <span className="inline-flex items-center gap-1 font-bold text-accent-gold">
                      <Crown className="h-3.5 w-3.5" />
                      <span>
                        Champion: Seat {preview.context.tournamentChampionSeatIndex + 1}
                        {preview.context.tournamentChampionSeatIndex === preview.context.seatIndex
                          ? " (Your Invited Seat)"
                          : ""}
                      </span>
                    </span>
                  )}
                </div>
              )}

              {/* Invited Seat Match-by-Match Breakdown (Restricted strictly to invited seat & picks) */}
              {preview.context.matches.length === 0 ? (
                <div className="rounded-2xl border border-border/70 bg-surface p-5 text-center text-xs text-text-muted">
                  {preview.invitation.status === "accepted"
                    ? "This seat has already been claimed."
                    : `Detailed seat preview is unavailable because this invitation is ${getClaimStatusLabel(preview.invitation.status).toLowerCase()}.`}
                </div>
              ) : (
                <div className="space-y-3">
                  {preview.context.matches.map((match, idx) => {
                    const seat = match.invitedSeat;
                    return (
                      <div
                        key={match.matchId}
                        className="rounded-2xl border border-border bg-surface p-4 space-y-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/50 pb-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <ManagerCrest crestId={seat.crestId || "lion"} size="sm" />
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-xs font-bold text-text truncate">
                                  {seat.displayName}
                                </span>
                                {match.tournamentMatchIndex !== null ? (
                                  <span className="rounded-full border border-border bg-surface-raised px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-text-muted">
                                    Match {match.tournamentMatchIndex}
                                  </span>
                                ) : (
                                  <span className="rounded-full border border-border bg-surface-raised px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-text-muted">
                                    Match {idx + 1}
                                  </span>
                                )}
                                {seat.isWinner && (
                                  <span className="inline-flex items-center gap-1 rounded-full border border-accent-gold/45 bg-accent-gold/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-accent-gold">
                                    <Crown className="h-3 w-3" />
                                    <span>Winner</span>
                                  </span>
                                )}
                              </div>
                              <p className="mt-0.5 text-[11px] text-text-muted">
                                Rank #{seat.rank} of {match.participantCount} · Skill{" "}
                                {seat.skillScore.toFixed(1)} pts
                              </p>
                            </div>
                          </div>

                          <div className="text-right">
                            <p className="font-display text-base font-black text-primary">
                              {seat.finalScore.toFixed(1)} pts
                            </p>
                          </div>
                        </div>

                        {seat.picks.length > 0 && (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {seat.picks.map((pick) => (
                              <div
                                key={`${match.matchId}-${pick.pickOrder}`}
                                className="flex items-center justify-between gap-2 rounded-xl border border-border/60 bg-surface-raised px-3 py-2 text-xs"
                              >
                                <div className="flex min-w-0 items-center gap-2">
                                  <CountryFlag country={pick.playerCountry} size="sm" />
                                  <div className="min-w-0">
                                    <p className="truncate font-semibold text-text">
                                      {pick.playerName}
                                    </p>
                                    <p className="truncate text-[10px] text-text-muted">
                                      {pick.roleLabel}
                                    </p>
                                  </div>
                                </div>
                                <span className="shrink-0 font-bold text-primary">
                                  {pick.contribution}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Confirmation Prompt before Acceptance */}
              {confirmingAccept && preview.isActionable && (
                <div className="rounded-2xl border border-accent-gold/50 bg-accent-gold/10 p-4 space-y-3">
                  <div className="flex items-start gap-2.5">
                    <ShieldCheck className="h-5 w-5 shrink-0 text-accent-gold mt-0.5" />
                    <div className="space-y-1">
                      <p className="text-xs font-bold text-text">
                        Confirm claiming Seat {preview.context.seatIndex + 1}?
                      </p>
                      <p className="text-xs text-text-muted">
                        {preview.context.scope === "tournament"
                          ? "This permanently links this tournament seat across all saved matches in the series to your Willow Pavilion account while preserving existing scores."
                          : "This permanently links this match seat to your Willow Pavilion account while preserving existing scores and picks."}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center justify-end gap-2">
                    <button
                      type="button"
                      disabled={isMutating}
                      onClick={() => setConfirmingAccept(false)}
                      className="rounded-xl border border-border bg-surface px-3.5 py-2 text-xs font-semibold text-text-muted hover:text-text cursor-pointer"
                    >
                      Back
                    </button>
                    <button
                      type="button"
                      disabled={isMutating}
                      onClick={() => void handleConfirmAccept()}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-bold text-on-primary shadow-xs hover:opacity-95 disabled:opacity-60 cursor-pointer"
                    >
                      {acceptMutation.isPending ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Check className="h-3.5 w-3.5" />
                      )}
                      <span>Confirm Claim</span>
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/70 bg-surface px-4 py-3.5 sm:px-6">
          {preview?.isActionable ? (
            <>
              <button
                type="button"
                disabled={isMutating}
                onClick={() => void handleDecline()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-accent-live/35 bg-surface-raised px-4 py-2 text-xs font-semibold text-accent-live hover:bg-accent-live/10 disabled:opacity-50 cursor-pointer"
              >
                {declineMutation.isPending ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <X className="h-3.5 w-3.5" />
                )}
                <span>Decline</span>
              </button>

              {!confirmingAccept && (
                <button
                  type="button"
                  disabled={isMutating}
                  onClick={() => setConfirmingAccept(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-5 py-2 text-xs font-bold text-on-primary shadow-xs hover:opacity-95 disabled:opacity-50 cursor-pointer"
                >
                  <Check className="h-3.5 w-3.5" />
                  <span>Accept Seat</span>
                </button>
              )}
            </>
          ) : (
            <div className="flex w-full items-center justify-between gap-3">
              <span className="text-xs text-text-muted">
                {preview ? "This invitation cannot be accepted or declined." : ""}
              </span>
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-border bg-surface-raised px-4 py-2 text-xs font-semibold text-text hover:border-primary/40 cursor-pointer"
              >
                Close
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
