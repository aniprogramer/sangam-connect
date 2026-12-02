/**
 * @sangam/tokens — Single source of truth for design tokens.
 * Consumable by Web (CSS/JS) and React Native (StyleSheet).
 */

// One theme: Midnight brass. `light` is kept as an alias so older callers still resolve.
const midnightBrass = {
  bgApp: "#0E1622",
  bgSidebar: "#131D2B",
  bgSurface: "#16222F",
  bgElevated: "#1B2632",
  bgOverlay: "rgba(14, 22, 34, 0.95)",
  bgCard: "rgba(22, 34, 47, 0.88)",
  bgCardHover: "rgba(27, 38, 50, 0.96)",
  bgSubtle: "rgba(241, 235, 221, 0.05)",
  inputBg: "#0E1622",
  inputBorder: "rgba(241, 235, 221, 0.16)",
  border: "#2A3646",
  borderStrong: "#3A4757",
  textPrimary: "#F1EBDD",
  textSecondary: "#BCC4CF",
  textMuted: "#8A94A3",
  accent: "#D9A55B",
  accentHover: "#C8924A",
  accentText: "#0E1622",
  accentSoft: "rgba(217, 165, 91, 0.16)",
  accentGlow: "rgba(217, 165, 91, 0.35)",
  speaking: "#D9A55B",
  online: "#7BC47F",
  idle: "#F5C451",
  dnd: "#FF6B6B",
  danger: "#FF6B6B",
  dangerSoft: "rgba(255, 107, 107, 0.14)",
  info: "#7FB8E6",
};

export const colors = {
  dark: midnightBrass,
  light: midnightBrass,
};

export const fonts = {
  display: "Bricolage Grotesque, -apple-system, BlinkMacSystemFont, Segoe UI, Roboto, sans-serif",
  body: "Instrument Sans, -apple-system, BlinkMacSystemFont, Segoe UI, Roboto, sans-serif",
  mono: "JetBrains Mono, monospace",
};

export const fontSizes = {
  xs: "0.75rem", // 12px
  sm: "0.875rem", // 14px
  base: "1rem", // 16px
  lg: "1.125rem", // 18px
  xl: "1.25rem", // 20px
  "2xl": "1.5rem", // 24px
  "3xl": "1.875rem", // 30px
  "4xl": "2.25rem", // 36px
};

export const radii = {
  xs: "4px",
  sm: "8px",
  md: "14px",
  lg: "24px",
  full: "9999px",
};

export const spacing = {
  1: "0.25rem", // 4px
  2: "0.5rem", // 8px
  3: "0.75rem", // 12px
  4: "1rem", // 16px
  5: "1.25rem", // 20px
  6: "1.5rem", // 24px
  8: "2rem", // 32px
  10: "2.5rem", // 40px
  12: "3rem", // 48px
};

export default {
  colors,
  fonts,
  fontSizes,
  radii,
  spacing,
};
