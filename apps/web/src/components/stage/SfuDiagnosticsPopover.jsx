import React, { useEffect, useMemo, useState } from "react";
import { Wifi } from "lucide-react";
import useNetworkDiagnostics, { formatMbps } from "../../hooks/useNetworkDiagnostics";
import { useStudioTheme } from "../studio/theme";
import { LatencySparkline } from "../studio/artifacts";

/** Presents each published or subscribed LiveKit track to useNetworkDiagnostics as a stats source. */
export const livekitStatsSources = (room) => {
  const participants = [room?.localParticipant, ...(room?.remoteParticipants?.values() ?? [])];
  const tracks = participants
    .flatMap((p) => [...(p?.trackPublications?.values() ?? [])])
    .map((publication) => publication.track)
    .filter((track) => track?.getRTCStatsReport);
  return Object.fromEntries(
    tracks.map((track, i) => [track.sid || i, { connectionState: "connected", getStats: () => track.getRTCStatsReport() }])
  );
};

export default function SfuDiagnosticsPopover({ room, connectionState, codec = "VP8 + Opus" }) {
  const t = useStudioTheme();
  const [open, setOpen] = useState(false);
  const [samples, setSamples] = useState([]);
  // Read on every poll, so tracks published after mount are picked up.
  const sources = useMemo(() => ({ get current() { return livekitStatsSources(room); } }), [room]);
  const metrics = useNetworkDiagnostics(sources);
  const reconnecting = connectionState === "reconnecting" || connectionState === "signalReconnecting";
  const quality = reconnecting ? "Reconnecting" : metrics.quality;
  const measured = metrics.activePeersCount > 0;
  const rtt = measured && metrics.rtt ? `${metrics.rtt}ms` : "—";

  useEffect(() => {
    if (measured) setSamples((prev) => [...prev.slice(-29), metrics.rtt]);
  }, [metrics, measured]);

  const rows = [
    ["RTT", rtt],
    ["Jitter", measured ? `${metrics.jitter} ms` : "—"],
    ["Loss", measured ? `${metrics.packetLoss}%` : "—"],
    ["Down", measured ? formatMbps(metrics.bitrateDown) : "—"],
    ["Up", measured ? formatMbps(metrics.bitrateUp) : "—"],
    ["Tracks", metrics.activePeersCount],
    ["Codec", codec],
    ["Transport", "DTLS-SRTP"],
  ];

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-label={`SFU diagnostics: ${quality}`}
        title="SFU edge diagnostics"
        className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-mono tabular-nums flex items-center gap-1.5 cursor-pointer ${open || reconnecting ? t.accentSoft : `${t.card} ${t.hover}`}`}
      >
        <Wifi className="w-3 h-3" />
        <span>{reconnecting ? "Reconnecting" : rtt}</span>
      </button>

      {open && (
        <div role="region" aria-label="SFU edge diagnostics" className={`sgm-pop origin-top-left absolute top-10 left-0 w-72 rounded-2xl border p-4 z-40 ${t.card}`}>
          <div className="flex items-center justify-between mb-2">
            <span className="text-[10px] font-mono uppercase tracking-widest font-semibold">SFU Edge Diagnostics</span>
            <span className={`text-[10px] font-mono uppercase px-1.5 py-0.5 rounded border ${t.sageSoft}`}>{quality}</span>
          </div>
          {samples.length > 1 && (
            <div className={`rounded-xl border p-2.5 mb-3 ${t.surface}`}>
              <LatencySparkline values={samples} height={34} />
            </div>
          )}
          <dl className="m-0 grid grid-cols-2 gap-2 text-[11px]">
            {rows.map(([label, value]) => (
              <div key={label} className={`p-2 rounded-lg border ${t.surface}`}>
                <dt className={`text-[10px] font-mono uppercase ${t.muted}`}>{label}</dt>
                <dd className="m-0 mt-0.5 font-semibold font-mono tabular-nums">{value}</dd>
              </div>
            ))}
          </dl>
          {!measured && <p className={`m-0 mt-2 text-[10px] ${t.muted}`}>No media tracks yet, so there is nothing to measure.</p>}
        </div>
      )}
    </div>
  );
}
