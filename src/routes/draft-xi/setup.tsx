import React, { useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import {
  Users,
  Shield,
  Crown,
  Zap,
  Target,
  Sparkles,
  Disc,
  Wind,
  Layers,
  Crosshair,
  UserCheck,
  Plus,
  Minus,
  Check,
  ArrowRight,
  Dices,
  GripVertical,
  AlertCircle,
  Trophy,
  ChevronUp,
  ChevronDown,
  Swords,
  Medal,
} from "lucide-react";
import { useDraft, getLastSavedMatchConfig } from "@/engine/draft-xi/store";
import {
  ROLES,
  ROLE_MAP,
  MIN_ROLES,
  MAX_ROLES,
  MIN_PARTICIPANTS,
  MAX_PARTICIPANTS,
  DEFAULT_ROLE_IDS,
} from "@/engine/draft-xi/roles";
import { PLAYERS } from "@/engine/draft-xi/players";
import { type SetupConfig, type ManagerProfile } from "@/engine/draft-xi/types";
import {
  ManagerCrest,
  NationalBlockCard,
  MANAGER_CRESTS,
  CRICKET_VOCABULARY_NAMES,
  getCrestById,
} from "@/components/shared/manager-crest";
import { PageHeader } from "@/components/shared/page-header";
import { ScenicBackdrop } from "@/components/shared/scenic-backdrop";
import { Panel } from "@/components/shared/panel";
import { useAuth } from "@/components/auth/auth-provider";

export const Route = createFileRoute("/draft-xi/setup")({
  component: DraftXISetup,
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

// 3 Tactical Bands
const BATTING_ROLES = ["opener-striker", "opener-non-striker", "middle-order", "finisher"];
const BOWLING_ROLES = ["spinner", "seamer", "death-bowler"];
const LEADERSHIP_ROLES = ["captain", "wicketkeeper", "all-rounder", "fielder"];

const PRESETS = [
  {
    id: "quick5",
    label: "Quick 5",
    roleIds: ["captain", "opener-striker", "middle-order", "spinner", "death-bowler"],
  },
  {
    id: "classic11",
    label: "Classic 11",
    roleIds: ROLES.map((r) => r.id),
  },
  {
    id: "batting",
    label: "Batting Heavy",
    roleIds: [
      "captain",
      "opener-striker",
      "opener-non-striker",
      "middle-order",
      "finisher",
      "wicketkeeper",
      "all-rounder",
    ],
  },
  {
    id: "bowling",
    label: "Bowler's Paradise",
    roleIds: [
      "captain",
      "spinner",
      "seamer",
      "death-bowler",
      "all-rounder",
      "fielder",
      "wicketkeeper",
    ],
  },
];

function derivePresetSummary(roleIds: string[]): string {
  const bat = roleIds.filter((id) => BATTING_ROLES.includes(id)).length;
  const bowl = roleIds.filter((id) => BOWLING_ROLES.includes(id)).length;
  const lead = roleIds.filter((id) => LEADERSHIP_ROLES.includes(id)).length;
  const parts: string[] = [];
  if (bat > 0) parts.push(`${bat} batting`);
  if (bowl > 0) parts.push(`${bowl} bowling`);
  if (lead > 0) parts.push(`${lead} specialist`);
  return parts.join(" • ");
}

const ATTRIBUTE_LABELS: Record<string, string> = {
  bat: "Bat",
  power: "Power",
  anchor: "Anchor",
  seam: "Seam",
  spin: "Spin",
  death: "Death",
  keep: "Keep",
  captaincy: "Captain",
  fielding: "Field",
};

export function DraftXISetup() {
  const navigate = useNavigate();
  const { startMatch } = useDraft();
  const { user } = useAuth();

  // Load saved config for Rematch if available
  const [mode, setMode] = useState<"quick" | "tournament">(() => {
    const saved = getLastSavedMatchConfig();
    return saved?.mode ?? "quick";
  });

  const [managers, setManagers] = useState<ManagerProfile[]>(() => {
    const saved = getLastSavedMatchConfig();
    if (saved?.managers && saved.managers.length >= MIN_PARTICIPANTS) {
      return saved.managers;
    }
    // Generate default managers with distinct crests and dynamic Player N placeholders
    return [
      {
        id: "mgr-1",
        name: saved?.participantNames?.[0] || "",
        crestId: "india",
      },
      {
        id: "mgr-2",
        name: saved?.participantNames?.[1] || "",
        crestId: "australia",
      },
    ];
  });

  const [selectedRoleIds, setSelectedRoleIds] = useState<string[]>(() => {
    const saved = getLastSavedMatchConfig();
    return saved?.selectedRoleIds ?? DEFAULT_ROLE_IDS;
  });

  const [hostSeatIndex, setHostSeatIndex] = useState<number>(() => {
    const saved = getLastSavedMatchConfig();
    const count = saved?.managers?.length ?? MIN_PARTICIPANTS;
    const savedSeat = saved?.hostSeatIndex;
    if (
      typeof savedSeat === "number" &&
      Number.isInteger(savedSeat) &&
      savedSeat >= 0 &&
      savedSeat < count
    ) {
      return savedSeat;
    }
    return 0;
  });

  const [openCrestPickerIndex, setOpenCrestPickerIndex] = useState<number | null>(null);
  const [isStarting, setIsStarting] = useState(false);

  const managerCount = managers.length;

  const handleCountChange = (delta: number) => {
    const newCount = Math.max(MIN_PARTICIPANTS, Math.min(MAX_PARTICIPANTS, managerCount + delta));
    if (newCount === managerCount) return;

    setManagers((prev) => {
      const next = [...prev];
      if (newCount > prev.length) {
        for (let i = prev.length; i < newCount; i++) {
          // Find first unused crest
          const usedCrests = new Set(next.map((m) => m.crestId));
          const availableCrest =
            MANAGER_CRESTS.find((c) => !usedCrests.has(c.id))?.id ||
            MANAGER_CRESTS[i % MANAGER_CRESTS.length]!.id;

          next.push({
            id: `mgr-${i + 1}`,
            name: "",
            crestId: availableCrest,
          });
        }
      } else {
        next.length = newCount;
      }
      return next;
    });

    if (hostSeatIndex >= newCount) {
      setHostSeatIndex(0);
    }
  };

  const handleNameChange = (index: number, newName: string) => {
    setManagers((prev) => {
      const next = [...prev];
      if (next[index]) {
        next[index] = { ...next[index]!, name: newName };
      }
      return next;
    });
  };

  const handleRandomizeName = (index: number) => {
    setManagers((prev) => {
      const next = [...prev];
      const usedNames = new Set(next.map((m, i) => (i === index ? "" : m.name.toLowerCase())));
      const available = CRICKET_VOCABULARY_NAMES.filter((n) => !usedNames.has(n.toLowerCase()));
      const pool = available.length > 0 ? available : CRICKET_VOCABULARY_NAMES;
      const randomName = pool[Math.floor(Math.random() * pool.length)]!;
      if (next[index]) {
        next[index] = { ...next[index]!, name: randomName };
      }
      return next;
    });
  };

  const handleCrestSelect = (index: number, crestId: string) => {
    setManagers((prev) => {
      const next = [...prev];
      if (next[index]) {
        next[index] = { ...next[index]!, crestId };
      }
      return next;
    });
    setOpenCrestPickerIndex(null);
  };

  const toggleRole = (roleId: string) => {
    setSelectedRoleIds((prev) => {
      if (prev.includes(roleId)) {
        if (prev.length <= MIN_ROLES) return prev;
        return prev.filter((id) => id !== roleId);
      }
      if (prev.length >= MAX_ROLES) return prev;
      return [...prev, roleId];
    });
  };

  const applyPreset = (presetRoleIds: string[]) => {
    setSelectedRoleIds([...presetRoleIds]);
  };

  const moveRole = (index: number, direction: "up" | "down") => {
    const newIndex = direction === "up" ? index - 1 : index + 1;
    if (newIndex < 0 || newIndex >= selectedRoleIds.length) return;
    setSelectedRoleIds((prev) => {
      const copy = [...prev];
      const temp = copy[index]!;
      copy[index] = copy[newIndex]!;
      copy[newIndex] = temp;
      return copy;
    });
  };

  const validRoles = selectedRoleIds.length >= MIN_ROLES && selectedRoleIds.length <= MAX_ROLES;
  const totalPicks = managerCount * selectedRoleIds.length;
  const poolSufficient = totalPicks <= PLAYERS.length;
  const validHostSeat =
    !user ||
    (Number.isInteger(hostSeatIndex) && hostSeatIndex >= 0 && hostSeatIndex < managerCount);
  const canStart = validRoles && poolSufficient && validHostSeat;

  const handleStart = () => {
    if (!canStart || isStarting) return;
    setIsStarting(true);
    const config: SetupConfig = {
      mode,
      managers: managers.map((m, i) => ({
        id: m.id || `mgr-${i + 1}`,
        name: m.name.trim() || `Player ${i + 1}`,
        crestId: m.crestId,
      })),
      selectedRoleIds,
      hostUserId: user?.id ?? null,
      hostSeatIndex: user ? hostSeatIndex : null,
    };
    startMatch(config);
    navigate({ to: "/draft-xi/game" });
  };

  // Used crest IDs for picker filtering
  const usedCrestSet = new Set(managers.map((m) => m.crestId));

  return (
    <div className="relative flex min-h-dvh flex-col bg-bg text-text selection:bg-primary/20">
      <ScenicBackdrop />

      {/* Header (64px) with matching fluid padding */}
      <PageHeader
        backTo="/hub"
        backLabel="Game Room"
        title="Match Setup"
        subtitle="Tactical Match Configuration"
        badge="Draft Room"
        hideGlobalNav
      />

      {/* Main Fluid 3-Column Body */}
      <main className="fluid-page-container flex flex-1 flex-col py-3 sm:py-4">
        <div className="grid flex-1 grid-cols-12 gap-4 lg:gap-5 items-stretch">
          {/* ========================================================
              LEFT COLUMN: FORMAT, MANAGERS, PRESETS (~28% width)
             ======================================================== */}
          <section className="col-span-12 lg:col-span-4 xl:col-span-3 flex flex-col gap-3 min-h-0">
            {/* Match Format Card */}
            {/* Match Format Card */}
            <Panel
              variant="raised"
              headerTitle="Match Format"
              headerIcon={<Trophy className="h-4 w-4" />}
              padding="sm"
              className="shrink-0"
            >
              <div className="grid grid-cols-2 gap-2.5 items-stretch">
                {/* Quick Match Card */}
                <button
                  type="button"
                  onClick={() => setMode("quick")}
                  className={`relative flex flex-col justify-between rounded-xl p-2.5 sm:p-3 text-left cursor-pointer ${
                    mode === "quick" ? "setup-card-pressed" : "setup-card-raised"
                  }`}
                >
                  <div className="flex items-center justify-between gap-1 mb-1">
                    <div className="flex items-center gap-1.5 truncate">
                      <Trophy className="h-3.5 w-3.5 text-accent-gold shrink-0" />
                      <span className="font-display text-xs font-black uppercase tracking-wider text-text truncate">
                        Quick Match
                      </span>
                    </div>
                    {mode === "quick" && (
                      <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-accent-gold text-ink text-xs font-black">
                        <Check className="h-2.5 w-2.5 stroke-[3]" />
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-text-muted leading-tight mb-2">
                    Single decisive fixture with instant champions.
                  </p>
                  <div className="flex flex-wrap gap-1">
                    <span className="inline-block rounded-xs bg-surface-raised px-1.5 py-0.5 text-[10px] font-bold text-text-muted">
                      1 Fixture
                    </span>
                    <span className="inline-block rounded-xs bg-surface-raised px-1.5 py-0.5 text-[10px] font-bold text-text-muted">
                      Direct Result
                    </span>
                  </div>
                </button>

                {/* Tournament Card */}
                <button
                  type="button"
                  onClick={() => setMode("tournament")}
                  className={`relative flex flex-col justify-between rounded-xl p-2.5 sm:p-3 text-left cursor-pointer ${
                    mode === "tournament" ? "setup-card-pressed" : "setup-card-raised"
                  }`}
                >
                  <div className="flex items-center justify-between gap-1 mb-1">
                    <div className="flex items-center gap-1.5 truncate">
                      <Medal className="h-3.5 w-3.5 text-accent-gold shrink-0" />
                      <span className="font-display text-xs font-black uppercase tracking-wider text-text truncate">
                        Tournament
                      </span>
                    </div>
                    {mode === "tournament" && (
                      <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-accent-gold text-ink text-xs font-black">
                        <Check className="h-2.5 w-2.5 stroke-[3]" />
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-text-muted leading-tight mb-2">
                    Best-of-three series with cumulative standings.
                  </p>
                  <div className="flex items-center gap-1">
                    <span className="h-2 w-2 rounded-full bg-accent-gold" />
                    <span className="h-2 w-2 rounded-full bg-accent-gold" />
                    <span className="h-2 w-2 rounded-full bg-accent-gold" />
                    <span className="ml-1 text-[10px] font-bold text-text-muted">3 Series</span>
                  </div>
                </button>
              </div>
            </Panel>

            {/* THE DUGOUT Card */}
            <Panel
              variant="raised"
              headerTitle="THE DUGOUT"
              headerIcon={<Users className="h-4 w-4" />}
              padding="sm"
              className="flex-1 flex flex-col justify-between"
              headerAction={
                <div className="flex items-center gap-1.5 rounded-full bg-surface px-2 py-0.5 setup-card-raised">
                  <button
                    type="button"
                    onClick={() => handleCountChange(-1)}
                    disabled={managerCount <= MIN_PARTICIPANTS}
                    className="p-0.5 text-text-muted hover:text-text disabled:opacity-30 cursor-pointer"
                    aria-label="Decrease participants"
                  >
                    <Minus className="h-3 w-3" />
                  </button>
                  <span className="px-1 font-display text-xs font-black tabular-nums text-text">
                    {managerCount}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCountChange(1)}
                    disabled={managerCount >= MAX_PARTICIPANTS}
                    className="p-0.5 text-text-muted hover:text-text disabled:opacity-30 cursor-pointer"
                    aria-label="Increase participants"
                  >
                    <Plus className="h-3 w-3" />
                  </button>
                </div>
              }
            >
              <div
                className={`grid gap-2 pr-1 ${managerCount > 4 ? "grid-cols-2" : "grid-cols-1"}`}
              >
                {managers.map((m, idx) => {
                  const crest = getCrestById(m.crestId);
                  const isPickerOpen = openCrestPickerIndex === idx;
                  const defaultLabel = `Player ${idx + 1}`;

                  return (
                    <div
                      key={m.id}
                      className="relative flex items-center gap-2.5 rounded-xl p-2 sm:p-2.5 dugout-row"
                      style={{ borderLeft: `3px solid ${crest.color}` }}
                    >
                      {/* Franchise Emblem Button / Selector Trigger */}
                      <button
                        type="button"
                        onClick={() => setOpenCrestPickerIndex(idx)}
                        className="relative group cursor-pointer focus:outline-none shrink-0"
                        title={`Select Franchise Identity (Currently: ${crest.name})`}
                        aria-label={`Select franchise identity for ${m.name || defaultLabel}`}
                      >
                        <ManagerCrest crestId={m.crestId} size="md" />
                        <span
                          className="absolute -bottom-1 -right-1 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-surface-raised text-[9px] text-text-muted group-hover:text-text"
                          style={{
                            boxShadow:
                              "-1px -1px 3px rgba(255,255,255,0.5), 1px 1px 3px rgba(12,42,31,0.08)",
                          }}
                        >
                          ▼
                        </span>
                      </button>

                      {/* Participant Name Input with Dynamic Placeholder */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5">
                          <input
                            type="text"
                            value={m.name}
                            onChange={(e) => handleNameChange(idx, e.target.value)}
                            placeholder={defaultLabel}
                            maxLength={22}
                            className="w-full bg-transparent text-xs font-bold text-text placeholder:text-text-muted/60 focus:outline-none leading-tight"
                            aria-label={`Name for participant ${idx + 1}`}
                          />
                          {user && idx === hostSeatIndex && (
                            <span
                              className="inline-flex items-center rounded-full border border-primary/35 bg-primary/15 px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wider text-primary shrink-0"
                              title="Your signed-in Willow Pavilion account seat"
                            >
                              YOU
                            </span>
                          )}
                          {user && idx !== hostSeatIndex && (
                            <button
                              type="button"
                              onClick={() => setHostSeatIndex(idx)}
                              className="inline-flex items-center rounded-full border border-border/80 bg-surface px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-text-muted hover:border-primary/40 hover:text-primary cursor-pointer transition-colors shrink-0"
                              title="Assign your account to this seat"
                              aria-label={`Assign your account to seat ${idx + 1}`}
                            >
                              Set You
                            </button>
                          )}
                        </div>
                        <div className="text-[10px] font-semibold text-text-muted truncate mt-0.5">
                          {crest.name}
                        </div>
                      </div>

                      {/* Randomizer Dice Button */}
                      <button
                        type="button"
                        onClick={() => handleRandomizeName(idx)}
                        className="p-1 rounded-md text-text-muted hover:text-text hover:bg-surface-raised cursor-pointer transition-colors shrink-0"
                        title="Roll random cricket name"
                        aria-label="Roll random name"
                      >
                        <Dices className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            </Panel>

            {/* Formation Presets Card */}
            <Panel
              variant="raised"
              headerTitle="Formation Presets"
              headerIcon={<Layers className="h-4 w-4" />}
              padding="sm"
              className="shrink-0"
            >
              <div className="grid grid-cols-2 gap-2 items-stretch">
                {PRESETS.map((p) => {
                  const isActive =
                    selectedRoleIds.length === p.roleIds.length &&
                    p.roleIds.every((id) => selectedRoleIds.includes(id));
                  const summary = derivePresetSummary(p.roleIds);

                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => applyPreset(p.roleIds)}
                      className={`group relative flex flex-col justify-between rounded-xl p-2 sm:p-2.5 text-left cursor-pointer ${
                        isActive ? "setup-card-pressed" : "setup-card-raised"
                      }`}
                      title={`Roles: ${p.roleIds.map((id) => ROLE_MAP.get(id)?.label).join(", ")}`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-display text-xs font-bold text-text">{p.label}</span>
                        {isActive && (
                          <span className="flex h-3.5 w-3.5 items-center justify-center rounded-full bg-accent-gold text-ink text-[10px] font-black">
                            ✓
                          </span>
                        )}
                      </div>
                      <div className="my-1 flex gap-1">
                        {p.roleIds.slice(0, 6).map((rId) => (
                          <span key={rId} className="h-1.5 w-1.5 rounded-full bg-accent-gold/70" />
                        ))}
                        {p.roleIds.length > 6 && (
                          <span className="text-[10px] text-text-muted leading-none">
                            +{p.roleIds.length - 6}
                          </span>
                        )}
                      </div>
                      <p className="text-[10px] font-semibold text-text-muted leading-tight">
                        {summary}
                      </p>
                    </button>
                  );
                })}
              </div>
            </Panel>
          </section>

          {/* ========================================================
              CENTRE COLUMN: TACTICAL ROLES IN 3 BANDS (~44% width)
              Cleaned up: visually grouped by subtle category backgrounds
              without heavy repetitive card borders
             ======================================================== */}
          <section className="col-span-12 lg:col-span-5 xl:col-span-6 flex flex-col min-h-0">
            <Panel
              variant="raised"
              headerTitle="Tactical Roles"
              headerIcon={<Shield className="h-4 w-4" />}
              padding="sm"
              className="flex-1 flex flex-col min-h-0"
              headerAction={
                <div className="flex items-center gap-2">
                  <span
                    className={`font-display text-xs font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${
                      validRoles
                        ? "bg-primary/10 text-primary"
                        : "bg-accent-live/15 text-accent-live"
                    }`}
                  >
                    {selectedRoleIds.length} / {ROLES.length} Selected
                  </span>
                </div>
              }
            >
              {/* Error banner if invalid */}
              {!validRoles && (
                <div className="mb-2 flex items-center gap-2 rounded-lg bg-accent-live/15 px-3 py-1.5 text-xs text-accent-live">
                  <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                  <span>
                    Choose between {MIN_ROLES} and {MAX_ROLES} tactical roles to start the draft.
                  </span>
                </div>
              )}

              {/* 3 Distinct Tactical Bands Grouped with subtle background containers */}
              <div className="flex-1 flex flex-col justify-between gap-2.5 min-h-0">
                {/* Band 1: Batting Roles */}
                <div className="flex-1 flex flex-col min-h-0 rounded-2xl p-2 sm:p-2.5 neu-band">
                  <div className="flex items-center justify-between mb-1.5 px-0.5">
                    <span className="text-xs font-bold uppercase tracking-[0.16em] text-primary">
                      Batting Units
                    </span>
                    <span className="text-[10px] font-bold text-text-muted">
                      {selectedRoleIds.filter((id) => BATTING_ROLES.includes(id)).length}/
                      {BATTING_ROLES.length} Selected
                    </span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 flex-1 min-h-0">
                    {BATTING_ROLES.map((roleId) => renderRoleCard(roleId))}
                  </div>
                </div>

                {/* Band 2: Bowling Roles */}
                <div className="flex-1 flex flex-col min-h-0 rounded-2xl p-2 sm:p-2.5 neu-band">
                  <div className="flex items-center justify-between mb-1.5 px-0.5">
                    <span className="text-xs font-bold uppercase tracking-[0.16em] text-text">
                      Bowling Attack
                    </span>
                    <span className="text-[10px] font-bold text-text-muted">
                      {selectedRoleIds.filter((id) => BOWLING_ROLES.includes(id)).length}/
                      {BOWLING_ROLES.length} Selected
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-2 flex-1 min-h-0">
                    {BOWLING_ROLES.map((roleId) => renderRoleCard(roleId))}
                  </div>
                </div>

                {/* Band 3: Leadership & Specialists */}
                <div className="flex-1 flex flex-col min-h-0 rounded-2xl p-2 sm:p-2.5 neu-band">
                  <div className="flex items-center justify-between mb-1.5 px-0.5">
                    <span className="text-xs font-bold uppercase tracking-[0.16em] text-accent-gold">
                      Specialists & Captaincy
                    </span>
                    <span className="text-[10px] font-bold text-text-muted">
                      {selectedRoleIds.filter((id) => LEADERSHIP_ROLES.includes(id)).length}/
                      {LEADERSHIP_ROLES.length} Selected
                    </span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 flex-1 min-h-0">
                    {LEADERSHIP_ROLES.map((roleId) => renderRoleCard(roleId))}
                  </div>
                </div>
              </div>
            </Panel>
          </section>

          {/* ========================================================
              RIGHT COLUMN: BOARD SLOT ORDER
              Redesigned: Lighter sage/ivory container with elevated
              cards and textured drag-handle icon (⋮⋮)
             ======================================================== */}
          <section className="col-span-12 lg:col-span-3 xl:col-span-3 flex flex-col min-h-0">
            <Panel
              variant="raised"
              headerTitle="Board Slot Order"
              headerIcon={<Crown className="h-4 w-4 text-accent-gold" />}
              padding="sm"
              className="flex-1 flex flex-col justify-between min-h-0"
            >
              <div>
                <p className="text-[11px] text-text-muted leading-relaxed mb-2">
                  Arranges role slots on your Strategic Board. Drag or use controls to reorder.
                </p>

                {/* Slots Reorder List - Individual elevated cards */}
                <div className="space-y-1.5 overflow-y-auto max-h-[38vh] pr-1">
                  {selectedRoleIds.map((roleId, index) => {
                    const role = ROLE_MAP.get(roleId);
                    const Icon = ROLE_ICONS[roleId] || Shield;

                    return (
                      <div
                        key={roleId}
                        className="group flex items-center justify-between rounded-xl p-2 sm:p-2.5 text-text slot-bar"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          {/* Numbered circular badge */}
                          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-accent-gold/15 font-display text-[11px] font-black text-accent-gold">
                            {index + 1}
                          </span>
                          <Icon className="h-4 w-4 text-primary shrink-0" />
                          <span className="truncate text-xs font-bold text-text">
                            {role?.label}
                          </span>
                        </div>

                        {/* Controls with distinct textured drag handle ⋮⋮ */}
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => moveRole(index, "up")}
                            disabled={index === 0}
                            className="p-1 rounded text-text-muted hover:text-text hover:bg-surface-raised disabled:opacity-20 cursor-pointer transition-colors"
                            aria-label={`Move ${role?.label} up`}
                          >
                            <ChevronUp className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => moveRole(index, "down")}
                            disabled={index === selectedRoleIds.length - 1}
                            className="p-1 rounded text-text-muted hover:text-text hover:bg-surface-raised disabled:opacity-20 cursor-pointer transition-colors"
                            aria-label={`Move ${role?.label} down`}
                          >
                            <ChevronDown className="h-3.5 w-3.5" />
                          </button>
                          {/* Distinct Textured Drag-Handle Icon (⋮⋮) */}
                          <div
                            className="flex items-center gap-0.5 px-1 py-0.5 rounded text-text-muted/60 group-hover:text-text-muted cursor-grab select-none transition-colors"
                            title="Drag to reorder"
                            aria-label="Reorder handle"
                          >
                            <span className="font-mono text-xs tracking-[-2px] font-black leading-none">
                              ⋮⋮
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Bottom Section: Turn Order Strip & Start CTA */}
              <div className="mt-3 pt-3 space-y-3">
                {/* Fixed Repeating Turn Order Strip */}
                <div>
                  <div className="flex items-center justify-between text-[11px] text-text-muted uppercase tracking-wider mb-1.5 font-bold">
                    <span>Draft Turn Order</span>
                    <span className="text-accent-gold font-black">Fixed Repeating</span>
                  </div>
                  <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                    {Array.from({ length: Math.min(3, selectedRoleIds.length) }).map((_, rIdx) => (
                      <div
                        key={rIdx}
                        className="flex items-center gap-1.5 rounded-lg px-2 py-1 shrink-0 turn-order-chip"
                      >
                        <span className="text-[11px] font-bold text-accent-gold mr-0.5">
                          R{rIdx + 1}:
                        </span>
                        {managers.map((m, mIdx) => {
                          const crest = getCrestById(m.crestId);
                          return (
                            <span
                              key={m.id}
                              className="inline-flex items-center justify-center rounded-full p-0.5 ring-1 ring-white/15 shadow-sm transition-transform hover:scale-110"
                              style={{ backgroundColor: crest.bgBlockColor }}
                              title={`${m.name.trim() || `Player ${mIdx + 1}`} (${crest.name})`}
                            >
                              <ManagerCrest crestId={m.crestId} size="xs" showRim={false} />
                            </span>
                          );
                        })}
                      </div>
                    ))}
                  </div>
                </div>

                {/* Match Summary */}
                <div className="flex items-center justify-between text-xs text-text-muted rounded-xl p-2 summary-inset">
                  <span>
                    Total Picks:{" "}
                    <strong className="text-accent-gold font-bold">{totalPicks}</strong>
                  </span>
                  <span>
                    Rounds:{" "}
                    <strong className="text-text font-bold">{selectedRoleIds.length}</strong>
                  </span>
                </div>

                {/* Primary Gold CTA */}
                <button
                  type="button"
                  onClick={handleStart}
                  disabled={!canStart || isStarting}
                  className="w-full flex items-center justify-center gap-2 rounded-full py-3 text-xs font-black uppercase tracking-wider cursor-pointer gold-cta-pill"
                >
                  {isStarting ? (
                    <span>Dealing Deck...</span>
                  ) : (
                    <>
                      <span>Start Draft</span>
                      <ArrowRight className="h-4 w-4" />
                    </>
                  )}
                </button>
              </div>
            </Panel>
          </section>
        </div>
      </main>

      {/* International Nations Selection Modal Overlay (Ref: image_9268d8.jpg) */}
      {(() => {
        if (openCrestPickerIndex === null) return null;
        const activeManager = managers[openCrestPickerIndex];
        if (!activeManager) return null;

        return (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/70 backdrop-blur-md animate-in fade-in duration-200"
            onClick={() => setOpenCrestPickerIndex(null)}
          >
            <div
              className="relative w-full max-w-4xl rounded-3xl p-5 sm:p-7 overflow-hidden flex flex-col max-h-[90vh] neu-modal"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Modal Header */}
              <div className="flex items-center justify-between pb-3.5 mb-4">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 rounded-2xl bg-primary/10 text-primary">
                    <Shield className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="font-display text-lg sm:text-xl font-black uppercase tracking-tight text-text">
                      International Nations Registry
                    </h3>
                    <p className="text-xs sm:text-sm text-text-muted">
                      Assign an international cricket identity for{" "}
                      <strong className="text-text font-bold">
                        {activeManager.name.trim() || `Player ${openCrestPickerIndex + 1}`}
                      </strong>
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setOpenCrestPickerIndex(null)}
                  className="h-9 w-9 rounded-full bg-surface text-text-muted hover:text-text flex items-center justify-center transition-colors cursor-pointer text-sm font-bold setup-card-raised"
                  aria-label="Close nation selector"
                >
                  ✕
                </button>
              </div>

              {/* 8-Nation Flat Block Cards Grid (2 rows of 4 columns matching reference image_9268d8.jpg) */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4 overflow-y-auto pr-1">
                {MANAGER_CRESTS.map((c) => {
                  const isSelected = c.id === activeManager.crestId;
                  const takenBy = managers.find(
                    (other, oIdx) => oIdx !== openCrestPickerIndex && other.crestId === c.id,
                  );

                  return (
                    <NationalBlockCard
                      key={c.id}
                      nation={c}
                      isSelected={isSelected}
                      isTaken={Boolean(takenBy)}
                      takenByName={
                        takenBy
                          ? takenBy.name || `Player ${managers.indexOf(takenBy) + 1}`
                          : undefined
                      }
                      onClick={() => handleCrestSelect(openCrestPickerIndex, c.id)}
                    />
                  );
                })}
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );

  function renderRoleCard(roleId: string) {
    const role = ROLE_MAP.get(roleId);
    if (!role) return null;
    const isSelected = selectedRoleIds.includes(roleId);
    const orderIndex = selectedRoleIds.indexOf(roleId);
    const Icon = ROLE_ICONS[roleId] || Shield;

    // Distinguish opening roles cleanly on two lines
    let displayTitle = role.label;
    let subtitleLine = "";
    if (roleId === "opener-striker") {
      displayTitle = "Opening Batsman";
      subtitleLine = "Striker";
    } else if (roleId === "opener-non-striker") {
      displayTitle = "Opening Batsman";
      subtitleLine = "Non-Striker";
    }

    const weights = Object.entries(role.weights).filter(([_, w]) => (w as number) > 0);

    return (
      <button
        key={roleId}
        type="button"
        onClick={() => toggleRole(roleId)}
        className={`group relative flex flex-col justify-between overflow-hidden rounded-xl p-2.5 text-left cursor-pointer h-full ${
          isSelected ? "role-toggle-pressed" : "role-toggle-raised"
        }`}
      >
        {/* Large Faded Watermark Icon */}
        <Icon className="absolute -bottom-2 -right-2 h-14 w-14 text-text/5 group-hover:text-text/10 transition-colors pointer-events-none" />

        {/* Top: Icon + Numbered badge or +Add */}
        <div className="flex items-center justify-between w-full">
          <Icon className={`h-4 w-4 ${isSelected ? "text-primary" : "text-text-muted"}`} />
          {isSelected ? (
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-primary text-on-primary font-display text-xs font-black shadow-xs">
              {orderIndex + 1}
            </span>
          ) : (
            <span className="text-xs font-bold text-text-muted group-hover:text-text">+ Add</span>
          )}
        </div>

        {/* Middle: Full Role Name on 2 lines */}
        <div className="my-1 z-10">
          <h4 className="font-display text-xs font-black uppercase tracking-tight text-text leading-tight">
            {displayTitle}
          </h4>
          {subtitleLine && (
            <span className="text-xs font-bold text-accent-gold block leading-tight">
              {subtitleLine}
            </span>
          )}
        </div>

        {/* Bottom: Mini Attribute Meters with Readable Words */}
        <div className="space-y-1 z-10 w-full mt-auto">
          {weights.slice(0, 2).map(([attr, weight]) => (
            <div key={attr} className="flex items-center justify-between text-xs gap-1">
              <span className="text-text-muted font-medium">{ATTRIBUTE_LABELS[attr] || attr}</span>
              <div className="h-1.5 w-12 rounded-full bg-border/60 overflow-hidden">
                <div
                  className="h-full bg-primary/70 rounded-full"
                  style={{ width: `${Math.min(100, (weight as number) * 100)}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </button>
    );
  }
}
