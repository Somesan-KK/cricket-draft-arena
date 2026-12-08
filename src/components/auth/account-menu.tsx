import { useState, useRef, useEffect } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { Bell, LogIn, LogOut, User, ChevronDown } from "lucide-react";
import { useAuth } from "./auth-provider";
import { formatUnreadBadgeCount } from "@/lib/notifications/presentation";
import { notificationKeys, useUnreadNotificationCountQuery } from "@/lib/notifications/queries";
import { claimKeys } from "@/lib/claims/queries";
import { historyKeys } from "@/lib/history/queries";
import { leaderboardKeys } from "@/lib/leaderboards/queries";
import { profileKeys } from "@/lib/profile/queries";
import { vaultKeys } from "@/lib/vault/queries";
import { cn } from "@/lib/utils";

interface AccountMenuProps {
  variant?: "landing" | "header";
}

export function AccountMenu({ variant = "header" }: AccountMenuProps) {
  const { user, profile, signOut, isRefreshing } = useAuth();
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { data: unreadCount = 0 } = useUnreadNotificationCountQuery(user?.id ?? null);
  const badgeLabel = formatUnreadBadgeCount(unreadCount);

  useEffect(() => {
    if (!user) {
      queryClient.removeQueries({ queryKey: notificationKeys.all });
      queryClient.removeQueries({ queryKey: claimKeys.all });
      queryClient.removeQueries({ queryKey: historyKeys.all });
      queryClient.removeQueries({ queryKey: leaderboardKeys.all });
      queryClient.removeQueries({ queryKey: profileKeys.all });
      queryClient.removeQueries({ queryKey: vaultKeys.all });
    }
  }, [user, queryClient]);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);

  if (!user) {
    if (variant === "landing") {
      return (
        <Link
          to="/login"
          className="rounded-full border border-forest/25 bg-cream/80 px-5 py-2.5 text-xs font-bold uppercase tracking-[0.14em] text-forest-deep backdrop-blur-xs transition-all hover:border-forest hover:bg-cream"
        >
          Sign In
        </Link>
      );
    }

    return (
      <Link
        to="/login"
        className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-3 py-1.5 text-xs font-semibold text-text shadow-xs transition-all hover:border-primary/40 hover:bg-surface-raised hover:text-primary active:scale-95"
      >
        <LogIn className="h-3.5 w-3.5" />
        <span>Sign In</span>
      </Link>
    );
  }

  const label =
    profile?.display_name || profile?.username || user.email?.split("@")[0] || "Manager";
  const initial = label.charAt(0).toUpperCase();

  return (
    <div className="flex items-center gap-1.5 sm:gap-2">
      <Link
        to="/notifications"
        aria-label={unreadCount > 0 ? `Notifications (${unreadCount} unread)` : "Notifications"}
        className={cn(
          "relative inline-flex shrink-0 items-center justify-center rounded-full border transition-all active:scale-95",
          variant === "landing"
            ? "h-9 w-9 border-forest/25 bg-cream/90 text-forest-deep shadow-xs hover:bg-cream"
            : "h-8 w-8 border-border bg-surface text-text shadow-xs hover:border-primary/40 hover:bg-surface-raised hover:text-primary",
        )}
      >
        <Bell className="h-3.5 w-3.5" aria-hidden="true" />
        {badgeLabel !== null && (
          <span
            data-testid="notifications-unread-badge"
            className={cn(
              "absolute -top-1 -right-1 flex h-[17px] min-w-[17px] items-center justify-center rounded-full bg-accent-live px-1 text-[10px] font-extrabold leading-none text-[#F2ECDC] shadow-xs ring-2",
              variant === "landing" ? "ring-cream" : "ring-surface",
            )}
          >
            {badgeLabel}
          </span>
        )}
      </Link>

      <div className="relative" ref={menuRef}>
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          disabled={isRefreshing}
          aria-expanded={open}
          aria-haspopup="menu"
          className={cn(
            "inline-flex items-center gap-2 rounded-full border transition-all cursor-pointer active:scale-95",
            variant === "landing"
              ? "border-forest/25 bg-cream/90 px-3.5 py-2 text-xs font-bold text-forest-deep shadow-xs hover:bg-cream"
              : "border-border bg-surface px-2.5 py-1 text-xs font-semibold text-text shadow-xs hover:border-primary/40 hover:bg-surface-raised",
          )}
        >
          {profile?.avatar_url ? (
            <img
              src={profile.avatar_url}
              alt={label}
              className="h-5 w-5 rounded-full object-cover"
            />
          ) : (
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-primary text-[10px] font-bold text-on-primary">
              {initial}
            </span>
          )}
          <span className="hidden sm:inline max-w-[110px] truncate">{label}</span>
          <ChevronDown className="h-3.5 w-3.5 opacity-70" />
        </button>

        {open && (
          <div
            role="menu"
            className="absolute right-0 mt-2 w-52 rounded-xl border border-border bg-surface-raised p-1.5 shadow-xl z-50"
          >
            <div className="border-b border-border/60 px-3 py-2 mb-1">
              <p className="text-xs font-bold text-text truncate">{label}</p>
              {profile?.username && (
                <p className="text-[11px] text-text-muted truncate">@{profile.username}</p>
              )}
            </div>
            <Link
              to="/profile"
              role="menuitem"
              onClick={() => setOpen(false)}
              className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-text transition-colors hover:bg-surface"
            >
              <User className="h-3.5 w-3.5 text-primary" />
              <span>Profile Settings</span>
            </Link>
            <button
              type="button"
              role="menuitem"
              onClick={async () => {
                setOpen(false);
                queryClient.removeQueries({ queryKey: notificationKeys.all });
                queryClient.removeQueries({ queryKey: claimKeys.all });
                queryClient.removeQueries({ queryKey: historyKeys.all });
                queryClient.removeQueries({ queryKey: leaderboardKeys.all });
                queryClient.removeQueries({ queryKey: profileKeys.all });
                queryClient.removeQueries({ queryKey: vaultKeys.all });
                await signOut();
                await navigate({ to: "/" });
              }}
              className="mt-1 flex w-full items-center gap-2 rounded-lg border-t border-border/60 px-3 py-2 text-left text-xs font-semibold text-accent-live transition-colors hover:bg-surface cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
