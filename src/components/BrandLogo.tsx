import React, { useId } from "react";

interface BrandLogoProps {
  variant?: "dark" | "light";
  size?: "sm" | "md" | "lg";
  showTagline?: boolean;
}

export function BrandLogo({
  variant = "dark",
  size = "md",
  showTagline = false,
}: BrandLogoProps) {
  const uid = useId().replace(/:/g, "");
  const iconSize = size === "lg" ? 44 : size === "sm" ? 30 : 38;
  const textClass =
    size === "lg"
      ? "text-2xl tracking-[-0.03em]"
      : size === "sm"
        ? "text-base tracking-[-0.02em]"
        : "text-[21px] tracking-[-0.03em]";

  const isLight = variant === "light";

  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <svg
        width={iconSize}
        height={iconSize}
        viewBox="0 0 44 44"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0 drop-shadow-xs"
      >
        <defs>
          <linearGradient
            id={`mrd-bg-${uid}`}
            x1="4"
            y1="2"
            x2="40"
            y2="42"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor={isLight ? "#2578F5" : "#123266"} />
            <stop offset="100%" stopColor={isLight ? "#0E4CC0" : "#071429"} />
          </linearGradient>
          <linearGradient
            id={`mrd-arc-${uid}`}
            x1="7"
            y1="33"
            x2="37"
            y2="10"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#60A5FA" stopOpacity="0.3" />
            <stop offset="55%" stopColor="#93C5FD" stopOpacity="0.95" />
            <stop offset="100%" stopColor="#FFFFFF" />
          </linearGradient>
          <linearGradient
            id={`mrd-wing-${uid}`}
            x1="10"
            y1="31"
            x2="35"
            y2="12"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#DBEAFE" />
            <stop offset="100%" stopColor="#FFFFFF" />
          </linearGradient>
        </defs>

        {/* Sculpted aviation crest tile */}
        <rect
          x="1"
          y="1"
          width="42"
          height="42"
          rx="12"
          fill={`url(#mrd-bg-${uid})`}
          stroke={isLight ? "#93C5FD" : "#3B82F6"}
          strokeOpacity={isLight ? "0.35" : "0.28"}
          strokeWidth="1.2"
        />

        {/* Subtle longitude meridian ring */}
        <circle
          cx="22"
          cy="22"
          r="14.5"
          stroke="#93C5FD"
          strokeOpacity="0.22"
          strokeWidth="1"
        />

        {/* Sweeping meridian orbital flight arc */}
        <path
          d="M8.5 31.5C13.5 22.5 23.5 14.5 35.5 11"
          stroke={`url(#mrd-arc-${uid})`}
          strokeWidth="1.75"
          strokeLinecap="round"
        />

        {/* Sculpted Geometric Meridian "M" Twin-Wing Monogram */}
        <path
          d="M11 31.5V16.8L22 25.4L33 16.8V31.5H28.9V23.2L22 28.6L15.1 23.2V31.5H11Z"
          fill={`url(#mrd-wing-${uid})`}
        />

        {/* Ascending Navigation Star / Delta Apex */}
        <path
          d="M35.8 7.5L36.9 10.6L40 11.7L36.9 12.8L35.8 15.9L34.7 12.8L31.6 11.7L34.7 10.6L35.8 7.5Z"
          fill="#60A5FA"
        />
        <circle cx="35.8" cy="11.7" r="1.4" fill="#FFFFFF" />
      </svg>

      <div className="leading-none">
        <div className="flex items-baseline gap-0.5">
          <span
            className={`font-display font-extrabold ${textClass} ${
              isLight ? "text-white" : "text-navy-900"
            }`}
          >
            MERIDIAN
          </span>
          <span
            className={`inline-block h-1.5 w-1.5 rounded-full ${
              isLight ? "bg-sky-300" : "bg-cobalt-600"
            }`}
          />
        </div>
        {showTagline && (
          <div
            className={`mt-1 text-[9.5px] font-semibold tracking-[0.22em] uppercase ${
              isLight ? "text-blue-200/85" : "text-slate-500"
            }`}
          >
            International Travel
          </div>
        )}
      </div>
    </div>
  );
}
