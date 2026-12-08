import React, { useEffect, useMemo, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import {
  AlertCircle,
  ArrowRight,
  Bell,
  Check,
  CheckCheck,
  Clock,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Trophy,
  Users,
} from "lucide-react";
import { AuthCardShell } from "@/components/auth/auth-card-shell";
import { useAuth } from "@/components/auth/auth-provider";
import { ClaimInvitationPreviewDialog } from "@/components/notifications/claim-invitation-preview-dialog";
import { PageHeader } from "@/components/shared/page-header";
import { Panel } from "@/components/shared/panel";
import { ScenicBackdrop } from "@/components/shared/scenic-backdrop";
import {
  filterNotifications,
  formatNotificationAbsoluteDate,
  formatNotificationRelativeTime,
  getActorDisplayLabel,
  getActorInitials,
  getNotificationPresentation,
  type NotificationFilterTab,
  type NotificationStatusTone,
} from "@/lib/notifications/presentation";
import {
  useMarkAllNotificationsReadMutation,
  useMarkNotificationReadMutation,
  useNotificationsListQuery,
  useUnreadNotificationCountQuery,
} from "@/lib/notifications/queries";
import type { NotificationActor, NotificationItem } from "@/lib/notifications/types";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/notifications")({
  component: NotificationsPage,
});

function ActorAvatar({ actor }: { actor: NotificationActor | null }) {
  const [imgFailed, setImgFailed] = useState(false);
  const { displayName } = getActorDisplayLabel(actor);
  const initials = getActorInitials(actor);

  useEffect(() => {
    setImgFailed(false);
  }, [actor?.avatarUrl]);

  if (actor?.avatarUrl && !imgFailed) {
    return (
      <img
        src={actor.avatarUrl}
        alt={displayName}
        onError={() => setImgFailed(true)}
        className="h-11 w-11 shrink-0 rounded-full border border-accent-gold/45 bg-surface object-cover shadow-xs"
      />
    );
  }

  return (
    <span
      aria-hidden="true"
      className="font-display flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-accent-gold/45 bg-primary/12 text-xs font-bold tracking-wider text-primary shadow-xs"
    >
      {initials}
    </span>
  );
}

function statusBadgeClasses(tone: NotificationStatusTone): string {
  switch (tone) {
    case "gold":
      return "border-accent-gold/45 bg-accent-gold/15 text-accent-gold";
    case "forest":
      return "border-primary/35 bg-primary/12 text-primary";
    case "leather":
      return "border-accent-live/35 bg-accent-live/12 text-accent-live";
    default:
      return "border-border bg-surface text-text-muted";
  }
}

function NotificationsSkeletonList() {
  return (
    <div className="space-y-3" aria-busy="true" aria-label="Loading notifications">
      {Array.from({ length: 5 }).map((_, idx) => (
        <div
          key={idx}
          className="animate-pulse rounded-2xl border border-border/70 bg-surface-raised p-4"
        >
          <div className="flex items-start gap-3.5">
            <div className="h-11 w-11 shrink-0 rounded-full bg-border/45" />
            <div className="min-w-0 flex-1 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="h-3.5 w-40 rounded-full bg-border/55" />
                <div className="h-5 w-16 rounded-full bg-border/35" />
              </div>
              <div className="h-3 w-full max-w-md rounded-full bg-border/35" />
              <div className="h-3 w-28 rounded-full bg-border/30" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

function NotificationsPage() {
  const { user, configured } = useAuth();
  const navigate = useNavigate();
  const [activeFilter, setActiveFilter] = useState<NotificationFilterTab>("all");
  const [actionError, setActionError] = useState<string | null>(null);
  const [pendingReadId, setPendingReadId] = useState<string | null>(null);
  const [selectedClaim, setSelectedClaim] = useState<{
    invitationId: string;
    notification: NotificationItem;
  } | null>(null);

  const userId = user?.id ?? null;
  const listQuery = useNotificationsListQuery(userId);
  const unreadQuery = useUnreadNotificationCountQuery(userId);
  const markReadMutation = useMarkNotificationReadMutation(userId);
  const markAllMutation = useMarkAllNotificationsReadMutation(userId);

  const notifications = useMemo(() => listQuery.data ?? [], [listQuery.data]);
  const derivedUnreadFromList = useMemo(
    () => notifications.filter((item) => !item.isRead).length,
    [notifications],
  );
  const unreadCount =
    typeof unreadQuery.data === "number" ? unreadQuery.data : derivedUnreadFromList;

  const filteredNotifications = useMemo(
    () => filterNotifications(notifications, activeFilter),
    [notifications, activeFilter],
  );

  if (!user) {
    return (
      <AuthCardShell
        title="Notifications"
        subtitle="Pavilion Dispatch"
        backTo="/hub"
        backLabel="Game Room"
      >
        <div className="space-y-4 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-accent-gold/40 bg-accent-gold/10 text-accent-gold">
            <Bell className="h-5 w-5" />
          </div>
          <p className="text-sm text-text-muted">
            Sign in to view your Pavilion Circle requests and match seat notifications.
          </p>
          {configured ? (
            <Link
              to="/login"
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-bold text-on-primary shadow-sm transition-opacity hover:opacity-95"
            >
              <span>Sign In to View Notifications</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          ) : (
            <p className="text-xs text-text-muted">
              Supabase authentication is not configured in this environment.
            </p>
          )}
        </div>
      </AuthCardShell>
    );
  }

  const handleMarkSingleRead = async (item: NotificationItem): Promise<boolean> => {
    if (item.isRead) return true;
    setActionError(null);
    setPendingReadId(item.id);
    try {
      await markReadMutation.mutateAsync(item.id);
      return true;
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Unable to mark notification as read.");
      return false;
    } finally {
      setPendingReadId(null);
    }
  };

  const handleOpenFriendNotification = async (
    item: NotificationItem,
    tab: "incoming" | "friends",
  ) => {
    const marked = await handleMarkSingleRead(item);
    if (!marked) return;
    await navigate({ to: "/friends", search: { tab } });
  };

  const handleMarkAllRead = async () => {
    if (unreadCount <= 0 || markAllMutation.isPending) return;
    setActionError(null);
    try {
      await markAllMutation.mutateAsync();
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Unable to mark all notifications as read.",
      );
    }
  };

  return (
    <div className="relative flex min-h-screen flex-col bg-bg text-text">
      <ScenicBackdrop />

      <PageHeader
        backTo="/hub"
        backLabel="Game Room"
        badge="Pavilion Dispatch"
        title="Notifications"
        subtitle="Circle & Match Updates"
      />

      <main className="fluid-page-container relative z-10 flex flex-1 flex-col gap-5 py-6 pb-24 sm:py-8 md:pb-10">
        <div className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-5">
          {/* Header / Controls Panel */}
          <Panel variant="raised" watermark="crest" watermarkOpacity={0.04} padding="md">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-accent-gold/45 bg-accent-gold/12 text-accent-gold">
                  <Bell className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-display text-sm sm:text-base font-black uppercase tracking-wider text-text">
                      Pavilion Dispatches
                    </h2>
                    {unreadCount > 0 ? (
                      <span className="rounded-full bg-accent-gold px-2.5 py-0.5 text-[11px] font-black text-[#0C2A1F]">
                        {unreadCount} Unread
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full border border-primary/30 bg-primary/10 px-2.5 py-0.5 text-[11px] font-bold text-primary">
                        <ShieldCheck className="h-3 w-3" />
                        <span>All Caught Up</span>
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 font-serif text-xs italic text-text-muted">
                    Friend circle activity and saved match seat invitations
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div
                  role="tablist"
                  aria-label="Filter notifications"
                  className="inline-flex rounded-xl border border-border bg-surface p-1"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeFilter === "all"}
                    onClick={() => setActiveFilter("all")}
                    className={cn(
                      "rounded-lg px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer",
                      activeFilter === "all"
                        ? "bg-primary text-on-primary shadow-xs"
                        : "text-text-muted hover:text-text",
                    )}
                  >
                    All ({notifications.length})
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeFilter === "unread"}
                    onClick={() => setActiveFilter("unread")}
                    className={cn(
                      "rounded-lg px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer",
                      activeFilter === "unread"
                        ? "bg-primary text-on-primary shadow-xs"
                        : "text-text-muted hover:text-text",
                    )}
                  >
                    Unread ({unreadCount})
                  </button>
                </div>

                <button
                  type="button"
                  disabled={unreadCount === 0 || markAllMutation.isPending}
                  onClick={() => void handleMarkAllRead()}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-surface px-3 py-2 text-xs font-semibold text-text shadow-xs transition-all hover:border-primary/40 hover:bg-surface-raised hover:text-primary disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
                >
                  {markAllMutation.isPending ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <CheckCheck className="h-3.5 w-3.5 text-primary" />
                  )}
                  <span>Mark all read</span>
                </button>

                <button
                  type="button"
                  onClick={() => void Promise.all([listQuery.refetch(), unreadQuery.refetch()])}
                  disabled={listQuery.isFetching}
                  aria-label="Refresh notifications"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-border bg-surface text-text-muted shadow-xs transition-colors hover:border-primary/40 hover:text-primary disabled:opacity-50 cursor-pointer"
                >
                  <RefreshCw
                    className={cn("h-3.5 w-3.5", listQuery.isFetching && "animate-spin")}
                  />
                </button>
              </div>
            </div>

            {actionError && (
              <div
                role="alert"
                className="mt-4 flex items-center justify-between gap-3 rounded-xl border border-accent-live/40 bg-accent-live/10 px-3.5 py-2.5 text-xs font-medium text-accent-live"
              >
                <span className="flex items-center gap-2">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>{actionError}</span>
                </span>
                <button
                  type="button"
                  onClick={() => setActionError(null)}
                  className="text-[11px] font-bold underline cursor-pointer"
                >
                  Dismiss
                </button>
              </div>
            )}
          </Panel>

          {/* Dispatches List Panel */}
          <Panel variant="base" padding="md" className="flex-1">
            {listQuery.isLoading ? (
              <NotificationsSkeletonList />
            ) : listQuery.isError ? (
              <div
                role="alert"
                className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-accent-live/35 bg-surface-raised p-8 text-center"
              >
                <div className="flex h-11 w-11 items-center justify-center rounded-full border border-accent-live/35 bg-accent-live/10 text-accent-live">
                  <AlertCircle className="h-5 w-5" />
                </div>
                <div className="space-y-1">
                  <p className="font-display text-sm font-bold uppercase tracking-wider text-text">
                    Unable to load dispatches
                  </p>
                  <p className="text-xs text-text-muted">
                    {listQuery.error?.message ||
                      "Something went wrong fetching your notifications."}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void listQuery.refetch()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-bold text-on-primary shadow-xs transition-opacity hover:opacity-95 cursor-pointer"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>Retry</span>
                </button>
              </div>
            ) : filteredNotifications.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-3.5 rounded-2xl border border-border/70 bg-surface-raised/70 px-6 py-12 text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-accent-gold/40 bg-accent-gold/10 text-accent-gold">
                  {activeFilter === "unread" ? (
                    <CheckCheck className="h-5 w-5" />
                  ) : (
                    <Bell className="h-5 w-5" />
                  )}
                </div>
                <div className="max-w-md space-y-1">
                  <p className="font-display text-sm font-black uppercase tracking-wider text-text">
                    {activeFilter === "unread" ? "No unread dispatches" : "No dispatches yet"}
                  </p>
                  <p className="text-xs text-text-muted">
                    {activeFilter === "unread"
                      ? "Every notification in your Pavilion inbox has been read."
                      : "Friend requests, circle acceptances, and saved match seat invitations will appear here."}
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                  {activeFilter === "unread" ? (
                    <button
                      type="button"
                      onClick={() => setActiveFilter("all")}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-bold text-on-primary shadow-xs hover:opacity-95 cursor-pointer"
                    >
                      <span>View all dispatches</span>
                    </button>
                  ) : (
                    <>
                      <Link
                        to="/friends"
                        className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-bold text-on-primary shadow-xs hover:opacity-95"
                      >
                        <Users className="h-3.5 w-3.5" />
                        <span>Open Pavilion Circle</span>
                      </Link>
                      <Link
                        to="/hub"
                        className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-surface px-4 py-2 text-xs font-semibold text-text hover:border-primary/40 hover:text-primary"
                      >
                        <Trophy className="h-3.5 w-3.5 text-accent-gold" />
                        <span>Game Room</span>
                      </Link>
                    </>
                  )}
                </div>
              </div>
            ) : (
              <ul className="space-y-3" aria-label="Notifications list">
                {filteredNotifications.map((item) => {
                  const presentation = getNotificationPresentation(item);
                  const { displayName, handle } = getActorDisplayLabel(item.actor);
                  const relativeTime = formatNotificationRelativeTime(item.createdAt);
                  const absoluteTime = formatNotificationAbsoluteDate(item.createdAt);
                  const isBusy = pendingReadId === item.id;

                  return (
                    <li
                      key={item.id}
                      data-notification-read={item.isRead ? "true" : "false"}
                      className={cn(
                        "rounded-2xl border p-4 transition-all",
                        item.isRead
                          ? "border-border/70 bg-surface/65"
                          : "border-accent-gold/50 bg-surface-raised shadow-[var(--shadow-raised)]",
                      )}
                    >
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                        <div className="flex min-w-0 items-start gap-3.5">
                          <div className="relative shrink-0">
                            <ActorAvatar actor={item.actor} />
                            {!item.isRead && (
                              <span
                                aria-label="Unread"
                                className="absolute -top-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-surface-raised bg-accent-gold"
                              />
                            )}
                          </div>

                          <div className="min-w-0 flex-1 space-y-1.5">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-accent-gold">
                                {presentation.categoryLabel}
                              </span>
                              <span
                                className={cn(
                                  "rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider",
                                  statusBadgeClasses(presentation.statusBadge.tone),
                                )}
                              >
                                {presentation.statusBadge.label}
                              </span>
                              {relativeTime && (
                                <span
                                  title={absoluteTime}
                                  className="inline-flex items-center gap-1 font-serif text-xs italic text-text-muted"
                                >
                                  <Clock className="h-3 w-3 opacity-75" aria-hidden="true" />
                                  <span>{relativeTime}</span>
                                </span>
                              )}
                            </div>

                            <div>
                              <h3 className="text-sm font-bold text-text">{presentation.title}</h3>
                              <p className="mt-0.5 text-xs leading-relaxed text-text-muted">
                                {presentation.description}
                              </p>
                            </div>

                            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-text-muted">
                              <span className="font-semibold text-text">{displayName}</span>
                              {handle && <span>{handle}</span>}
                            </div>

                            {presentation.action.kind !== "navigate_friends" && (
                              <div className="pt-1">
                                <p className="text-[11px] text-text-muted">
                                  {presentation.action.helperText}
                                </p>
                              </div>
                            )}
                          </div>
                        </div>

                        <div className="flex shrink-0 flex-wrap items-center gap-2 sm:flex-col sm:items-end">
                          {presentation.action.kind === "navigate_friends" ? (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => {
                                if (presentation.action.kind === "navigate_friends") {
                                  void handleOpenFriendNotification(item, presentation.action.tab);
                                }
                              }}
                              className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 text-xs font-bold text-on-primary shadow-xs transition-opacity hover:opacity-95 disabled:opacity-60 cursor-pointer"
                            >
                              {isBusy ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <ArrowRight className="h-3.5 w-3.5" />
                              )}
                              <span>{presentation.action.label}</span>
                            </button>
                          ) : presentation.action.kind === "claim_preview" &&
                            item.kind === "match_claim_invite" &&
                            item.invitation.invitationId ? (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => {
                                if (item.invitation.invitationId) {
                                  setSelectedClaim({
                                    invitationId: item.invitation.invitationId,
                                    notification: item,
                                  });
                                }
                              }}
                              className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 text-xs font-bold text-on-primary shadow-xs transition-opacity hover:opacity-95 disabled:opacity-60 cursor-pointer"
                            >
                              <Trophy className="h-3.5 w-3.5" />
                              <span>{presentation.action.label}</span>
                            </button>
                          ) : (
                            presentation.action.label && (
                              <span className="inline-flex items-center rounded-xl border border-border bg-surface px-3 py-1.5 text-[11px] font-semibold text-text-muted">
                                {presentation.action.label}
                              </span>
                            )
                          )}

                          {!item.isRead && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleMarkSingleRead(item)}
                              className="inline-flex items-center gap-1 rounded-xl border border-border bg-surface px-3 py-1.5 text-[11px] font-semibold text-text-muted transition-colors hover:border-primary/40 hover:text-primary disabled:opacity-60 cursor-pointer"
                            >
                              {isBusy ? (
                                <Loader2 className="h-3 w-3 animate-spin" />
                              ) : (
                                <Check className="h-3 w-3" />
                              )}
                              <span>Mark read</span>
                            </button>
                          )}
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </Panel>
        </div>
      </main>
      <ClaimInvitationPreviewDialog
        userId={userId}
        invitationId={selectedClaim?.invitationId ?? null}
        onClose={() => setSelectedClaim(null)}
        onActionCompleted={async () => {
          if (selectedClaim?.notification && !selectedClaim.notification.isRead) {
            await handleMarkSingleRead(selectedClaim.notification);
          }
        }}
      />
    </div>
  );
}
