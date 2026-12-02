// Decorative studio artifacts, drawn in the Midnight brass palette.
import React, { useId } from "react";

const PALETTE = { ink: "#F1EBDD", muted: "#BCC4CF", accent: "#D9A55B" };
const usePalette = () => PALETTE;

export function AudioEqualizer({ active = true }) {
  return (
    <span className="inline-flex items-center gap-[2px] h-3.5" aria-hidden="true" data-active={active}>
      {[1, 2, 3].map((bar) => (
        <span key={bar} className={`w-[2px] rounded-full bg-current ${active ? `sgm-bar-${bar}` : "h-1 opacity-40"}`} />
      ))}
    </span>
  );
}

export function ArchitecturalOrbits({ className = "" }) {
  const { ink, accent } = usePalette();
  return (
    <svg viewBox="0 0 400 400" fill="none" className={`pointer-events-none select-none ${className}`} aria-hidden="true">
      <circle cx="200" cy="200" r="176" stroke={ink} strokeOpacity="0.12" strokeDasharray="3 6" />
      <circle cx="200" cy="200" r="128" stroke={ink} strokeOpacity="0.14" />
      <circle cx="200" cy="200" r="76" stroke={accent} strokeOpacity="0.28" />
      <line x1="12" y1="200" x2="388" y2="200" stroke={ink} strokeOpacity="0.1" />
      <line x1="200" y1="12" x2="200" y2="388" stroke={ink} strokeOpacity="0.1" />
      <line x1="196" y1="72" x2="204" y2="72" stroke={accent} strokeOpacity="0.6" strokeWidth="1.2" />
      <line x1="196" y1="328" x2="204" y2="328" stroke={accent} strokeOpacity="0.6" strokeWidth="1.2" />
      <circle cx="290" cy="110" r="3" fill={accent} fillOpacity="0.7" />
      <circle cx="110" cy="290" r="2.5" fill={ink} fillOpacity="0.35" />
    </svg>
  );
}

const SAMPLE_LATENCY = [14, 17, 15, 22, 19, 24, 21, 25, 22, 26, 23];

/** `values` are RTT samples in ms, oldest first. Without them a preview curve is drawn. */
export function LatencySparkline({ values = SAMPLE_LATENCY, height = 28 }) {
  const { accent } = usePalette();
  const fillId = useId();
  const series = values.length > 1 ? values : [values[0] ?? 0, values[0] ?? 0];
  const min = Math.min(...series);
  const span = Math.max(...series) - min || 1;
  // Higher latency plots higher; 6..22 keeps the stroke inside the 28px box.
  const points = series
    .map((v, i) => `${((i / (series.length - 1)) * 180).toFixed(1)},${(22 - ((v - min) / span) * 16).toFixed(1)}`)
    .join(" ");
  return (
    <svg viewBox="0 0 180 28" style={{ height }} className="w-full overflow-visible" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id={fillId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={accent} stopOpacity="0.28" />
          <stop offset="100%" stopColor={accent} stopOpacity="0" />
        </linearGradient>
      </defs>
      <polygon points={`0,28 ${points} 180,28`} fill={`url(#${fillId})`} />
      <polyline fill="none" stroke={accent} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" points={points} />
    </svg>
  );
}

const DEFAULT_PEERS = [
  { label: "Peer A", sub: "SIMULCAST HIGH" },
  { label: "Peer B", sub: "SIMULCAST LOW" },
  { label: "Peer C", sub: "OPUS AUDIO" },
];

/** Media-plane diagram. `peers` (up to 3) are downstream subscribers: { label, sub }. */
export function SfuTopologyDiagram({ peers = DEFAULT_PEERS, signalLabel = "ROOM STATE" }) {
  const { ink, muted, accent } = usePalette();
  const cardBg = "rgba(14, 22, 34,0.72)";
  const border = "rgba(241, 235, 221,0.16)";
  const sans = "var(--font-sans)";
  const mono = "var(--font-mono)";
  const rails = [
    ["M168 68 C215 68, 225 105, 272 105", true],
    ["M168 142 C215 142, 225 105, 272 105", false],
    ["M368 105 C415 105, 425 57, 472 57", true],
    ["M368 105 C415 105, 425 104, 472 104", false],
    ["M368 105 C415 105, 425 151, 472 151", true],
  ];

  return (
    <svg viewBox="0 0 640 210" fill="none" className="w-full h-auto" role="img" aria-label="LiveKit SFU architecture">
      {rails.map(([d, live]) => (
        <g key={d}>
          <path d={d} stroke={border} strokeWidth="1.5" />
          {live && <path d={d} stroke={accent} strokeWidth="1.5" strokeDasharray="4 6" className="sgm-signal-dash" />}
        </g>
      ))}

      {[
        { y: 40, title: "Spaces & Rooms", sub: "ROOM PRESENCE" },
        { y: 114, title: "Socket.IO Bus", sub: signalLabel },
      ].map((node) => (
        <g key={node.title}>
          <rect x="18" y={node.y} width="150" height="56" rx="12" fill={cardBg} stroke={border} />
          <circle cx="36" cy={node.y + 20} r="4" fill={accent} />
          <text x="48" y={node.y + 24} fill={ink} fontSize="11" fontWeight="600" fontFamily={sans}>{node.title}</text>
          <text x="34" y={node.y + 41} fill={muted} fontSize="9.5" fontFamily={mono}>{node.sub}</text>
        </g>
      ))}

      <rect x="272" y="56" width="96" height="98" rx="16" fill={cardBg} stroke={accent} strokeWidth="1.5" />
      <circle cx="320" cy="92" r="14" stroke={accent} strokeOpacity="0.4" strokeDasharray="3 3" />
      <circle cx="320" cy="92" r="5" fill={accent} />
      <text x="320" y="122" textAnchor="middle" fill={ink} fontSize="11" fontWeight="600" fontFamily={sans}>LiveKit SFU</text>
      <text x="320" y="137" textAnchor="middle" fill={accent} fontSize="9" fontFamily={mono}>1-UP / N-DOWN</text>

      {peers.slice(0, 3).map((peer, i) => (
        <g key={`${peer.label}-${i}`}>
          <rect x="472" y={36 + i * 47} width="150" height="42" rx="10" fill={cardBg} stroke={border} />
          <text x="486" y={54 + i * 47} fill={ink} fontSize="10.5" fontWeight="600" fontFamily={sans}>{peer.label}</text>
          <text x="486" y={68 + i * 47} fill={muted} fontSize="9" fontFamily={mono}>{peer.sub}</text>
        </g>
      ))}
    </svg>
  );
}

/** Depth layer behind a participant avatar. Place inside a `relative` tile. */
export function CameraStudioBackdrop({ isSpeaking = false }) {
  const line = "rgba(241, 235, 221,0.06)";
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      <svg viewBox="0 0 320 200" preserveAspectRatio="none" className="w-full h-full opacity-80">
        <path d="M0 165 L110 120 L210 120 L320 165" stroke={line} fill="none" />
        <line x1="110" y1="0" x2="110" y2="120" stroke={line} />
        <line x1="210" y1="0" x2="210" y2="120" stroke={line} />
      </svg>
      <div
        className="absolute inset-0"
        style={{
          background: "radial-gradient(circle at 50% 42%, transparent 35%, rgba(8, 13, 20,0.45) 100%)",
        }}
      />
      {isSpeaking && (
        <div className="absolute inset-0" style={{ background: "radial-gradient(circle at 50% 46%, rgba(217, 165, 91,0.14) 0%, transparent 62%)" }} />
      )}
    </div>
  );
}

/** Corner "+" calibration marks. Place inside a `relative` container. */
export function CornerReticles() {
  return (
    <>
      {["top-2 left-2.5", "top-2 right-2.5", "bottom-1.5 left-2.5", "bottom-1.5 right-2.5"].map((pos) => (
        <span key={pos} className={`pointer-events-none absolute ${pos} text-[10px] font-mono opacity-40`} aria-hidden="true">+</span>
      ))}
    </>
  );
}

/** Drafting grid, micro-grain and drifting light-fold. Sits behind page content (give content `relative z-10`). */
export function AmbientBackdrop() {
  const grainId = useId();
  return (
    <div className="pointer-events-none fixed inset-0 overflow-hidden z-0" aria-hidden="true">
      <div className="sgm-grid absolute inset-0" />
      <svg className="absolute inset-0 w-full h-full opacity-[0.03]">
        <filter id={grainId}>
          <feTurbulence type="fractalNoise" baseFrequency="0.8" numOctaves="3" stitchTiles="stitch" />
        </filter>
        <rect width="100%" height="100%" filter={`url(#${grainId})`} />
      </svg>
      <div
        className="sgm-ambient-drift absolute -top-[18%] -right-[10%] w-[58vw] h-[58vw] rounded-full blur-3xl opacity-55"
        style={{
          background: "radial-gradient(circle, rgba(217, 165, 91,0.18) 0%, rgba(138, 96, 32,0.14) 45%, transparent 72%)",
        }}
      />
      <div
        className="sgm-ambient-drift absolute -bottom-[22%] -left-[12%] w-[62vw] h-[62vw] rounded-full blur-3xl opacity-50"
        style={{
          animationDelay: "-8s",
          background: "radial-gradient(circle, rgba(27, 38, 50,0.55) 0%, rgba(14, 22, 34,0.2) 55%, transparent 75%)",
        }}
      />
    </div>
  );
}
