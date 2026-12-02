import { useState, useEffect, useRef } from "react";
import SERVER_URL from "../environment";

const PROBE_URL = `${SERVER_URL}/health/probe`;
const PING_TIMEOUT_MS = 4000;
const WINDOW = 10; // pings kept for RTT, jitter and loss
const SPEED_EVERY_MS = 10000;
const DOWN_BYTES = 192 * 1024;
const UP_BYTES = 96 * 1024;

const now = () => (typeof performance !== "undefined" ? performance.now() : Date.now());

/** Times one request to the API. Resolves to milliseconds, or null on failure/timeout. */
async function timedFetch(url, init) {
  if (typeof fetch !== "function") return null;
  const ctl = typeof AbortController === "function" ? new AbortController() : null;
  const timer = ctl ? setTimeout(() => ctl.abort(), PING_TIMEOUT_MS) : null;
  const start = now();
  try {
    const res = await fetch(url, { cache: "no-store", ...init, signal: ctl?.signal });
    if (!res.ok) return null;
    await res.arrayBuffer();
    return now() - start;
  } catch {
    return null;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

const kbps = (bytes, ms) => (ms > 0 ? Math.round((bytes * 8) / ms) : 0);

/** kbps to a display string. */
export const formatMbps = (value) => `${((value || 0) / 1000).toFixed(1)} Mbps`;

/**
 * useNetworkDiagnostics
 * Gathers real-time WebRTC stats and browser network telemetry.
 *
 * @param {React.MutableRefObject<Object>} connectionsRef - Map of socketId -> RTCPeerConnection (optional)
 * @param {Object} options
 * @param {number} options.pollIntervalMs - Polling interval in ms (default: 2000)
 */
export function useNetworkDiagnostics(connectionsRef = null, { pollIntervalMs = 2000 } = {}) {
  const [metrics, setMetrics] = useState({
    quality: "Good", // "Good" | "Degraded" | "Poor" | "Reconnecting" | "Offline"
    rtt: 0, // ms
    packetLoss: 0, // %
    jitter: 0, // ms
    bitrateDown: 0, // kbps
    bitrateUp: 0, // kbps
    isOnline: typeof navigator !== "undefined" ? navigator.onLine : true,
    effectiveType: "",
    activePeersCount: 0,
  });

  const prevStatsRef = useRef({
    timestamp: Date.now(),
    bytesReceived: 0,
    bytesSent: 0,
    packetsReceived: 0,
    packetsLost: 0,
  });

  const probeRef = useRef({ pings: [], lastSpeedAt: 0, down: 0, up: 0 });

  useEffect(() => {
    let isMounted = true;

    const handleOnline = () => {
      if (isMounted) setMetrics((m) => ({ ...m, isOnline: true }));
    };
    const handleOffline = () => {
      if (isMounted) setMetrics((m) => ({ ...m, isOnline: false, quality: "Offline" }));
    };

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    const pollStats = async () => {
      if (!isMounted) return;

      const isOnline = navigator.onLine;
      if (!isOnline) {
        setMetrics((m) => ({ ...m, isOnline: false, quality: "Offline" }));
        return;
      }

      const connInfo =
        navigator.connection ||
        navigator.mozConnection ||
        navigator.webkitConnection;
      const effectiveType = connInfo?.effectiveType || "";

      const pcs = connectionsRef?.current
        ? Object.values(connectionsRef.current).filter(
            (pc) => pc && pc.connectionState !== "closed"
          )
        : [];

      // Idle / dashboard mode (no peer connections): measure the path to our own server.
      if (pcs.length === 0) {
        const rtt = await timedFetch(`${PROBE_URL}?bytes=0`);
        if (!isMounted) return;
        const probe = probeRef.current;
        probe.pings.push(rtt);
        if (probe.pings.length > WINDOW) probe.pings.shift();

        // Throughput: only every SPEED_EVERY_MS, and only when the ping worked.
        if (rtt !== null && Date.now() - probe.lastSpeedAt >= SPEED_EVERY_MS) {
          probe.lastSpeedAt = Date.now();
          const [downMs, upMs] = await Promise.all([
            timedFetch(`${PROBE_URL}?bytes=${DOWN_BYTES}`),
            timedFetch(PROBE_URL, {
              method: "POST",
              headers: { "Content-Type": "application/octet-stream" },
              body: new Uint8Array(UP_BYTES),
            }),
          ]);
          if (!isMounted) return;
          // Remove one round trip so small payloads aren't dominated by latency.
          if (downMs !== null) probe.down = kbps(DOWN_BYTES, Math.max(downMs - rtt, 1));
          if (upMs !== null) probe.up = kbps(UP_BYTES, Math.max(upMs - rtt, 1));
        }

        const ok = probe.pings.filter((v) => v !== null);
        const avgRtt = ok.length ? ok.reduce((a, b) => a + b, 0) / ok.length : 0;
        let jitter = 0;
        if (ok.length > 1) {
          let sum = 0;
          for (let i = 1; i < ok.length; i++) sum += Math.abs(ok[i] - ok[i - 1]);
          jitter = sum / (ok.length - 1);
        }
        const loss = ((probe.pings.length - ok.length) / probe.pings.length) * 100;

        let quality = "Good";
        if (ok.length === 0 || avgRtt > 300 || loss > 20) quality = "Poor";
        else if (avgRtt > 150 || loss > 5 || jitter > 50) quality = "Degraded";

        setMetrics({
          quality,
          rtt: Math.round(avgRtt),
          packetLoss: Math.round(loss),
          jitter: Math.round(jitter),
          bitrateDown: probe.down,
          bitrateUp: probe.up,
          isOnline: true,
          effectiveType,
          activePeersCount: 0,
        });
        return;
      }

      // Check reconnecting states
      const isReconnecting = pcs.some(
        (pc) =>
          pc.connectionState === "connecting" ||
          pc.iceConnectionState === "checking" ||
          pc.iceConnectionState === "disconnected"
      );

      let maxRtt = 0;
      let totalJitter = 0;
      let jitterCount = 0;
      let totalBytesReceived = 0;
      let totalBytesSent = 0;
      let totalPacketsReceived = 0;
      let totalPacketsLost = 0;

      for (const pc of pcs) {
        if (typeof pc.getStats !== "function") continue;
        try {
          const stats = await pc.getStats();
          const reports = stats?.values ? Array.from(stats.values()) : (Array.isArray(stats) ? stats : []);
          for (const report of reports) {
            if (
              report.type === "candidate-pair" &&
              (report.state === "succeeded" || report.selected)
            ) {
              const rttMs = (report.currentRoundTripTime || 0) * 1000;
              if (rttMs > maxRtt) maxRtt = rttMs;
            } else if (report.type === "inbound-rtp") {
              totalBytesReceived += report.bytesReceived || 0;
              totalPacketsReceived += report.packetsReceived || 0;
              totalPacketsLost += report.packetsLost || 0;
              if (typeof report.jitter === "number") {
                totalJitter += report.jitter * 1000;
                jitterCount++;
              }
            } else if (report.type === "outbound-rtp") {
              totalBytesSent += report.bytesSent || 0;
            }
          }
        } catch (_) {}
      }

      const now = Date.now();
      const prev = prevStatsRef.current;
      const timeDeltaSec = Math.max((now - prev.timestamp) / 1000, 0.5);

      const bitrateDown = Math.max(
        0,
        Math.round(((totalBytesReceived - prev.bytesReceived) * 8) / (timeDeltaSec * 1000))
      );
      const bitrateUp = Math.max(
        0,
        Math.round(((totalBytesSent - prev.bytesSent) * 8) / (timeDeltaSec * 1000))
      );

      const packetsLostDelta = Math.max(0, totalPacketsLost - prev.packetsLost);
      const packetsReceivedDelta = Math.max(0, totalPacketsReceived - prev.packetsReceived);
      const totalDelta = packetsLostDelta + packetsReceivedDelta;
      const packetLossPercent =
        totalDelta > 0 ? (packetsLostDelta / totalDelta) * 100 : 0;

      const avgJitter = jitterCount > 0 ? Math.round(totalJitter / jitterCount) : 0;
      const finalRtt = Math.round(maxRtt);

      prevStatsRef.current = {
        timestamp: now,
        bytesReceived: totalBytesReceived,
        bytesSent: totalBytesSent,
        packetsReceived: totalPacketsReceived,
        packetsLost: totalPacketsLost,
      };

      let quality = "Good";
      if (isReconnecting) {
        quality = "Reconnecting";
      } else if (finalRtt > 300 || packetLossPercent > 5 || avgJitter > 50) {
        quality = "Poor";
      } else if (finalRtt > 150 || packetLossPercent > 2 || avgJitter > 30) {
        quality = "Degraded";
      }

      if (isMounted) {
        setMetrics({
          quality,
          rtt: finalRtt,
          packetLoss: Math.round(packetLossPercent * 10) / 10,
          jitter: avgJitter,
          bitrateDown,
          bitrateUp,
          isOnline: true,
          effectiveType,
          activePeersCount: pcs.length,
        });
      }
    };

    let polling = false; // never overlap slow probes
    const tick = async () => {
      if (polling) return;
      polling = true;
      try {
        await pollStats();
      } finally {
        polling = false;
      }
    };
    tick();
    const intervalId = setInterval(tick, pollIntervalMs);

    return () => {
      isMounted = false;
      clearInterval(intervalId);
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, [connectionsRef, pollIntervalMs]);

  return metrics;
}

export default useNetworkDiagnostics;
