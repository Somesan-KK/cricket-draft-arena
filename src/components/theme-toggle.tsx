import React, { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";
import { useTheme } from "./theme-provider";

export function ThemeToggle() {
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const isDark = theme === "dark";

  if (!mounted) {
    return (
      <div
        className="inline-flex h-8 w-16 items-center rounded-full border border-border bg-surface p-0.5 opacity-50"
        aria-hidden="true"
      >
        <span className="h-7 w-7 rounded-full bg-surface-raised shadow-xs" />
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={() => setTheme(isDark ? "light" : "dark")}
      aria-pressed={isDark}
      aria-label={`Current theme: ${isDark ? "Floodlit Night" : "Pavilion Day"}. Click to switch to ${isDark ? "Pavilion Day" : "Floodlit Night"}.`}
      title={`Switch to ${isDark ? "Pavilion Day (Light)" : "Floodlit Night (Dark)"}`}
      className="relative inline-flex h-8 w-16 cursor-pointer items-center justify-between rounded-full border border-border bg-surface p-0.5 shadow-xs transition-colors duration-200 hover:border-text-muted focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-gold focus-visible:ring-offset-2 focus-visible:ring-offset-bg"
    >
      {/* Background Icons with 3:1+ contrast */}
      <span className="flex h-7 w-7 items-center justify-center text-text" aria-hidden="true">
        <Sun className="h-3.5 w-3.5" />
      </span>
      <span className="flex h-7 w-7 items-center justify-center text-text" aria-hidden="true">
        <Moon className="h-3.5 w-3.5" />
      </span>

      {/* Sliding Active Pill with Solid High-Contrast Fill */}
      <span
        className={`absolute top-0.5 flex h-7 w-7 transform items-center justify-center rounded-full shadow-sm transition-transform duration-200 ${
          isDark
            ? "left-8.5 bg-accent-gold text-ink"
            : "left-0.5 bg-block-1 text-on-block"
        }`}
        aria-hidden="true"
      >
        {isDark ? (
          <Moon className="h-3.5 w-3.5 stroke-[2.5]" />
        ) : (
          <Sun className="h-3.5 w-3.5 stroke-[2.5]" />
        )}
      </span>
    </button>
  );
}
