import React from "react";
import { scene } from "@/lib/scene-assets";

interface CrestWatermarkProps {
  className?: string;
  size?: number | string;
  opacity?: number;
}

export function CrestWatermark({
  className = "",
  size = 180,
  opacity = 0.08,
}: CrestWatermarkProps) {
  return (
    <div
      className={`pointer-events-none absolute select-none flex items-center justify-center ${className}`}
      style={{
        width: typeof size === "number" ? `${size}px` : size,
        height: typeof size === "number" ? `${size}px` : size,
        opacity,
      }}
      aria-hidden="true"
    >
      <img
        src={scene.logo}
        alt=""
        className="h-full w-full object-contain filter grayscale"
      />
    </div>
  );
}
