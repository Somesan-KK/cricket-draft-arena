import React from "react";

interface TimerRingProps {
  secondsLeft?: number;
  totalSeconds?: number;
  size?: number;
  className?: string;
  isPulsing?: boolean;
}

export function TimerRing({
  secondsLeft,
  totalSeconds = 30,
  size = 36,
  className = "",
  isPulsing = true,
}: TimerRingProps) {
  const strokeWidth = 3;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;

  const hasSeconds = typeof secondsLeft === "number";
  const fraction = hasSeconds ? Math.max(0, Math.min(1, secondsLeft / totalSeconds)) : 1;
  const offset = circumference - fraction * circumference;

  return (
    <div
      className={`relative inline-flex items-center justify-center select-none ${className}`}
      style={{ width: size, height: size }}
      aria-label={hasSeconds ? `${secondsLeft} seconds remaining` : "On the clock"}
    >
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke="var(--border)"
          strokeWidth={strokeWidth}
          fill="none"
          opacity="0.3"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke="var(--accent-live)"
          strokeWidth={strokeWidth}
          strokeDasharray={circumference}
          strokeDashoffset={hasSeconds ? offset : 0}
          strokeLinecap="round"
          fill="none"
          className="transition-all duration-300 ease-out"
        />
      </svg>

      {/* Center dot / pulse indicator */}
      <div className="absolute inset-0 flex items-center justify-center">
        {hasSeconds ? (
          <span className="font-sans text-xs font-bold text-accent-live tabular-nums">
            {secondsLeft}
          </span>
        ) : (
          <span className="relative flex h-2.5 w-2.5">
            {isPulsing && (
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-accent-live opacity-75" />
            )}
            <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-accent-live" />
          </span>
        )}
      </div>
    </div>
  );
}
