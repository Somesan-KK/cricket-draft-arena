import React, { useEffect, useRef, useState } from "react";
import { getPlayerPhotoUrl } from "@/engine/draft-xi/player-photos";

export interface PlayerImageProps {
  player: {
    name: string;
    image?: string | null | undefined;
    imageUrl?: string | null | undefined;
    id?: number | string | undefined;
    playerId?: number | string | undefined;
  };
  className?: string;
  variant?: "portrait" | "thumbnail";
  aspectRatio?: "4/5" | "square" | "circle";
  objectPosition?: "top" | "center";
  priority?: boolean;
  showInitials?: boolean;
}

function getInitials(name: string): string {
  if (!name) return "";
  const clean = name.replace(/\s*\(legend\)\s*/gi, "").trim();
  const parts = clean.split(/\s+/);
  if (parts.length >= 2 && parts[0] && parts[parts.length - 1]) {
    return `${parts[0][0]}${parts[parts.length - 1]![0]}`.toUpperCase();
  }
  return clean.slice(0, 2).toUpperCase();
}

export function PlayerImage({
  player,
  className = "",
  variant = "portrait",
  aspectRatio = "4/5",
  objectPosition = "top",
  priority = false,
  showInitials = true,
}: PlayerImageProps) {
  const resolvedUrl = getPlayerPhotoUrl(player);
  const imgRef = useRef<HTMLImageElement | null>(null);

  const [hasError, setHasError] = useState(false);
  const [isLoading, setIsLoading] = useState(Boolean(resolvedUrl));

  useEffect(() => {
    setHasError(false);
    if (!resolvedUrl) {
      setIsLoading(false);
      return;
    }
    // If already cached and decoded by browser, skip fade-in delay
    if (imgRef.current && imgRef.current.complete && imgRef.current.naturalWidth > 0) {
      setIsLoading(false);
    } else {
      setIsLoading(true);
    }
  }, [resolvedUrl]);

  const aspectClass =
    aspectRatio === "4/5"
      ? "aspect-[4/5]"
      : aspectRatio === "circle"
      ? "aspect-square rounded-full"
      : "aspect-square";

  const initials = getInitials(player.name);
  const isThumbnail = variant === "thumbnail";

  return (
    <div
      className={`relative overflow-hidden select-none border border-border/60 ${aspectClass} ${className}`}
    >
      {!hasError && resolvedUrl ? (
        <>
          {isLoading && (
            <div
              className="absolute inset-0 z-10 animate-pulse bg-gradient-to-r from-surface via-surface-raised to-surface"
              aria-hidden="true"
            />
          )}
          <img
            ref={imgRef}
            src={resolvedUrl}
            alt={player.name}
            loading={priority ? "eager" : "lazy"}
            fetchPriority={priority ? "high" : "auto"}
            decoding="async"
            onLoad={() => setIsLoading(false)}
            onError={() => {
              setHasError(true);
              setIsLoading(false);
            }}
            className={`h-full w-full object-cover ${
              objectPosition === "center" ? "object-center" : "object-top"
            } transition-opacity duration-200 ${
              isLoading ? "opacity-0" : "opacity-100"
            }`}
          />
        </>
      ) : (
        /* Neutral Duotone Placeholder when an image is genuinely unavailable */
        <div
          className={`relative flex h-full w-full flex-col items-center justify-between bg-gradient-to-b from-[#0F4A36] via-[#1A5C44] to-[#5E8068] text-[#E8F1EA] ${
            isThumbnail ? "p-1" : "p-3.5"
          }`}
          aria-label={player.name}
        >
          <div
            className="absolute inset-0 bg-[radial-gradient(circle_at_50%_35%,rgba(242,236,220,0.22),transparent_70%)] pointer-events-none"
            aria-hidden="true"
          />
          <div
            className="absolute inset-0 opacity-10 bg-[radial-gradient(ellipse_at_top,transparent_60%,#000000_100%)] pointer-events-none"
            aria-hidden="true"
          />

          {!isThumbnail && showInitials && initials && (
            <div className="z-10 self-end">
              <span className="inline-flex items-center justify-center rounded-md border border-white/25 bg-black/25 px-2 py-0.5 font-display text-xs font-black tracking-wider text-[#F2ECDC] backdrop-blur-xs shadow-xs">
                {initials}
              </span>
            </div>
          )}

          <div className="relative z-10 flex flex-1 items-center justify-center w-full my-auto">
            <svg
              className="h-3/4 w-3/4 text-[#F2ECDC]/80 drop-shadow-[0_4px_12px_rgba(0,0,0,0.35)]"
              viewBox="0 0 100 120"
              fill="currentColor"
              xmlns="http://www.w3.org/2000/svg"
              aria-hidden="true"
            >
              <circle cx="50" cy="28" r="18" fill="currentColor" />
              <path
                d="M40 22 C48 18 56 18 64 22 L69 25 C58 24 50 24 37 27 Z"
                fill="#D4AF37"
                opacity="0.9"
              />
              <path
                d="M20 115 C20 78 30 58 50 58 C70 58 80 78 80 115 Z"
                fill="currentColor"
                opacity="0.95"
              />
              <path
                d="M44 58 L50 72 L56 58 Z"
                fill="#0F4A36"
                opacity="0.75"
              />
            </svg>
          </div>
        </div>
      )}
    </div>
  );
}
