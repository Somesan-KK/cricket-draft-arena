import { createFileRoute } from "@tanstack/react-router";
import { SceneBackdrop } from "@/components/landing/scene-backdrop";
import { SiteHeader } from "@/components/landing/site-header";
import { HeroContent } from "@/components/landing/hero-content";
import { PlayerCardRack } from "@/components/landing/player-card-rack";
import { FeatureBar } from "@/components/landing/feature-bar";

const title = "The Willow Pavilion — Draft. Strategize. Dominate.";
const description =
  "Draft world-class cricketers, build your ultimate XI and outsmart your rivals in The Willow Pavilion fantasy cricket arena.";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
    ],
  }),
  component: LandingPage,
});


function LandingPage() {
  return (
    <main className="relative h-dvh overflow-hidden landing-fixed-root" data-theme="light">
      <SceneBackdrop />
      <SiteHeader />
      <div className="relative flex h-full flex-col justify-between">
        <HeroContent />
        <PlayerCardRack />
        <FeatureBar />
      </div>
    </main>
  );
}
