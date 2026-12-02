import React from "react";

interface PitchPatternProps {
  className?: string;
  opacity?: number;
}

export function PitchPattern({ className = "", opacity = 0.05 }: PitchPatternProps) {
  return (
    <svg
      viewBox="0 0 600 300"
      className={`pointer-events-none absolute inset-0 h-full w-full select-none ${className}`}
      style={{ opacity }}
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
    >
      <pattern id="pitch-grid" width="60" height="60" patternUnits="userSpaceOnUse">
        <path d="M 60 0 L 0 0 0 60" fill="none" stroke="currentColor" strokeWidth="0.5" strokeDasharray="3 3" />
      </pattern>
      <rect width="100%" height="100%" fill="url(#pitch-grid)" opacity="0.3" />

      {/* 30-yard circle / outfield boundary arc */}
      <circle cx="300" cy="150" r="130" strokeWidth="1.2" strokeDasharray="4 4" />
      <circle cx="300" cy="150" r="145" strokeWidth="0.8" opacity="0.6" />

      {/* Cricket Pitch rectangle */}
      <rect x="220" y="80" width="160" height="140" rx="4" strokeWidth="1.5" />

      {/* Crease markings */}
      {/* Bowling crease (North) */}
      <line x1="240" y1="105" x2="360" y2="105" strokeWidth="1.2" />
      {/* Popping crease (North) */}
      <line x1="230" y1="118" x2="370" y2="118" strokeWidth="1.2" />
      {/* Return creases (North) */}
      <line x1="240" y1="95" x2="240" y2="118" strokeWidth="1" />
      <line x1="360" y1="95" x2="360" y2="118" strokeWidth="1" />
      {/* Stumps (North): 3 dots */}
      <circle cx="294" cy="105" r="1.5" fill="currentColor" />
      <circle cx="300" cy="105" r="1.5" fill="currentColor" />
      <circle cx="306" cy="105" r="1.5" fill="currentColor" />

      {/* Pitch center dot */}
      <circle cx="300" cy="150" r="2.5" fill="currentColor" />
      <line x1="260" y1="150" x2="340" y2="150" strokeWidth="0.8" strokeDasharray="2 2" />

      {/* Bowling crease (South) */}
      <line x1="240" y1="195" x2="360" y2="195" strokeWidth="1.2" />
      {/* Popping crease (South) */}
      <line x1="230" y1="182" x2="370" y2="182" strokeWidth="1.2" />
      {/* Return creases (South) */}
      <line x1="240" y1="182" x2="240" y2="205" strokeWidth="1" />
      <line x1="360" y1="182" x2="360" y2="205" strokeWidth="1" />
      {/* Stumps (South): 3 dots */}
      <circle cx="294" cy="195" r="1.5" fill="currentColor" />
      <circle cx="300" cy="195" r="1.5" fill="currentColor" />
      <circle cx="306" cy="195" r="1.5" fill="currentColor" />
    </svg>
  );
}
