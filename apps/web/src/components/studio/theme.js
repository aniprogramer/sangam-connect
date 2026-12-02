// Tailwind class tokens for the studio surfaces. One theme: Midnight brass.
const glass = "backdrop-blur-xl backdrop-saturate-150";

export const studioTheme = {
  bg: "bg-[#0E1622] text-[#F1EBDD]",
  surface: "bg-[#1B2632]/50 backdrop-blur-md border-[#F1EBDD]/[0.12]",
  header: `bg-[#0E1622]/75 ${glass} border-[#F1EBDD]/[0.12] sgm-glass-rim-dark`,
  strip: `bg-[#131D2B]/60 ${glass} border-[#F1EBDD]/[0.10]`,
  card: `bg-[#16222F]/75 ${glass} border-[#F1EBDD]/[0.14] sgm-glass-dark`,
  cardActive: `bg-[#1B2632]/85 ${glass} border-[#D9A55B]/75 ring-1 ring-[#D9A55B]/[0.35] sgm-glass-dark`,
  tile: `bg-[#152131]/60 ${glass} border-[#F1EBDD]/[0.13] sgm-glass-dark`,
  muted: "text-[#BCC4CF]",
  subtle: "text-[#BCC4CF]/80",
  accentText: "text-[#D9A55B]",
  danger: "text-rose-300",
  hairline: "border-[#F1EBDD]/[0.14]",
  hover: "hover:bg-[#F1EBDD]/[0.08]",
  // Secondary solid: ivory on midnight
  accentBg: "bg-[#F1EBDD] hover:bg-white text-[#0E1622] font-semibold shadow-[inset_0_1px_0_rgba(255,255,255,0.5),0_6px_18px_-6px_rgba(241,235,221,0.35)]",
  // Primary call to action: brass
  rustBg: "bg-[#D9A55B] hover:bg-[#C8924A] text-[#0E1622] font-semibold shadow-[inset_0_1px_0_rgba(255,255,255,0.35),0_8px_20px_-6px_rgba(217,165,91,0.45)]",
  accentSoft: "bg-[#D9A55B]/20 backdrop-blur-md text-[#D9A55B] border-[#D9A55B]/40",
  sageSoft: "bg-[#8A6020]/25 backdrop-blur-md text-[#E9C17F] border-[#8A6020]/50",
  input: "bg-[#0E1622]/60 backdrop-blur-md border-[#F1EBDD]/[0.16] focus:border-[#D9A55B] text-[#F1EBDD] placeholder-[#BCC4CF]/80",
  dock: "bg-[#0E1622]/85 border-[#F1EBDD]/20 text-[#F1EBDD] sgm-glass-dock",
  lightFold: "linear-gradient(135deg, #0E1622 0%, #1B2632 45%, rgba(138,96,32,0.40) 78%, rgba(217,165,91,0.45) 100%)",
};

// Kept for callers that still index by mode.
export const studioThemes = { dark: studioTheme };

export function useStudioTheme() {
  return studioTheme;
}
