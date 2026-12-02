// "Architectural Confluence" brand mark and lockup. Path data must not be edited.
import React, { useId } from "react";

const ARM_A_PATH =
  "M 52 8 A 4 4 0 0 1 52 16 L 19 16 A 3 3 0 0 0 19 22 L 40 22 A 4 4 0 0 1 40 30 L 19 30 A 11 11 0 0 1 19 8 Z";
const ARM_B_PATH =
  "M 12 56 A 4 4 0 0 1 12 48 L 45 48 A 3 3 0 0 0 45 42 L 24 42 A 4 4 0 0 1 24 34 L 45 34 A 11 11 0 0 1 45 56 Z";

const SIZES = { xs: 16, sm: 24, md: 32, lg: 48, xl: 64 };

// Midnight brass. "dark" is the app default (on midnight surfaces);
// "light" is only for placing the mark on ivory/paper backgrounds.
const PALETTES = {
  light: { ink: "#0E1622", accent: "#8A6020", gradient: ["#8A6020", "#D9A55B"] },
  dark: { ink: "#F1EBDD", accent: "#D9A55B", gradient: ["#F1D29A", "#A9793A"] },
};

/**
 * variant: "lockup" | "mark" | "monochrome" (single-ink mark).
 * theme: "dark" (default, for the app's midnight surfaces) or "light" (ivory backgrounds).
 * children render under the lockup wordmark.
 */
export default function SangamLogo({ variant = "lockup", size = "md", theme, className = "", children }) {
  const { ink, accent, gradient } = PALETTES[theme] || PALETTES.dark;
  const gradientId = useId();
  const px = SIZES[size] || size;
  const lockup = variant === "lockup";
  const mono = variant === "monochrome";

  const mark = (
    <svg
      width={px}
      height={px}
      viewBox="0 0 64 64"
      fill="none"
      className={`shrink-0 ${lockup ? "" : className}`}
      {...(lockup ? { "aria-hidden": true } : { role: "img", "aria-label": "Sangam Connect" })}
    >
      {!mono && (
        <defs>
          <linearGradient id={gradientId} x1="12" y1="56" x2="56" y2="34" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor={gradient[0]} />
            <stop offset="100%" stopColor={gradient[1]} />
          </linearGradient>
        </defs>
      )}
      <path d={ARM_A_PATH} fill={ink} />
      <path d={ARM_B_PATH} fill={mono ? ink : `url(#${gradientId})`} />
    </svg>
  );

  if (!lockup) return mark;

  return (
    <span className={`inline-flex items-center shrink-0 ${className}`} style={{ gap: px * 0.37 }}>
      {mark}
      <span className="flex flex-col text-left">
        <span
          className="whitespace-nowrap font-semibold leading-tight"
          style={{ fontFamily: "var(--font-sans)", fontSize: px * 0.58, letterSpacing: "-0.03em", color: ink }}
        >
          Sangam{" "}
          <span
            className="italic font-normal leading-none"
            style={{ fontFamily: "var(--font-serif)", fontSize: px * 0.66, color: accent }}
          >
            connect
          </span>
        </span>
        {children}
      </span>
    </span>
  );
}
