export type NavDestinationId = "home" | "friends" | "leaderboards" | "match-history" | "profile";

export interface GlobalNavItem {
  id: NavDestinationId;
  label: string;
  shortLabel: string;
  to: "/hub" | "/friends" | "/match-history" | "/profile";
  search?: { tab: "leaderboards" };
}

export const GLOBAL_NAV_ITEMS: readonly GlobalNavItem[] = [
  {
    id: "home",
    label: "Home",
    shortLabel: "Home",
    to: "/hub",
  },
  {
    id: "friends",
    label: "Friends",
    shortLabel: "Friends",
    to: "/friends",
  },
  {
    id: "leaderboards",
    label: "Leaderboards",
    shortLabel: "Ranks",
    to: "/friends",
    search: { tab: "leaderboards" },
  },
  {
    id: "match-history",
    label: "Match History",
    shortLabel: "History",
    to: "/match-history",
  },
  {
    id: "profile",
    label: "Profile",
    shortLabel: "Profile",
    to: "/profile",
  },
] as const;

function normalizePathname(pathname: string): string {
  if (!pathname || pathname === "/") return "/";
  return pathname.endsWith("/") ? pathname.slice(0, -1) : pathname;
}

/**
 * Resolves the active primary navigation destination from pathname + query string.
 * Ensures `/friends?tab=leaderboards` activates only Leaderboards, not Friends,
 * and nested `/match-history/...` routes keep Match History active.
 */
export function getActiveNavDestination(
  pathname: string,
  search?: string | Record<string, unknown>,
): NavDestinationId | null {
  const path = normalizePathname(pathname);

  if (path === "/hub") {
    return "home";
  }

  if (path === "/friends" || path.startsWith("/friends/")) {
    let tab: string | null = null;
    if (typeof search === "string") {
      const cleaned = search.startsWith("?") ? search.slice(1) : search;
      tab = new URLSearchParams(cleaned).get("tab");
    } else if (search && typeof search === "object") {
      const rawTab = search["tab"];
      tab = typeof rawTab === "string" ? rawTab : null;
    }

    return tab === "leaderboards" ? "leaderboards" : "friends";
  }

  if (path === "/match-history" || path.startsWith("/match-history/")) {
    return "match-history";
  }

  if (path === "/profile" || path.startsWith("/profile/")) {
    return "profile";
  }

  return null;
}

const MOBILE_NAV_PATH_PREFIXES = [
  "/hub",
  "/friends",
  "/match-history",
  "/profile",
  "/notifications",
] as const;

/**
 * Determines whether the fixed mobile bottom navigation bar should render.
 * Hidden for guests, landing/auth pages, and active Draft XI gameplay screens.
 */
export function shouldShowMobileBottomNav(pathname: string, isAuthenticated: boolean): boolean {
  if (!isAuthenticated) return false;
  const path = normalizePathname(pathname);
  return MOBILE_NAV_PATH_PREFIXES.some(
    (prefix) => path === prefix || path.startsWith(`${prefix}/`),
  );
}
