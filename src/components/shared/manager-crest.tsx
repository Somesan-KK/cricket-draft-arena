import React from "react";

export interface CrestDefinition {
  id: string;
  name: string;
  motto: string;
  color: string;
  onColor: string;
  borderGlow: string;
  bgBlockColor: string;
  shortCode: string;
}

export const MANAGER_CRESTS: CrestDefinition[] = [
  {
    id: "india",
    name: "India",
    motto: "BCCI Chakra & Gold Star",
    color: "#0084D1", // Indian Sky Blue
    bgBlockColor: "#0084D1",
    onColor: "#FFFFFF",
    borderGlow: "rgba(0, 132, 209, 0.5)",
    shortCode: "IND",
  },
  {
    id: "australia",
    name: "Australia",
    motto: "Green Shield & Southern Cross",
    color: "#F4DC11", // Australian Canary Yellow
    bgBlockColor: "#F4DC11",
    onColor: "#1A6836",
    borderGlow: "rgba(244, 220, 17, 0.5)",
    shortCode: "AUS",
  },
  {
    id: "england",
    name: "England",
    motto: "Crown & Three Lions Passant",
    color: "#1E4BB5", // Rich Royal Blue
    bgBlockColor: "#1E4BB5",
    onColor: "#FFFFFF",
    borderGlow: "rgba(30, 75, 181, 0.5)",
    shortCode: "ENG",
  },
  {
    id: "new-zealand",
    name: "New Zealand",
    motto: "Silver Fern Frond",
    color: "#23272A", // Charcoal / All-Black
    bgBlockColor: "#23272A",
    onColor: "#FFFFFF",
    borderGlow: "rgba(35, 39, 42, 0.5)",
    shortCode: "NZ",
  },
  {
    id: "pakistan",
    name: "Pakistan",
    motto: "Gold Star of the Crescent",
    color: "#008542", // Emerald Green
    bgBlockColor: "#008542",
    onColor: "#FFFFFF",
    borderGlow: "rgba(0, 133, 66, 0.5)",
    shortCode: "PAK",
  },
  {
    id: "west-indies",
    name: "West Indies",
    motto: "Palm, Wickets & Sun Shield",
    color: "#790038", // Windies Maroon
    bgBlockColor: "#790038",
    onColor: "#FFFFFF",
    borderGlow: "rgba(121, 0, 56, 0.5)",
    shortCode: "WI",
  },
  {
    id: "sri-lanka",
    name: "Sri Lanka",
    motto: "Golden Lion of Ceylon with Sword",
    color: "#0B254E", // Deep Sapphire
    bgBlockColor: "#0B254E",
    onColor: "#FFFFFF",
    borderGlow: "rgba(11, 37, 78, 0.5)",
    shortCode: "SL",
  },
  {
    id: "south-africa",
    name: "South Africa",
    motto: "Protea Crest & National Band",
    color: "#007749", // Vibrant Springbok Green
    bgBlockColor: "#007749",
    onColor: "#FFFFFF",
    borderGlow: "rgba(0, 119, 73, 0.5)",
    shortCode: "SA",
  },
];

const ALIAS_MAP: Record<string, string> = {
  lion: "india",
  falcon: "australia",
  wolf: "england",
  bull: "new-zealand",
  dragon: "pakistan",
  panther: "west-indies",
  shark: "sri-lanka",
  phoenix: "south-africa",
};

export const CRICKET_VOCABULARY_NAMES = [
  "The Skipper",
  "Night Watchman",
  "Third Man",
  "Silly Point",
  "Square Leg",
  "Deep Cover",
  "Long On",
  "Fine Leg",
];

export function getCrestById(crestId?: string | null | undefined): CrestDefinition {
  if (!crestId) return MANAGER_CRESTS[0]!;
  const resolvedId = ALIAS_MAP[crestId] || crestId;
  return (
    MANAGER_CRESTS.find((c) => c.id === resolvedId) ||
    MANAGER_CRESTS[0]!
  );
}

export interface ManagerCrestProps {
  crestId?: string | undefined;
  size?: ("xs" | "sm" | "md" | "lg" | "xl") | undefined;
  className?: string | undefined;
  showRim?: boolean | undefined;
}

const SIZE_MAP = {
  xs: "w-6 h-4 rounded-sm",
  sm: "w-7 h-4.5 rounded-sm",
  md: "w-9 h-6 rounded-sm",
  lg: "w-12 h-8 rounded",
  xl: "w-16 h-10.5 rounded",
};

export const NATION_FLAGS: Record<string, string> = {
  india: "/Indiaflag.webp",
  australia: "/AustraliaFlag.webp",
  england: "/Englandflag.webp",
  "new-zealand": "/Newzealandflag.webp",
  pakistan: "/Pakistanflag.webp",
  "south-africa": "/Southafricaflag.webp",
  "sri-lanka": "/Srilankaflag.webp",
  "west-indies": "/WestIndiesflag.webp",
};

// Aliased to NATION_FLAGS for compatibility if imported anywhere
export const NATION_LOGOS = NATION_FLAGS;

/**
 * NationalFlagMicroBadge — Premium micro-badge container for national flags
 * Enforces crisp corners, translucent bezel, and physical depth drop shadow.
 */
export function NationalFlagMicroBadge({
  flagSrc,
  altText,
  size = "md",
  className = "",
}: {
  flagSrc: string;
  altText: string;
  size?: "xs" | "sm" | "md" | "lg" | "xl";
  className?: string;
}) {
  const sizeClass = SIZE_MAP[size];

  return (
    <div
      className={`relative inline-flex items-center justify-center shrink-0 overflow-hidden border border-white/20 shadow-[0_2px_4px_rgba(0,0,0,0.15)] ring-1 ring-white/10 ${sizeClass} ${className}`}
    >
      <img
        src={flagSrc}
        alt={altText}
        className="w-full h-full object-cover select-none pointer-events-none"
        loading="eager"
      />
    </div>
  );
}

/**
 * Clean National Emblems wrapped inside flat rectangular flag cards
 */
export function NationalEmblem({
  nationId,
  isSmall = false,
  className = "",
}: {
  nationId: string;
  isSmall?: boolean;
  className?: string;
}) {
  const resolved = ALIAS_MAP[nationId] || nationId;
  const flagSrc = NATION_FLAGS[resolved] || "/Indiaflag.webp";
  const nation = MANAGER_CRESTS.find((c) => c.id === resolved) || MANAGER_CRESTS[0]!;

  return (
    <div
      className={`overflow-hidden flex items-center justify-center ${
        isSmall
          ? "w-7 h-4.5 rounded-sm border border-white/20 shadow-[0_2px_4px_rgba(0,0,0,0.15)] ring-1 ring-white/10"
          : "w-24 h-16 sm:w-32 sm:h-20 rounded-md border border-white/20 shadow-[0_4px_12px_rgba(0,0,0,0.25)]"
      } ${className}`}
    >
      <img
        src={flagSrc}
        alt={`${nation.name} Flag`}
        className="w-full h-full object-cover select-none pointer-events-none"
        loading="eager"
      />
    </div>
  );
}

/**
 * ManagerCrest Badge — Premium Raised Micro-Badge Flag
 * Displays the national flag inside a strict container with crisp corners,
 * translucent bezel rim (border-white/20), and tactile drop shadow.
 */
export function ManagerCrest({
  crestId = "india",
  size = "md",
  className = "",
  showRim = true,
}: ManagerCrestProps) {
  const crest = getCrestById(crestId);
  const sizeClass = SIZE_MAP[size];
  const flagSrc = NATION_FLAGS[crest.id] || "/Indiaflag.webp";

  return (
    <div
      className={`relative inline-flex items-center justify-center shrink-0 overflow-hidden border border-white/20 shadow-[0_2px_4px_rgba(0,0,0,0.15)] ring-1 ring-white/10 ${sizeClass} ${className}`}
      title={crest.name}
      aria-label={crest.name}
    >
      <img
        src={flagSrc}
        alt={`${crest.name} Flag`}
        className="w-full h-full object-cover select-none pointer-events-none"
        loading="eager"
      />
    </div>
  );
}

/**
 * NationalBlockCard: Recreates the exact flat-design rectangular card
 * with rich national background color (blue, yellow, springbok green, etc.),
 * angled drop shadow, and a premium flat rectangular flag card.
 */
export function NationalBlockCard({
  nation,
  isSelected,
  isTaken,
  takenByName,
  onClick,
}: {
  nation: CrestDefinition;
  isSelected: boolean;
  isTaken: boolean;
  takenByName?: string | undefined;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      disabled={isTaken}
      onClick={onClick}
      className={`relative flex flex-col justify-between overflow-hidden rounded-2xl p-4 text-left transition-all duration-200 cursor-pointer group h-44 sm:h-52 ${
        isSelected
          ? "ring-4 ring-accent-gold shadow-2xl scale-[1.02] z-10"
          : isTaken
          ? "opacity-45 cursor-not-allowed grayscale-[20%]"
          : "hover:scale-[1.01] hover:shadow-xl"
      }`}
      style={{
        backgroundColor: nation.bgBlockColor,
      }}
    >
      {/* 45-degree Angled Long Shadow Overlay */}
      <div
        className="pointer-events-none absolute inset-0 select-none overflow-hidden"
        style={{
          background:
            "linear-gradient(135deg, transparent 40%, rgba(0, 0, 0, 0.28) 75%, rgba(0, 0, 0, 0.45) 100%)",
        }}
      />

      {/* Top Header: Nation Name */}
      <div className="relative z-10 flex items-center justify-between w-full">
        <span
          className="font-display text-sm sm:text-base font-black tracking-wide"
          style={{
            color: nation.id === "australia" ? "#1A6836" : "#FFFFFF",
          }}
        >
          {nation.name}
        </span>

        {isSelected && (
          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-accent-gold text-ink font-black text-xs shadow-md">
            ✓
          </span>
        )}

        {isTaken && (
          <span className="text-[10px] font-bold uppercase tracking-wider bg-black/50 text-white px-2 py-0.5 rounded-full backdrop-blur-xs">
            Taken
          </span>
        )}
      </div>

      {/* Center Flat-Design Flag inside premium rectangular card */}
      <div className="relative z-10 flex items-center justify-center flex-1 my-1">
        <div className="w-24 h-16 sm:w-32 sm:h-20 rounded-md overflow-hidden border border-white/20 shadow-[0_4px_12px_rgba(0,0,0,0.25)] transition-transform duration-200 group-hover:scale-105 flex items-center justify-center">
          <img
            src={NATION_FLAGS[nation.id] || "/Indiaflag.webp"}
            alt={`${nation.name} Flag`}
            className="w-full h-full object-cover select-none pointer-events-none"
            loading="eager"
          />
        </div>
      </div>

      {/* Bottom Subtitle / Claimed Status */}
      <div className="relative z-10">
        <span
          className="text-[11px] font-semibold truncate block opacity-85"
          style={{
            color: nation.id === "australia" ? "#1A6836" : "#FFFFFF",
          }}
        >
          {isTaken && takenByName ? `Assigned to ${takenByName}` : nation.motto}
        </span>
      </div>
    </button>
  );
}
