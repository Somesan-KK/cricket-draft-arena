import React from "react";
import { Link } from "@tanstack/react-router";
import { ChevronLeft } from "lucide-react";
import { scene } from "@/lib/scene-assets";
import { ThemeToggle } from "@/components/theme-toggle";
import { AccountMenu } from "@/components/auth/account-menu";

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
}: PageHeaderProps) {
  return (
    <header className="sticky top-0 z-50 flex h-16 w-full shrink-0 items-center justify-between border-b border-border bg-bg/85 backdrop-blur-md transition-colors duration-200">
      <div className="fluid-page-container flex h-full items-center justify-between">
        
        {/* Left: Back Action or Brand Link */}
        <div className="flex w-1/4 sm:w-1/3 items-center">
          {onBackClick ? (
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

        {/* Center: Crest + Page Title + Fraunces Italic Subtitle */}
        <div className="flex flex-1 items-center justify-center text-center px-2">
          {centerContent ? (
            centerContent
          ) : (
            <div className="flex flex-col items-center justify-center">
              {badge && (
                <span className="text-xs font-bold uppercase tracking-[0.22em] text-accent-gold mb-0.5 leading-none">
                  {badge}
                </span>
              )}
              <div className="flex items-center justify-center gap-2">
                <img
                  src={scene.logo}
                  alt=""
                  className="h-4 w-4 object-contain opacity-80 shrink-0 hidden sm:inline"
                />
                <h1 className="font-display text-sm sm:text-base font-black uppercase tracking-wider text-text truncate">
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
        <div className="flex w-1/4 sm:w-1/3 items-center justify-end gap-2.5 sm:gap-3.5">
          {rightContent}
          {!hideAccountMenu && <AccountMenu variant="header" />}
          <ThemeToggle />
        </div>

      </div>
    </header>
  );
}
