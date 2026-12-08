import { Link, useRouterState } from "@tanstack/react-router";
import { History, House, Trophy, UserRound, Users } from "lucide-react";
import { useAuth } from "@/components/auth/auth-provider";
import {
  getActiveNavDestination,
  GLOBAL_NAV_ITEMS,
  shouldShowMobileBottomNav,
  type NavDestinationId,
} from "@/lib/navigation";
import { cn } from "@/lib/utils";

function MobileNavIcon({ id, active }: { id: NavDestinationId; active: boolean }) {
  const iconClass = cn(
    "h-4 w-4 shrink-0 transition-transform",
    active ? "text-primary scale-105" : "text-current",
  );
  switch (id) {
    case "home":
      return <House className={iconClass} aria-hidden="true" />;
    case "friends":
      return <Users className={iconClass} aria-hidden="true" />;
    case "leaderboards":
      return <Trophy className={iconClass} aria-hidden="true" />;
    case "match-history":
      return <History className={iconClass} aria-hidden="true" />;
    case "profile":
      return <UserRound className={iconClass} aria-hidden="true" />;
  }
}

export function MobileBottomNav() {
  const { user } = useAuth();
  const location = useRouterState({ select: (s) => s.location });

  if (!shouldShowMobileBottomNav(location.pathname, Boolean(user))) {
    return null;
  }

  const activeId = getActiveNavDestination(location.pathname, location.searchStr);

  return (
    <nav
      aria-label="Mobile navigation"
      data-testid="mobile-bottom-nav"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-bg/95 backdrop-blur-md pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      <div className="mx-auto grid max-w-lg grid-cols-5">
        {GLOBAL_NAV_ITEMS.map((item) => {
          const active = activeId === item.id;
          return (
            <Link
              key={item.id}
              to={item.to}
              {...(item.search ? { search: item.search } : {})}
              aria-current={active ? "page" : undefined}
              className={cn(
                "relative flex min-h-[56px] flex-col items-center justify-center gap-1 px-1 py-1.5 text-[10px] font-bold tracking-tight transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary/50",
                active ? "text-primary" : "text-text-muted hover:text-text",
              )}
            >
              {active && (
                <span
                  aria-hidden="true"
                  className="absolute top-0 h-0.5 w-8 rounded-full bg-accent-gold"
                />
              )}
              <MobileNavIcon id={item.id} active={active} />
              <span className="max-w-full truncate">{item.shortLabel}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
