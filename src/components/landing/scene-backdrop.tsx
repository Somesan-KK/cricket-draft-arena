import { scene } from "@/lib/scene-assets";

/**
 * The approved illustrated environment, used as one continuous background
 * image. Static — no parallax, no motion, no duplicated environmental
 * layers on top of it.
 */
export function SceneBackdrop() {
  return (
    <div aria-hidden className="absolute inset-0 overflow-hidden">
      <img
        src={scene.background}
        alt=""
        className="h-full w-full object-cover"
        style={{ objectPosition: "center 40%" }}
      />
      {/* Faint top scrim so the nav stays legible over pale sky without
          altering the background's own colors. */}
      <div className="absolute inset-x-0 top-0 h-40 bg-gradient-to-b from-[rgba(198,214,204,0.35)] to-transparent" />
    </div>
  );
}
