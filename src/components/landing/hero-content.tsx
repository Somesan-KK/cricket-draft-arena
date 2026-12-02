import { Link } from "@tanstack/react-router";
import { scene } from "@/lib/scene-assets";

export function HeroContent() {
  return (
    <div className="relative z-20 flex flex-col items-center px-5 pt-20 text-center sm:pt-24 lg:pt-20">
      <h1 className="sr-only">
        The Willow Pavilion — draft, strategize, dominate
      </h1>

      {/* Single approved artwork: title + ball + motion lines + leaves */}
      <img
        src={scene.heroTitleBall}
        alt="The Willow Pavilion"
        className="w-full max-w-[280px] sm:max-w-[400px] lg:max-w-[520px]"
      />

      <div className="mt-4 flex items-center gap-3 sm:mt-5">
        <span className="h-[2px] w-6 bg-forest/50 sm:w-9" />
        <p className="text-[11px] font-bold uppercase tracking-[0.28em] text-forest sm:text-sm">
          Draft. Strategize. Dominate.
        </p>
        <span className="h-[2px] w-6 bg-forest/50 sm:w-9" />
      </div>

      <p className="mt-3 max-w-[26rem] text-sm leading-snug text-forest/85 sm:mt-4 sm:text-base">
        Draft world-class cricketers.
        <br />
        Build your squad. Outsmart your rivals.
      </p>

      <Link
        id="enter-pavilion-cta"
        to="/hub"
        className="mt-7 inline-flex items-center rounded-full bg-forest-deep px-8 py-3.5 text-xs font-bold uppercase tracking-[0.2em] text-cream shadow-[var(--shadow-pill)] transition-all duration-300 hover:-translate-y-0.5 hover:bg-forest hover:shadow-[var(--shadow-pill-hover)] sm:mt-8 sm:px-11 sm:py-4 sm:text-sm"
      >
        Enter the Pavilion
      </Link>
    </div>
  );
}
