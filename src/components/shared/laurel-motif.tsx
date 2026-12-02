import React from "react";

interface LaurelMotifProps {
  className?: string;
  size?: number;
  side?: "left" | "right" | "both";
  color?: string;
}

export function LaurelMotif({
  className = "",
  size = 36,
  side = "both",
  color = "var(--accent-gold)",
}: LaurelMotifProps) {
  const branchPath = (
    <g fill={color}>
      {/* Central curved stem */}
      <path
        d="M20 50 C21 38, 25 24, 38 10"
        fill="none"
        stroke={color}
        strokeWidth="2"
        strokeLinecap="round"
      />
      {/* Laurel leaves along stem */}
      <path d="M22 46 C20 42, 14 43, 13 46 C12 49, 18 50, 22 46 Z" />
      <path d="M22 43 C26 40, 31 43, 31 46 C31 49, 25 47, 22 43 Z" />
      <path d="M24 35 C20 31, 14 33, 14 36 C14 39, 20 39, 24 35 Z" />
      <path d="M25 32 C29 28, 35 30, 35 33 C35 36, 29 36, 25 32 Z" />
      <path d="M28 23 C23 20, 18 22, 18 25 C18 28, 24 27, 28 23 Z" />
      <path d="M30 20 C34 16, 40 18, 40 21 C40 24, 34 24, 30 20 Z" />
      <path d="M34 13 C31 9, 26 11, 26 14 C26 17, 31 16, 34 13 Z" />
      <path d="M37 10 C39 6, 44 8, 44 11 C44 14, 39 14, 37 10 Z" />
      <path d="M38 10 C38 5, 41 2, 43 4 C44 6, 41 9, 38 10 Z" />
    </g>
  );

  if (side === "left") {
    return (
      <svg
        viewBox="0 0 50 60"
        style={{ width: size, height: (size * 6) / 5 }}
        className={`inline-block select-none ${className}`}
        aria-hidden="true"
      >
        {branchPath}
      </svg>
    );
  }

  if (side === "right") {
    return (
      <svg
        viewBox="0 0 50 60"
        style={{ width: size, height: (size * 6) / 5, transform: "scaleX(-1)" }}
        className={`inline-block select-none ${className}`}
        aria-hidden="true"
      >
        {branchPath}
      </svg>
    );
  }

  return (
    <div className={`inline-flex items-center justify-center gap-2 ${className}`}>
      <svg
        viewBox="0 0 50 60"
        style={{ width: size, height: (size * 6) / 5 }}
        className="select-none"
        aria-hidden="true"
      >
        {branchPath}
      </svg>
      <svg
        viewBox="0 0 50 60"
        style={{ width: size, height: (size * 6) / 5, transform: "scaleX(-1)" }}
        className="select-none"
        aria-hidden="true"
      >
        {branchPath}
      </svg>
    </div>
  );
}

export function LaurelWreath({
  children,
  className = "",
  size = 42,
}: {
  children?: React.ReactNode;
  className?: string;
  size?: number;
}) {
  return (
    <div className={`relative inline-flex items-center justify-center ${className}`}>
      <LaurelMotif side="left" size={size} />
      <div className="mx-1">{children}</div>
      <LaurelMotif side="right" size={size} />
    </div>
  );
}
