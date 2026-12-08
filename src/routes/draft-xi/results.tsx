import React, { useState, useEffect, useMemo } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import {
  Trophy,
  RotateCcw,
  Home,
  Crown,
  Share2,
  Check,
  ArrowRight,
  TrendingUp,
  ShieldAlert,
  Flame,
  Layers,
  Shield,
  Sliders,
  CheckCircle2,
  Sparkles,
} from "lucide-react";
import { useDraft } from "@/engine/draft-xi/store";
import { useMatchAutoSave } from "@/components/draft-xi/use-match-auto-save";
import { MatchSaveStatus } from "@/components/draft-xi/match-save-status";
import { ClaimSeatInvitationsPanel } from "@/components/draft-xi/claim-seat-invitations-panel";
import { ROLE_MAP } from "@/engine/draft-xi/roles";
import { type ParticipantScore, type RoleContribution } from "@/engine/draft-xi/types";
import { PageHeader } from "@/components/shared/page-header";
import { Panel } from "@/components/shared/panel";
import { LaurelWreath } from "@/components/shared/laurel-motif";
import { FitBar } from "@/components/shared/fit-bar";
import { type RadarStats } from "@/components/shared/radar-chart";
import {
  SquadComparisonChart,
  type SquadComparisonSeries,
} from "@/components/shared/squad-comparison-chart";
import { PlayerImage } from "@/components/shared/player-image";
import { CountryFlag } from "@/components/shared/country-flag";
import { ManagerCrest, getCrestById } from "@/components/shared/manager-crest";

export const Route = createFileRoute("/draft-xi/results")({
  component: DraftXIResults,
});

/** Short display labels for long roles */
function getShortRoleLabel(label: string): string {
  if (label.includes("Opening Batsman — Striker")) return "Opener (Striker)";
  if (label.includes("Opening Batsman — Non-Striker")) return "Opener (Non-Striker)";
  return label;
}

/** Confetti burst for champion hero across the viewport */
function ConfettiEffect() {
  const pieces = useMemo(() => {
    const colors = ["#B98A2E", "#D9AE4B", "#0F4A36", "#5E8068", "#F2ECDC", "#E5C365"];
    return Array.from({ length: 64 }).map((_, i) => ({
      id: i,
      left: `${(i * 1.56 + (i % 7) * 4) % 100}%`,
      delay: `${(i % 16) * 0.12}s`,
      duration: `${2.4 + (i % 6) * 0.3}s`,
      color: colors[i % colors.length]!,
      size: `${7 + (i % 4) * 3}px`,
      rot: `${(i * 47) % 360}deg`,
    }));
  }, []);

  return (
    <div className="pointer-events-none fixed inset-0 overflow-hidden z-50" aria-hidden="true">
      {pieces.map((p) => (
        <div
          key={p.id}
          className="absolute -top-4 rounded-xs animate-in fade-in"
          style={{
            left: p.left,
            width: p.size,
            height: p.size,
            backgroundColor: p.color,
            transform: `rotate(${p.rot})`,
            animation: `fall ${p.duration} ease-out ${p.delay} forwards`,
            opacity: 0.9,
          }}
        />
      ))}
      <style>{`
        @keyframes fall {
          0% { transform: translateY(0) rotate(0deg); opacity: 1; }
          100% { transform: translateY(105vh) rotate(720deg); opacity: 0; }
        }
      `}</style>
    </div>
  );
}

// Compute Squad Radar Stats
function calculateSquadRadar(scoreObj: ParticipantScore): RadarStats {
  const rRows = scoreObj.rows || [];
  if (rRows.length === 0) return { bat: 75, pow: 75, bowl: 75, field: 75 };

  let totalBat = 0;
  let totalPow = 0;
  let totalBowl = 0;
  let totalField = 0;

  rRows.forEach((r) => {
    totalBat += r.player.bat;
    totalPow += r.player.power;
    totalBowl += Math.max(r.player.seam, r.player.spin);
    totalField += r.player.fielding;
  });

  return {
    bat: Math.round(totalBat / rRows.length),
    pow: Math.round(totalPow / rRows.length),
    bowl: Math.round(totalBowl / rRows.length),
    field: Math.round(totalField / rRows.length),
  };
}

function DraftXIResults() {
  const navigate = useNavigate();
  const { storeState, reset, nextTournamentMatch } = useDraft();
  const { draft } = storeState;
  const { isEligibleHost, saveState, retrySave } = useMatchAutoSave(draft);

  const [selectedPlayerName, setSelectedPlayerName] = useState<string | null>(null);
  const [copiedShare, setCopiedShare] = useState(false);
  const [displayScore, setDisplayScore] = useState<number>(0);
  const [isDecrypting, setIsDecrypting] = useState<boolean>(false);
  const [isScoreLocked, setIsScoreLocked] = useState<boolean>(false);
  const [isShaking, setIsShaking] = useState<boolean>(false);
  const [isSpotlightActive, setIsSpotlightActive] = useState<boolean>(false);

  useEffect(() => {
    if (!draft || !draft.result) {
      navigate({ to: "/hub" });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const { result, mode, tournamentState } = draft || {};

  const isTournament = mode === "tournament" && Boolean(tournamentState);
  const isTournamentComplete = isTournament && Boolean(tournamentState?.isComplete);
  const currentMatchNum = (tournamentState?.currentMatchIndex ?? 0) + 1;

  // Tactical Decrypt & Shockwave Slam 3-Stage Reveal:
  // Phase 0 (Calculating): 0 to 3.0 seconds
  // Phase 1 (Match 3 Tease): 3.0 to 8.0 seconds
  // Phase 2 (Tactical Decrypt & Shockwave Slam): 8.0s+
  const [revealPhase, setRevealPhase] = useState<0 | 1 | 2>(() => {
    return isTournamentComplete ? 0 : 2;
  });

  useEffect(() => {
    if (!isTournamentComplete) {
      setRevealPhase(2);
      return;
    }

    setRevealPhase(0);

    const t1 = setTimeout(() => {
      setRevealPhase(1);
    }, 3000);

    const t2 = setTimeout(() => {
      setRevealPhase(2);
    }, 8000);

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [isTournamentComplete]);

  const isGrandChampionBanner = isTournamentComplete && revealPhase === 2;

  // Build quick lookups for match-level and tournament-level scores
  const matchScoresMap = useMemo(() => {
    const map = new Map<string, ParticipantScore>();
    if (result?.scores) {
      for (const s of result.scores) {
        map.set(s.id || s.name, s);
      }
    }
    return map;
  }, [result]);

  const cumulativeScoresMap = useMemo(() => {
    const map = new Map<string, ParticipantScore>();
    if (tournamentState?.cumulativeScores) {
      for (const s of tournamentState.cumulativeScores) {
        map.set(s.id || s.name, s);
      }
    }
    return map;
  }, [tournamentState]);

  // Match 3 Winner specifics (used in Phase 1 tease)
  const matchWinner = result?.winner;
  const matchWinnerCrest = getCrestById(matchWinner?.crestId || "lion");

  // In Phase 2, scores and champion are the cumulative tournament totals.
  // In Phase 0/1 (and intermediate matches), scores and champion are the current match results.
  let leaderboardScores = result?.scores || [];
  let champion = result?.winner;

  if (isGrandChampionBanner && tournamentState) {
    leaderboardScores = tournamentState.cumulativeScores;
    champion = tournamentState.cumulativeScores[0] || result?.winner;
  }

  // Champion-specific score helpers
  const championMatchScore = champion
    ? (matchScoresMap.get(champion.id || champion.name)?.finalScore ?? champion.finalScore)
    : 0;

  const championSeriesTotal = champion
    ? (cumulativeScoresMap.get(champion.id || champion.name)?.finalScore ?? champion.finalScore)
    : 0;

  // Cumulative Score Ledger math across matches (Match 2 & Match 3)
  const tournamentLedger = useMemo(() => {
    if (!isTournament || !tournamentState || currentMatchNum < 2) return [];

    const resultsList = tournamentState.results || [];
    const allResults = [...resultsList];
    if (result && !allResults.some((r) => r === result)) {
      allResults.push(result);
    }

    const managers = tournamentState.cumulativeScores?.length
      ? tournamentState.cumulativeScores
      : result?.scores || [];

    return managers.map((mgr) => {
      const key = mgr.id || mgr.name;
      const matchBreakdown: { matchLabel: string; score: number }[] = [];
      let calculatedTotal = 0;

      allResults.forEach((mRes, idx) => {
        const pScore = mRes.scores.find((s) => (s.id || s.name) === key)?.finalScore ?? 0;
        matchBreakdown.push({
          matchLabel: `M${idx + 1}`,
          score: pScore,
        });
        calculatedTotal += pScore;
      });

      const cumScore = cumulativeScoresMap.get(key)?.finalScore;
      const finalSeriesScore = typeof cumScore === "number" ? cumScore : calculatedTotal;

      return {
        id: mgr.id,
        name: mgr.name,
        crestId: mgr.crestId,
        matchBreakdown,
        cumulativeTotal: finalSeriesScore,
      };
    });
  }, [isTournament, tournamentState, currentMatchNum, result, cumulativeScoresMap]);

  // Auto-select champion initially
  const activeSelectedName = selectedPlayerName || champion?.name;
  const rawSelectedScore = leaderboardScores.find((s) => s.name === activeSelectedName) || champion;

  // Ensure rows are always available from the match data
  const selectedMatchScore = rawSelectedScore
    ? matchScoresMap.get(rawSelectedScore.id || rawSelectedScore.name)
    : undefined;

  const rows =
    rawSelectedScore?.rows && rawSelectedScore.rows.length > 0
      ? rawSelectedScore.rows
      : selectedMatchScore?.rows || [];

  const selectedScore = rawSelectedScore ? { ...rawSelectedScore, rows } : null;

  // Tactical Decrypt & Shockwave Climax: Screen Shake, Spotlight, and Slot-Machine Score Decryptor
  useEffect(() => {
    if (!champion || (isTournamentComplete && revealPhase < 2)) {
      setDisplayScore(0);
      setIsDecrypting(false);
      setIsScoreLocked(false);
      return;
    }

    if (isTournamentComplete && revealPhase === 2) {
      // 1. Screen Shake: Trigger aggressive 200ms shake right as banner slams down
      setIsShaking(true);
      const shakeTimer = setTimeout(() => {
        setIsShaking(false);
      }, 200);

      // 2. Environmental Spotlight: Dim lower UI to 30% and add grayscale for exactly 3 seconds
      setIsSpotlightActive(true);
      const spotlightTimer = setTimeout(() => {
        setIsSpotlightActive(false);
      }, 3000);

      // 3. Slot-Machine Score Decryptor: Rapidly cycle random scores for 1.5 seconds, then lock in
      setIsDecrypting(true);
      setIsScoreLocked(false);
      const finalTarget = championSeriesTotal;

      const scrambleInterval = setInterval(() => {
        // Scramble with high-speed random numbers around realistic score bounds
        const randomScore = parseFloat((Math.random() * 180 + 35).toFixed(1));
        setDisplayScore(randomScore);
      }, 35);

      const decryptTimer = setTimeout(() => {
        clearInterval(scrambleInterval);
        setDisplayScore(finalTarget);
        setIsDecrypting(false);
        setIsScoreLocked(true);
      }, 1500);

      return () => {
        clearTimeout(shakeTimer);
        clearTimeout(spotlightTimer);
        clearTimeout(decryptTimer);
        clearInterval(scrambleInterval);
      };
    } else {
      // Standard count-up animation using requestAnimationFrame (respects reduced-motion)
      const target = isGrandChampionBanner ? championSeriesTotal : champion.finalScore;
      const prefersReduced =
        typeof window !== "undefined" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;

      setIsDecrypting(false);
      setIsScoreLocked(true);

      if (prefersReduced) {
        setDisplayScore(target);
        return undefined;
      }

      const duration = 450;
      const start = performance.now();
      let rafId = 0;

      const tick = (now: number) => {
        const elapsed = now - start;
        const progress = Math.min(elapsed / duration, 1);
        // Smooth ease-out cubic
        const eased = 1 - Math.pow(1 - progress, 3);
        setDisplayScore(target * eased);
        if (progress < 1) {
          rafId = requestAnimationFrame(tick);
        } else {
          setDisplayScore(target);
        }
      };

      rafId = requestAnimationFrame(tick);
      return () => cancelAnimationFrame(rafId);
    }
  }, [
    champion?.name,
    champion?.finalScore,
    isTournamentComplete,
    revealPhase,
    isGrandChampionBanner,
    championSeriesTotal,
  ]);

  // Multi-series comparison data for ALL managers
  const multiSeriesRadarData: SquadComparisonSeries[] = useMemo(() => {
    return leaderboardScores.map((score) => {
      const crest = getCrestById(score.crestId || "lion");
      const matchScore = matchScoresMap.get(score.id || score.name);
      const scoreWithRows = {
        ...score,
        rows: score.rows && score.rows.length > 0 ? score.rows : matchScore?.rows || [],
      };
      return {
        name: score.name,
        stats: calculateSquadRadar(scoreWithRows),
        color: crest.color,
        crestId: score.crestId,
      };
    });
  }, [leaderboardScores, matchScoresMap]);

  // Memoized Squad Insights for active selected manager (placed before early return)
  const { mvpRow, stealRow, weakestRow } = useMemo(() => {
    const mvp =
      rows.length > 0
        ? ([...rows].sort((a, b) => b.contribution - a.contribution)[0] ?? null)
        : null;
    const nonMvp = mvp ? rows.filter((r) => r.player.name !== mvp.player.name) : rows;
    const steal =
      nonMvp.length > 0
        ? ([...nonMvp].sort((a, b) => {
            const ratioA = a.contribution / (a.player.overall || 1);
            const ratioB = b.contribution / (b.player.overall || 1);
            return ratioB - ratioA;
          })[0] ?? null)
        : null;
    const weakest =
      rows.length > 1
        ? ([...rows].sort((a, b) => a.contribution - b.contribution)[0] ?? null)
        : null;
    return { mvpRow: mvp, stealRow: steal, weakestRow: weakest };
  }, [rows]);

  if (!draft || !result || !champion || !selectedScore) return null;

  // Rematch: carries full match config with crests, names, and slot order
  const handleRematch = () => {
    navigate({ to: "/draft-xi/setup" });
  };

  const handleExitToHub = () => {
    reset();
    navigate({ to: "/hub" });
  };

  const handleNextMatch = () => {
    if (isTournament && !isTournamentComplete) {
      nextTournamentMatch();
      navigate({ to: "/draft-xi/game" });
    }
  };

  const handleShare = () => {
    const text = `🏆 The Willow Pavilion — Draft XI Match Result\nChampion: ${champion.name} (${champion.finalScore.toFixed(1)} pts)\nSkill Score: ${champion.skillScore.toFixed(1)} pts (100% Skill-Based Scoring)\nDraft your XI at The Willow Pavilion!`;
    if (navigator.clipboard) {
      navigator.clipboard.writeText(text);
      setCopiedShare(true);
      setTimeout(() => setCopiedShare(false), 2000);
    }
  };

  const skillScoreRaw = selectedScore.skillScore || 0;
  const skillContribution = skillScoreRaw;

  const championCrest = getCrestById(champion.crestId || "lion");
  const prefersReducedMotion =
    typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  return (
    <div className="results-page-enter relative flex min-h-screen flex-col bg-[#E8EBDD] dark:bg-[#18231F] text-text selection:bg-primary/20">
      {/* Viewport-wide Confetti burst: active on quick match or Phase 2 Explosive Climax */}
      {!prefersReducedMotion &&
        (!isTournamentComplete || (isTournamentComplete && revealPhase === 2)) && (
          <ConfettiEffect />
        )}

      {/* Broadcast & Shockwave Slam Animation Keyframes */}
      <style>{`
        @keyframes shockwaveSlam {
          0% {
            transform: scale(1.10);
            filter: brightness(1.25) contrast(1.05);
          }
          100% {
            transform: scale(1);
            filter: brightness(1) contrast(1);
          }
        }
        @keyframes screenShake {
          0% { transform: translate(0, 0); }
          20% { transform: translate(-2px, 2px); }
          40% { transform: translate(2px, -2px); }
          60% { transform: translate(-2px, 1px); }
          80% { transform: translate(1px, -2px); }
          100% { transform: translate(0, 0); }
        }
        @keyframes shockwaveExpand {
          0% {
            transform: translate(-50%, -50%) scale(0);
            opacity: 1;
            box-shadow: 0 0 30px rgba(217, 174, 75, 0.95);
          }
          50% {
            opacity: 0.85;
            box-shadow: 0 0 60px rgba(217, 174, 75, 0.65);
          }
          100% {
            transform: translate(-50%, -50%) scale(5);
            opacity: 0;
            box-shadow: 0 0 100px rgba(217, 174, 75, 0);
          }
        }
        @keyframes scoreLock {
          0% {
            transform: scale(1.4);
            filter: drop-shadow(0 0 35px rgba(217, 174, 75, 1));
          }
          45% {
            transform: scale(0.92);
          }
          75% {
            transform: scale(1.06);
          }
          100% {
            transform: scale(1);
            filter: drop-shadow(0 4px 25px rgba(217, 174, 75, 0.5));
          }
        }
        @keyframes trophyDrop {
          0% {
            transform: scale(1.48);
            opacity: 0;
            filter: blur(8px);
          }
          55% {
            transform: scale(0.97);
            opacity: 1;
            filter: blur(0);
          }
          75% {
            transform: scale(1.02);
          }
          100% {
            transform: scale(1);
            opacity: 1;
          }
        }
        @keyframes goldGlowPulse {
          0%, 100% {
            box-shadow: 0 0 25px rgba(217, 174, 75, 0.35), 0 20px 50px rgba(0, 0, 0, 0.85);
          }
          50% {
            box-shadow: 0 0 55px rgba(217, 174, 75, 0.65), 0 20px 50px rgba(217, 174, 75, 0.25);
          }
        }
      `}</style>

      {/* Header (64px) with matching fluid container */}
      <PageHeader
        backTo="/hub"
        backLabel="Exit to Pavilion"
        hideGlobalNav
        title={
          isTournament
            ? isTournamentComplete
              ? revealPhase === 0
                ? "AUDITING TOURNAMENT RESULTS"
                : revealPhase === 1
                  ? "MATCH 3 OUTCOME SECURED"
                  : "GRAND TOURNAMENT CHAMPION"
              : `MATCH ${currentMatchNum} RESULT`
            : "Match Result"
        }
        subtitle={
          isTournamentComplete
            ? revealPhase === 2
              ? "Final Tournament Standings & Series Champion"
              : "Live Broadcast Sequencing • Strict Audit Mode"
            : "Authoritative Scoring & Squad Breakdown"
        }
        badge={
          isTournament
            ? isTournamentComplete
              ? revealPhase === 0
                ? "Stage 1: Audit"
                : revealPhase === 1
                  ? "Stage 2: Match 3"
                  : "Grand Finale"
              : `Match ${currentMatchNum} of 3`
            : "Official Result"
        }
        rightContent={
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleShare}
              className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-3 py-1.5 text-xs font-semibold text-text hover:bg-surface-raised cursor-pointer shadow-xs active:scale-95"
            >
              {copiedShare ? (
                <>
                  <Check className="h-3.5 w-3.5 text-primary stroke-[3]" />
                  <span>Copied!</span>
                </>
              ) : (
                <>
                  <Share2 className="h-3.5 w-3.5 text-text-muted" />
                  <span className="hidden sm:inline">Share Result</span>
                </>
              )}
            </button>
          </div>
        }
      />

      {/* Main Fluid Scrollable Content with Screen Shake on Phase 2 Slam */}
      <main
        className="fluid-page-container flex flex-1 flex-col py-4 sm:py-5 gap-5"
        style={{
          animation: isShaking ? "screenShake 200ms ease-in-out" : undefined,
        }}
      >
        {/* ========================================================
            HERO BLOCK: CHAMPION BANNER
            - Phase 0 (0-3s): Suspense calculating state (all points masked)
            - Phase 1 (3-8s): Match 3 Tease (black/gold banner, points masked)
            - Phase 2 (8s+): Tactical Decrypt & Shockwave Slam
            - Intermediate / Quick Match: Standard Forest Block Banner
           ======================================================== */}
        <section className="results-stagger-1 relative">
          {isTournamentComplete && revealPhase === 0 ? (
            /* ========================================================
               PHASE 0: CALCULATING STANDINGS (0s to 3.0s)
               Pulsing gold loader, ambient glows, Neumorphic skeleton podium
               ======================================================== */
            <div className="relative flex flex-col items-center justify-center min-h-[380px] py-12 px-6 rounded-2xl border-2 border-accent-gold/40 bg-gradient-to-r from-black via-[#2A2410] to-black shadow-[0_20px_50px_rgba(217,174,75,0.25),0_0_35px_rgba(0,0,0,0.8)] overflow-hidden">
              {/* Pulsing ambient glows */}
              <div
                className="pointer-events-none absolute -top-24 -left-20 h-72 w-72 rounded-full blur-3xl opacity-40 animate-pulse"
                style={{
                  background: "radial-gradient(circle, var(--accent-gold) 0%, transparent 70%)",
                }}
              />
              <div
                className="pointer-events-none absolute -bottom-24 -right-20 h-72 w-72 rounded-full blur-3xl opacity-40 animate-pulse"
                style={{ background: "radial-gradient(circle, #E5C365 0%, transparent 70%)" }}
              />

              <div className="relative z-10 flex flex-col items-center text-center max-w-lg">
                {/* Spinning Emblem */}
                <div className="relative mb-5 flex h-20 w-20 items-center justify-center">
                  <div className="absolute inset-0 rounded-full border-2 border-accent-gold/20 border-t-accent-gold animate-spin" />
                  <div className="flex h-16 w-16 items-center justify-center rounded-full bg-accent-gold/15 shadow-[0_0_20px_rgba(217,174,75,0.35)] border border-accent-gold/40 animate-pulse">
                    <Trophy className="h-8 w-8 text-accent-gold" />
                  </div>
                </div>

                <div className="inline-flex items-center gap-2 rounded-full border border-accent-gold/40 bg-accent-gold/15 px-3.5 py-1 text-xs font-black uppercase tracking-[0.25em] text-accent-gold mb-3 animate-pulse">
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>Cinematic Broadcast • Stage 1 of 3</span>
                </div>

                <h2 className="font-display text-2xl sm:text-3xl md:text-4xl font-black uppercase tracking-tight text-white mb-2 leading-tight">
                  CALCULATING FINAL TOURNAMENT STANDINGS...
                </h2>

                <p className="text-xs sm:text-sm text-white/70 font-medium max-w-md">
                  Aggregating 3 matches of tactical rosters, skill execution, and match-day
                  fortune...
                </p>

                {/* Pulsing Neumorphic Skeleton Loader */}
                <div className="mt-8 flex w-full max-w-md flex-col gap-3">
                  <div className="h-2.5 w-full rounded-full bg-white/10 animate-pulse" />
                  <div className="h-2 w-2/3 mx-auto rounded-full bg-accent-gold/30 animate-pulse" />
                  <div className="mt-4 flex items-end justify-center gap-3 w-full pt-2">
                    <div className="h-16 flex-1 rounded-t-xl bg-white/5 border-t-2 border-white/20 animate-pulse flex items-center justify-center text-[10px] font-bold text-white/40">
                      2nd
                    </div>
                    <div className="h-24 flex-1 rounded-t-xl bg-accent-gold/15 border-t-2 border-accent-gold/60 shadow-[0_-4px_15px_rgba(217,174,75,0.2)] animate-pulse flex items-center justify-center text-xs font-black text-accent-gold">
                      1st
                    </div>
                    <div className="h-12 flex-1 rounded-t-xl bg-white/5 border-t-2 border-white/20 animate-pulse flex items-center justify-center text-[10px] font-bold text-white/40">
                      3rd
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ) : isTournamentComplete && revealPhase === 1 ? (
            /* ========================================================
               PHASE 1: MATCH 3 TEASE (3.0s to 8.0s)
               Black/Gold Banner: "MATCH 3 SECURED BY [Match 3 Winner Name]"
               STRICTLY MASK ALL POINTS AND MATH
               ======================================================== */
            <div className="relative flex flex-col justify-between overflow-hidden rounded-2xl border-2 border-accent-gold/50 bg-gradient-to-r from-black via-[#2A2410] to-black p-6 sm:p-8 shadow-[0_20px_50px_rgba(217,174,75,0.25),0_0_35px_rgba(0,0,0,0.8)]">
              {/* Ambient gold radial glows */}
              <div
                className="pointer-events-none absolute -top-24 -left-20 h-72 w-72 rounded-full blur-3xl opacity-40 animate-pulse"
                style={{
                  background: "radial-gradient(circle, var(--accent-gold) 0%, transparent 70%)",
                }}
              />
              <div
                className="pointer-events-none absolute -top-24 -right-20 h-72 w-72 rounded-full blur-3xl opacity-40 animate-pulse"
                style={{ background: "radial-gradient(circle, #E5C365 0%, transparent 70%)" }}
              />

              <div className="relative z-10 flex flex-col items-center text-center">
                {/* Heraldic Laurel Wreath with Match 3 Winner Crest */}
                <LaurelWreath size={42}>
                  <div className="flex h-16 w-16 items-center justify-center rounded-full border-2 border-accent-gold bg-black/60 shadow-[0_0_20px_rgba(217,174,75,0.5)]">
                    <ManagerCrest crestId={matchWinner?.crestId} size="lg" />
                  </div>
                </LaurelWreath>

                <div className="mt-3 inline-flex items-center gap-2 rounded-full border border-accent-gold/60 bg-accent-gold/20 px-3.5 py-1 shadow-[0_0_15px_rgba(217,174,75,0.25)] animate-pulse">
                  <Flame className="h-3.5 w-3.5 text-accent-gold" />
                  <span className="text-xs font-black uppercase tracking-[0.25em] text-accent-gold">
                    FINAL ROUND OUTCOME
                  </span>
                </div>

                <h2 className="mt-2 font-display text-2xl sm:text-3xl lg:text-4xl font-black uppercase tracking-tight text-white drop-shadow-[0_2px_12px_rgba(0,0,0,0.9)]">
                  MATCH 3 SECURED BY{" "}
                  <span className="text-accent-gold block sm:inline mt-1 sm:mt-0 font-display">
                    {matchWinner?.name}
                  </span>
                </h2>

                {/* National Identity Badge for Match 3 Winner */}
                <div className="mt-2 inline-flex items-center gap-2 rounded-full border border-accent-gold/30 bg-black/50 px-3.5 py-1 shadow-xs backdrop-blur-xs">
                  <ManagerCrest crestId={matchWinner?.crestId} size="xs" />
                  <span className="text-xs font-black uppercase tracking-wider text-accent-gold">
                    {matchWinnerCrest.name}
                  </span>
                </div>

                {/* Suspense Teaser: Points Concealed */}
                <div className="mt-4 inline-flex items-center gap-2 rounded-full border border-accent-gold/40 bg-black/60 px-4 py-1.5 shadow-sm backdrop-blur-xs animate-pulse">
                  <ShieldAlert className="h-4 w-4 text-accent-gold" />
                  <span className="text-xs font-black uppercase tracking-widest text-accent-gold font-sans">
                    CUMULATIVE TOURNAMENT STANDINGS LOCKED
                  </span>
                </div>

                {/* Masked Series Points Display */}
                <div className="mt-3 flex flex-col items-center">
                  <div className="flex items-baseline gap-2">
                    <span className="font-mono text-4xl sm:text-5xl lg:text-6xl font-black tracking-widest text-accent-gold/40 drop-shadow-[0_4px_20px_rgba(217,174,75,0.2)] animate-pulse">
                      ???.?
                    </span>
                    <span className="text-xs sm:text-sm font-black uppercase tracking-widest text-white/60">
                      POINTS CONCEALED
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-accent-gold/80 font-medium">
                    Did {matchWinner?.name}&apos;s Match 3 victory shift the series championship?
                  </p>
                </div>

                {/* Tease Podium with Points Masked */}
                {result?.scores && result.scores.length >= 3 && (
                  <div className="mt-6 flex items-end justify-center gap-3 sm:gap-6 w-full max-w-md pt-3 border-t border-accent-gold/20">
                    {/* Rank 2 */}
                    <div className="flex flex-col items-center flex-1">
                      <ManagerCrest
                        crestId={result.scores[1]?.crestId}
                        size="xs"
                        className="mb-1"
                      />
                      <span className="font-display text-xs font-bold text-white truncate max-w-[100px]">
                        {result.scores[1]?.name}
                      </span>
                      <span className="text-[10px] text-accent-gold/80 font-bold truncate max-w-[90px]">
                        {getCrestById(result.scores[1]?.crestId || "lion").name}
                      </span>
                      <span className="font-mono text-xs font-black text-white/40 tracking-wider">
                        ???.? pts
                      </span>
                      <div
                        className="mt-1 flex h-14 w-full flex-col items-center justify-center rounded-t-lg bg-black/50 border-t-2 text-xs font-black text-white/80"
                        style={{
                          borderTopColor: getCrestById(result.scores[1]?.crestId || "lion").color,
                          boxShadow: `0 -4px 12px ${getCrestById(result.scores[1]?.crestId || "lion").color}25`,
                        }}
                      >
                        2nd
                      </div>
                    </div>

                    {/* Rank 1 */}
                    <div className="flex flex-col items-center flex-1">
                      <ManagerCrest crestId={matchWinner?.crestId} size="sm" className="mb-1" />
                      <span className="font-display text-xs font-black text-accent-gold truncate max-w-[110px]">
                        {matchWinner?.name}
                      </span>
                      <span className="text-[10px] text-accent-gold font-bold truncate max-w-[100px]">
                        {matchWinnerCrest.name}
                      </span>
                      <span className="font-mono text-xs font-black text-accent-gold/50 tracking-wider">
                        ???.? pts
                      </span>
                      <div
                        className="mt-1 flex h-20 w-full flex-col items-center justify-center rounded-t-xl bg-black/60 border-t-2 text-sm font-black text-accent-gold shadow-[0_-6px_20px_rgba(217,174,75,0.4)]"
                        style={{
                          borderTopColor: matchWinnerCrest.color,
                        }}
                      >
                        <Flame className="h-4 w-4 mb-0.5 text-accent-gold" />
                        M3 Winner
                      </div>
                    </div>

                    {/* Rank 3 */}
                    <div className="flex flex-col items-center flex-1">
                      <ManagerCrest
                        crestId={result.scores[2]?.crestId}
                        size="xs"
                        className="mb-1"
                      />
                      <span className="font-display text-xs font-bold text-white truncate max-w-[100px]">
                        {result.scores[2]?.name}
                      </span>
                      <span className="text-[10px] text-accent-gold/80 font-bold truncate max-w-[90px]">
                        {getCrestById(result.scores[2]?.crestId || "lion").name}
                      </span>
                      <span className="font-mono text-xs font-black text-white/40 tracking-wider">
                        ???.? pts
                      </span>
                      <div
                        className="mt-1 flex h-10 w-full flex-col items-center justify-center rounded-t-lg bg-black/50 border-t-2 text-xs font-black text-white/80"
                        style={{
                          borderTopColor: getCrestById(result.scores[2]?.crestId || "lion").color,
                          boxShadow: `0 -4px 12px ${getCrestById(result.scores[2]?.crestId || "lion").color}25`,
                        }}
                      >
                        3rd
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          ) : isGrandChampionBanner ? (
            /* ========================================================
               PHASE 2: TACTICAL DECRYPT & SHOCKWAVE SLAM (8.0s+)
               - The Shockwave: expanding gold ring scaling to 500% over 600ms
               - The Slam: banner scales from 1.10 to 1.0 with spring bezier
               - The Score Decryptor: 1.5s rapid cycling, then aggressive lock-in
               ======================================================== */
            <div className="relative">
              {/* The Shockwave: Rapidly expanding gold circle behind the banner */}
              {isTournamentComplete && revealPhase === 2 && (
                <div
                  key="shockwave-ring"
                  className="pointer-events-none absolute left-1/2 top-1/2 h-64 w-64 rounded-full border-2 border-accent-gold z-0"
                  style={{
                    animation: "shockwaveExpand 0.6s cubic-bezier(0.1, 0.9, 0.2, 1) forwards",
                  }}
                  aria-hidden="true"
                />
              )}

              {/* The Slam: Champion Banner scaling down with spring effect */}
              <div
                className="relative z-10 flex flex-col justify-between overflow-hidden rounded-2xl border-2 border-accent-gold/50 bg-gradient-to-r from-black via-[#2A2410] to-black p-6 sm:p-8 shadow-[0_20px_50px_rgba(217,174,75,0.35),0_0_40px_rgba(0,0,0,0.9)]"
                style={{
                  animation:
                    "shockwaveSlam 0.5s cubic-bezier(0.175, 0.885, 0.32, 1.275) forwards, goldGlowPulse 4s ease-in-out infinite 0.5s",
                }}
              >
                {/* Ambient gold radial glows */}
                <div
                  className="pointer-events-none absolute -top-24 -left-20 h-72 w-72 rounded-full blur-3xl opacity-45"
                  style={{
                    background: "radial-gradient(circle, var(--accent-gold) 0%, transparent 70%)",
                  }}
                />
                <div
                  className="pointer-events-none absolute -top-24 -right-20 h-72 w-72 rounded-full blur-3xl opacity-45"
                  style={{ background: "radial-gradient(circle, #E5C365 0%, transparent 70%)" }}
                />

                <div className="relative z-10 flex flex-col items-center text-center">
                  {/* Heraldic Laurel Wreath with Grand Champion Crest */}
                  <LaurelWreath size={42}>
                    <div className="flex h-16 w-16 items-center justify-center rounded-full border-2 border-accent-gold bg-black/60 shadow-[0_0_25px_rgba(217,174,75,0.6)]">
                      <ManagerCrest crestId={champion.crestId} size="lg" />
                    </div>
                  </LaurelWreath>

                  <div className="mt-3 inline-flex items-center gap-2 rounded-full border border-accent-gold/60 bg-accent-gold/20 px-3.5 py-1 shadow-[0_0_15px_rgba(217,174,75,0.25)]">
                    <Crown className="h-3.5 w-3.5 text-accent-gold" />
                    <span className="text-xs font-black uppercase tracking-[0.25em] text-accent-gold">
                      GRAND TOURNAMENT CHAMPION
                    </span>
                  </div>

                  {/* THE TROPHY DROP ANIMATION: Champion Name */}
                  <h2
                    className="mt-2 font-display text-4xl sm:text-5xl lg:text-6xl font-black uppercase tracking-tight text-white drop-shadow-[0_2px_15px_rgba(0,0,0,0.9)]"
                    style={{
                      animation: "trophyDrop 0.8s cubic-bezier(0.34, 1.56, 0.64, 1) forwards",
                    }}
                  >
                    {champion.name}
                  </h2>

                  {/* National Identity Badge */}
                  <div className="mt-2 inline-flex items-center gap-2 rounded-full border border-accent-gold/30 bg-black/50 px-3.5 py-1 shadow-xs backdrop-blur-xs">
                    <ManagerCrest crestId={champion.crestId} size="xs" />
                    <span className="text-xs font-black uppercase tracking-wider text-accent-gold">
                      {championCrest.name}
                    </span>
                  </div>

                  {/* Narrative: Match 3 Score as secondary text */}
                  <div className="mt-3 text-xs font-bold uppercase tracking-wider text-accent-gold/90 bg-black/40 px-3.5 py-1 rounded-full border border-accent-gold/20 font-sans tabular-nums">
                    Match 3 Score:{" "}
                    <span className="text-white font-mono font-black">
                      {championMatchScore.toFixed(1)}
                    </span>{" "}
                    pts • Cumulative Series Winner
                  </div>

                  {/* THE "SLOT-MACHINE" SCORE DECRYPTOR & LOCK-IN */}
                  <div
                    className="mt-3 flex flex-col items-center"
                    style={{
                      animation: isScoreLocked
                        ? "scoreLock 0.45s cubic-bezier(0.175, 0.885, 0.32, 1.275)"
                        : "trophyDrop 0.9s cubic-bezier(0.34, 1.56, 0.64, 1) forwards",
                    }}
                  >
                    <div className="flex items-baseline gap-2">
                      <span
                        className={`font-display text-5xl sm:text-6xl lg:text-7xl font-black tabular-nums transition-colors duration-150 ${
                          isDecrypting
                            ? "text-accent-gold/90 font-mono tracking-widest drop-shadow-[0_0_25px_rgba(217,174,75,0.9)] animate-pulse"
                            : "text-accent-gold drop-shadow-[0_4px_25px_rgba(217,174,75,0.5)]"
                        }`}
                      >
                        {displayScore.toFixed(1)}
                      </span>
                      <span className="text-xs sm:text-sm font-black uppercase tracking-widest text-white/80">
                        {isDecrypting ? "DECRYPTING..." : "FINAL SERIES TOTAL"}
                      </span>
                    </div>

                    {/* Decrypting / Locked Status Indicator Badge */}
                    {isDecrypting && (
                      <div className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-accent-gold/50 bg-accent-gold/20 px-3.5 py-1 text-[11px] font-black uppercase tracking-widest text-accent-gold shadow-[0_0_15px_rgba(217,174,75,0.3)] animate-pulse font-mono">
                        <Sparkles className="h-3.5 w-3.5" />
                        <span>CALCULATING SERIES CHAMPION • 1.5s AUDIT</span>
                      </div>
                    )}
                    {isScoreLocked && (
                      <div className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-accent-gold/60 bg-black/60 px-3.5 py-1 text-[11px] font-black uppercase tracking-wider text-accent-gold shadow-xs backdrop-blur-xs">
                        <CheckCircle2 className="h-3.5 w-3.5 text-accent-gold" />
                        <span>OFFICIAL SERIES SCORE LOCKED</span>
                      </div>
                    )}
                  </div>

                  {/* Grand Finale Podium with Grand Total and Match 3 scores */}
                  {leaderboardScores.length >= 3 && (
                    <div className="mt-6 flex items-end justify-center gap-3 sm:gap-6 w-full max-w-md pt-3 border-t border-accent-gold/20">
                      {/* Rank 2 */}
                      <div className="flex flex-col items-center flex-1">
                        <ManagerCrest
                          crestId={leaderboardScores[1]?.crestId}
                          size="xs"
                          className="mb-1"
                        />
                        <span className="font-display text-xs font-bold text-white truncate max-w-[100px]">
                          {leaderboardScores[1]?.name}
                        </span>
                        <span className="text-[10px] text-accent-gold/80 font-bold truncate max-w-[90px]">
                          {getCrestById(leaderboardScores[1]?.crestId || "lion").name}
                        </span>
                        <span className="font-mono text-xs font-black text-white tabular-nums">
                          {leaderboardScores[1]?.finalScore.toFixed(1)} pts
                        </span>
                        <span className="text-[9px] text-accent-gold/80 font-medium tabular-nums">
                          M3:{" "}
                          {matchScoresMap
                            .get(leaderboardScores[1]?.id || leaderboardScores[1]?.name || "")
                            ?.finalScore.toFixed(1) ?? "—"}
                        </span>
                        <div
                          className="mt-1 flex h-14 w-full flex-col items-center justify-center rounded-t-lg bg-black/50 border-t-2 text-xs font-black text-white/80"
                          style={{
                            borderTopColor: getCrestById(leaderboardScores[1]?.crestId || "lion")
                              .color,
                            boxShadow: `0 -4px 12px ${getCrestById(leaderboardScores[1]?.crestId || "lion").color}25`,
                          }}
                        >
                          2nd
                        </div>
                      </div>

                      {/* Rank 1 (Center Tall) */}
                      <div className="flex flex-col items-center flex-1">
                        <ManagerCrest crestId={champion.crestId} size="sm" className="mb-1" />
                        <span className="font-display text-xs font-black text-accent-gold truncate max-w-[110px]">
                          {champion.name}
                        </span>
                        <span className="text-[10px] text-accent-gold font-bold truncate max-w-[100px]">
                          {championCrest.name}
                        </span>
                        <span className="font-mono text-xs font-black text-white tabular-nums">
                          {champion.finalScore.toFixed(1)} pts
                        </span>
                        <span className="text-[9px] text-accent-gold font-bold tabular-nums">
                          M3: {championMatchScore.toFixed(1)}
                        </span>
                        <div
                          className="mt-1 flex h-20 w-full flex-col items-center justify-center rounded-t-xl bg-black/60 border-t-2 text-sm font-black text-accent-gold shadow-[0_-6px_20px_rgba(217,174,75,0.4)]"
                          style={{
                            borderTopColor: championCrest.color,
                          }}
                        >
                          <Trophy className="h-4 w-4 mb-0.5 text-accent-gold" />
                          1st
                        </div>
                      </div>

                      {/* Rank 3 */}
                      <div className="flex flex-col items-center flex-1">
                        <ManagerCrest
                          crestId={leaderboardScores[2]?.crestId}
                          size="xs"
                          className="mb-1"
                        />
                        <span className="font-display text-xs font-bold text-white truncate max-w-[100px]">
                          {leaderboardScores[2]?.name}
                        </span>
                        <span className="text-[10px] text-accent-gold/80 font-bold truncate max-w-[90px]">
                          {getCrestById(leaderboardScores[2]?.crestId || "lion").name}
                        </span>
                        <span className="font-mono text-xs font-black text-white tabular-nums">
                          {leaderboardScores[2]?.finalScore.toFixed(1)} pts
                        </span>
                        <span className="text-[9px] text-accent-gold/80 font-medium tabular-nums">
                          M3:{" "}
                          {matchScoresMap
                            .get(leaderboardScores[2]?.id || leaderboardScores[2]?.name || "")
                            ?.finalScore.toFixed(1) ?? "—"}
                        </span>
                        <div
                          className="mt-1 flex h-10 w-full flex-col items-center justify-center rounded-t-lg bg-black/50 border-t-2 text-xs font-black text-white/80"
                          style={{
                            borderTopColor: getCrestById(leaderboardScores[2]?.crestId || "lion")
                              .color,
                            boxShadow: `0 -4px 12px ${getCrestById(leaderboardScores[2]?.crestId || "lion").color}25`,
                          }}
                        >
                          3rd
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Authoritative 100% Skill-Based Scoring Breakdown */}
                  <div className="mt-5 w-full max-w-lg rounded-xl border border-accent-gold/25 bg-black/40 p-3">
                    <div className="flex items-center justify-between text-xs mb-1.5 flex-wrap gap-1">
                      <span className="text-xs font-bold uppercase tracking-wider text-accent-gold/90">
                        Scoring Breakdown ({selectedScore.name})
                      </span>
                      <div className="flex items-center gap-2 font-mono text-xs font-bold text-white">
                        <span>Skill Contribution: {skillContribution.toFixed(1)} PTS</span>
                        <span className="text-white/40">|</span>
                        <span className="text-accent-gold">
                          Total Score: {selectedScore.finalScore.toFixed(1)} PTS
                        </span>
                      </div>
                    </div>

                    <div className="flex h-2.5 w-full overflow-hidden rounded-full border border-accent-gold/30 bg-black/60">
                      <div
                        className="bg-primary h-full w-full transition-all duration-300"
                        title="100% Squad Skill Contribution"
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            /* Standard Match & Intermediate Match Banner (Forest Block Variant) */
            <Panel
              variant="block"
              padding="lg"
              className="relative flex flex-col justify-between overflow-hidden shadow-lg"
            >
              {/* Ambient glows */}
              <div
                className="pointer-events-none absolute -top-24 -left-20 h-64 w-64 rounded-full blur-3xl opacity-30"
                style={{
                  background: "radial-gradient(circle, var(--accent-gold) 0%, transparent 70%)",
                }}
              />
              <div
                className="pointer-events-none absolute -top-24 -right-20 h-64 w-64 rounded-full blur-3xl opacity-30"
                style={{
                  background: "radial-gradient(circle, var(--on-block) 0%, transparent 70%)",
                }}
              />

              <div className="relative z-10 flex flex-col items-center text-center">
                {/* Heraldic Laurel Wreath with Champion Franchise Crest */}
                <LaurelWreath size={38}>
                  <div className="flex h-14 w-14 items-center justify-center rounded-full border-2 border-accent-gold/50 bg-black/30 shadow-md">
                    <ManagerCrest crestId={champion.crestId} size="lg" />
                  </div>
                </LaurelWreath>

                <span className="mt-2 text-xs font-bold uppercase tracking-[0.25em] text-accent-gold">
                  {isTournament ? `MATCH ${currentMatchNum} RESULT` : "Match Champion"}
                </span>

                <h2 className="mt-1 font-display text-3xl sm:text-4xl lg:text-5xl font-black uppercase tracking-tight text-on-block">
                  {champion.name}
                </h2>

                {/* National Identity Badge */}
                <div className="mt-1.5 inline-flex items-center gap-2 rounded-full border border-white/20 bg-black/40 px-3 py-1 shadow-xs backdrop-blur-xs">
                  <ManagerCrest crestId={champion.crestId} size="xs" />
                  <span className="text-xs font-black uppercase tracking-wider text-accent-gold">
                    {championCrest.name}
                  </span>
                </div>

                {/* Animated Match Count-up Score + Intermediate Cumulative Series Badge */}
                <div className="mt-2 flex flex-col items-center">
                  <div className="flex items-baseline gap-1.5">
                    <span className="font-display text-4xl sm:text-5xl font-black tabular-nums text-accent-gold">
                      {displayScore.toFixed(1)}
                    </span>
                    <span className="text-xs font-bold uppercase tracking-widest text-on-block/70">
                      {isTournament ? "MATCH POINTS" : "PTS TOTAL"}
                    </span>
                  </div>

                  {/* Intermediate Match Cumulative Series Score Badge (Only Match 2 & Match 3) */}
                  {isTournament && currentMatchNum >= 2 && (
                    <div className="mt-2.5 inline-flex items-center gap-2 rounded-full border border-accent-gold/40 bg-black/40 px-3.5 py-1 shadow-sm backdrop-blur-xs">
                      <Trophy className="h-3.5 w-3.5 text-accent-gold" />
                      <span className="text-xs font-black uppercase tracking-wider text-accent-gold font-sans tabular-nums">
                        SERIES TOTAL: {championSeriesTotal.toFixed(1)} PTS
                      </span>
                    </div>
                  )}
                </div>

                {/* 3+ Managers Podium with National Block Colors & Crests */}
                {leaderboardScores.length >= 3 && (
                  <div className="mt-5 flex items-end justify-center gap-3 sm:gap-6 w-full max-w-md pt-2 border-t border-on-block/15">
                    {/* Rank 2 */}
                    <div className="flex flex-col items-center flex-1">
                      <ManagerCrest
                        crestId={leaderboardScores[1]?.crestId}
                        size="xs"
                        className="mb-1"
                      />
                      <span className="font-display text-xs font-bold text-on-block truncate max-w-[100px]">
                        {leaderboardScores[1]?.name}
                      </span>
                      <span className="text-[10px] text-accent-gold/80 font-bold truncate max-w-[90px]">
                        {getCrestById(leaderboardScores[1]?.crestId || "lion").name}
                      </span>
                      <span className="font-mono text-xs text-on-block/75 tabular-nums">
                        {leaderboardScores[1]?.finalScore.toFixed(1)}
                      </span>
                      <div
                        className="mt-1 flex h-14 w-full flex-col items-center justify-center rounded-t-lg bg-black/35 border-t-2 text-xs font-black"
                        style={{
                          borderTopColor: getCrestById(leaderboardScores[1]?.crestId || "lion")
                            .color,
                          boxShadow: `0 -4px 12px ${getCrestById(leaderboardScores[1]?.crestId || "lion").color}25`,
                        }}
                      >
                        2nd
                      </div>
                    </div>

                    {/* Rank 1 (Center Tall) */}
                    <div className="flex flex-col items-center flex-1">
                      <ManagerCrest crestId={champion.crestId} size="sm" className="mb-1" />
                      <span className="font-display text-xs font-black text-accent-gold truncate max-w-[110px]">
                        {champion.name}
                      </span>
                      <span className="text-[10px] text-accent-gold font-bold truncate max-w-[100px]">
                        {championCrest.name}
                      </span>
                      <span className="font-mono text-xs font-black text-on-block tabular-nums">
                        {champion.finalScore.toFixed(1)}
                      </span>
                      <div
                        className="mt-1 flex h-20 w-full flex-col items-center justify-center rounded-t-xl bg-black/40 border-t-2 text-sm font-black text-accent-gold shadow-sm"
                        style={{
                          borderTopColor: championCrest.color,
                          boxShadow: `0 -6px 16px ${championCrest.color}35`,
                        }}
                      >
                        <Trophy className="h-4 w-4 mb-0.5 text-accent-gold" />
                        1st
                      </div>
                    </div>

                    {/* Rank 3 */}
                    <div className="flex flex-col items-center flex-1">
                      <ManagerCrest
                        crestId={leaderboardScores[2]?.crestId}
                        size="xs"
                        className="mb-1"
                      />
                      <span className="font-display text-xs font-bold text-on-block truncate max-w-[100px]">
                        {leaderboardScores[2]?.name}
                      </span>
                      <span className="text-[10px] text-accent-gold/80 font-bold truncate max-w-[90px]">
                        {getCrestById(leaderboardScores[2]?.crestId || "lion").name}
                      </span>
                      <span className="font-mono text-xs text-on-block/75 tabular-nums">
                        {leaderboardScores[2]?.finalScore.toFixed(1)}
                      </span>
                      <div
                        className="mt-1 flex h-10 w-full flex-col items-center justify-center rounded-t-lg bg-black/35 border-t-2 text-xs font-black"
                        style={{
                          borderTopColor: getCrestById(leaderboardScores[2]?.crestId || "lion")
                            .color,
                          boxShadow: `0 -4px 12px ${getCrestById(leaderboardScores[2]?.crestId || "lion").color}25`,
                        }}
                      >
                        3rd
                      </div>
                    </div>
                  </div>
                )}

                {/* Authoritative 100% Skill-Based Scoring Breakdown */}
                <div className="mt-5 w-full max-w-lg rounded-xl border border-on-block/15 bg-black/20 p-3">
                  <div className="flex items-center justify-between text-xs mb-1.5 flex-wrap gap-1">
                    <span className="text-xs font-bold uppercase tracking-wider text-on-block/75">
                      Scoring Breakdown ({selectedScore.name})
                    </span>
                    <div className="flex items-center gap-2 font-mono text-xs font-bold text-on-block">
                      <span>Skill Contribution: {skillContribution.toFixed(1)} PTS</span>
                      <span className="text-on-block/40">|</span>
                      <span className="text-accent-gold">
                        Total Score: {selectedScore.finalScore.toFixed(1)} PTS
                      </span>
                    </div>
                  </div>

                  <div className="flex h-2.5 w-full overflow-hidden rounded-full border border-white/10 bg-black/30">
                    <div
                      className="bg-primary h-full w-full transition-all duration-300"
                      title="100% Squad Skill Contribution"
                    />
                  </div>
                </div>
              </div>
            </Panel>
          )}
        </section>

        {/* ========================================================
            LOWER DASHBOARD WRAPPER: THE ENVIRONMENTAL SPOTLIGHT
            Drops opacity to 30% and adds grayscale for 3 seconds on Phase 2
           ======================================================== */}
        <div
          className={`flex flex-col gap-5 transition-all duration-1000 ease-out ${
            isSpotlightActive
              ? "opacity-30 grayscale pointer-events-none"
              : "opacity-100 grayscale-0"
          }`}
        >
          {/* ========================================================
              2-COLUMN SECTION: STANDINGS & SQUAD INSIGHTS
             ======================================================== */}
          <div className="grid grid-cols-12 gap-5 items-start">
            {/* LEFT COLUMN: STANDINGS & RADAR (4 of 12 cols) */}
            <section className="results-stagger-2 col-span-12 lg:col-span-4 flex flex-col gap-4">
              {/* Standings Table with Crests and Consistent Units */}
              <Panel
                variant="raised"
                headerTitle={
                  isTournament
                    ? isTournamentComplete
                      ? revealPhase < 2
                        ? "Standings (Audit Mode)"
                        : "Tournament Final Standings"
                      : currentMatchNum >= 2
                        ? "Series Standings"
                        : "Match 1 Standings"
                    : "Final Standings"
                }
                headerIcon={<Trophy className="h-4 w-4" />}
                headerSubtitle={
                  isTournamentComplete && revealPhase < 2
                    ? "Standings locked until Grand Champion reveal"
                    : isTournament && currentMatchNum >= 2 && !isGrandChampionBanner
                      ? `Match ${currentMatchNum} scores & cumulative series totals`
                      : "Select manager to inspect squad"
                }
                padding="sm"
              >
                <div className="flex flex-col gap-2">
                  {leaderboardScores.map((score, idx) => {
                    const isSelected = score.name === selectedScore.name;
                    const isWinner = idx === 0;
                    const crest = getCrestById(score.crestId || "lion");

                    const matchScore = matchScoresMap.get(score.id || score.name);
                    const cumScore = cumulativeScoresMap.get(score.id || score.name);
                    const currentMatchFinalScore = matchScore
                      ? matchScore.finalScore
                      : score.finalScore;
                    const seriesTotalScore = cumScore ? cumScore.finalScore : score.finalScore;

                    const sRaw = score.skillScore || 0;

                    return (
                      <button
                        key={score.id || score.name}
                        type="button"
                        onClick={() => setSelectedPlayerName(score.name)}
                        className={`flex flex-col justify-between rounded-xl border p-2.5 text-left transition-all cursor-pointer ${
                          isSelected
                            ? "border-2 border-primary bg-primary/10 shadow-xs ring-1 ring-primary/30"
                            : "border-border bg-surface hover:bg-surface-raised"
                        }`}
                        style={{
                          borderLeftColor: crest.color,
                          borderLeftWidth: "4px",
                        }}
                      >
                        <div className="flex items-center justify-between w-full">
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full font-mono text-xs font-black ${
                                isWinner ? "bg-accent-gold text-ink" : "bg-border text-text"
                              }`}
                            >
                              {idx + 1}
                            </span>
                            <ManagerCrest crestId={score.crestId} size="sm" />
                            <div className="truncate">
                              <span className="font-display text-xs font-bold text-text truncate block leading-tight">
                                {score.name}
                              </span>
                              <span className="text-xs text-text-muted font-medium">
                                {crest.name}
                              </span>
                            </div>
                          </div>

                          {/* Distinct score presentation per mode */}
                          {isTournamentComplete && revealPhase < 2 ? (
                            /* Phase 0 & Phase 1: STRICTLY MASK ALL POINTS AND MATH */
                            <div className="flex flex-col items-end shrink-0 ml-2 text-right gap-0.5">
                              <div className="flex items-baseline gap-1">
                                <span className="font-mono text-sm font-black text-accent-gold/40 tracking-wider animate-pulse">
                                  ???.?
                                </span>
                                <span className="text-[10px] font-black uppercase tracking-wider text-text-muted">
                                  Match
                                </span>
                              </div>
                              <div className="inline-flex items-center gap-1 rounded bg-accent-gold/10 px-1.5 py-0.5 border border-accent-gold/20">
                                <span className="text-[9px] font-black uppercase tracking-wider text-accent-gold/70">
                                  Series
                                </span>
                                <span className="font-mono text-[11px] font-black text-accent-gold/40 tracking-wider animate-pulse">
                                  ???.? pts
                                </span>
                              </div>
                            </div>
                          ) : isTournament && currentMatchNum >= 2 && !isGrandChampionBanner ? (
                            /* Intermediate Match 2 & Match 3 (Step 2): Strict separation between Match Score & Series Total */
                            <div className="flex flex-col items-end shrink-0 ml-2 text-right gap-0.5">
                              <div className="flex items-baseline gap-1">
                                <span className="font-mono text-sm font-black text-text tabular-nums">
                                  {currentMatchFinalScore.toFixed(1)}
                                </span>
                                <span className="text-[10px] font-black uppercase tracking-wider text-text-muted">
                                  Match
                                </span>
                              </div>
                              <div className="inline-flex items-center gap-1 rounded bg-accent-gold/15 px-1.5 py-0.5 border border-accent-gold/30">
                                <span className="text-[9px] font-black uppercase tracking-wider text-accent-gold/90">
                                  Series
                                </span>
                                <span className="font-mono text-[11px] font-black text-accent-gold tabular-nums">
                                  {seriesTotalScore.toFixed(1)} pts
                                </span>
                              </div>
                            </div>
                          ) : isGrandChampionBanner ? (
                            /* Grand Champion (Step 3 / Phase 2): Series Total is Primary */
                            <div className="flex flex-col items-end shrink-0 ml-2 text-right gap-0.5">
                              <div className="flex items-baseline gap-1">
                                <span className="font-mono text-sm font-black text-accent-gold tabular-nums">
                                  {seriesTotalScore.toFixed(1)}
                                </span>
                                <span className="text-[10px] font-black uppercase tracking-wider text-accent-gold/80">
                                  Total
                                </span>
                              </div>
                              <span className="text-[10px] font-bold text-text-muted font-mono tabular-nums">
                                M3: {currentMatchFinalScore.toFixed(1)} pts
                              </span>
                            </div>
                          ) : (
                            /* Match 1 or Quick Match: Single clean score */
                            <div className="flex items-baseline gap-1 shrink-0 ml-2">
                              <span className="font-mono text-sm font-black text-text tabular-nums">
                                {score.finalScore.toFixed(1)}
                              </span>
                              <span className="text-[10px] font-black uppercase tracking-wider text-text-muted">
                                PTS
                              </span>
                            </div>
                          )}
                        </div>

                        {/* Consistent Raw + Weighted Label / Masked during audit */}
                        <div className="mt-1.5 flex items-center justify-between text-[11px] text-text-muted border-t border-border/40 pt-1 font-mono tabular-nums">
                          {isTournamentComplete && revealPhase < 2 ? (
                            <>
                              <span className="text-accent-gold/60 font-sans text-[10px] font-bold uppercase tracking-wider animate-pulse">
                                Audit in Progress
                              </span>
                              <span className="text-text-muted/50 font-sans text-[10px]">
                                Points Concealed
                              </span>
                            </>
                          ) : (
                            <>
                              <span>Skill Contribution: {sRaw.toFixed(1)} pts</span>
                              <span className="font-sans text-[10px] font-bold uppercase tracking-wider text-primary dark:text-accent-gold">
                                100% Skill
                              </span>
                            </>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </Panel>

              {/* TOURNAMENT LEDGER: Cumulative Math Across Matches (Only Match 2 & 3) */}
              {isTournament && currentMatchNum >= 2 && tournamentLedger.length > 0 && (
                <Panel
                  variant="raised"
                  headerTitle={
                    isTournamentComplete && revealPhase < 2
                      ? "Tournament Ledger (Locked)"
                      : "Tournament Ledger"
                  }
                  headerIcon={<Layers className="h-4 w-4 text-accent-gold" />}
                  headerSubtitle={
                    isTournamentComplete && revealPhase < 2
                      ? "Cumulative series math concealed during broadcast sequence"
                      : "Cumulative series math across matches"
                  }
                  padding="sm"
                >
                  <div className="flex flex-col gap-2">
                    {tournamentLedger.map((mgr, idx) => {
                      const crest = getCrestById(mgr.crestId || "lion");
                      const isLeading = idx === 0;

                      return (
                        <div
                          key={mgr.id || mgr.name}
                          className="dugout-row flex flex-col rounded-xl p-2.5 transition-all text-left"
                          style={{
                            borderLeft: `4px solid ${crest.color}`,
                          }}
                        >
                          {/* Top row: Manager name, crest, and final cumulative total */}
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <ManagerCrest crestId={mgr.crestId} size="xs" />
                              <span className="font-display text-xs font-bold text-text truncate">
                                {mgr.name}
                              </span>
                              <span className="text-[10px] text-text-muted font-medium truncate hidden sm:inline">
                                • {crest.name}
                              </span>
                            </div>
                            <div className="flex items-baseline gap-1 shrink-0 font-mono">
                              {isTournamentComplete && revealPhase < 2 ? (
                                <span className="text-xs font-black tracking-wider text-accent-gold/40 animate-pulse">
                                  ???.?
                                </span>
                              ) : (
                                <span
                                  className={`text-xs font-black tabular-nums ${isLeading ? "text-accent-gold" : "text-text"}`}
                                >
                                  {mgr.cumulativeTotal.toFixed(1)}
                                </span>
                              )}
                              <span className="text-[9px] font-bold uppercase tracking-wider text-text-muted">
                                pts
                              </span>
                            </div>
                          </div>

                          {/* Inset formula equation tray */}
                          <div className="summary-inset mt-1.5 flex items-center justify-between rounded-lg px-2.5 py-1 font-mono text-[11px] tabular-nums">
                            {isTournamentComplete && revealPhase < 2 ? (
                              <div className="flex items-center justify-between w-full text-text-muted">
                                <span className="text-[10px] font-sans font-bold uppercase text-accent-gold/70 tracking-wider animate-pulse">
                                  M1 & M2 logged • M3 pending reveal
                                </span>
                                <span className="text-accent-gold/40 font-mono font-black">
                                  = ???.?
                                </span>
                              </div>
                            ) : (
                              <>
                                <div className="flex items-center flex-wrap gap-1 text-text-muted">
                                  {mgr.matchBreakdown.map((mb, i) => (
                                    <React.Fragment key={mb.matchLabel}>
                                      {i > 0 && (
                                        <span className="text-text-muted/50 font-sans font-bold">
                                          +
                                        </span>
                                      )}
                                      <span className="font-semibold text-text">
                                        {mb.matchLabel}{" "}
                                        <span className="text-text-muted font-normal text-[10px]">
                                          ({mb.score.toFixed(1)})
                                        </span>
                                      </span>
                                    </React.Fragment>
                                  ))}
                                </div>
                                <div className="flex items-center gap-1 font-bold text-accent-gold ml-2 shrink-0">
                                  <span className="text-text-muted/50 font-sans">=</span>
                                  <span className="font-black">
                                    {mgr.cumulativeTotal.toFixed(1)}
                                  </span>
                                </div>
                              </>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </Panel>
              )}

              {/* Grouped Horizontal Squad Comparison Chart */}
              <Panel
                variant="base"
                headerTitle="Squad Comparison"
                headerIcon={<Sliders className="h-4 w-4" />}
                headerSubtitle="Tactical strengths across Batting, Power, Bowling & Fielding"
                padding="sm"
                className="flex flex-col"
              >
                <SquadComparisonChart series={multiSeriesRadarData} />
              </Panel>
            </section>

            {/* RIGHT COLUMN: SQUAD INSIGHTS, ROSTER GRID, HEAD-TO-HEAD (8 of 12 cols) */}
            <section className="results-stagger-3 col-span-12 lg:col-span-8 flex flex-col gap-4">
              {/* Squad Selector Chips for Reveal */}
              <div className="flex items-center gap-2 overflow-x-auto pb-1">
                <span className="text-xs font-bold uppercase tracking-wider text-text-muted shrink-0">
                  Inspecting Squad:
                </span>
                {leaderboardScores.map((score) => {
                  const isSelected = score.name === selectedScore.name;
                  const crest = getCrestById(score.crestId || "lion");

                  return (
                    <button
                      key={score.id || score.name}
                      type="button"
                      onClick={() => setSelectedPlayerName(score.name)}
                      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold transition-all cursor-pointer shrink-0 ${
                        isSelected
                          ? "bg-primary text-on-primary shadow-xs ring-1 ring-primary/40"
                          : "border border-border bg-surface hover:bg-surface-raised text-text-muted"
                      }`}
                    >
                      <ManagerCrest crestId={score.crestId} size="xs" />
                      <span>{score.name}</span>
                    </button>
                  );
                })}
              </div>

              {/* Insights: MVP, Biggest Steal, Vulnerability (Dominant Tactical Data Hierarchy) */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {/* Tile 1: Squad MVP */}
                <Panel
                  variant="base"
                  padding="sm"
                  className="flex flex-col justify-between border-accent-gold/40 bg-accent-gold/5 shadow-xs"
                >
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs font-bold uppercase tracking-wider text-accent-gold flex items-center gap-1.5">
                        <Flame className="h-4 w-4" />
                        <span>Squad MVP</span>
                      </span>
                      <span className="text-[10px] font-black uppercase tracking-wider bg-accent-gold/20 text-accent-gold px-2 py-0.5 rounded-full border border-accent-gold/30">
                        Top Impact
                      </span>
                    </div>

                    {/* Dominant Data Point Hero */}
                    <div className="flex items-baseline gap-1.5 mb-1.5">
                      <span className="font-display text-3xl sm:text-4xl font-black tabular-nums text-accent-gold leading-none">
                        {mvpRow ? mvpRow.contribution : "—"}
                      </span>
                      <span className="text-xs font-black uppercase tracking-wider text-accent-gold/80">
                        PTS
                      </span>
                    </div>

                    <h4 className="font-display text-sm font-black text-text truncate">
                      {mvpRow?.player.name || "N/A"}
                    </h4>
                    <p className="text-xs text-text-muted truncate">
                      {mvpRow ? getShortRoleLabel(mvpRow.roleLabel) : ""}
                    </p>
                  </div>

                  <div className="mt-3 flex items-center justify-between border-t border-accent-gold/20 pt-2 text-xs">
                    <span className="text-[11px] uppercase font-bold text-text-muted">
                      Role Suitability
                    </span>
                    <span className="font-display text-sm font-black tabular-nums text-accent-gold">
                      {mvpRow?.suitability || 0}% FIT
                    </span>
                  </div>
                </Panel>

                {/* Tile 2: Biggest Steal (Distinct from MVP) */}
                {stealRow ? (
                  <Panel
                    variant="base"
                    padding="sm"
                    className="flex flex-col justify-between border-primary/40 bg-primary/5 shadow-xs"
                  >
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-xs font-bold uppercase tracking-wider text-primary flex items-center gap-1.5">
                          <TrendingUp className="h-4 w-4" />
                          <span>Biggest Steal</span>
                        </span>
                        <span className="text-[10px] font-black uppercase tracking-wider bg-primary/20 text-primary px-2 py-0.5 rounded-full border border-primary/30">
                          Value Pick
                        </span>
                      </div>

                      {/* Dominant Data Point Hero */}
                      <div className="flex items-baseline gap-1.5 mb-1.5">
                        <span className="font-display text-3xl sm:text-4xl font-black tabular-nums text-primary leading-none">
                          +{stealRow.contribution}
                        </span>
                        <span className="text-xs font-black uppercase tracking-wider text-primary/80">
                          PTS
                        </span>
                      </div>

                      <h4 className="font-display text-sm font-black text-text truncate">
                        {stealRow.player.name}
                      </h4>
                      <p className="text-xs text-text-muted truncate">
                        {getShortRoleLabel(stealRow.roleLabel)} ({stealRow.player.overall} OVR)
                      </p>
                    </div>

                    <div className="mt-3 flex items-center justify-between border-t border-primary/20 pt-2 text-xs">
                      <span className="text-[11px] uppercase font-bold text-text-muted">
                        Efficiency
                      </span>
                      <span className="font-display text-sm font-black tabular-nums text-primary">
                        {stealRow.suitability}% FIT
                      </span>
                    </div>
                  </Panel>
                ) : null}

                {/* Tile 3: Vulnerability */}
                {weakestRow ? (
                  <Panel
                    variant="base"
                    padding="sm"
                    className="flex flex-col justify-between border-accent-live/40 bg-accent-live/5 shadow-xs"
                  >
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-xs font-bold uppercase tracking-wider text-accent-live flex items-center gap-1.5">
                          <ShieldAlert className="h-4 w-4" />
                          <span>Vulnerability</span>
                        </span>
                        <span className="text-[10px] font-black uppercase tracking-wider bg-accent-live/20 text-accent-live px-2 py-0.5 rounded-full border border-accent-live/30">
                          Tactical Leak
                        </span>
                      </div>

                      {/* Dominant Data Point Hero - Suitability Percentage */}
                      <div className="flex items-baseline gap-1.5 mb-1.5">
                        <span className="font-display text-3xl sm:text-4xl font-black tabular-nums text-accent-live leading-none">
                          {weakestRow.suitability}%
                        </span>
                        <span className="text-xs font-black uppercase tracking-wider text-accent-live/80">
                          FIT
                        </span>
                      </div>

                      <h4 className="font-display text-sm font-black text-text truncate">
                        {weakestRow.player.name}
                      </h4>
                      <p className="text-xs text-text-muted truncate">
                        {getShortRoleLabel(weakestRow.roleLabel)}
                      </p>
                    </div>

                    <div className="mt-3 flex items-center justify-between border-t border-accent-live/20 pt-2 text-xs">
                      <span className="text-[11px] uppercase font-bold text-text-muted">
                        Contribution
                      </span>
                      <span className="font-display text-sm font-black tabular-nums text-text-muted">
                        {weakestRow.contribution} PTS
                      </span>
                    </div>
                  </Panel>
                ) : null}
              </div>

              {/* Balanced Roster Grid with auto-fit */}
              <Panel
                variant="raised"
                headerTitle={`${selectedScore.name}'s Starting XI Roster`}
                headerSubtitle="Role-by-role suitability, OVR, and points contribution"
                headerIcon={<Crown className="h-4 w-4" />}
                padding="sm"
              >
                <div className="grid grid-cols-[repeat(auto-fit,minmax(210px,1fr))] gap-2.5">
                  {rows.map((r) => {
                    const Icon = ROLE_MAP.get(r.roleId) ? Shield : Crown;
                    return (
                      <div
                        key={r.roleId}
                        className="flex flex-col justify-between rounded-xl border border-border bg-surface p-3 shadow-2xs"
                      >
                        {/* Role Header with short display label and points on its own line */}
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-1.5 truncate">
                            <Icon className="h-3.5 w-3.5 text-primary shrink-0" />
                            <span className="font-display text-xs font-bold uppercase text-text truncate">
                              {getShortRoleLabel(r.roleLabel)}
                            </span>
                          </div>
                          <div className="flex flex-col items-end shrink-0 leading-none">
                            <span className="font-sans text-xs font-black text-accent-gold tabular-nums">
                              {r.contribution}
                            </span>
                            <span className="text-xs font-bold uppercase text-text-muted mt-0.5">
                              pts
                            </span>
                          </div>
                        </div>

                        {/* Player Row with Portrait, Flag & OVR */}
                        <div className="mt-2.5 flex items-center gap-2">
                          <PlayerImage
                            player={r.player}
                            variant="thumbnail"
                            aspectRatio="4/5"
                            className="w-9 rounded-md shrink-0 border border-border"
                            showInitials={false}
                          />
                          <div className="truncate min-w-0 flex-1">
                            <p className="font-display text-xs font-bold text-text truncate leading-tight">
                              {r.player.name}
                            </p>
                            <div className="flex items-center gap-1.5 mt-0.5">
                              <CountryFlag country={r.player.country} size="sm" />
                              <span className="text-xs text-text-muted font-sans tabular-nums truncate">
                                {r.player.overall} OVR • {r.player.country}
                              </span>
                            </div>
                          </div>
                        </div>

                        {/* Suitability Fit Bar */}
                        <div className="mt-2 pt-1 border-t border-border/40">
                          <FitBar score={r.suitability} size="sm" showLabel={true} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </Panel>

              {/* Head-to-Head Tactical Comparison Table */}
              <Panel
                variant="base"
                headerTitle="Head-to-Head Tactical Comparison"
                headerIcon={<Layers className="h-4 w-4" />}
                headerSubtitle="Side-by-side role placements and contributions"
                padding="sm"
              >
                <div className="overflow-x-auto w-full rounded-xl border border-border">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead className="bg-surface-raised border-b-2 border-border text-text">
                      <tr>
                        <th className="py-2.5 px-3 font-display font-black text-xs uppercase tracking-wider text-text bg-surface-raised">
                          Tactical Role
                        </th>
                        {leaderboardScores.map((score) => (
                          <th
                            key={score.id || score.name}
                            className="py-2.5 px-3 font-display font-bold text-xs text-text bg-surface-raised"
                          >
                            <div className="flex items-center gap-1.5 truncate">
                              <ManagerCrest crestId={score.crestId} size="xs" />
                              <span className="truncate">{score.name}</span>
                            </div>
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/60 bg-surface">
                      {draft.roleIds.map((roleId) => {
                        const rDef = ROLE_MAP.get(roleId);
                        return (
                          <tr key={roleId} className="hover:bg-surface-raised/60 transition-colors">
                            <td className="py-2.5 px-3 font-display font-bold text-text">
                              <span className="truncate">
                                {getShortRoleLabel(rDef?.label || roleId)}
                              </span>
                            </td>
                            {leaderboardScores.map((score) => {
                              const matchScore = matchScoresMap.get(score.id || score.name);
                              const playerRows =
                                score.rows && score.rows.length > 0
                                  ? score.rows
                                  : matchScore?.rows || [];
                              const rMatch = playerRows.find((row) => row.roleId === roleId);
                              return (
                                <td key={score.id || score.name} className="py-2.5 px-3">
                                  <span className="font-bold text-text truncate block max-w-[130px]">
                                    {rMatch?.player.name || "—"}
                                  </span>
                                  <span className="text-xs font-sans tabular-nums font-semibold text-accent-gold">
                                    {rMatch?.contribution || 0} pts ({rMatch?.suitability || 0}%
                                    fit)
                                  </span>
                                </td>
                              );
                            })}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </Panel>
            </section>
          </div>

          {(!isTournament || isTournamentComplete) && revealPhase === 2 && draft && (
            <ClaimSeatInvitationsPanel
              scope={isTournamentComplete ? "tournament" : "match"}
              targetId={isTournamentComplete ? saveState.tournamentId : saveState.matchId}
              participants={draft.participants}
              hostSeatIndex={draft.hostSeatIndex}
              isEligibleHost={isEligibleHost}
              isSaved={saveState.status === "saved"}
            />
          )}

          {/* ========================================================
            ACTION BAR (Fixed at bottom)
            Exit to Game Room (ghost), Rematch (primary) — Play Again removed
           ======================================================== */}
          <section className="results-stagger-4 shrink-0 flex flex-col sm:flex-row items-center justify-between gap-4 rounded-2xl border border-border bg-surface-raised p-4 shadow-sm">
            <div className="flex items-center gap-2 text-xs text-text-muted">
              <Trophy className="h-4 w-4 text-accent-gold" />
              <span>
                {isGrandChampionBanner
                  ? "Tournament Champion determined by cumulative 3-match series total."
                  : isTournamentComplete && revealPhase < 2
                    ? "Live Broadcast Sequencing • Standings audited and locked."
                    : "Match concluded under the official 100% Skill-Based Scoring System."}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-3 w-full sm:w-auto justify-end">
              <MatchSaveStatus
                isEligibleHost={isEligibleHost}
                saveState={saveState}
                onRetry={retrySave}
              />
              {isTournament && !isTournamentComplete ? (
                /* Matches 1 & 2: Next Tournament Match */
                <button
                  type="button"
                  onClick={handleNextMatch}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-full bg-accent-gold px-6 py-2.5 text-xs font-black uppercase tracking-wider text-ink shadow-sm hover:opacity-90 active:scale-95 cursor-pointer"
                >
                  <span>Next Tournament Match</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              ) : isTournamentComplete && revealPhase < 2 ? (
                /* Phase 0 & Phase 1: Suspense Status Indicator */
                <div className="inline-flex items-center gap-2 rounded-full border border-accent-gold/40 bg-accent-gold/15 px-5 py-2.5 text-xs font-black uppercase tracking-widest text-accent-gold shadow-[0_0_20px_rgba(217,174,75,0.25)] animate-pulse">
                  <Sparkles className="h-4 w-4" />
                  <span>
                    {revealPhase === 0
                      ? "Auditing Final Standings..."
                      : "Revealing Grand Tournament Champion..."}
                  </span>
                </div>
              ) : (
                /* Phase 2 (Grand Finale) & Quick Match */
                <>
                  {/* Secondary Ghost Action: Exit to Game Room */}
                  <button
                    type="button"
                    onClick={handleExitToHub}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-full border border-border bg-surface px-5 py-2.5 text-xs font-semibold uppercase tracking-wider text-text-muted hover:text-text hover:bg-surface-raised active:scale-95 cursor-pointer transition-colors"
                  >
                    <Home className="h-3.5 w-3.5" />
                    <span>Exit to Game Room</span>
                  </button>

                  {/* Primary Action: Rematch with previous match settings & managers */}
                  <button
                    type="button"
                    onClick={handleRematch}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-full bg-primary px-8 py-2.5 text-xs font-black uppercase tracking-widest text-on-primary shadow-sm hover:bg-block-2 active:scale-95 cursor-pointer transition-all"
                    title="Rematch with previous match settings & managers"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>{isTournament ? "New Tournament" : "Rematch"}</span>
                  </button>
                </>
              )}
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
