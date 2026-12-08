import { Link, useRouterState } from "@tanstack/react-router";
import { History, House, Trophy, UserRound, Users } from "lucide-react";
import { getActiveNavDestination, GLOBAL_NAV_ITEMS, type NavDestinationId } from "@/lib/navigation";
import { cn } from "@/lib/utils";

function NavIcon({ id, active }: { id: NavDestinationId; active: boolean }) {
  const iconClass = cn(
    "h-3.5 w-3.5 shrink-0 transition-colors",
    active ? "text-accent-gold" : "text-current opacity-80",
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

export function DesktopGlobalNav() {
  const location = useRouterState({ select: (s) => s.location });
  const activeId = getActiveNavDestination(location.pathname, location.searchStr);

  return (
    <nav
      aria-label="Primary navigation"
      className="hidden md:flex items-center gap-1 rounded-full border border-border/80 bg-surface/80 p-1 shadow-xs"
    >
      {GLOBAL_NAV_ITEMS.map((item) => {
        const active = activeId === item.id;
        return (
          <Link
            key={item.id}
            to={item.to}
            {...(item.search ? { search: item.search } : {})}
            aria-current={active ? "page" : undefined}
            className={cn(
              "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-bold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50",
              active
                ? "bg-primary text-on-primary shadow-xs ring-1 ring-accent-gold/40"
                : "text-text-muted hover:bg-surface-raised hover:text-text",
            )}
          >
            <NavIcon id={item.id} active={active} />
            <span>{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
