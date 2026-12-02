import React from "react";

interface FitBarProps {
  score: number; // 0 to 100
  size?: "sm" | "md" | "lg";
  showLabel?: boolean;
  className?: string;
}

export function FitBar({
  score,
  size = "md",
  showLabel = true,
  className = "",
}: FitBarProps) {
  const clamped = Math.max(0, Math.min(100, Math.round(score)));

  // Design token compliant fit tiers:
  // Gold/brass for elite achievement (>=85), Primary/Moss for strong (>=70), ink-muted for moderate, leather/ember for low
  let barColor = "bg-primary";
  let label = "Moderate";
  let badgeClass = "bg-surface text-text-muted border-border";

  if (clamped >= 85) {
    barColor = "bg-accent-gold";
    label = "Ideal Fit";
    badgeClass = "bg-accent-gold/15 text-accent-gold border-accent-gold/40";
  } else if (clamped >= 70) {
    barColor = "bg-primary";
    label = "Good Fit";
    badgeClass = "bg-primary/10 text-primary border-primary/30";
  } else if (clamped < 50) {
    barColor = "bg-accent-live";
    label = "Low Fit";
    badgeClass = "bg-accent-live/15 text-accent-live border-accent-live/40";
  }

  const heightClass = size === "sm" ? "h-1.5" : size === "lg" ? "h-2.5" : "h-2";

  return (
    <div className={`flex flex-col gap-1 w-full ${className}`}>
      {showLabel && (
        <div className="flex items-center justify-between text-xs">
          <span className="text-xs font-bold uppercase tracking-wider text-text-muted">
            Suitability
          </span>
          <div className="flex items-center gap-1.5">
            <span
              className={`rounded-full border px-1.5 py-0.5 text-xs font-bold uppercase tracking-wider ${badgeClass}`}
            >
              {label}
            </span>
            <span className="font-sans text-xs font-black tabular-nums text-text">
              {clamped}%
            </span>
          </div>
        </div>
      )}

      {/* Track & Filled Bar */}
      <div className={`w-full overflow-hidden rounded-full bg-border/50 ${heightClass}`}>
        <div
          className={`h-full rounded-full transition-all duration-300 ${barColor}`}
          style={{ width: `${clamped}%` }}
        />
      </div>
    </div>
  );
}
