import React from "react";
import { Link } from "@tanstack/react-router";
import { ChevronLeft } from "lucide-react";
import { scene } from "@/lib/scene-assets";
import { ThemeToggle } from "@/components/theme-toggle";
import { AccountMenu } from "@/components/auth/account-menu";
import { useAuth } from "@/components/auth/auth-provider";
import { DesktopGlobalNav } from "@/components/navigation/global-nav";

export interface PageHeaderProps {
  backTo?: string;
  backLabel?: string;
  onBackClick?: () => void;
  title: string;
  subtitle?: string;
  badge?: string;
  centerContent?: React.ReactNode;
  rightContent?: React.ReactNode;
  hideAccountMenu?: boolean;
  hideGlobalNav?: boolean;
}

export function PageHeader({
  backTo,
  backLabel = "Back",
  onBackClick,
  title,
  subtitle,
  badge,
  centerContent,
  rightContent,
  hideAccountMenu = false,
  hideGlobalNav = false,
}: PageHeaderProps) {
  const { user } = useAuth();
  const showGlobalNav = Boolean(user) && !hideGlobalNav && !centerContent;

  return (
    <header className="sticky top-0 z-50 flex h-16 w-full shrink-0 items-center justify-between border-b border-border bg-bg/85 backdrop-blur-md transition-colors duration-200">
      <div className="fluid-page-container flex h-full items-center justify-between gap-2">
        {/* Left: Brand Link (global nav) or Back Action */}
        <div
          className={
            showGlobalNav
              ? "flex shrink-0 items-center gap-2"
              : "flex shrink-0 sm:w-1/3 items-center"
          }
        >
          {showGlobalNav ? (
            <>
              <Link
                to="/hub"
                aria-label="The Willow Pavilion Home"
                className="group flex items-center gap-2 rounded-full py-1 pr-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
              >
                <img
                  src={scene.logo}
                  alt=""
                  className="h-7 w-7 object-contain opacity-95 transition-transform group-hover:scale-105"
                />
                <span className="hidden lg:inline font-display text-xs font-black uppercase tracking-[0.18em] text-primary">
                  Willow Pavilion
                </span>
              </Link>
              {onBackClick ? (
                <button
                  type="button"
                  onClick={onBackClick}
                  className="md:hidden inline-flex items-center gap-1 rounded-full border border-border bg-surface px-2.5 py-1 text-[11px] font-semibold text-text-muted shadow-xs transition-all hover:border-primary/40 hover:text-primary cursor-pointer"
                  aria-label={backLabel}
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                </button>
              ) : (
                backTo &&
                backTo !== "/hub" &&
                backTo !== "/" && (
                  <Link
                    to={backTo}
                    className="md:hidden inline-flex items-center gap-1 rounded-full border border-border bg-surface px-2.5 py-1 text-[11px] font-semibold text-text-muted shadow-xs transition-all hover:border-primary/40 hover:text-primary"
                    aria-label={backLabel}
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                  </Link>
                )
              )}
            </>
          ) : onBackClick ? (
            <button
              type="button"
              onClick={onBackClick}
              className="group inline-flex items-center gap-1.5 sm:gap-2 rounded-full border border-border bg-surface px-3 py-1.5 text-xs font-semibold text-text-muted shadow-xs transition-all hover:border-primary/40 hover:bg-surface-raised hover:text-primary active:scale-95 cursor-pointer"
              aria-label={backLabel}
            >
              <ChevronLeft className="h-4 w-4 transition-transform group-hover:-translate-x-0.5" />
              <span className="hidden sm:inline">{backLabel}</span>
            </button>
          ) : backTo ? (
            <Link
              to={backTo}
              className="group inline-flex items-center gap-1.5 sm:gap-2 rounded-full border border-border bg-surface px-3 py-1.5 text-xs font-semibold text-text-muted shadow-xs transition-all hover:border-primary/40 hover:bg-surface-raised hover:text-primary active:scale-95 cursor-pointer"
              aria-label={backLabel}
            >
              <ChevronLeft className="h-4 w-4 transition-transform group-hover:-translate-x-0.5" />
              <span className="hidden sm:inline">{backLabel}</span>
            </Link>
          ) : (
            <Link to="/" className="flex items-center gap-2 group">
              <img
                src={scene.logo}
                alt=""
                className="h-7 w-7 object-contain opacity-90 transition-transform group-hover:scale-105"
              />
              <span className="hidden sm:inline font-display text-xs font-black uppercase tracking-[0.2em] text-primary">
                Willow Pavilion
              </span>
            </Link>
          )}
        </div>

        {/* Center: Global Desktop Nav (authenticated) or Page Title */}
        <div className="flex min-w-0 flex-1 items-center justify-center text-center px-1 sm:px-2">
          {centerContent ? (
            centerContent
          ) : showGlobalNav ? (
            <>
              <DesktopGlobalNav />
              <div className="flex min-w-0 max-w-full flex-col items-center justify-center md:hidden">
                {badge && (
                  <span className="max-w-full truncate text-[10px] font-bold uppercase tracking-[0.16em] text-accent-gold mb-0.5 leading-none">
                    {badge}
                  </span>
                )}
                <h1 className="font-display text-xs font-black uppercase tracking-wider text-text truncate">
                  {title}
                </h1>
              </div>
            </>
          ) : (
            <div className="flex min-w-0 max-w-full flex-col items-center justify-center">
              {badge && (
                <span className="max-w-full truncate text-[10px] sm:text-xs font-bold uppercase tracking-[0.16em] sm:tracking-[0.22em] text-accent-gold mb-0.5 leading-none">
                  {badge}
                </span>
              )}
              <div className="flex min-w-0 max-w-full items-center justify-center gap-2">
                <img
                  src={scene.logo}
                  alt=""
                  className="h-4 w-4 object-contain opacity-80 shrink-0 hidden sm:inline"
                />
                <h1 className="font-display text-xs sm:text-base font-black uppercase tracking-wider text-text truncate">
                  {title}
                </h1>
                {subtitle && (
                  <span className="hidden md:inline text-xs text-text-muted font-serif italic truncate">
                    — {subtitle}
                  </span>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Right: Custom Controls + Account Menu + Theme Toggle */}
        <div
          className={
            showGlobalNav
              ? "flex shrink-0 items-center justify-end gap-1.5 sm:gap-2.5"
              : "flex shrink-0 sm:w-1/3 items-center justify-end gap-1.5 sm:gap-3.5"
          }
        >
          {rightContent}
          {!hideAccountMenu && <AccountMenu variant="header" />}
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}
