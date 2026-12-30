"use client";

import React, { useState } from "react";
import { getAirline } from "@/data/aviation";

interface AirlineBadgeProps {
  code: string;
  size?: "sm" | "md" | "lg";
}

/**
 * Local airline logo assets placed in /public/images/airlines/.
 * Carriers without a local image automatically render their custom vector aviation emblem.
 */
const LOCAL_AIRLINE_LOGOS: Record<string, string> = {
  BA: "/images/airlines/BA.png",
};

function CarrierEmblemMotif({
  code,
  accent,
}: {
  code: string;
  accent: string;
}) {
  switch (code) {
    case "LH":
      return (
        <svg
          viewBox="0 0 48 48"
          className="pointer-events-none absolute inset-0 h-full w-full"
          aria-hidden="true"
        >
          <circle
            cx="36"
            cy="12"
            r="15"
            fill="none"
            stroke={accent}
            strokeWidth="2.5"
            strokeOpacity="0.45"
          />
          <path
            d="M4 34C15 27 25 22 44 16L31 27L38 30L22 30L10 38Z"
            fill={accent}
            fillOpacity="0.28"
          />
          <rect x="0" y="42" width="48" height="6" fill={accent} />
        </svg>
      );
    case "EK":
      return (
        <svg
          viewBox="0 0 48 48"
          className="pointer-events-none absolute inset-0 h-full w-full"
          aria-hidden="true"
        >
          <path
            d="M-4 14C12 6 28 20 52 10"
            fill="none"
            stroke={accent}
            strokeWidth="3"
            strokeOpacity="0.55"
          />
          <path
            d="M-4 24C14 16 30 30 52 20"
            fill="none"
            stroke="#FFFFFF"
            strokeWidth="1.5"
            strokeOpacity="0.22"
          />
          <path
            d="M-4 40C16 34 32 42 52 35L52 48L-4 48Z"
            fill={accent}
            fillOpacity="0.35"
          />
        </svg>
      );
    case "SQ":
      return (
        <svg
          viewBox="0 0 48 48"
          className="pointer-events-none absolute inset-0 h-full w-full"
          aria-hidden="true"
        >
          <path
            d="M8 44L34 4L46 4L22 44Z"
            fill={accent}
            fillOpacity="0.25"
          />
          <path
            d="M22 44L42 12L48 12L30 44Z"
            fill="#FFFFFF"
            fillOpacity="0.16"
          />
          <path
            d="M0 42L48 36L48 48L0 48Z"
            fill={accent}
            fillOpacity="0.85"
          />
        </svg>
      );
    case "AF":
      return (
        <svg
          viewBox="0 0 48 48"
          className="pointer-events-none absolute inset-0 h-full w-full"
          aria-hidden="true"
        >
          <path d="M26 0L36 0L18 48L8 48Z" fill="#FFFFFF" fillOpacity="0.18" />
          <path d="M36 0L48 0L30 48L18 48Z" fill={accent} fillOpacity="0.85" />
          <path d="M43 0L48 0L37 48L32 48Z" fill="#FFFFFF" fillOpacity="0.28" />
        </svg>
      );
    case "QR":
      return (
        <svg
          viewBox="0 0 48 48"
          className="pointer-events-none absolute inset-0 h-full w-full"
          aria-hidden="true"
        >
          <circle cx="40" cy="8" r="22" fill={accent} fillOpacity="0.5" />
          <path
            d="M0 36C18 32 32 22 48 6L48 48L0 48Z"
            fill="#FFFFFF"
            fillOpacity="0.08"
          />
          <path
            d="M0 42H48V48H0Z"
            fill="#E5C07B"
            fillOpacity="0.55"
          />
        </svg>
      );
    case "UA":
      return (
        <svg
          viewBox="0 0 48 48"
          className="pointer-events-none absolute inset-0 h-full w-full"
          aria-hidden="true"
        >
          <circle
            cx="32"
            cy="24"
            r="20"
            fill="none"
            stroke="#60A5FA"
            strokeWidth="1.2"
            strokeOpacity="0.45"
          />
          <ellipse
            cx="32"
            cy="24"
            rx="10"
            ry="20"
            fill="none"
            stroke="#93C5FD"
            strokeWidth="1.2"
            strokeOpacity="0.45"
          />
          <line
            x1="12"
            y1="24"
            x2="48"
            y2="24"
            stroke="#60A5FA"
            strokeWidth="1.2"
            strokeOpacity="0.35"
          />
          <line
            x1="15"
            y1="14"
            x2="48"
            y2="14"
            stroke="#60A5FA"
            strokeWidth="1"
            strokeOpacity="0.3"
          />
          <line
            x1="15"
            y1="34"
            x2="48"
            y2="34"
            stroke="#60A5FA"
            strokeWidth="1"
            strokeOpacity="0.3"
          />
        </svg>
      );
    case "NH":
      return (
        <svg
          viewBox="0 0 48 48"
          className="pointer-events-none absolute inset-0 h-full w-full"
          aria-hidden="true"
        >
          <path d="M0 48L24 0L34 0L10 48Z" fill={accent} fillOpacity="0.65" />
          <path d="M12 48L36 0L42 0L18 48Z" fill="#FFFFFF" fillOpacity="0.24" />
        </svg>
      );
    case "KL":
      return (
        <svg
          viewBox="0 0 48 48"
          className="pointer-events-none absolute inset-0 h-full w-full"
          aria-hidden="true"
        >
          <path
            d="M14 14L19 8L24 13L29 8L34 14H14Z"
            fill="#FFFFFF"
            fillOpacity="0.32"
          />
          <rect
            x="0"
            y="41"
            width="48"
            height="7"
            fill={accent}
            fillOpacity="0.85"
          />
          <line
            x1="0"
            y1="39"
            x2="48"
            y2="39"
            stroke="#FFFFFF"
            strokeWidth="1.5"
            strokeOpacity="0.45"
          />
        </svg>
      );
    case "TK":
      return (
        <svg
          viewBox="0 0 48 48"
          className="pointer-events-none absolute inset-0 h-full w-full"
          aria-hidden="true"
        >
          <circle
            cx="36"
            cy="14"
            r="16"
            fill="none"
            stroke="#FFFFFF"
            strokeWidth="2"
            strokeOpacity="0.22"
          />
          <circle
            cx="36"
            cy="14"
            r="10"
            fill="none"
            stroke="#FFFFFF"
            strokeWidth="1.5"
            strokeOpacity="0.32"
          />
          <path
            d="M0 40L48 34V48H0Z"
            fill={accent}
            fillOpacity="0.45"
          />
        </svg>
      );
    case "LX":
      return (
        <svg
          viewBox="0 0 48 48"
          className="pointer-events-none absolute inset-0 h-full w-full"
          aria-hidden="true"
        >
          <rect
            x="33"
            y="6"
            width="4"
            height="14"
            rx="1"
            fill="#FFFFFF"
            fillOpacity="0.34"
          />
          <rect
            x="28"
            y="11"
            width="14"
            height="4"
            rx="1"
            fill="#FFFFFF"
            fillOpacity="0.34"
          />
          <path d="M0 42H48V48H0Z" fill={accent} fillOpacity="0.45" />
        </svg>
      );
    case "VS":
      return (
        <svg
          viewBox="0 0 48 48"
          className="pointer-events-none absolute inset-0 h-full w-full"
          aria-hidden="true"
        >
          <path
            d="M0 0H48V48H0Z"
            fill="url(#vs-grad)"
            fillOpacity="0.6"
          />
          <defs>
            <linearGradient id="vs-grad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#E10A0A" />
              <stop offset="100%" stopColor="#5B0A4B" />
            </linearGradient>
          </defs>
          <path
            d="M-4 38C12 30 28 32 52 16"
            fill="none"
            stroke="#FFFFFF"
            strokeWidth="3"
            strokeOpacity="0.28"
          />
        </svg>
      );
    case "DL":
      return (
        <svg
          viewBox="0 0 48 48"
          className="pointer-events-none absolute inset-0 h-full w-full"
          aria-hidden="true"
        >
          <polygon points="34,6 46,38 34,33" fill={accent} fillOpacity="0.85" />
          <polygon points="34,6 22,38 34,33" fill="#FFFFFF" fillOpacity="0.2" />
          <rect x="0" y="43" width="48" height="5" fill={accent} />
        </svg>
      );
    case "QF":
      return (
        <svg
          viewBox="0 0 48 48"
          className="pointer-events-none absolute inset-0 h-full w-full"
          aria-hidden="true"
        >
          <path
            d="M28 4L48 4L38 44L14 44Z"
            fill="#FFFFFF"
            fillOpacity="0.14"
          />
          <path
            d="M6 38C18 32 30 20 44 8"
            fill="none"
            stroke="#FFFFFF"
            strokeWidth="2.5"
            strokeOpacity="0.3"
          />
          <rect x="0" y="43" width="48" height="5" fill={accent} />
        </svg>
      );
    default:
      return (
        <svg
          viewBox="0 0 48 48"
          className="pointer-events-none absolute inset-0 h-full w-full"
          aria-hidden="true"
        >
          <path
            d="M-4 34C12 24 28 22 52 10"
            fill="none"
            stroke={accent}
            strokeWidth="3.5"
            strokeOpacity="0.6"
          />
          <path
            d="M0 42H48V48H0Z"
            fill={accent}
            fillOpacity="0.85"
          />
        </svg>
      );
  }
}

export function AirlineBadge({ code, size = "md" }: AirlineBadgeProps) {
  const upper = code.toUpperCase();
  const airline = getAirline(upper);
  const localLogo = LOCAL_AIRLINE_LOGOS[upper];
  const [imgFailed, setImgFailed] = useState(false);

  if (localLogo && !imgFailed) {
    const imgDims =
      size === "lg"
        ? "h-12 w-16 rounded-xl px-1.5 py-1"
        : size === "sm"
          ? "h-8 w-12 rounded-lg px-1 py-0.5"
          : "h-10 w-14 rounded-xl px-1.5 py-0.5";

    return (
      <div
        className={`relative flex shrink-0 items-center justify-center overflow-hidden border border-slate-200/90 bg-white shadow-xs ${imgDims}`}
        title={airline?.name ?? upper}
        aria-label={airline?.name ?? upper}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={localLogo}
          alt={airline?.name ?? upper}
          onError={() => setImgFailed(true)}
          className="h-full w-full scale-125 object-contain"
        />
      </div>
    );
  }

  const bg = airline?.primaryColor ?? "#0B1F3A";
  const accent = airline?.accentColor ?? "#1668E3";

  const dims =
    size === "lg"
      ? "h-12 w-12 rounded-xl text-sm"
      : size === "sm"
        ? "h-8 w-8 rounded-lg text-[11px]"
        : "h-10 w-10 rounded-xl text-xs";

  return (
    <div
      className={`relative flex shrink-0 items-center justify-center overflow-hidden border border-white/15 font-mono font-extrabold tracking-wider text-white shadow-sm ring-1 ring-black/5 ${dims}`}
      style={{
        background: `linear-gradient(145deg, ${bg} 0%, ${bg}e6 68%, #071226 100%)`,
      }}
      title={airline?.name ?? upper}
      aria-label={airline?.name ?? upper}
    >
      <CarrierEmblemMotif code={upper} accent={accent} />
      <span className="relative z-10 drop-shadow-[0_1px_2px_rgba(0,0,0,0.55)]">
        {upper}
      </span>
    </div>
  );
}
