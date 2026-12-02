import type React from "react";
import { Lock, Shield } from "lucide-react";
import type { Player } from "@/engine/draft-xi/types";
import { CountryFlag } from "@/components/shared/country-flag";
import { PlayerImage } from "@/components/shared/player-image";

export interface OccupiedRoleCardProps {
  roleLabel: string;
  roleIcon?: React.ElementType;
  player: Player;
  compact?: boolean;
}

/**
 * Pavilion Player Collectible Card for occupied Strategic Board role slots.
 * Unified asymmetric horizontal composition that adapts cleanly from
 * 2-column (5-role) to 3-column (11-role) boards without squashing names.
 */
export function OccupiedRoleCard({
  roleLabel,
  roleIcon: RoleIcon = Shield,
  player,
  compact = false,
}: OccupiedRoleCardProps) {
  const nameParts = player.name.trim().split(" ");
  const firstName = nameParts.length > 1 ? nameParts.slice(0, -1).join(" ") : "";
  const lastName = nameParts[nameParts.length - 1] ?? player.name;
  const isLongSurname = lastName.length >= 9;

  return (
    <div
      className={`board-slot-occupied flex items-stretch justify-between rounded-2xl h-full min-h-0 relative select-none overflow-hidden ${
        compact ? "gap-2 p-2 sm:p-2.5" : "gap-2.5 sm:gap-3 p-2.5 sm:p-3"
      }`}
    >
      {/* Subtle heritage-gold top accent rule */}
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-[#B88B32]/70 via-[#B88B32]/25 to-transparent dark:from-[#B99143]/75 dark:via-[#B99143]/25 z-20"
        aria-hidden="true"
      />

      {/* LEFT: Unified Editorial Identity Zone */}
      <div className="relative z-10 flex flex-1 flex-col justify-between min-w-0 py-0.5">
        {/* Role Header */}
        <div className="flex items-start gap-1.5 min-w-0">
          <span
            className={`flex shrink-0 items-center justify-center rounded-md bg-[#103D2D]/10 dark:bg-[#111A16]/80 border border-[#B88B32]/30 dark:border-[#B99143]/35 ${
              compact ? "h-4 w-4 mt-0.5" : "h-5 w-5"
            }`}
          >
            <RoleIcon
              className={`${compact ? "h-2.5 w-2.5" : "h-3 w-3"} text-[#B88B32] dark:text-[#B99143]`}
            />
          </span>
          <span
            className={`font-display font-extrabold uppercase tracking-wider text-[#476D59] dark:text-[#B8C6BB] leading-tight line-clamp-2 ${
              compact ? "text-[9.5px] sm:text-[10px]" : "text-[10px] sm:text-[11px]"
            }`}
          >
            {roleLabel}
          </span>
        </div>

        {/* Player Identity: First Name, Dominant Surname, Country */}
        <div className="my-auto py-1 min-w-0">
          {firstName && (
            <span
              className={`block font-semibold tracking-wide text-[#476D59] dark:text-[#B8C6BB] leading-tight truncate ${
                compact ? "text-[10px] sm:text-[11px]" : "text-[11px] sm:text-xs"
              }`}
            >
              {firstName}
            </span>
          )}
          <h3
            className={`font-display font-black text-[#103D2D] dark:text-[#F3F1E8] leading-[1.05] tracking-tight uppercase ${
              compact
                ? isLongSurname
                  ? "text-sm sm:text-base"
                  : "text-base sm:text-lg"
                : isLongSurname
                  ? "text-base sm:text-lg lg:text-[19px]"
                  : "text-xl sm:text-2xl lg:text-[24px]"
            }`}
            title={player.name}
          >
            {lastName}
          </h3>

          <div className="flex items-center gap-1.5 mt-1 min-w-0">
            <div className="h-3 w-4.5 sm:h-3.5 sm:w-5 rounded-2xs overflow-hidden border border-[#103D2D]/18 dark:border-[#344A3B] shadow-2xs shrink-0">
              <CountryFlag country={player.country} size="sm" />
            </div>
            <span
              className={`font-semibold text-[#476D59] dark:text-[#B8C6BB] truncate ${
                compact ? "text-[10px] sm:text-[11px]" : "text-[11px] sm:text-xs"
              }`}
            >
              {player.country}
            </span>
          </div>
        </div>

        {/* Bottom Row: OVR Plaque & LOCKED Status */}
        <div className="flex items-center justify-between gap-1.5 pt-0.5">
          <div
            className={`inline-flex items-baseline gap-1 rounded-lg border border-[#B88B32]/35 dark:border-[#344A3B] bg-[#103D2D]/[0.06] dark:bg-[#111A16]/85 shrink-0 ${
              compact ? "px-1.5 py-0.5" : "px-2 py-0.5"
            }`}
          >
            <span className="text-[8.5px] font-extrabold uppercase tracking-widest text-[#8F681E] dark:text-[#B99143]">
              OVR
            </span>
            <span
              className={`font-display font-black text-[#103D2D] dark:text-[#F3F1E8] tabular-nums leading-none ${
                compact ? "text-xs sm:text-[13px]" : "text-sm sm:text-[15px]"
              }`}
            >
              {player.overall}
            </span>
          </div>

          <span
            className={`inline-flex items-center gap-0.5 font-extrabold uppercase tracking-wider text-[#8F681E] dark:text-[#B99143] shrink-0 ${
              compact ? "text-[8px]" : "text-[9px] tracking-widest"
            }`}
          >
            <Lock className="h-2.5 w-2.5 stroke-[2.5]" />
            <span>Locked</span>
          </span>
        </div>
      </div>

      {/* RIGHT: Clean Framed 4:5 Portrait */}
      <div
        className={`relative z-10 shrink-0 self-center ${
          compact
            ? "w-[64px] sm:w-[74px]"
            : "w-[34%] min-w-[84px] max-w-[122px]"
        }`}
      >
        <div className="w-full max-h-full aspect-[4/5] rounded-xl overflow-hidden border border-[#103D2D]/15 dark:border-[#344A3B] shadow-sm">
          <PlayerImage
            player={player}
            variant="portrait"
            aspectRatio="4/5"
            showInitials={false}
            className="h-full w-full border-0 rounded-none"
          />
        </div>
      </div>
    </div>
  );
}
