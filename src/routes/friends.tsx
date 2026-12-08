import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  ArrowRight,
  Check,
  Clock,
  Copy,
  Filter,
  Loader2,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  UserCheck,
  UserMinus,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { AuthCardShell } from "@/components/auth/auth-card-shell";
import { useAuth } from "@/components/auth/auth-provider";
import { FriendsLeaderboardsPanel } from "@/components/friends/friends-leaderboards-panel";
import { PageHeader } from "@/components/shared/page-header";
import { Panel } from "@/components/shared/panel";
import { ScenicBackdrop } from "@/components/shared/scenic-backdrop";
import { leaderboardKeys } from "@/lib/leaderboards/queries";
import { scene } from "@/lib/scene-assets";
import {
  acceptFriendRequestFn,
  cancelFriendRequestFn,
  getFriendsOverviewFn,
  lookupFriendByUsernameFn,
  rejectFriendRequestFn,
  removeFriendFn,
  sendFriendRequestFn,
} from "@/lib/friends/server-fns";
import type {
  FriendsOverview,
  PublicFriendProfile,
  UsernameLookupResult,
} from "@/lib/friends/types";

export const Route = createFileRoute("/friends")({
  validateSearch: (
    search: Record<string, unknown>,
  ): { tab?: "incoming" | "friends" | "sent" | "leaderboards" } => {
    const raw = search["tab"];
    if (raw === "incoming" || raw === "friends" || raw === "sent" || raw === "leaderboards") {
      return { tab: raw };
    }
    return {};
  },
  component: FriendsPage,
});

type FriendActionType = "send" | "accept" | "reject" | "cancel" | "remove";
type RosterTab = "friends" | "sent";

function getInitials(profile: PublicFriendProfile): string {
  const source = (profile.displayName || profile.username || "P").trim();
  const words = source.split(/[\s_]+/).filter(Boolean);
  if (words.length >= 2) {
    return `${words[0]!.charAt(0)}${words[1]!.charAt(0)}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

function formatAbsoluteDate(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(d);
}

function formatRelativeOrDate(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const diffMs = Date.now() - d.getTime();
  if (diffMs >= 0 && diffMs < 60 * 60 * 1000) {
    const mins = Math.max(1, Math.floor(diffMs / 60_000));
    return mins <= 1 ? "Just now" : `${mins}m ago`;
  }
  if (diffMs >= 0 && diffMs < 24 * 60 * 60 * 1000) {
    const hours = Math.floor(diffMs / 3_600_000);
    return `${hours}h ago`;
  }
  if (diffMs >= 0 && diffMs < 7 * 24 * 60 * 60 * 1000) {
    const days = Math.floor(diffMs / 86_400_000);
    return days === 1 ? "Yesterday" : `${days}d ago`;
  }
  return formatAbsoluteDate(iso);
}

function PlayerAvatar({
  profile,
  size = "md",
}: {
  profile: PublicFriendProfile;
  size?: "sm" | "md" | "lg";
}) {
  const [imgFailed, setImgFailed] = useState(false);
  const label = profile.displayName || profile.username;
  const initials = getInitials(profile);

  useEffect(() => {
    setImgFailed(false);
  }, [profile.avatarUrl]);

  const sizeClass =
    size === "lg" ? "h-12 w-12 text-sm" : size === "sm" ? "h-9 w-9 text-xs" : "h-11 w-11 text-xs";

  if (profile.avatarUrl && !imgFailed) {
    return (
      <img
        src={profile.avatarUrl}
        alt={label}
        onError={() => setImgFailed(true)}
        className={`${sizeClass} shrink-0 rounded-full border border-accent-gold/40 bg-surface object-cover shadow-xs`}
      />
    );
  }

  return (
    <span
      className={`${sizeClass} font-display flex shrink-0 items-center justify-center rounded-full border border-accent-gold/40 bg-primary/12 font-bold tracking-wider text-primary shadow-xs`}
    >
      {initials}
    </span>
  );
}

function RosterSkeletonGrid() {
  return (
    <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 xl:grid-cols-3" aria-busy="true">
      {Array.from({ length: 6 }).map((_, idx) => (
        <div
          key={idx}
          className="animate-pulse rounded-2xl border border-border/70 bg-surface-raised p-4"
        >
          <div className="flex items-center gap-3.5">
            <div className="h-12 w-12 shrink-0 rounded-full bg-border/45" />
            <div className="min-w-0 flex-1 space-y-2">
              <div className="h-3.5 w-32 rounded-full bg-border/55" />
              <div className="h-3 w-24 rounded-full bg-border/35" />
            </div>
          </div>
          <div className="mt-4 flex items-center justify-between border-t border-border/40 pt-3">
            <div className="h-5 w-24 rounded-full bg-border/35" />
            <div className="h-6 w-16 rounded-lg bg-border/35" />
          </div>
        </div>
      ))}
    </div>
  );
}

function FriendsPage() {
  const { user, profile, configured } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { tab: requestedTab } = Route.useSearch();

  const [overview, setOverview] = useState<FriendsOverview>({
    friends: [],
    incomingRequests: [],
    outgoingRequests: [],
  });
  const [loadingOverview, setLoadingOverview] = useState(true);
  const [overviewError, setOverviewError] = useState<string | null>(null);

  const [searchInput, setSearchInput] = useState("");
  const [searching, setSearching] = useState(false);
  const [lookupResult, setLookupResult] = useState<UsernameLookupResult | null>(null);

  const [activeTab, setActiveTab] = useState<RosterTab>(
    requestedTab === "sent" ? "sent" : "friends",
  );
  const [rosterFilter, setRosterFilter] = useState("");

  const [busyActions, setBusyActions] = useState<Record<string, FriendActionType>>({});
  const [confirmRemoveId, setConfirmRemoveId] = useState<string | null>(null);
  const [copiedHandle, setCopiedHandle] = useState(false);
  const [actionFeedback, setActionFeedback] = useState<{
    type: "success" | "error";
    message: string;
    showSentJump?: boolean;
  } | null>(null);

  const searchInputRef = useRef<HTMLInputElement>(null);
  const incomingSectionRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (requestedTab === "friends" || requestedTab === "sent") {
      setActiveTab(requestedTab);
    }
  }, [requestedTab]);

  useEffect(() => {
    if (requestedTab === "incoming" && !loadingOverview && overview.incomingRequests.length > 0) {
      incomingSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [requestedTab, loadingOverview, overview.incomingRequests.length]);

  useEffect(() => {
    if (requestedTab === "incoming" && !loadingOverview && overview.incomingRequests.length > 0) {
      incomingSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [requestedTab, loadingOverview, overview.incomingRequests.length]);

  const loadOverview = useCallback(
    async (opts?: { silent?: boolean }) => {
      if (!user) {
        setLoadingOverview(false);
        return;
      }
      if (!opts?.silent) {
        setLoadingOverview(true);
      }
      setOverviewError(null);
      try {
        const res = await getFriendsOverviewFn();
        if (!res.ok) {
          setOverviewError(res.error);
        } else {
          setOverview(res.overview);
        }
      } catch {
        setOverviewError("Unable to load your Pavilion Circle right now.");
      } finally {
        setLoadingOverview(false);
      }
    },
    [user],
  );

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  useEffect(() => {
    if (!actionFeedback || actionFeedback.type !== "success") return;
    const timer = window.setTimeout(() => {
      setActionFeedback(null);
    }, 6000);
    return () => window.clearTimeout(timer);
  }, [actionFeedback]);

  useEffect(() => {
    if (!confirmRemoveId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setConfirmRemoveId(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [confirmRemoveId]);

  const setItemBusy = (key: string, action: FriendActionType | null) => {
    setBusyActions((prev) => {
      if (action === null) {
        const next = { ...prev };
        delete next[key];
        return next;
      }
      return { ...prev, [key]: action };
    });
  };

  const handleCopyOwnHandle = async () => {
    if (!profile?.username || typeof navigator === "undefined" || !navigator.clipboard) {
      return;
    }
    try {
      await navigator.clipboard.writeText(`@${profile.username}`);
      setCopiedHandle(true);
      window.setTimeout(() => setCopiedHandle(false), 2000);
    } catch {
      setActionFeedback({
        type: "error",
        message: "Unable to copy handle automatically. Share @" + profile.username + " manually.",
      });
    }
  };

  const focusFinder = () => {
    searchInputRef.current?.focus();
    searchInputRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  const filteredFriends = useMemo(() => {
    const query = rosterFilter.trim().toLowerCase().replace(/^@/, "");
    if (!query) return overview.friends;
    return overview.friends.filter((item) => {
      return (
        item.user.displayName.toLowerCase().includes(query) ||
        item.user.username.toLowerCase().includes(query)
      );
    });
  }, [overview.friends, rosterFilter]);

  if (!user) {
    return (
      <AuthCardShell
        title="Pavilion Circle"
        subtitle="Mutual Friends"
        backTo="/hub"
        backLabel="Game Room"
      >
        <div className="space-y-4">
          <p className="text-sm leading-relaxed text-text-muted">
            Sign in to build your private Willow Pavilion circle by exact username and keep friends
            ready for match claims and leaderboards.
          </p>
          <ul className="space-y-2 rounded-xl border border-border bg-surface p-3.5 text-xs text-text-muted">
            <li className="flex items-center gap-2">
              <Search className="h-3.5 w-3.5 shrink-0 text-accent-gold" />
              <span>Exact @username lookup with zero public browsing</span>
            </li>
            <li className="flex items-center gap-2">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-primary" />
              <span>Mutual acceptance required before connections activate</span>
            </li>
            <li className="flex items-center gap-2">
              <Users className="h-3.5 w-3.5 shrink-0 text-accent-gold" />
              <span>Prepare your circle for match result claim invitations</span>
            </li>
          </ul>
          {!configured && (
            <div className="rounded-xl border border-accent-gold/40 bg-accent-gold/10 p-3 text-xs text-text">
              Authentication is not configured in this environment yet. You can still play Draft XI
              freely as a guest.
            </div>
          )}
          <div className="flex gap-2">
            <Link
              to="/login"
              search={{ next: "/friends" }}
              className="flex-1 rounded-xl bg-primary px-4 py-2.5 text-center text-sm font-bold text-on-primary"
            >
              Sign In
            </Link>
            <Link
              to="/hub"
              className="flex-1 rounded-xl border border-border bg-surface px-4 py-2.5 text-center text-sm font-semibold text-text"
            >
              Play as Guest
            </Link>
          </div>
        </div>
      </AuthCardShell>
    );
  }

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionFeedback(null);
    setSearching(true);
    try {
      const res = await lookupFriendByUsernameFn({
        data: { username: searchInput },
      });
      setLookupResult(res);
    } catch {
      setLookupResult({
        ok: false,
        code: "ACTION_ERROR",
        error: "Unable to search right now. Please try again.",
      });
    } finally {
      setSearching(false);
    }
  };

  const handleSendRequest = async (username: string) => {
    const busyKey = `send:${username.toLowerCase()}`;
    if (busyActions[busyKey]) return;

    setActionFeedback(null);
    setItemBusy(busyKey, "send");
    try {
      const res = await sendFriendRequestFn({ data: { username } });
      if (!res.ok) {
        setActionFeedback({ type: "error", message: res.error });
      } else {
        setActionFeedback({
          type: "success",
          message: `Friend request sent to @${username}.`,
          showSentJump: activeTab !== "sent",
        });
        setLookupResult((prev) =>
          prev && prev.ok && prev.profile.username.toLowerCase() === username.toLowerCase()
            ? { ...prev, relationship: "outgoing_pending", friendshipId: res.friendshipId }
            : prev,
        );
        await loadOverview({ silent: true });
      }
    } catch {
      setActionFeedback({ type: "error", message: "Unable to send friend request." });
    } finally {
      setItemBusy(busyKey, null);
    }
  };

  const handleMutate = async (
    action: "accept" | "reject" | "cancel" | "remove",
    friendshipId: string,
    label: string,
  ) => {
    if (busyActions[friendshipId]) return;

    setActionFeedback(null);
    setItemBusy(friendshipId, action);
    try {
      const fn =
        action === "accept"
          ? acceptFriendRequestFn
          : action === "reject"
            ? rejectFriendRequestFn
            : action === "cancel"
              ? cancelFriendRequestFn
              : removeFriendFn;

      const res = await fn({ data: { friendshipId } });
      if (!res.ok) {
        setActionFeedback({ type: "error", message: res.error });
      } else {
        setConfirmRemoveId(null);
        const messages = {
          accept: `You and ${label} are now mutual friends.`,
          reject: `Declined friend request from ${label}.`,
          cancel: `Cancelled outgoing request to ${label}.`,
          remove: `Removed ${label} from your Pavilion Circle.`,
        };
        setActionFeedback({ type: "success", message: messages[action] });
        if (lookupResult?.ok && lookupResult.friendshipId === friendshipId) {
          setLookupResult({
            ...lookupResult,
            relationship: action === "accept" ? "friends" : "none",
            friendshipId: action === "accept" ? friendshipId : null,
          });
        }
        await loadOverview({ silent: true });
        if (action === "accept" || action === "remove") {
          void queryClient.invalidateQueries({ queryKey: leaderboardKeys.all });
        }
      }
    } catch {
      setActionFeedback({ type: "error", message: "Action failed. Please try again." });
    } finally {
      setItemBusy(friendshipId, null);
    }
  };

  const totalPendingIncoming = overview.incomingRequests.length;
  const totalSent = overview.outgoingRequests.length;

  const isLeaderboardsView = requestedTab === "leaderboards";

  if (isLeaderboardsView) {
    return (
      <div className="relative flex min-h-dvh flex-col bg-bg text-text selection:bg-primary/20">
        <ScenicBackdrop />

        <PageHeader
          backTo="/friends"
          backLabel="Friends"
          title="Leaderboards"
          subtitle="Friends Rankings"
          badge="Competition"
        />

        <main className="fluid-page-container relative z-10 flex flex-1 flex-col gap-4 py-4 pb-24 sm:gap-5 sm:py-6 md:pb-10">
          <Panel variant="raised" padding="lg">
            <FriendsLeaderboardsPanel
              userId={user.id}
              friendsCount={overview.friends.length}
              onInviteFriends={() => void navigate({ to: "/friends" })}
            />
          </Panel>
        </main>
      </div>
    );
  }

  return (
    <div className="relative flex min-h-dvh flex-col bg-bg text-text selection:bg-primary/20">
      <ScenicBackdrop />

      <PageHeader
        backTo="/hub"
        backLabel="Game Room"
        title="Friends"
        subtitle="Pavilion Circle"
        badge="Circle"
      />

      <main className="fluid-page-container flex flex-1 flex-col gap-4 py-4 pb-24 sm:gap-5 sm:py-6 md:pb-10">
        {actionFeedback && (
          <div
            role={actionFeedback.type === "error" ? "alert" : "status"}
            className={`flex flex-wrap items-center justify-between gap-2 rounded-2xl border px-4 py-3 text-xs font-medium shadow-xs ${
              actionFeedback.type === "error"
                ? "border-accent-live/45 bg-accent-live/12 text-text"
                : "border-primary/35 bg-primary/10 text-text"
            }`}
          >
            <div className="flex min-w-0 items-center gap-2.5">
              {actionFeedback.type === "error" ? (
                <AlertCircle className="h-4 w-4 shrink-0 text-accent-live" />
              ) : (
                <Check className="h-4 w-4 shrink-0 text-primary" />
              )}
              <span>{actionFeedback.message}</span>
            </div>
            <div className="flex items-center gap-2">
              {actionFeedback.showSentJump && (
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab("sent");
                    setActionFeedback(null);
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-border bg-surface-raised px-2.5 py-1 text-[11px] font-bold text-primary hover:border-primary/40 cursor-pointer"
                >
                  <span>View Sent</span>
                  <ArrowRight className="h-3 w-3" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setActionFeedback(null)}
                aria-label="Dismiss notification"
                className="rounded-lg p-1 text-text-muted hover:bg-surface-raised hover:text-text cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* BAND 1: Compact Finder & Own Identity Strip */}
        <Panel variant="base" padding="md">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <form onSubmit={handleLookup} className="flex-1 space-y-2">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-text-muted" />
                  <input
                    ref={searchInputRef}
                    type="text"
                    value={searchInput}
                    onChange={(e) => {
                      const val = e.target.value;
                      setSearchInput(val);
                      if (!val.trim()) {
                        setLookupResult(null);
                      }
                    }}
                    placeholder="Find a friend by exact @username"
                    aria-label="Search by exact username"
                    maxLength={25}
                    className="w-full rounded-xl border border-border bg-surface-raised py-2.5 pr-9 pl-10 text-sm text-text placeholder:text-text-muted/65 focus:border-primary focus:outline-none"
                  />
                  {searchInput.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setSearchInput("");
                        setLookupResult(null);
                        searchInputRef.current?.focus();
                      }}
                      aria-label="Clear search"
                      className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-md p-1 text-text-muted hover:text-text cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={searching || searchInput.trim().length === 0}
                  className="font-display inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-on-primary shadow-xs transition-all hover:opacity-95 disabled:opacity-50 cursor-pointer"
                >
                  {searching ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <UserPlus className="h-3.5 w-3.5" />
                  )}
                  <span>{searching ? "Finding..." : "Find Player"}</span>
                </button>
              </div>
              <p className="text-[11px] text-text-muted">
                Exact @username search keeps player directories private.
              </p>
            </form>

            {profile?.username && (
              <div className="flex shrink-0 items-center justify-between gap-3 rounded-2xl border border-border/90 bg-surface-raised px-4 py-2.5 lg:min-w-[270px]">
                <div className="min-w-0">
                  <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-text-muted">
                    Your Handle
                  </p>
                  <p className="truncate text-sm font-bold text-text">@{profile.username}</p>
                </div>
                <button
                  type="button"
                  onClick={() => void handleCopyOwnHandle()}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-border bg-surface px-3 py-1.5 text-xs font-semibold text-text transition-colors hover:border-primary/40 hover:text-primary cursor-pointer"
                >
                  {copiedHandle ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-primary" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5 text-text-muted" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
              </div>
            )}
          </div>

          {lookupResult && (
            <div className="mt-4 border-t border-border/60 pt-4">
              {!lookupResult.ok ? (
                <div className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-surface-raised px-4 py-3 text-xs text-text-muted">
                  <div className="flex items-center gap-2.5">
                    <AlertCircle className="h-4 w-4 shrink-0 text-accent-gold" />
                    <span>{lookupResult.error}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setLookupResult(null)}
                    aria-label="Close lookup notice"
                    className="rounded-lg p-1 text-text-muted hover:text-text cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-primary/30 bg-surface-raised p-3.5 sm:p-4 shadow-xs">
                  <div className="flex min-w-0 items-center gap-3">
                    <PlayerAvatar profile={lookupResult.profile} size="md" />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-text">
                        {lookupResult.profile.displayName}
                      </p>
                      <p className="truncate text-xs text-text-muted">
                        @{lookupResult.profile.username}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {lookupResult.relationship === "self" && (
                      <span className="rounded-full border border-border bg-surface px-3 py-1 text-xs font-semibold text-text-muted">
                        Your Pavilion Handle
                      </span>
                    )}

                    {lookupResult.relationship === "friends" && (
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/30 bg-primary/10 px-3 py-1 text-xs font-bold text-primary">
                        <UserCheck className="h-3.5 w-3.5" />
                        <span>Mutual Friend</span>
                      </span>
                    )}

                    {lookupResult.relationship === "outgoing_pending" && (
                      <>
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-accent-gold/45 bg-accent-gold/12 px-3 py-1 text-xs font-bold text-accent-gold">
                          <Clock className="h-3.5 w-3.5" />
                          <span>Request Sent</span>
                        </span>
                        {lookupResult.friendshipId && (
                          <button
                            type="button"
                            disabled={Boolean(busyActions[lookupResult.friendshipId])}
                            onClick={() =>
                              void handleMutate(
                                "cancel",
                                lookupResult.friendshipId!,
                                `@${lookupResult.profile.username}`,
                              )
                            }
                            className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-surface px-3 py-1.5 text-xs font-semibold text-text-muted hover:text-text disabled:opacity-60 cursor-pointer"
                          >
                            {busyActions[lookupResult.friendshipId] === "cancel" && (
                              <Loader2 className="h-3 w-3 animate-spin" />
                            )}
                            <span>Cancel</span>
                          </button>
                        )}
                      </>
                    )}

                    {lookupResult.relationship === "incoming_pending" &&
                      lookupResult.friendshipId && (
                        <>
                          <button
                            type="button"
                            disabled={Boolean(busyActions[lookupResult.friendshipId])}
                            onClick={() =>
                              void handleMutate(
                                "accept",
                                lookupResult.friendshipId!,
                                `@${lookupResult.profile.username}`,
                              )
                            }
                            className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3.5 py-1.5 text-xs font-bold text-on-primary hover:opacity-95 disabled:opacity-60 cursor-pointer"
                          >
                            {busyActions[lookupResult.friendshipId] === "accept" ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Check className="h-3.5 w-3.5" />
                            )}
                            <span>Accept</span>
                          </button>
                          <button
                            type="button"
                            disabled={Boolean(busyActions[lookupResult.friendshipId])}
                            onClick={() =>
                              void handleMutate(
                                "reject",
                                lookupResult.friendshipId!,
                                `@${lookupResult.profile.username}`,
                              )
                            }
                            className="inline-flex items-center gap-1 rounded-xl border border-border bg-surface px-3 py-1.5 text-xs font-semibold text-text-muted hover:text-text disabled:opacity-60 cursor-pointer"
                          >
                            {busyActions[lookupResult.friendshipId] === "reject" ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <X className="h-3.5 w-3.5" />
                            )}
                            <span>Decline</span>
                          </button>
                        </>
                      )}

                    {lookupResult.relationship === "none" && (
                      <button
                        type="button"
                        disabled={Boolean(
                          busyActions[`send:${lookupResult.profile.username.toLowerCase()}`],
                        )}
                        onClick={() => void handleSendRequest(lookupResult.profile.username)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-1.5 text-xs font-bold text-on-primary hover:opacity-95 disabled:opacity-60 cursor-pointer"
                      >
                        {busyActions[`send:${lookupResult.profile.username.toLowerCase()}`] ===
                        "send" ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <UserPlus className="h-3.5 w-3.5" />
                        )}
                        <span>Add Friend</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => setLookupResult(null)}
                      aria-label="Close player lookup result"
                      className="rounded-lg p-1.5 text-text-muted hover:bg-surface hover:text-text cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </Panel>

        {/* BAND 2: Prominent Incoming Invitations Strip (shown only when incoming requests exist) */}
        {!loadingOverview && totalPendingIncoming > 0 && (
          <section
            id="incoming-requests"
            ref={incomingSectionRef}
            aria-label="Incoming friend requests"
            className="rounded-[20px] border border-accent-gold/50 bg-accent-gold/[0.08] p-4 sm:p-5 shadow-[var(--shadow-raised)]"
          >
            <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-xl border border-accent-gold/45 bg-accent-gold/15 text-accent-gold">
                  <Clock className="h-4 w-4" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="font-display text-xs sm:text-sm font-black uppercase tracking-wider text-text">
                      Incoming Circle Requests
                    </h2>
                    <span className="shrink-0 whitespace-nowrap rounded-full bg-accent-gold px-2.5 py-0.5 text-[11px] font-black text-[#0C2A1F]">
                      {totalPendingIncoming} Waiting
                    </span>
                  </div>
                  <p className="font-serif text-xs italic text-text-muted">
                    Accept to connect as mutual Pavilion friends
                  </p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {overview.incomingRequests.map((req) => {
                const activeAction = busyActions[req.friendshipId];
                const itemBusy = Boolean(activeAction);
                const requestTime = req.requestedAt || req.updatedAt || req.createdAt;
                return (
                  <div
                    key={req.friendshipId}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-surface-raised p-3.5 sm:p-4 shadow-xs"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <PlayerAvatar profile={req.user} size="md" />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-text">
                          {req.user.displayName}
                        </p>
                        <p className="truncate text-xs text-text-muted">
                          @{req.user.username}
                          {requestTime && (
                            <span
                              title={formatAbsoluteDate(requestTime)}
                              className="ml-1.5 font-serif italic opacity-85"
                            >
                              · {formatRelativeOrDate(requestTime)}
                            </span>
                          )}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={itemBusy}
                        onClick={() =>
                          void handleMutate("accept", req.friendshipId, `@${req.user.username}`)
                        }
                        className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 text-xs font-bold text-on-primary shadow-xs transition-opacity hover:opacity-95 disabled:opacity-60 cursor-pointer"
                      >
                        {activeAction === "accept" ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Check className="h-3.5 w-3.5" />
                        )}
                        <span>Accept</span>
                      </button>
                      <button
                        type="button"
                        disabled={itemBusy}
                        onClick={() =>
                          void handleMutate("reject", req.friendshipId, `@${req.user.username}`)
                        }
                        className="inline-flex items-center gap-1 rounded-xl border border-border bg-surface px-3 py-2 text-xs font-semibold text-text-muted transition-colors hover:text-text disabled:opacity-60 cursor-pointer"
                      >
                        {activeAction === "reject" ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <X className="h-3.5 w-3.5" />
                        )}
                        <span>Decline</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* BAND 3: Primary Full-Width Roster & Compact Sent Tab */}
        <Panel
          variant="base"
          watermark="crest"
          watermarkOpacity={0.04}
          padding="none"
          className="flex-1"
        >
          <div className="flex flex-col gap-3 border-b border-border/60 bg-surface/40 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-5">
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-border bg-surface-raised text-primary">
                <Users className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <h2 className="font-display text-xs sm:text-sm font-black uppercase tracking-wider text-text">
                  Your Pavilion Circle
                </h2>
                <p className="font-sans text-xs text-text-muted">Accepted mutual connections</p>
              </div>
            </div>

            <div
              role="tablist"
              aria-label="Pavilion Circle views"
              className="inline-flex w-fit max-w-full flex-wrap items-center gap-0.5 rounded-xl border border-border bg-surface-raised p-1"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "friends"}
                onClick={() => setActiveTab("friends")}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                  activeTab === "friends"
                    ? "bg-primary text-on-primary shadow-xs"
                    : "text-text-muted hover:text-text"
                }`}
              >
                <span>Friends</span>
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] ${
                    activeTab === "friends"
                      ? "bg-on-primary/20 text-on-primary"
                      : "bg-surface text-text-muted"
                  }`}
                >
                  {overview.friends.length}
                </span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "sent"}
                onClick={() => setActiveTab("sent")}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                  activeTab === "sent"
                    ? "bg-primary text-on-primary shadow-xs"
                    : "text-text-muted hover:text-text"
                }`}
              >
                <span>Sent</span>
                {totalSent > 0 && (
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] ${
                      activeTab === "sent"
                        ? "bg-on-primary/20 text-on-primary"
                        : "bg-accent-gold/20 text-accent-gold"
                    }`}
                  >
                    {totalSent}
                  </span>
                )}
              </button>
            </div>
          </div>

          <div className="flex-1 p-4 sm:p-5">
            {loadingOverview ? (
              <RosterSkeletonGrid />
            ) : overviewError ? (
              <div className="flex flex-col items-start justify-between gap-3 rounded-2xl border border-accent-live/40 bg-accent-live/10 p-4 sm:flex-row sm:items-center">
                <div className="flex items-center gap-2.5 text-sm text-text">
                  <AlertCircle className="h-4 w-4 shrink-0 text-accent-live" />
                  <span>{overviewError}</span>
                </div>
                <button
                  type="button"
                  onClick={() => void loadOverview()}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-surface-raised px-3.5 py-1.5 text-xs font-bold text-text hover:border-primary/40 cursor-pointer"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>Retry</span>
                </button>
              </div>
            ) : activeTab === "friends" ? (
              overview.friends.length === 0 ? (
                <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border/85 bg-surface-raised/65 px-6 py-12 text-center">
                  <div className="flex h-16 w-16 items-center justify-center rounded-full border border-accent-gold/40 bg-surface shadow-xs">
                    <img src={scene.logo} alt="" className="h-9 w-9 object-contain opacity-90" />
                  </div>
                  <h3 className="font-display mt-4 text-base font-black uppercase tracking-wider text-text">
                    Your Pavilion Circle Awaits
                  </h3>
                  <p className="mt-1.5 max-w-md text-xs sm:text-sm leading-relaxed text-text-muted">
                    Add trusted Draft XI teammates and rivals by exact @username. Mutual friends
                    will power upcoming match claim invitations and friends-only leaderboards.
                  </p>
                  <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
                    <button
                      type="button"
                      onClick={focusFinder}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-bold uppercase tracking-wider text-on-primary shadow-xs hover:opacity-95 cursor-pointer"
                    >
                      <Search className="h-3.5 w-3.5" />
                      <span>Find a Friend</span>
                    </button>
                    {profile?.username && (
                      <button
                        type="button"
                        onClick={() => void handleCopyOwnHandle()}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-surface px-4 py-2 text-xs font-semibold text-text hover:border-primary/40 cursor-pointer"
                      >
                        {copiedHandle ? (
                          <Check className="h-3.5 w-3.5 text-primary" />
                        ) : (
                          <Copy className="h-3.5 w-3.5 text-text-muted" />
                        )}
                        <span>{copiedHandle ? "Handle Copied" : `Copy @${profile.username}`}</span>
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  {overview.friends.length >= 6 && (
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="relative w-full sm:max-w-xs">
                        <Filter className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-text-muted" />
                        <input
                          type="text"
                          value={rosterFilter}
                          onChange={(e) => setRosterFilter(e.target.value)}
                          placeholder="Filter circle by name or @handle"
                          aria-label="Filter your friends"
                          className="w-full rounded-xl border border-border bg-surface-raised py-2 pr-8 pl-9 text-xs text-text placeholder:text-text-muted/70 focus:border-primary focus:outline-none"
                        />
                        {rosterFilter && (
                          <button
                            type="button"
                            onClick={() => setRosterFilter("")}
                            aria-label="Clear filter"
                            className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-0.5 text-text-muted hover:text-text cursor-pointer"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                      <p className="text-xs text-text-muted">
                        Showing{" "}
                        <span className="font-bold text-text">{filteredFriends.length}</span> of{" "}
                        <span className="font-bold text-text">{overview.friends.length}</span>
                      </p>
                    </div>
                  )}

                  {filteredFriends.length === 0 ? (
                    <div className="flex flex-col items-center justify-center rounded-2xl border border-border bg-surface-raised/70 px-4 py-8 text-center">
                      <p className="text-sm font-semibold text-text">
                        No friends match &ldquo;{rosterFilter.trim()}&rdquo;
                      </p>
                      <button
                        type="button"
                        onClick={() => setRosterFilter("")}
                        className="mt-2.5 rounded-xl border border-border bg-surface px-3 py-1.5 text-xs font-semibold text-text-muted hover:text-text cursor-pointer"
                      >
                        Clear Filter
                      </button>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 xl:grid-cols-3">
                      {filteredFriends.map((friend) => {
                        const activeAction = busyActions[friend.friendshipId];
                        const itemBusy = Boolean(activeAction);
                        const isConfirming = confirmRemoveId === friend.friendshipId;
                        const acceptedLabel = formatAbsoluteDate(friend.acceptedAt);

                        return (
                          <article
                            key={friend.friendshipId}
                            className="flex flex-col justify-between gap-3.5 rounded-2xl border border-border bg-surface-raised p-4 shadow-[var(--shadow-flat)] transition-all duration-150 hover:border-primary/40 hover:shadow-[var(--shadow-raised)]"
                          >
                            <div className="flex items-center gap-3.5">
                              <PlayerAvatar profile={friend.user} size="lg" />
                              <div className="min-w-0 flex-1">
                                <h3 className="font-display truncate text-sm font-bold tracking-wide text-text">
                                  {friend.user.displayName}
                                </h3>
                                <p className="truncate text-xs font-medium text-text-muted">
                                  @{friend.user.username}
                                </p>
                                {acceptedLabel && (
                                  <p className="font-serif mt-0.5 truncate text-[11px] italic text-text-muted/90">
                                    Friends since {acceptedLabel}
                                  </p>
                                )}
                              </div>
                            </div>

                            <div className="flex min-h-[34px] items-center justify-between gap-2 border-t border-border/60 pt-3">
                              <span className="inline-flex items-center gap-1 rounded-full border border-primary/25 bg-primary/10 px-2.5 py-0.5 text-[11px] font-semibold text-primary">
                                <UserCheck className="h-3 w-3" />
                                <span>Mutual Friend</span>
                              </span>

                              {isConfirming ? (
                                <div className="flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    disabled={itemBusy}
                                    onClick={() =>
                                      void handleMutate(
                                        "remove",
                                        friend.friendshipId,
                                        `@${friend.user.username}`,
                                      )
                                    }
                                    className="inline-flex items-center gap-1 rounded-lg border border-accent-live/55 bg-accent-live/15 px-2.5 py-1 text-[11px] font-bold text-accent-live hover:bg-accent-live/25 disabled:opacity-60 cursor-pointer"
                                  >
                                    {activeAction === "remove" && (
                                      <Loader2 className="h-3 w-3 animate-spin" />
                                    )}
                                    <span>Confirm</span>
                                  </button>
                                  <button
                                    type="button"
                                    disabled={itemBusy}
                                    onClick={() => setConfirmRemoveId(null)}
                                    className="rounded-lg border border-border bg-surface px-2.5 py-1 text-[11px] font-semibold text-text-muted hover:text-text cursor-pointer"
                                  >
                                    Keep
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  disabled={itemBusy}
                                  onClick={() => setConfirmRemoveId(friend.friendshipId)}
                                  className="inline-flex items-center gap-1 rounded-lg border border-transparent px-2.5 py-1 text-xs font-semibold text-text-muted transition-colors hover:border-accent-live/35 hover:bg-accent-live/10 hover:text-accent-live disabled:opacity-60 cursor-pointer"
                                >
                                  <UserMinus className="h-3.5 w-3.5" />
                                  <span>Remove</span>
                                </button>
                              )}
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  )}
                </div>
              )
            ) : overview.outgoingRequests.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border/85 bg-surface-raised/65 px-6 py-10 text-center">
                <Send className="h-6 w-6 text-text-muted/70" />
                <p className="mt-3 text-sm font-bold text-text">No pending sent requests</p>
                <p className="mt-1 max-w-sm text-xs text-text-muted">
                  Use the exact @username finder above whenever you want to invite another Pavilion
                  player.
                </p>
                <button
                  type="button"
                  onClick={focusFinder}
                  className="mt-4 inline-flex items-center gap-1.5 rounded-xl border border-border bg-surface px-3.5 py-1.5 text-xs font-semibold text-text hover:border-primary/40 cursor-pointer"
                >
                  <Search className="h-3.5 w-3.5" />
                  <span>Find Player</span>
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {overview.outgoingRequests.map((req) => {
                  const activeAction = busyActions[req.friendshipId];
                  const itemBusy = Boolean(activeAction);
                  const requestTime = req.requestedAt || req.updatedAt || req.createdAt;
                  return (
                    <div
                      key={req.friendshipId}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-surface-raised p-4 shadow-[var(--shadow-flat)]"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <PlayerAvatar profile={req.user} size="md" />
                        <div className="min-w-0">
                          <p className="font-display truncate text-sm font-bold text-text">
                            {req.user.displayName}
                          </p>
                          <p className="truncate text-xs text-text-muted">@{req.user.username}</p>
                          {requestTime && (
                            <p
                              title={formatAbsoluteDate(requestTime)}
                              className="font-serif mt-0.5 text-[11px] italic text-text-muted/90"
                            >
                              Sent {formatRelativeOrDate(requestTime)}
                            </p>
                          )}
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={itemBusy}
                        onClick={() =>
                          void handleMutate("cancel", req.friendshipId, `@${req.user.username}`)
                        }
                        className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-surface px-3 py-1.5 text-xs font-semibold text-text-muted transition-colors hover:border-accent-live/40 hover:text-accent-live disabled:opacity-60 cursor-pointer"
                      >
                        {activeAction === "cancel" ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <X className="h-3.5 w-3.5" />
                        )}
                        <span>Cancel Request</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </Panel>
      </main>
    </div>
  );
}
