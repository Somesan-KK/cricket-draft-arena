import React, { useState, useEffect, useRef, useCallback } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import {
  Shield,
  CheckCircle2,
  Crown,
  Zap,
  Target,
  Sparkles,
  Disc,
  Wind,
  Layers,
  Crosshair,
  UserCheck,
  ArrowRight,
  Clock,
  Check,
  X,
  History,
  Users,
  Medal,
} from "lucide-react";
import { useDraft } from "@/engine/draft-xi/store";
import { ROLE_MAP } from "@/engine/draft-xi/roles";
import { type Player } from "@/engine/draft-xi/types";
import { computeSuitability } from "@/engine/draft-xi/scoring";
import { PageHeader } from "@/components/shared/page-header";
import { ScenicBackdrop } from "@/components/shared/scenic-backdrop";
import { Panel } from "@/components/shared/panel";
import { PlayerImage } from "@/components/shared/player-image";
import { OccupiedRoleCard } from "@/components/shared/occupied-role-card";
import { CountryFlag } from "@/components/shared/country-flag";
import {
  ManagerCrest,
  getCrestById,
} from "@/components/shared/manager-crest";

export const Route = createFileRoute("/draft-xi/game")({
  component: DraftXIGame,
});

const ROLE_ICONS: Record<string, React.ElementType> = {
  captain: Crown,
  "opener-striker": Zap,
  "opener-non-striker": Target,
  "middle-order": Shield,
  finisher: Sparkles,
  spinner: Disc,
  seamer: Wind,
  "death-bowler": Crosshair,
  wicketkeeper: UserCheck,
  "all-rounder": Layers,
  fielder: Target,
};

/** Pure cricket role synopsis without numerical ratings or recommendation leaks */
function deriveRoleSynopsis(player: Player): string {
  if (player.keep >= 70) return "Wicketkeeper Batter";
  if (player.bat >= 85 && (player.seam >= 50 || player.spin >= 50)) return "All-Rounder";
  if (player.bat >= 80) return "Specialist Batter";
  if (player.seam >= 80) return "Pace Bowler";
  if (player.spin >= 80) return "Spin Bowler";
  if (player.seam >= 60 || player.spin >= 60) return "Bowling All-Rounder";
  return "All-Format Cricketer";
}

interface PickLogEntry {
  id: string;
  crestId: string;
  managerName: string;
  playerName: string;
}

function DraftXIGame() {
  const navigate = useNavigate();
  const { storeState, placePlayer } = useDraft();
  const { draft } = storeState;

  const [pendingRoleId, setPendingRoleId] = useState<string | null>(null);
  const [activeTabMobile, setActiveTabMobile] = useState<"card" | "board" | "status">("board");
  const [pickLog, setPickLog] = useState<PickLogEntry[]>([]);
  const hasNavigatedToResultsRef = useRef(false);
  const isConfirmingRef = useRef(false);

  const currentParticipant = draft ? draft.participants[draft.turnIndex] : undefined;
  const currentPick = draft && !draft.result ? (currentParticipant?.currentPick ?? null) : null;
  const currentBoard = currentParticipant?.board ?? {};

  const confirmPlacement = useCallback((roleId: string) => {
    if (!draft || draft.result || !currentPick || isConfirmingRef.current) return;
    if (currentBoard[roleId]) return;
    isConfirmingRef.current = true;

    // Record in pick log using crest & names
    setPickLog((prev) => [
      {
        id: `${Date.now()}-${Math.random()}`,
        crestId: currentParticipant?.crestId || "lion",
        managerName: currentParticipant?.name || "Player",
        playerName: currentPick.name,
      },
      ...prev.slice(0, 4),
    ]);

    setPendingRoleId(null);
    placePlayer(roleId);

    setTimeout(() => {
      isConfirmingRef.current = false;
    }, 250);
  }, [draft, currentPick, currentBoard, currentParticipant, placePlayer]);

  // Redirect if no active draft, or show brief Draft Complete beat then transition smoothly to Results
  useEffect(() => {
    if (!draft) {
      navigate({ to: "/draft-xi/setup", replace: true });
      return undefined;
    }
    if (!draft.result || hasNavigatedToResultsRef.current) {
      return undefined;
    }

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const triggerResultsNavigation = () => {
      if (hasNavigatedToResultsRef.current) return;
      hasNavigatedToResultsRef.current = true;

      const docWithVT = document as Document & {
        startViewTransition?: (cb: () => void) => unknown;
      };
      if (!prefersReduced && typeof docWithVT.startViewTransition === "function") {
        docWithVT.startViewTransition(() => {
          navigate({ to: "/draft-xi/results", replace: true });
        });
      } else {
        navigate({ to: "/draft-xi/results", replace: true });
      }
    };

    if (prefersReduced) {
      triggerResultsNavigation();
      return undefined;
    }

    // 480ms deliberate Draft Complete moment before smooth View Transition into Results
    const timer = setTimeout(triggerResultsNavigation, 480);
    return () => clearTimeout(timer);
  }, [draft, navigate]);

  if (!draft) return null;
  const isDraftComplete = Boolean(draft.result);

  const { roleIds, round, maxRounds, deck, participants, turnIndex, mode, tournamentState } = draft;
  const isTournament = mode === "tournament" && Boolean(tournamentState);
  const currentMatchNum = (tournamentState?.currentMatchIndex ?? 0) + 1;
  const totalMatches = 3;

  const totalRoles = roleIds.length;
  const filledCountForCurrent = Object.values(currentBoard).filter(Boolean).length;

  const totalPicksInDraft = participants.length * maxRounds;
  const completedPicksCount =
    (round - 1) * participants.length +
    participants.filter((p) => p.placedThisRound).length;

  const activeCrest = getCrestById(currentParticipant?.crestId || "lion");

  const handleSlotClick = (roleId: string) => {
    if (!currentPick || isConfirmingRef.current) return;
    if (currentBoard[roleId]) return;
    setPendingRoleId(roleId === pendingRoleId ? null : roleId);
  };

  const handleSlotDoubleClick = (roleId: string) => {
    if (!currentPick || isConfirmingRef.current) return;
    if (currentBoard[roleId]) return;
    confirmPlacement(roleId);
  };

  const handleDragOver = (e: React.DragEvent, roleId: string) => {
    if (currentBoard[roleId]) return;
    e.preventDefault();
  };

  const handleDrop = (e: React.DragEvent, roleId: string) => {
    e.preventDefault();
    if (!currentPick || currentBoard[roleId]) return;
    confirmPlacement(roleId);
  };

  return (
    <div className="single-screen-root relative bg-bg text-text selection:bg-primary/20">
      <ScenicBackdrop />

      {/* Brief, theme-aware Draft Complete moment (480ms) before transitioning to Results */}
      {isDraftComplete && (
        <div
          role="status"
          aria-live="polite"
          className="draft-complete-overlay fixed inset-0 z-50 flex items-center justify-center bg-[#F4F6F1]/88 dark:bg-[#0A1D14]/90 backdrop-blur-md px-4"
        >
          <div className="draft-complete-card relative flex max-w-sm w-full flex-col items-center text-center rounded-3xl border border-[#0F4A36]/18 dark:border-[#D9AE4B]/35 bg-gradient-to-b from-[#FAF8F2] to-[#EBF2EC] dark:from-[#133023] dark:to-[#0C2118] px-8 py-9 shadow-2xl">
            {/* Restrained heritage-gold top accent */}
            <div
              className="mb-4 flex h-12 w-12 items-center justify-center rounded-full border border-[#C29B38]/60 bg-[#FAF5E6] dark:bg-[#1B3C2B] shadow-sm"
              aria-hidden="true"
            >
              <CheckCircle2 className="h-6 w-6 text-[#0F4A36] dark:text-[#E7C66D]" />
            </div>
            <span className="text-[10px] font-bold uppercase tracking-[0.24em] text-[#9A7422] dark:text-[#D9AE4B]">
              The Willow Pavilion
            </span>
            <h2 className="mt-1.5 font-display text-2xl sm:text-3xl font-black uppercase tracking-tight text-[#0C3524] dark:text-[#F4F7F4]">
              Draft Complete
            </h2>
            <p className="mt-1.5 text-sm font-semibold text-[#2A5D46] dark:text-[#B9D2C2]">
              Your XI is ready.
            </p>
            <div
              className="mt-5 h-[2px] w-14 rounded-full bg-[#C29B38]/75"
              aria-hidden="true"
            />
          </div>
        </div>
      )}

      {/* Header (64px) with matching fluid padding */}
      <PageHeader
        backTo="/draft-xi/setup"
        backLabel="Exit Draft"
        title="Match Arena"
        subtitle="Strategic Tactical Draft"
        badge={`Round ${round} of ${maxRounds}`}
        hideAccountMenu
        centerContent={
          <div className="flex items-center gap-2 sm:gap-2.5">
            {isTournament && (
              <div className="flex items-center gap-1.5 rounded-full px-2.5 sm:px-3 py-1 text-[11px] sm:text-xs font-black uppercase tracking-wider setup-card-pressed text-accent-gold shrink-0">
                <Medal className="h-3 w-3 sm:h-3.5 sm:w-3.5 text-accent-gold shrink-0" />
                <span>MATCH {currentMatchNum} OF {totalMatches}</span>
              </div>
            )}
            <div className="hidden md:flex items-center gap-2 rounded-full border border-border bg-surface px-3 py-1 shadow-xs">
              <ManagerCrest crestId={currentParticipant?.crestId} size="xs" />
              <span className="text-xs font-bold text-text truncate max-w-[140px]">
                {currentParticipant?.name}
              </span>
              <span className="flex h-1.5 w-1.5 rounded-full bg-accent-live animate-ping" />
            </div>
          </div>
        }
      />

      <div className="flex flex-1 min-h-0 flex-col">
        {/* Top Round Progress Track */}
        <section className="shrink-0 border-b border-border bg-surface/75 py-2 backdrop-blur-md">
          <div className="fluid-page-container flex items-center justify-between gap-4">
            <div className="flex items-center gap-2 shrink-0">
              <span className="text-xs font-bold uppercase tracking-wider text-text-muted">
                Pick Round
              </span>
              <span className="font-display text-xs font-black tabular-nums text-primary">
                {round} / {maxRounds}
              </span>
            </div>

            {/* Segmented round markers */}
            <div className="flex flex-1 max-w-xl items-center gap-1.5 sm:gap-2">
              {Array.from({ length: maxRounds }, (_, i) => {
                const rNum = i + 1;
                const isPast = rNum < round;
                const isCurrent = rNum === round;
                return (
                  <div
                    key={rNum}
                    className={`h-2 flex-1 rounded-full transition-all duration-300 ${
                      isPast
                        ? "bg-primary"
                        : isCurrent
                        ? "bg-accent-gold ring-2 ring-accent-gold/40"
                        : "bg-border/60"
                    }`}
                    title={`Round ${rNum}`}
                  />
                );
              })}
            </div>

            <div className="text-right text-xs font-bold uppercase tracking-wider text-text-muted shrink-0">
              <span className="text-primary font-mono tabular-nums">{completedPicksCount}</span>
              <span className="mx-1">/</span>
              <span className="font-mono tabular-nums">{totalPicksInDraft}</span> Picks
            </div>
          </div>
        </section>

        {/* Mobile View Switcher */}
        <div className="flex lg:hidden border-b border-border bg-surface px-4 py-2 gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setActiveTabMobile("card")}
            className={`flex-1 rounded-full py-1.5 text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer ${
              activeTabMobile === "card"
                ? "bg-primary text-on-primary"
                : "border border-border text-text-muted"
            }`}
          >
            Player Card
          </button>
          <button
            type="button"
            onClick={() => setActiveTabMobile("board")}
            className={`flex-1 rounded-full py-1.5 text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer ${
              activeTabMobile === "board"
                ? "bg-primary text-on-primary"
                : "border border-border text-text-muted"
            }`}
          >
            Board ({filledCountForCurrent}/{totalRoles})
          </button>
          <button
            type="button"
            onClick={() => setActiveTabMobile("status")}
            className={`flex-1 rounded-full py-1.5 text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer ${
              activeTabMobile === "status"
                ? "bg-primary text-on-primary"
                : "border border-border text-text-muted"
            }`}
          >
            Managers
          </button>
        </div>

        {/* Main 3-Column Arena Container */}
        <main className="fluid-page-container flex flex-1 min-h-0 flex-col py-2.5 sm:py-3">
          <div className="grid flex-1 grid-cols-12 xl:grid-rows-[minmax(0,1fr)] gap-3.5 lg:gap-4 min-h-0 items-stretch">

            {/* ========================================================
                COLUMN 1: DRAFT STATION (~28% width)
                Harmonized with soft mint/sage palette & high visual fidelity
               ======================================================== */}
            <section
              className={`col-span-12 lg:col-span-4 xl:col-span-3 flex flex-col min-h-0 ${
                activeTabMobile !== "card" ? "hidden lg:flex" : "flex"
              }`}
            >
              <Panel
                variant="raised"
                headerTitle="Draft Station"
                headerIcon={<Shield className="h-4 w-4" />}
                headerBadge={
                  isTournament
                    ? `MATCH ${currentMatchNum} OF ${totalMatches} • ROUND ${round}`
                    : `Round ${round}`
                }
                padding="md"
                className="h-full flex flex-col justify-between"
              >
                {currentPick ? (
                  <div className="flex flex-col flex-1 justify-center items-center min-h-0 gap-2.5 overflow-y-auto">
                    {/* Draft Station Card: Compact Collectible Showcase (no vertical stretch) */}
                    <div
                      draggable
                      onDragStart={(e) => {
                        e.dataTransfer.setData("text/plain", currentPick.name);
                      }}
                      className="draft-station-card group relative flex w-full flex-col items-center gap-3 rounded-2xl p-3 sm:p-4 text-center transition-all duration-300 cursor-grab active:cursor-grabbing shrink-0 overflow-hidden"
                    >
                      {/* Fixed 4:5 Portrait Wrapper sized by card width & available height */}
                      <div className="relative w-[min(86%,270px,35dvh)] aspect-[4/5] shrink-0 mx-auto overflow-hidden rounded-xl border border-[#0F4A36]/15 dark:border-white/15 shadow-sm transition-transform duration-300 group-hover:scale-[1.01]">
                        <PlayerImage
                          player={currentPick}
                          variant="portrait"
                          aspectRatio="4/5"
                          objectPosition="center"
                          className="w-full border-0"
                          priority={true}
                        />
                      </div>

                      {/* Connected Player Identity Section */}
                      <div className="relative pt-2.5 flex flex-col items-center w-full shrink-0 border-t border-[#0F4A36]/10 dark:border-white/10">
                        {/* Subtle heritage-gold accent bar */}
                        <div
                          className="absolute -top-[1px] left-1/2 -translate-x-1/2 h-[2px] w-10 rounded-full bg-accent-gold/75"
                          aria-hidden="true"
                        />

                        {/* Full Player Name (never truncated) */}
                        <h2 className="font-display text-lg sm:text-xl xl:text-[22px] font-black uppercase tracking-tight text-[#0C3524] dark:text-[#F4F7F4] leading-[1.12] text-balance break-words px-1">
                          {currentPick.name}
                        </h2>

                        {/* Country Badge & Playing Role */}
                        <div className="mt-1.5 flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 px-1">
                          <div className="inline-flex items-center gap-1.5 rounded-full border border-[#0F4A36]/12 dark:border-white/12 bg-[#E6EFE8]/85 dark:bg-white/8 px-2.5 py-0.5">
                            <CountryFlag country={currentPick.country} size="sm" />
                            <span className="text-xs font-bold text-[#144733] dark:text-[#E8F1EA]">
                              {currentPick.country}
                            </span>
                          </div>

                          <span className="text-xs sm:text-[13px] font-semibold text-[#2A5D46] dark:text-[#B9D2C2]">
                            {deriveRoleSynopsis(currentPick)}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Single Clean Instruction Line */}
                    <p className="text-xs sm:text-sm text-center text-[#1C503A] dark:text-white/85 font-semibold py-0.5 shrink-0">
                      Drag to a role or click a role slot
                    </p>
                  </div>
                ) : (
                  <div className="flex flex-1 flex-col items-center justify-center text-center p-6">
                    <Clock className="h-8 w-8 text-text-muted animate-spin mb-2" />
                    <p className="text-xs text-text-muted font-sans">
                      Dealing next international player...
                    </p>
                  </div>
                )}
              </Panel>
            </section>

            {/* ========================================================
                COLUMN 2: STRATEGIC BOARD (~44% width)
                Fixed-position role slots in 1fr grid filling full height
               ======================================================== */}
            <section
              className={`col-span-12 lg:col-span-8 xl:col-span-6 flex flex-col min-h-[420px] xl:min-h-0 ${
                activeTabMobile !== "board" ? "hidden lg:flex" : "flex"
              }`}
            >
              <Panel
                variant="raised"
                headerTitle="Strategic Board"
                headerSubtitle={`${currentParticipant?.name}'s Tactical XI`}
                headerIcon={<Layers className="h-4 w-4" />}
                headerBadge={`${filledCountForCurrent} / ${totalRoles} Placed`}
                padding="md"
                className="strategic-board-panel h-full flex flex-col justify-between"
              >
                <div className="strategic-board-surface relative flex flex-1 flex-col min-h-0 overflow-y-auto rounded-2xl p-2 sm:p-2.5">
                  {/* Responsive CSS grid: 2 columns on desktop for both 5-role and 11-role boards so every card has >=250px width */}
                  {(() => {
                    const isCompactBoard = totalRoles > 6;
                    const gridColsClass = isCompactBoard
                      ? "grid-cols-1 sm:grid-cols-2 auto-rows-[minmax(118px,1fr)]"
                      : "grid-cols-1 sm:grid-cols-2 auto-rows-[minmax(120px,1fr)]";

                    return (
                      <div
                        className={`grid flex-1 gap-2 sm:gap-2.5 min-h-0 items-stretch ${gridColsClass}`}
                      >
                        {roleIds.map((roleId) => {
                          const role = ROLE_MAP.get(roleId);
                          if (!role) return null;

                          const filledPlayer = currentBoard[roleId];
                          const isTarget = pendingRoleId === roleId;
                          const Icon = ROLE_ICONS[roleId] || Shield;

                          // Display role name clearly on 2 lines
                          let line1 = role.label;
                          let line2 = "";
                          if (roleId === "opener-striker") {
                            line1 = "Opening Batsman";
                            line2 = "Striker";
                          } else if (roleId === "opener-non-striker") {
                            line1 = "Opening Batsman";
                            line2 = "Non-Striker";
                          } else if (role.label.includes(" ")) {
                            const words = role.label.split(" ");
                            line1 = words.slice(0, Math.ceil(words.length / 2)).join(" ");
                            line2 = words.slice(Math.ceil(words.length / 2)).join(" ");
                          }

                          // FILLED / OCCUPIED SLOT — Pavilion Heritage Card
                          if (filledPlayer) {
                            const roleLabel = `${line1}${line2 ? ` — ${line2}` : ""}`;
                            return (
                              <OccupiedRoleCard
                                key={roleId}
                                roleLabel={roleLabel}
                                roleIcon={Icon}
                                player={filledPlayer}
                                compact={isCompactBoard}
                              />
                            );
                          }

                          // EMPTY / TARGETED SLOT
                          return (
                            <div
                              key={roleId}
                              role="button"
                              tabIndex={0}
                              data-slot-empty="true"
                              aria-label={`Assign player to ${line1}${line2 ? ` ${line2}` : ""}`}
                              onClick={() => handleSlotClick(roleId)}
                              onDoubleClick={(e) => {
                                e.preventDefault();
                                handleSlotDoubleClick(roleId);
                              }}
                              onKeyDown={(e) => {
                                if (e.key === "Enter" || e.key === " ") {
                                  e.preventDefault();
                                  handleSlotClick(roleId);
                                }
                              }}
                              onDragOver={(e) => handleDragOver(e, roleId)}
                              onDrop={(e) => handleDrop(e, roleId)}
                              className={`group flex flex-col justify-between rounded-xl p-2 sm:p-2.5 text-left select-none cursor-pointer h-full min-h-0 focus-visible:ring-2 focus-visible:ring-primary focus:outline-none ${
                                isTarget
                                  ? "border-2 border-accent-gold bg-accent-gold/15 ring-2 ring-accent-gold/40 shadow-sm"
                                  : "board-slot-open"
                              }`}
                            >
                              <div className="flex items-start gap-2 min-w-0">
                                {/* Portrait-shaped recessed drop zone with role icon */}
                                <div
                                  className={`flex shrink-0 items-center justify-center rounded-lg border-2 border-dashed transition-all ${
                                    isCompactBoard ? "h-10 w-8 sm:h-11 sm:w-9" : "h-12 w-10 sm:h-14 sm:w-11"
                                  } ${
                                    isTarget
                                      ? "border-accent-gold bg-accent-gold/25 text-accent-gold scale-105"
                                      : "border-primary/30 bg-surface/40 text-text-muted/70 group-hover:text-accent-gold group-hover:border-accent-gold/50 shadow-[inset_0_1px_3px_rgba(0,0,0,0.06)]"
                                  }`}
                                >
                                  <Icon className={isCompactBoard ? "h-4 w-4" : "h-5 w-5"} />
                                </div>
                                <div className="min-w-0 flex-1 leading-snug">
                                  <h4 className="font-display text-[11px] sm:text-xs font-bold uppercase tracking-tight text-text leading-snug">
                                    {line1}
                                  </h4>
                                  {line2 && (
                                    <span className="text-[10px] font-bold text-text-muted block leading-tight">
                                      {line2}
                                    </span>
                                  )}
                                </div>
                              </div>

                              {/* Inline Confirm / Undo Action Bar inside slot */}
                              {isTarget && currentPick ? (
                                <div
                                  onClick={(e) => e.stopPropagation()}
                                  className="flex items-center justify-between gap-1 border-t border-accent-gold/30 pt-1.5 animate-in fade-in mt-auto"
                                >
                                  <span className="text-[10px] font-bold uppercase tracking-wider text-accent-gold">
                                    Place?
                                  </span>
                                  <div className="flex items-center gap-1">
                                    <button
                                      type="button"
                                      onClick={() => setPendingRoleId(null)}
                                      className="inline-flex h-5 w-5 items-center justify-center rounded-full border border-border bg-surface text-text-muted hover:bg-surface-raised cursor-pointer"
                                      title="Cancel"
                                    >
                                      <X className="h-3 w-3" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => confirmPlacement(roleId)}
                                      className="inline-flex items-center gap-1 rounded-full bg-accent-gold px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-ink shadow-xs hover:opacity-90 active:scale-95 cursor-pointer"
                                    >
                                      <span>Confirm</span>
                                      <Check className="h-3 w-3 stroke-[2.5]" />
                                    </button>
                                  </div>
                                </div>
                              ) : (
                                <div className="flex items-center justify-between text-[10px] text-text-muted border-t border-border/40 pt-1 mt-auto">
                                  <span className="font-semibold uppercase tracking-wider text-[9px] opacity-75">Empty Recess</span>
                                  <span className="opacity-60 group-hover:opacity-100 transition-opacity">Double-click</span>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    );
                  })()}
                </div>
              </Panel>
            </section>

            {/* ========================================================
                COLUMN 3: MATCH STATUS (~28% width)
                Prominently injected franchise crests in Managers and Recent Picks
               ======================================================== */}
            <section
              className={`col-span-12 lg:col-span-12 xl:col-span-3 flex flex-col min-h-0 ${
                activeTabMobile !== "status" ? "hidden lg:flex" : "flex"
              }`}
            >
              <Panel
                variant="raised"
                headerTitle="Managers"
                headerSubtitle="Turn & squad progression"
                headerIcon={<Users className="h-4 w-4" />}
                padding="md"
                className="h-full flex flex-col justify-between"
              >
                <div className="flex flex-col flex-1 gap-3 overflow-y-auto pr-0.5">

                  {/* Managers List with Prominent Franchise Crest Badges */}
                  <div className="space-y-2">
                    {participants.map((p, idx) => {
                      const isTurn = idx === turnIndex;
                      const crest = getCrestById(p.crestId);
                      const placedCount = Object.values(p.board).filter(Boolean).length;

                      return (
                        <div
                          key={p.id || p.name}
                          className={`flex items-center justify-between rounded-xl p-3 border transition-all ${
                            isTurn
                              ? "border-accent-live bg-surface-raised shadow-md ring-1 ring-accent-live/40"
                              : "border-border bg-surface hover:bg-surface-raised/70 shadow-2xs"
                          }`}
                          style={{
                            borderLeftColor: crest.color,
                            borderLeftWidth: "4px",
                          }}
                        >
                          {/* Crest + Name with Elevated Badge */}
                          <div className="flex items-center gap-3 truncate min-w-0">
                            <div className="shrink-0 p-1 rounded-xl bg-surface-raised/90 border border-border shadow-xs">
                              <ManagerCrest crestId={p.crestId} size="md" />
                            </div>
                            <div className="truncate min-w-0">
                              <h3 className="font-display text-sm font-black text-text truncate leading-tight">
                                {p.name}
                              </h3>
                              <span className="text-xs font-semibold text-text-muted truncate block">
                                {crest.name}
                              </span>
                            </div>
                          </div>

                          {/* Status: Picks Count + Live Badge if active */}
                          <div className="flex items-center gap-2 shrink-0">
                            <span className="font-sans text-xs font-bold text-text-muted tabular-nums bg-surface-raised border border-border px-2 py-0.5 rounded-full">
                              {placedCount}/{totalRoles}
                            </span>
                            {isTurn && (
                              <span className="inline-flex items-center gap-1 rounded-full border border-accent-live/40 bg-accent-live/15 px-2 py-0.5 text-xs font-bold uppercase tracking-wider text-accent-live">
                                <span className="h-1.5 w-1.5 rounded-full bg-accent-live animate-ping" />
                                Live
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Prominent Recent Picks Timeline with Franchise Crests */}
                  {pickLog.length > 0 && (
                    <div className="mt-2 pt-2 border-t border-border/60">
                      <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-text-muted mb-2">
                        <History className="h-3.5 w-3.5" />
                        <span>Recent Picks</span>
                      </div>
                      <div className="space-y-1.5">
                        {pickLog.slice(0, 4).map((entry) => (
                          <div
                            key={entry.id}
                            className="flex items-center justify-between text-xs rounded-xl bg-surface p-2.5 border border-border/70 shadow-xs hover:border-accent-gold/40 transition-colors"
                          >
                            <div className="flex items-center gap-2.5 truncate">
                              <div className="shrink-0 p-0.5 rounded-lg bg-surface-raised border border-border/60">
                                <ManagerCrest crestId={entry.crestId} size="sm" />
                              </div>
                              <div className="truncate">
                                <span className="font-bold text-text truncate block leading-tight">
                                  {entry.playerName}
                                </span>
                                <span className="text-[10px] text-text-muted truncate block">
                                  {entry.managerName}
                                </span>
                              </div>
                            </div>
                            <span className="text-[10px] font-bold text-accent-gold uppercase tracking-wider bg-accent-gold/10 px-2 py-0.5 rounded-full border border-accent-gold/20 shrink-0">
                              Placed
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                </div>

                {/* Small Footer: Deck Count */}
                <div className="mt-3 pt-3 border-t border-border/60 flex items-center justify-between text-xs text-text-muted">
                  <span>Players left in deck:</span>
                  <strong className="font-sans tabular-nums text-text font-bold">
                    {deck.length}
                  </strong>
                </div>
              </Panel>
            </section>

          </div>
        </main>
      </div>
    </div>
  );
}
