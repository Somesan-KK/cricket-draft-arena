import React from "react";

interface RatingRingProps {
  value: number; // 0 to 100
  size?: number;
  strokeWidth?: number;
  label?: string;
  color?: string;
  trackColor?: string;
  className?: string;
  showValue?: boolean;
}

export function RatingRing({
  value,
  size = 56,
  strokeWidth = 4.5,
  label,
  color = "var(--accent-gold)",
  trackColor = "var(--border)",
  className = "",
  showValue = true,
}: RatingRingProps) {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, value));
  const offset = circumference - (clamped / 100) * circumference;

  return (
    <div
      className={`relative inline-flex items-center justify-center select-none ${className}`}
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} className="-rotate-90">
        {/* Background Track */}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={trackColor}
          strokeWidth={strokeWidth}
          fill="none"
          opacity="0.4"
        />
        {/* Progress Arc */}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={color}
          strokeWidth={strokeWidth}
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
          fill="none"
          className="transition-all duration-500 ease-out"
        />
      </svg>

      {/* Value Centered Inside Ring */}
      {showValue && (
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="font-display font-black text-sm tabular-nums leading-none text-text">
            {Math.round(value)}
          </span>
          {label && (
            <span className="text-[7.5px] font-bold uppercase tracking-wider text-text-muted mt-0.5">
              {label}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
