import React from "react";
import { scene } from "@/lib/scene-assets";

interface ScenicBackdropProps {
  showFloodlights?: boolean;
}

export function ScenicBackdrop({ showFloodlights = true }: ScenicBackdropProps) {
  return (
    <div
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden select-none"
      aria-hidden="true"
    >
      {/* Subtle paper grain texture */}
      <div className="grain-overlay absolute inset-0 z-10 opacity-30" />

      {/* Atmospheric floodlight glows */}
      {showFloodlights && (
        <>
          {/* Top-Left floodlight */}
          <div
            className="absolute -top-32 -left-32 h-[550px] w-[550px] rounded-full blur-[100px] pointer-events-none opacity-60 dark:opacity-40"
            style={{
              background:
                "radial-gradient(circle, rgba(185, 138, 46, 0.22) 0%, rgba(94, 128, 104, 0.12) 50%, transparent 75%)",
            }}
          />
          {/* Top-Right floodlight */}
          <div
            className="absolute -top-32 -right-32 h-[550px] w-[550px] rounded-full blur-[100px] pointer-events-none opacity-60 dark:opacity-40"
            style={{
              background:
                "radial-gradient(circle, rgba(185, 138, 46, 0.22) 0%, rgba(15, 74, 54, 0.14) 50%, transparent 75%)",
            }}
          />
          {/* Ambient top center stadium illumination */}
          <div
            className="absolute -top-40 left-1/2 h-[420px] w-[950px] -translate-x-1/2 rounded-full blur-[120px] pointer-events-none opacity-50 dark:opacity-35"
            style={{
              background:
                "radial-gradient(ellipse, rgba(185, 138, 46, 0.16) 0%, rgba(15, 74, 54, 0.1) 60%, transparent 80%)",
            }}
          />
        </>
      )}

      {/* Layer 1: Distant mountain silhouette */}
      <img
        src={scene.mountains}
        alt=""
        className="absolute bottom-0 left-1/2 min-w-[2100px] -translate-x-1/2 object-cover opacity-[0.14] dark:opacity-[0.10] transition-opacity duration-300"
        style={{ filter: "grayscale(0.4)" }}
      />

      {/* Layer 2: Pine silhouettes on bottom left */}
      <img
        src={scene.forestLeft}
        alt=""
        className="absolute -bottom-8 -left-8 h-84 w-auto object-contain opacity-[0.15] dark:opacity-[0.11] transition-opacity duration-300"
        style={{ filter: "grayscale(0.4)" }}
      />

      {/* Layer 3: Pine silhouettes on bottom right */}
      <img
        src={scene.forestRight}
        alt=""
        className="absolute -bottom-8 -right-8 h-84 w-auto object-contain opacity-[0.15] dark:opacity-[0.11] transition-opacity duration-300"
        style={{ filter: "grayscale(0.4)" }}
      />
    </div>
  );
}
