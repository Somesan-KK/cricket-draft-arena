import React from "react";
import { Globe } from "lucide-react";

interface CountryFlagProps {
  country: string;
  size?: "sm" | "md" | "lg";
  className?: string;
  showName?: boolean;
}

export function cleanCountryName(country: string): string {
  return country.replace(/\s*\(legend\)\s*/gi, "").trim();
}

/**
 * Country SVG Flag with clean vectors and subtle rounded border frame
 */
export function CountryFlag({
  country,
  size = "md",
  className = "",
  showName = false,
}: CountryFlagProps) {
  const cleanName = cleanCountryName(country);
  const c = cleanName.toLowerCase();

  const sizeClass =
    size === "sm"
      ? "w-4 h-2.5"
      : size === "lg"
      ? "w-7 h-4.5"
      : "w-5 h-3.5";

  let flagSvg: React.ReactNode = null;

  switch (c) {
    case "india":
      flagSvg = (
        <svg viewBox="0 0 30 20" className="w-full h-full object-cover">
          <rect width="30" height="20" fill="#FFFFFF" />
          <rect width="30" height="6.67" fill="#FF9933" />
          <rect y="13.33" width="30" height="6.67" fill="#138808" />
          <circle cx="15" cy="10" r="2.4" fill="none" stroke="#000088" strokeWidth="0.6" />
          <circle cx="15" cy="10" r="0.6" fill="#000088" />
        </svg>
      );
      break;

    case "australia":
      flagSvg = (
        <svg viewBox="0 0 30 20" className="w-full h-full object-cover">
          <rect width="30" height="20" fill="#00008B" />
          {/* Canton Union Jack mini */}
          <rect width="15" height="10" fill="#00247D" />
          <path d="M0 0L15 10M15 0L0 10" stroke="#FFFFFF" strokeWidth="2" />
          <path d="M0 0L15 10M15 0L0 10" stroke="#CF142B" strokeWidth="1" />
          <path d="M7.5 0V10M0 5H15" stroke="#FFFFFF" strokeWidth="3" />
          <path d="M7.5 0V10M0 5H15" stroke="#CF142B" strokeWidth="1.6" />
          {/* Commonwealth Star */}
          <polygon points="7.5,12 8.5,15 11,13 9,16 11,18 8,17 7.5,20 7,17 4,18 6,16 4,13 6.5,15" fill="#FFFFFF" />
          {/* Southern cross dots */}
          <circle cx="22" cy="4" r="0.8" fill="#FFFFFF" />
          <circle cx="26" cy="7" r="0.8" fill="#FFFFFF" />
          <circle cx="24" cy="11" r="0.6" fill="#FFFFFF" />
          <circle cx="21" cy="14" r="0.8" fill="#FFFFFF" />
          <circle cx="25" cy="16" r="0.8" fill="#FFFFFF" />
        </svg>
      );
      break;

    case "england":
      flagSvg = (
        <svg viewBox="0 0 30 20" className="w-full h-full object-cover">
          <rect width="30" height="20" fill="#FFFFFF" />
          <rect x="12" y="0" width="6" height="20" fill="#CE1124" />
          <rect x="0" y="7" width="30" height="6" fill="#CE1124" />
        </svg>
      );
      break;

    case "pakistan":
      flagSvg = (
        <svg viewBox="0 0 30 20" className="w-full h-full object-cover">
          <rect width="30" height="20" fill="#01411C" />
          <rect width="7.5" height="20" fill="#FFFFFF" />
          {/* Crescent */}
          <circle cx="18" cy="10" r="4.5" fill="#FFFFFF" />
          <circle cx="19.2" cy="9.2" r="4" fill="#01411C" />
          {/* Star */}
          <polygon points="19,6.5 19.8,8 21.4,8 20.1,9 20.6,10.5 19.3,9.6 18,10.5 18.5,9 17.2,8 18.8,8" fill="#FFFFFF" />
        </svg>
      );
      break;

    case "new zealand":
      flagSvg = (
        <svg viewBox="0 0 30 20" className="w-full h-full object-cover">
          <rect width="30" height="20" fill="#00247D" />
          {/* Canton mini */}
          <rect width="15" height="10" fill="#00247D" />
          <path d="M0 0L15 10M15 0L0 10" stroke="#FFFFFF" strokeWidth="2" />
          <path d="M0 0L15 10M15 0L0 10" stroke="#CC142B" strokeWidth="1" />
          <path d="M7.5 0V10M0 5H15" stroke="#FFFFFF" strokeWidth="3" />
          <path d="M7.5 0V10M0 5H15" stroke="#CC142B" strokeWidth="1.6" />
          {/* Red stars edged white */}
          <circle cx="23" cy="5" r="1.1" fill="#FFFFFF" />
          <circle cx="23" cy="5" r="0.8" fill="#CC142B" />
          <circle cx="26" cy="8" r="1" fill="#FFFFFF" />
          <circle cx="26" cy="8" r="0.7" fill="#CC142B" />
          <circle cx="21" cy="12" r="1" fill="#FFFFFF" />
          <circle cx="21" cy="12" r="0.7" fill="#CC142B" />
          <circle cx="24" cy="15" r="1.2" fill="#FFFFFF" />
          <circle cx="24" cy="15" r="0.9" fill="#CC142B" />
        </svg>
      );
      break;

    case "south africa":
      flagSvg = (
        <svg viewBox="0 0 30 20" className="w-full h-full object-cover">
          <rect width="30" height="10" fill="#E03C31" />
          <rect y="10" width="30" height="10" fill="#001489" />
          {/* White Y base */}
          <polygon points="0,0 12,10 0,20 4,20 16,10 4,0" fill="#FFFFFF" />
          <rect x="14" y="8" width="16" height="4" fill="#FFFFFF" />
          {/* Green Y */}
          <polygon points="0,2 10,10 0,18 2,18 12,10 2,2" fill="#007749" />
          <rect x="11" y="8.5" width="19" height="3" fill="#007749" />
          {/* Yellow triangle outline */}
          <polygon points="0,3 7,10 0,17" fill="#FFB612" />
          <polygon points="0,4.5 5.5,10 0,15.5" fill="#000000" />
        </svg>
      );
      break;

    case "west indies":
      // Dedicated Cricket West Indies maroon badge with golden palm/sun crest
      flagSvg = (
        <svg viewBox="0 0 30 20" className="w-full h-full object-cover">
          <rect width="30" height="20" fill="#7B002C" />
          {/* Golden Shield & Sun */}
          <circle cx="15" cy="10" r="5" fill="#D4AF37" />
          <path d="M15 6L16 9L19 10L16 11L15 14L14 11L11 10L14 9Z" fill="#7B002C" />
          {/* Stumps & Ball */}
          <rect x="13.5" y="11" width="0.8" height="3" fill="#FFFFFF" />
          <rect x="14.6" y="11" width="0.8" height="3" fill="#FFFFFF" />
          <rect x="15.7" y="11" width="0.8" height="3" fill="#FFFFFF" />
          <rect x="13.2" y="10.6" width="3.6" height="0.6" fill="#FFFFFF" />
        </svg>
      );
      break;

    case "sri lanka":
      flagSvg = (
        <svg viewBox="0 0 30 20" className="w-full h-full object-cover">
          <rect width="30" height="20" fill="#FFBE29" />
          <rect x="2" y="2" width="6" height="16" fill="#005B5B" />
          <rect x="8" y="2" width="5" height="16" fill="#EB7400" />
          <rect x="14" y="2" width="14" height="16" fill="#8D153A" />
          {/* Golden sword symbol */}
          <path d="M19 6L23 10L19 14L21 10Z" fill="#FFBE29" />
        </svg>
      );
      break;

    case "bangladesh":
      flagSvg = (
        <svg viewBox="0 0 30 20" className="w-full h-full object-cover">
          <rect width="30" height="20" fill="#006A4E" />
          <circle cx="13" cy="10" r="5.5" fill="#F42A41" />
        </svg>
      );
      break;

    case "afghanistan":
      flagSvg = (
        <svg viewBox="0 0 30 20" className="w-full h-full object-cover">
          <rect width="10" height="20" fill="#000000" />
          <rect x="10" width="10" height="20" fill="#D32011" />
          <rect x="20" width="10" height="20" fill="#007A3D" />
          <circle cx="15" cy="10" r="3.2" fill="none" stroke="#FFFFFF" strokeWidth="0.8" />
        </svg>
      );
      break;

    case "zimbabwe":
      flagSvg = (
        <svg viewBox="0 0 30 20" className="w-full h-full object-cover">
          <rect width="30" height="2.8" fill="#319059" />
          <rect y="2.8" width="30" height="2.8" fill="#FFD200" />
          <rect y="5.6" width="30" height="2.8" fill="#D40000" />
          <rect y="8.4" width="30" height="3.2" fill="#000000" />
          <rect y="11.6" width="30" height="2.8" fill="#D40000" />
          <rect y="14.4" width="30" height="2.8" fill="#FFD200" />
          <rect y="17.2" width="30" height="2.8" fill="#319059" />
          <polygon points="0,0 10,10 0,20" fill="#FFFFFF" />
          <polygon points="3,7 5,11 1,11" fill="#D40000" />
        </svg>
      );
      break;

    default:
      flagSvg = (
        <div className="flex h-full w-full items-center justify-center bg-surface-raised text-text-muted">
          <Globe className="h-3 w-3" />
        </div>
      );
      break;
  }

  return (
    <span className={`inline-flex items-center gap-1.5 select-none ${className}`}>
      <span
        className={`inline-block overflow-hidden rounded-xs border border-border/60 shadow-xs shrink-0 ${sizeClass}`}
        title={cleanName}
        aria-label={`${cleanName} flag`}
      >
        {flagSvg}
      </span>
      {showName && <span className="font-semibold text-text">{cleanName}</span>}
    </span>
  );
}
