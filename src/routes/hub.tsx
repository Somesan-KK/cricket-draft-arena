import React from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  Lock,
  Shield,
  Users,
  Sword,
  ArrowRight,
  Sparkles,
  Layers,
  Crown,
  Zap,
  Target,
  Trophy,
} from "lucide-react";
import { scene } from "@/lib/scene-assets";
import { PageHeader } from "@/components/shared/page-header";
import { ScenicBackdrop } from "@/components/shared/scenic-backdrop";
import { Panel } from "@/components/shared/panel";

export const Route = createFileRoute("/hub")({
  component: GameHub,
});

const COMING_SOON_MODES = [
  {
    id: "auction",
    title: "Auction House",
    desc: "Bid on elite international talent with dynamic team purse and salary caps.",
    icon: Users,
  },
  {
    id: "h2h",
    title: "Head to Head",
    desc: "Draft 1v1 against a rival manager in a high-stakes tactical showdown.",
    icon: Sword,
  },
  {
    id: "league",
    title: "Pavilion League",
    desc: "A multi-match tournament season of scheduled fixtures and trophy contention.",
    icon: Shield,
  },
];

const SILHOUETTE_ROLES = [
  { icon: Crown, label: "Captain", tilt: -6 },
  { icon: Zap, label: "Opener", tilt: -3 },
  { icon: Shield, label: "Anchor", tilt: 0 },
  { icon: Target, label: "Finisher", tilt: 3 },
  { icon: Trophy, label: "Leader", tilt: 6 },
];

function GameHub() {
  return (
    <div className="single-screen-root relative bg-bg text-text selection:bg-primary/20">
      <ScenicBackdrop />

      {/* Header (64px) with matching fluid padding */}
      <PageHeader
        backTo="/"
        backLabel="Exit Pavilion"
        title="Game Room"
        subtitle="Tactical Headquarters"
        badge="Pavilion Lobby"
      />

      {/* Main Fluid Single-Screen Body: Full-width Hero (~62%) + Bottom Row (~35%) */}
      <main className="fluid-page-container flex flex-1 min-h-0 flex-col py-3 pb-20 sm:py-4 md:pb-4 gap-3 sm:gap-4 justify-between">
        {/* ========================================================
            HERO BLOCK (~62% height): Indoor Tactical Pavilion Drafting Room
            Simulating an exclusive heritage cricket war-room / drafting desk
           ======================================================== */}
        {/* ========================================================
            HERO BLOCK (~62% height): Draft XI Dynamic Pavilion Arena
            Ref: image_920f56.jpg (5 splayed cards + batsman silhouette)
           ======================================================== */}
        <section className="flex-[62] flex flex-col min-h-0">
          <Panel
            variant="block"
            padding="lg"
            className="h-full flex flex-col justify-between relative overflow-hidden shadow-2xl border border-accent-gold/25 bg-gradient-to-br from-[#0B1E14] to-[#143323]"
            style={{
              background: "linear-gradient(135deg, #0B1E14 0%, #143323 100%)",
            }}
          >
            {/* Pure CSS Abstract Geometry (Recreating 3D spheres, gold sweeping arcs & minimalist stumps) */}
            <div className="absolute right-0 top-0 bottom-0 w-full sm:w-3/5 lg:w-[55%] pointer-events-none select-none z-0 overflow-hidden">
              {/* Abstract Sphere 1: Giant deep sphere */}
              <div className="absolute -right-16 -bottom-20 w-[420px] h-[420px] rounded-full bg-gradient-to-tr from-[#103022]/80 via-[#184833]/50 to-transparent border border-white/5 shadow-2xl" />

              {/* Abstract Sphere 2: Mid-ground luminous sphere */}
              <div className="absolute right-16 -top-16 w-[340px] h-[340px] rounded-full bg-gradient-to-br from-white/10 via-[#1A4533]/40 to-transparent border border-accent-gold/15 backdrop-blur-[1px]" />

              {/* Abstract Sphere 3: Foreground subtle accent circle */}
              <div className="absolute right-44 bottom-8 w-[200px] h-[200px] rounded-full bg-[#1A4533]/40 border border-white/5" />

              {/* Sweeping Gold Arc 1 */}
              <div className="absolute -right-28 -top-24 w-[520px] h-[520px] rounded-full border-[1px] border-accent-gold/30 pointer-events-none" />

              {/* Sweeping Gold Arc 2 */}
              <div className="absolute -right-10 -bottom-24 w-[380px] h-[380px] rounded-full border-[1px] border-accent-gold/25 pointer-events-none" />

              {/* Sweeping Gold Arc 3 (Concentric Orbit) */}
              <div className="absolute -right-44 -top-40 w-[640px] h-[640px] rounded-full border-[1px] border-accent-gold/15 pointer-events-none" />

              {/* Minimalist Cricket Stumps on Far Right */}
              <div className="absolute right-10 sm:right-16 lg:right-20 bottom-8 sm:bottom-10 flex flex-col items-center pointer-events-none">
                {/* Horizontal Bails */}
                <div className="flex gap-1.5 mb-1">
                  <div className="w-5 h-1 bg-accent-gold/90 rounded-xs shadow-xs" />
                  <div className="w-5 h-1 bg-accent-gold/90 rounded-xs shadow-xs" />
                </div>
                {/* Vertical Stumps */}
                <div className="flex gap-3 items-end">
                  <div className="w-1.5 h-20 bg-accent-gold/70 rounded-sm shadow-sm" />
                  <div className="w-1.5 h-20 bg-accent-gold/70 rounded-sm shadow-sm" />
                  <div className="w-1.5 h-20 bg-accent-gold/70 rounded-sm shadow-sm" />
                </div>
              </div>
            </div>

            {/* Content Container: Strategy Title, Meta, Chips, CTA on left; artwork open on right */}
            <div className="relative z-10 flex flex-col justify-between h-full max-w-xl py-1 min-h-0">
              {/* Prestige Championship Badge */}
              <div className="inline-flex items-center gap-2 self-start rounded-full border border-accent-gold/40 bg-accent-gold/10 px-3.5 py-1 text-[11px] font-black uppercase tracking-[0.2em] text-accent-gold shadow-sm backdrop-blur-sm">
                <span className="h-1.5 w-1.5 rounded-full bg-accent-gold animate-pulse" />
                <span>The Grand Pavilion • Tactical Arena</span>
              </div>

              {/* Title & High-Stakes Description */}
              <div className="my-2.5">
                <h2 className="font-display text-4xl sm:text-5xl lg:text-6xl font-black uppercase tracking-tight text-on-block leading-none drop-shadow-sm">
                  Draft XI
                </h2>
                <p className="mt-2.5 text-xs sm:text-sm text-on-block/85 font-sans leading-relaxed">
                  Formulate an elite international cricket squad through turn-based position
                  mastery, role synergy, and high-stakes tactical calculations.
                </p>
              </div>

              {/* Three Compact Fact Chips with Glassmorphic Luxury Trims */}
              <div className="flex flex-wrap gap-2 sm:gap-2.5 my-2">
                <div className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-black/40 px-3 py-1.5 text-xs font-semibold text-on-block backdrop-blur-md shadow-xs">
                  <Users className="h-3.5 w-3.5 text-accent-gold shrink-0" />
                  <span>2–8 Managers</span>
                </div>

                <div className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-black/40 px-3 py-1.5 text-xs font-semibold text-on-block backdrop-blur-md shadow-xs">
                  <Layers className="h-3.5 w-3.5 text-accent-gold shrink-0" />
                  <span>Quick & Tournament Modes</span>
                </div>

                <div className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-black/40 px-3 py-1.5 text-xs font-semibold text-on-block backdrop-blur-md shadow-xs">
                  <Sparkles className="h-3.5 w-3.5 text-accent-gold shrink-0" />
                  <span>100% Skill-Based Scoring</span>
                </div>
              </div>

              {/* Three-Step Tactical Strategy Protocol */}
              <div className="grid grid-cols-3 gap-2.5 my-2 py-2.5 border-y border-white/10 max-w-xl">
                <div className="flex items-center gap-2">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-accent-gold/20 text-accent-gold font-bold text-xs border border-accent-gold/40">
                    1
                  </span>
                  <span className="text-[11px] text-on-block/80 font-medium leading-tight">
                    Draft international stars
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-accent-gold/20 text-accent-gold font-bold text-xs border border-accent-gold/40">
                    2
                  </span>
                  <span className="text-[11px] text-on-block/80 font-medium leading-tight">
                    Assign tactical roles
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-accent-gold/20 text-accent-gold font-bold text-xs border border-accent-gold/40">
                    3
                  </span>
                  <span className="text-[11px] text-on-block/80 font-medium leading-tight">
                    Outsmart your rivals
                  </span>
                </div>
              </div>

              {/* Primary CTA (Burnished Gold on Forest Deck) */}
              <div className="pt-1.5">
                <Link
                  to="/draft-xi/setup"
                  className="inline-flex items-center justify-center gap-2.5 rounded-full bg-accent-gold px-8 py-3.5 text-xs sm:text-sm font-black uppercase tracking-widest text-ink shadow-lg shadow-accent-gold/20 transition-all duration-200 hover:opacity-95 hover:scale-[1.02] active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-gold cursor-pointer"
                >
                  <span>Enter Draft Room</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>
          </Panel>
        </section>

        {/* ========================================================
            BOTTOM ROW (~35% height): Three Equal "Coming Soon" Cards
            Full width 3-column grid, desaturated, lock ribbon, no buttons
           ======================================================== */}
        <section className="flex-[35] grid grid-cols-1 md:grid-cols-3 gap-3 sm:gap-4 min-h-0">
          {COMING_SOON_MODES.map((mode) => {
            const Icon = mode.icon;
            return (
              <Panel
                key={mode.id}
                variant="raised"
                padding="md"
                className="h-full flex flex-col justify-between border-border/70 opacity-80 hover:opacity-95 transition-opacity relative overflow-hidden"
              >
                {/* Large Faded Icon Watermark in Background */}
                <Icon className="absolute -bottom-2 -right-2 h-24 w-24 text-text/5 pointer-events-none" />

                {/* Top: Icon + Coming Soon Ribbon */}
                <div className="flex items-center justify-between w-full">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-surface border border-border text-text-muted">
                    <Icon className="h-4 w-4" />
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-full border border-border bg-surface px-2.5 py-0.5 text-xs font-semibold text-text-muted">
                    <Lock className="h-3 w-3" />
                    <span>Coming soon</span>
                  </span>
                </div>

                {/* Bottom: Title & Description */}
                <div className="mt-2 z-10">
                  <h3 className="font-display text-base font-black uppercase tracking-wider text-text">
                    {mode.title}
                  </h3>
                  <p className="mt-1 text-xs sm:text-sm text-text-muted leading-snug">
                    {mode.desc}
                  </p>
                </div>
              </Panel>
            );
          })}
        </section>
      </main>
    </div>
  );
}
