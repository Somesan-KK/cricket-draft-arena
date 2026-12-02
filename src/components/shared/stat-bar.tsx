import React from "react";

interface StatBarProps {
  label: string;
  value: number;
  max?: number;
  color?: string;
  className?: string;
  showValue?: boolean;
}

export function StatBar({
  label,
  value,
  max = 100,
  color = "bg-primary",
  className = "",
  showValue = true,
}: StatBarProps) {
  const percentage = Math.max(0, Math.min(100, (value / max) * 100));

  return (
    <div className={`flex flex-col gap-1 w-full ${className}`}>
      <div className="flex items-center justify-between text-xs">
        <span className="text-xs font-bold uppercase tracking-widest text-text-muted">
          {label}
        </span>
        {showValue && (
          <span className="font-sans text-xs font-bold tabular-nums text-text">
            {value}
          </span>
        )}
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-border/40">
        <div
          className={`h-full rounded-full transition-all duration-300 ${color}`}
          style={{ width: `${percentage}%` }}
        />
      </div>
    </div>
  );
}
