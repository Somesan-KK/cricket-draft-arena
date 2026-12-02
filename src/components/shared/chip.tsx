import React from "react";
import { Check } from "lucide-react";

interface ChipProps {
  label: React.ReactNode;
  icon?: React.ReactNode;
  selected?: boolean;
  onClick?: () => void;
  className?: string;
  variant?: "default" | "gold" | "live" | "muted";
  size?: "sm" | "md";
  disabled?: boolean;
}

export function Chip({
  label,
  icon,
  selected = false,
  onClick,
  className = "",
  variant = "default",
  size = "md",
  disabled = false,
}: ChipProps) {
  const isButton = typeof onClick === "function";

  const sizeClasses =
    size === "sm" ? "px-2.5 py-1 text-xs" : "px-3.5 py-1.5 text-xs";

  let stateClasses = "border-border bg-surface text-text hover:border-border hover:bg-surface-raised";

  if (selected) {
    // Selected state = tinted fill + 2px border + check icon (per HARD RULE)
    stateClasses =
      "border-2 border-primary bg-primary/10 text-primary font-bold shadow-xs";
  } else if (variant === "gold") {
    stateClasses =
      "border-accent-gold/40 bg-accent-gold/10 text-accent-gold font-bold";
  } else if (variant === "live") {
    stateClasses =
      "border-accent-live/40 bg-accent-live/10 text-accent-live font-bold";
  } else if (variant === "muted") {
    stateClasses = "border-dashed border-border/70 bg-transparent text-text-muted";
  }

  const Component = isButton ? "button" : "span";

  return (
    <Component
      {...(isButton ? { type: "button", onClick, disabled } : {})}
      className={`inline-flex items-center gap-1.5 rounded-full border transition-all duration-150 select-none ${sizeClasses} ${stateClasses} ${
        isButton && !disabled
          ? "cursor-pointer active:scale-95"
          : disabled
          ? "opacity-50 cursor-not-allowed"
          : ""
      } ${className}`}
    >
      {selected ? (
        <Check className="h-3.5 w-3.5 shrink-0 stroke-[2.5]" />
      ) : (
        icon && <span className="shrink-0">{icon}</span>
      )}
      <span className="truncate">{label}</span>
    </Component>
  );
}
