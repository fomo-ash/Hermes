"use client";

import { useState } from "react";

export interface UserAvatarProps {
  name?: string | null;
  image?: string | null;
  isOnline?: boolean;
  showPresence?: boolean;
  size?: "xs" | "sm" | "md" | "lg" | "xl";
  className?: string;
}

const sizeMap = {
  xs: "w-6 h-6 text-[10px]",
  sm: "w-8 h-8 text-xs",
  md: "w-10 h-10 text-sm",
  lg: "w-12 h-12 text-base",
  xl: "w-14 h-14 text-lg",
};

const dotSizeMap = {
  xs: "h-2 w-2 border",
  sm: "h-2.5 w-2.5 border-[1.5px]",
  md: "h-3 w-3 border-2",
  lg: "h-3.5 w-3.5 border-2",
  xl: "h-4 w-4 border-2",
};

const tones = [
  "bg-accent-wash",
  "bg-positive-wash",
  "bg-caution-wash",
  "bg-wash",
];

function avatarTone(name: string) {
  const seed = Array.from(name).reduce(
    (sum, letter) => sum + (letter.codePointAt(0) ?? 0),
    0,
  );
  return tones[seed % tones.length];
}

export function UserAvatar({
  name,
  image,
  isOnline = false,
  showPresence = true,
  size = "md",
  className = "",
}: UserAvatarProps) {
  const [imgError, setImgError] = useState(false);
  const initial = name?.trim() ? name.trim().charAt(0).toUpperCase() : "?";
  const tone = avatarTone(name ?? "");

  return (
    <div
      className={`relative inline-flex flex-shrink-0 select-none ${className}`}
    >
      {image && !imgError ? (
        <img
          src={image}
          alt={name || "User Avatar"}
          onError={() => setImgError(true)}
          className={`${sizeMap[size]} rounded-full object-cover ring-1 ring-line`}
        />
      ) : (
        <div
          className={`${sizeMap[size]} rounded-full ${tone} flex items-center justify-center text-ink font-semibold`}
        >
          {initial}
        </div>
      )}

      {/* Real-time Presence Status Indicator */}
      {showPresence && (
        <span
          className={`absolute bottom-0 right-0 rounded-full border-white transition-all duration-300 ${
            dotSizeMap[size]
          } ${isOnline ? "bg-positive" : "bg-stone"}`}
          title={
            isOnline
              ? `${name || "User"} is Online`
              : `${name || "User"} is Offline`
          }
        />
      )}
    </div>
  );
}
