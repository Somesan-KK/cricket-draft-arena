import React from "react";
import { PitchPattern } from "./pitch-pattern";
import { CrestWatermark } from "./crest-watermark";

export type PanelVariant = "base" | "raised" | "block";

interface PanelProps {
  children: React.ReactNode;
  variant?: PanelVariant;
  className?: string;
  headerTitle?: React.ReactNode;
  headerSubtitle?: string;
  headerIcon?: React.ReactNode;
  headerAction?: React.ReactNode;
  headerBadge?: string;
  watermark?: "pitch" | "crest" | "none";
  watermarkOpacity?: number;
  padding?: "none" | "sm" | "md" | "lg";
  style?: React.CSSProperties;
}

export function Panel({
  children,
  variant = "base",
  className = "",
  headerTitle,
  headerSubtitle,
  headerIcon,
  headerAction,
  headerBadge,
  watermark = "none",
  watermarkOpacity,
  padding = "md",
  style,
}: PanelProps) {
  const variantStyles = {
    base: "bg-surface border-border text-text shadow-[var(--shadow-flat)]",
    raised:
      "bg-surface-raised border-border text-text shadow-[var(--shadow-raised)] [box-shadow:var(--shadow-raised),var(--inner-highlight)]",
    block:
      "panel-block bg-gradient-to-br from-block-1 to-block-2 border-block-2 text-on-block shadow-[var(--shadow-overlay)] [box-shadow:var(--shadow-overlay),inset_0_1px_0_0_rgba(255,255,255,0.15)]",
  };

  const paddingStyles = {
    none: "p-0",
    sm: "p-3 sm:p-4",
    md: "p-4 sm:p-5",
    lg: "p-6 sm:p-7",
  };

  const isBlock = variant === "block";

  return (
    <div
      style={style}
      className={`relative flex flex-col overflow-hidden rounded-[20px] border transition-all duration-200 ${variantStyles[variant]} ${className}`}
    >
      {/* Decorative Watermarks */}
      {watermark === "pitch" && (
        <PitchPattern
          opacity={watermarkOpacity ?? (isBlock ? 0.04 : 0.05)}
          className={isBlock ? "text-on-block" : "text-border"}
        />
      )}
      {watermark === "crest" && (
        <CrestWatermark
          opacity={watermarkOpacity ?? (isBlock ? 0.06 : 0.05)}
          className="-bottom-10 -right-10 pointer-events-none"
        />
      )}

      {/* Header Strip if provided */}
      {(headerTitle || headerAction || headerBadge) && (
        <div
          className={`relative z-10 flex shrink-0 items-center justify-between border-b px-4 py-3 sm:px-5 ${
            isBlock ? "border-on-block/15 bg-black/10" : "border-border/60 bg-surface/40"
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            {headerIcon && (
              <div
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border ${
                  isBlock
                    ? "border-on-block/20 bg-white/10 text-on-block"
                    : "border-border bg-surface-raised text-primary"
                }`}
              >
                {headerIcon}
              </div>
            )}
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                {headerTitle && (
                  <h3
                    className={`font-display text-xs font-bold uppercase tracking-wider truncate ${
                      isBlock ? "text-on-block" : "text-text"
                    }`}
                  >
                    {headerTitle}
                  </h3>
                )}
                {headerBadge && (
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs font-bold uppercase tracking-wider ${
                      isBlock
                        ? "bg-accent-gold text-ink"
                        : "bg-surface-raised border border-border text-text-muted"
                    }`}
                  >
                    {headerBadge}
                  </span>
                )}
              </div>
              {headerSubtitle && (
                <p
                  className={`text-xs font-sans truncate ${
                    isBlock ? "text-on-block/75" : "text-text-muted"
                  }`}
                >
                  {headerSubtitle}
                </p>
              )}
            </div>
          </div>

          {headerAction && <div className="shrink-0 ml-3">{headerAction}</div>}
        </div>
      )}

      {/* Panel Body Content */}
      <div className={`relative z-10 flex-1 flex flex-col min-h-0 ${paddingStyles[padding]}`}>
        {children}
      </div>
    </div>
  );
}
