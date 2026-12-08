import React, { useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  AlertCircle,
  Check,
  Clock,
  Loader2,
  RefreshCw,
  Send,
  ShieldCheck,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { useAuth } from "@/components/auth/auth-provider";
import { ManagerCrest } from "@/components/shared/manager-crest";
import { Panel } from "@/components/shared/panel";
import type { Participant } from "@/engine/draft-xi/types";
import {
  filterEligibleFriendsForClaim,
  getEligibleGuestSeats,
  resolveSeatInvitationSummary,
} from "@/lib/claims/presentation";
import {
  useAcceptedFriendsForClaimQuery,
  useCreateClaimInvitationMutation,
  useOutgoingClaimInvitationsQuery,
  useRevokeClaimInvitationMutation,
} from "@/lib/claims/queries";
import type { ClaimInvitationStatus, ClaimScope } from "@/lib/claims/types";
import { formatNotificationRelativeTime } from "@/lib/notifications/presentation";
import { cn } from "@/lib/utils";

export interface ClaimSeatInvitationsPanelProps {
  scope: ClaimScope;
  targetId: string | null;
  participants: readonly Participant[];
  hostSeatIndex: number | null;
  isEligibleHost: boolean;
  isSaved: boolean;
}

function statusPillClasses(status: ClaimInvitationStatus | "unclaimed"): string {
  switch (status) {
    case "pending":
      return "border-accent-gold/45 bg-accent-gold/15 text-accent-gold";
    case "accepted":
      return "border-primary/35 bg-primary/12 text-primary";
    case "expired":
      return "border-accent-live/35 bg-accent-live/12 text-accent-live";
    default:
      return "border-border bg-surface text-text-muted";
  }
}

export function ClaimSeatInvitationsPanel({
  scope,
  targetId,
  participants,
  hostSeatIndex,
  isEligibleHost,
  isSaved,
}: ClaimSeatInvitationsPanelProps) {
  const { user } = useAuth();
  const userId = user?.id ?? null;

  const guestSeats = useMemo(
    () => getEligibleGuestSeats(participants, hostSeatIndex),
    [participants, hostSeatIndex],
  );

  const shouldRender = Boolean(
    userId && isEligibleHost && isSaved && targetId && guestSeats.length > 0,
  );

  const outgoingQuery = useOutgoingClaimInvitationsQuery(
    shouldRender ? userId : null,
    scope,
    targetId,
  );
  const friendsQuery = useAcceptedFriendsForClaimQuery(shouldRender ? userId : null);
  const createMutation = useCreateClaimInvitationMutation(userId);
  const revokeMutation = useRevokeClaimInvitationMutation(userId);

  const [selectedFriendsBySeat, setSelectedFriendsBySeat] = useState<Record<number, string>>({});
  const [busySeat, setBusySeat] = useState<number | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  if (!shouldRender || !targetId) {
    return null;
  }

  const outgoingInvitations = outgoingQuery.data ?? [];
  const friends = friendsQuery.data ?? [];
  const isLoading = outgoingQuery.isLoading || friendsQuery.isLoading;
  const queryError = outgoingQuery.error || friendsQuery.error;

  const handleSendOrResend = async (seatIndex: number, recipientUserId: string) => {
    if (!recipientUserId || busySeat !== null) return;
    setFeedback(null);
    setBusySeat(seatIndex);
    try {
      await createMutation.mutateAsync({
        scope,
        targetId,
        seatIndex,
        recipientUserId,
      });
      setFeedback({
        type: "success",
        message:
          scope === "tournament"
            ? `Tournament claim invitation sent for Seat ${seatIndex + 1} (covers all 3 matches).`
            : `Claim invitation sent for Seat ${seatIndex + 1}.`,
      });
    } catch (err) {
      setFeedback({
        type: "error",
        message: err instanceof Error ? err.message : "Unable to send claim invitation.",
      });
    } finally {
      setBusySeat(null);
    }
  };

  const handleRevoke = async (seatIndex: number, invitationId: string) => {
    if (!invitationId || busySeat !== null) return;
    setFeedback(null);
    setBusySeat(seatIndex);
    try {
      await revokeMutation.mutateAsync(invitationId);
      setFeedback({
        type: "success",
        message: `Invitation for Seat ${seatIndex + 1} revoked.`,
      });
    } catch (err) {
      setFeedback({
        type: "error",
        message: err instanceof Error ? err.message : "Unable to revoke claim invitation.",
      });
    } finally {
      setBusySeat(null);
    }
  };

  return (
    <section aria-label="Guest seat claim invitations" className="w-full">
      <Panel variant="raised" watermark="crest" watermarkOpacity={0.04} padding="md">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-border/60 pb-3.5">
          <div className="flex items-start gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-accent-gold/45 bg-accent-gold/12 text-accent-gold">
              <UserPlus className="h-4 w-4" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-display text-xs sm:text-sm font-black uppercase tracking-wider text-text">
                  Pavilion Seat Claims
                </h3>
                <span className="rounded-full border border-accent-gold/40 bg-accent-gold/12 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-accent-gold">
                  {scope === "tournament" ? "3-Match Tournament" : "Quick Match"}
                </span>
              </div>
              <p className="mt-0.5 font-serif text-xs italic text-text-muted">
                {scope === "tournament"
                  ? "Invite an accepted friend to claim a guest seat across all three tournament matches."
                  : "Invite an accepted Pavilion Circle friend to claim their guest seat on their profile."}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void Promise.all([outgoingQuery.refetch(), friendsQuery.refetch()])}
            disabled={outgoingQuery.isFetching || friendsQuery.isFetching}
            aria-label="Refresh claim status"
            className="inline-flex items-center gap-1.5 self-start sm:self-auto rounded-xl border border-border bg-surface px-3 py-1.5 text-xs font-semibold text-text-muted transition-colors hover:border-primary/40 hover:text-primary disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw
              className={cn(
                "h-3.5 w-3.5",
                (outgoingQuery.isFetching || friendsQuery.isFetching) && "animate-spin",
              )}
            />
            <span>Refresh</span>
          </button>
        </div>

        {feedback && (
          <div
            role={feedback.type === "error" ? "alert" : "status"}
            className={cn(
              "mt-3.5 flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-medium",
              feedback.type === "error"
                ? "border-accent-live/40 bg-accent-live/10 text-accent-live"
                : "border-primary/35 bg-primary/10 text-primary",
            )}
          >
            <span className="flex items-center gap-2">
              {feedback.type === "error" ? (
                <AlertCircle className="h-4 w-4 shrink-0" />
              ) : (
                <Check className="h-4 w-4 shrink-0" />
              )}
              <span>{feedback.message}</span>
            </span>
            <button
              type="button"
              onClick={() => setFeedback(null)}
              aria-label="Dismiss message"
              className="opacity-70 hover:opacity-100 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        <div className="mt-4">
          {isLoading ? (
            <div className="space-y-2.5" aria-busy="true">
              {guestSeats.map((seat) => (
                <div
                  key={seat.seatIndex}
                  className="h-16 animate-pulse rounded-2xl border border-border/70 bg-surface/60"
                />
              ))}
            </div>
          ) : queryError ? (
            <div
              role="alert"
              className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-2xl border border-accent-live/35 bg-surface p-4 text-xs"
            >
              <span className="text-accent-live font-medium">
                {queryError.message || "Unable to load Pavilion Circle friends or claim status."}
              </span>
              <button
                type="button"
                onClick={() => void Promise.all([outgoingQuery.refetch(), friendsQuery.refetch()])}
                className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3 py-1.5 font-bold text-on-primary cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Retry</span>
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {guestSeats.map((seat) => {
                const summary = resolveSeatInvitationSummary(seat.seatIndex, outgoingInvitations);
                const eligibleFriends = filterEligibleFriendsForClaim(
                  friends,
                  seat.seatIndex,
                  outgoingInvitations,
                );
                const selectedFriendId =
                  selectedFriendsBySeat[seat.seatIndex] &&
                  eligibleFriends.some((f) => f.id === selectedFriendsBySeat[seat.seatIndex])
                    ? selectedFriendsBySeat[seat.seatIndex]!
                    : (eligibleFriends[0]?.id ?? "");

                const isSeatBusy = busySeat === seat.seatIndex;
                const latest = summary.latestInvitation;

                return (
                  <div
                    key={seat.seatIndex}
                    className="flex flex-col gap-3 rounded-2xl border border-border/80 bg-surface/80 p-3.5 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <ManagerCrest crestId={seat.crestId || "lion"} size="sm" />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-bold text-text truncate">
                            {seat.displayName}
                          </span>
                          <span className="text-[11px] font-semibold text-text-muted">
                            Seat {seat.seatIndex + 1}
                          </span>
                          <span
                            className={cn(
                              "rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider",
                              statusPillClasses(summary.status),
                            )}
                          >
                            {summary.statusLabel}
                          </span>
                        </div>

                        {latest?.counterparty && (
                          <p className="mt-0.5 text-[11px] text-text-muted">
                            {summary.isClaimed
                              ? `Linked to ${latest.counterparty.displayName} (@${latest.counterparty.username})`
                              : summary.status === "pending"
                                ? `Invited ${latest.counterparty.displayName} (@${latest.counterparty.username}) · sent ${formatNotificationRelativeTime(latest.updatedAt)}`
                                : `Previous invite to @${latest.counterparty.username} (${summary.statusLabel.toLowerCase()})`}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                      {summary.isClaimed ? (
                        <span className="inline-flex items-center gap-1.5 rounded-xl border border-primary/35 bg-primary/10 px-3 py-1.5 text-xs font-bold text-primary">
                          <ShieldCheck className="h-3.5 w-3.5" />
                          <span>Claimed</span>
                        </span>
                      ) : summary.status === "pending" && latest ? (
                        <>
                          <button
                            type="button"
                            disabled={isSeatBusy || !latest.recipientUserId}
                            onClick={() => {
                              if (latest.recipientUserId) {
                                void handleSendOrResend(seat.seatIndex, latest.recipientUserId);
                              }
                            }}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-surface-raised px-3 py-1.5 text-xs font-semibold text-text transition-colors hover:border-primary/40 hover:text-primary disabled:opacity-50 cursor-pointer"
                          >
                            {isSeatBusy ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Clock className="h-3.5 w-3.5 text-accent-gold" />
                            )}
                            <span>Resend</span>
                          </button>
                          <button
                            type="button"
                            disabled={isSeatBusy}
                            onClick={() => void handleRevoke(seat.seatIndex, latest.id)}
                            className="inline-flex items-center gap-1 rounded-xl border border-accent-live/35 bg-surface-raised px-3 py-1.5 text-xs font-semibold text-accent-live transition-colors hover:bg-accent-live/10 disabled:opacity-50 cursor-pointer"
                          >
                            <X className="h-3.5 w-3.5" />
                            <span>Revoke</span>
                          </button>
                        </>
                      ) : (
                        <>
                          {summary.canResend && latest?.recipientUserId && (
                            <button
                              type="button"
                              disabled={isSeatBusy}
                              onClick={() => {
                                if (latest.recipientUserId) {
                                  void handleSendOrResend(seat.seatIndex, latest.recipientUserId);
                                }
                              }}
                              className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-surface-raised px-3 py-1.5 text-xs font-semibold text-text transition-colors hover:border-primary/40 hover:text-primary disabled:opacity-50 cursor-pointer"
                            >
                              <Clock className="h-3.5 w-3.5 text-accent-gold" />
                              <span>Resend to @{latest.counterparty?.username ?? "friend"}</span>
                            </button>
                          )}

                          {eligibleFriends.length > 0 ? (
                            <div className="flex w-full sm:w-auto items-center gap-2">
                              <label
                                htmlFor={`claim-friend-seat-${seat.seatIndex}`}
                                className="sr-only"
                              >
                                Select friend for Seat {seat.seatIndex + 1}
                              </label>
                              <select
                                id={`claim-friend-seat-${seat.seatIndex}`}
                                value={selectedFriendId}
                                disabled={isSeatBusy}
                                onChange={(e) =>
                                  setSelectedFriendsBySeat((prev) => ({
                                    ...prev,
                                    [seat.seatIndex]: e.target.value,
                                  }))
                                }
                                className="min-w-[170px] flex-1 sm:flex-initial rounded-xl border border-border bg-surface-raised px-3 py-1.5 text-xs font-medium text-text focus:border-primary focus:outline-none"
                              >
                                {eligibleFriends.map((friend) => (
                                  <option key={friend.id} value={friend.id}>
                                    {friend.displayName} (@{friend.username})
                                  </option>
                                ))}
                              </select>
                              <button
                                type="button"
                                disabled={isSeatBusy || !selectedFriendId}
                                onClick={() =>
                                  void handleSendOrResend(seat.seatIndex, selectedFriendId)
                                }
                                className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-primary px-3.5 py-1.5 text-xs font-bold text-on-primary shadow-xs transition-opacity hover:opacity-95 disabled:opacity-50 cursor-pointer"
                              >
                                {isSeatBusy ? (
                                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                ) : (
                                  <Send className="h-3.5 w-3.5" />
                                )}
                                <span>Invite</span>
                              </button>
                            </div>
                          ) : friends.length === 0 ? (
                            <Link
                              to="/friends"
                              className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-surface-raised px-3 py-1.5 text-xs font-semibold text-primary hover:border-primary/40"
                            >
                              <Users className="h-3.5 w-3.5" />
                              <span>Add Friends to Invite</span>
                            </Link>
                          ) : (
                            <span className="text-xs italic text-text-muted">
                              All Circle friends already in this {scope}
                            </span>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </Panel>
    </section>
  );
}
