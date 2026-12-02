import React from "react";

interface CricketBallTrailProps {
  className?: string;
  progress?: number; // 0 to 100
}

export function CricketBallTrail({ className = "", progress = 50 }: CricketBallTrailProps) {
  return (
    <div className={`relative flex items-center w-full my-3 ${className}`}>
      {/* Left trail line */}
      <div className="flex-1 h-[2px] bg-gradient-to-r from-transparent via-border to-accent-live/60" />

      {/* Cricket ball inline SVG with seam and trailing motion dashes */}
      <div className="relative mx-3 flex items-center justify-center shrink-0">
        {/* Speed trail dashes behind the ball */}
        <div className="flex items-center gap-0.5 mr-1.5 opacity-70">
          <span className="h-0.5 w-1.5 rounded-full bg-accent-live/40" />
          <span className="h-0.5 w-2.5 rounded-full bg-accent-live/60" />
          <span className="h-0.5 w-3.5 rounded-full bg-accent-live/80" />
        </div>

        {/* Cricket Ball Icon */}
        <svg
          viewBox="0 0 24 24"
          className="h-5 w-5 drop-shadow-sm select-none"
          fill="none"
          aria-hidden="true"
        >
          {/* Leather sphere */}
          <circle cx="12" cy="12" r="10" fill="var(--accent-live)" />
          {/* Curved cricket seam with white stitches */}
          <path
            d="M 5 6 C 10 10, 14 14, 19 18"
            stroke="var(--on-block)"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
          <path
            d="M 5 6 C 10 10, 14 14, 19 18"
            stroke="var(--ink)"
            strokeWidth="1.8"
            strokeDasharray="1.2 2"
            strokeLinecap="round"
          />
          {/* Subtle shine highlight */}
          <path
            d="M 8 4 A 8 8 0 0 1 18 10"
            stroke="rgba(255, 255, 255, 0.45)"
            strokeWidth="1.2"
            strokeLinecap="round"
          />
        </svg>

        {/* Forward trail */}
        <div className="flex items-center gap-0.5 ml-1.5 opacity-70">
          <span className="h-0.5 w-2 rounded-full bg-border" />
          <span className="h-0.5 w-1 rounded-full bg-border/50" />
        </div>
      </div>

      {/* Right track line */}
      <div className="flex-1 h-[2px] bg-gradient-to-r from-border/80 via-border/40 to-transparent" />
    </div>
  );
}

export function CricketBallMarker({ size = 16, className = "" }: { size?: number; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      style={{ width: size, height: size }}
      className={`inline-block shrink-0 select-none ${className}`}
      fill="none"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="10" fill="var(--accent-live)" />
      <path
        d="M 5 6 C 10 10, 14 14, 19 18"
        stroke="var(--on-block)"
        strokeWidth="1.5"
      />
      <path
        d="M 5 6 C 10 10, 14 14, 19 18"
        stroke="var(--ink)"
        strokeWidth="1.8"
        strokeDasharray="1.2 2"
      />
      <circle cx="8" cy="7" r="1.5" fill="rgba(255, 255, 255, 0.5)" />
    </svg>
  );
}
