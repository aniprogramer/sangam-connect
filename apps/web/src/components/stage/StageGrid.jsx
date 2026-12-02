// The meeting stage: screen share, spotlight, paged grid and the solo waiting view.
import React, { useState } from "react";
import { VideoTrack } from "@livekit/components-react";
import { Track } from "livekit-client";
import { Copy, MonitorUp, Network } from "lucide-react";
import { useStudioTheme } from "../studio/theme";
import { SfuTopologyDiagram } from "../studio/artifacts";
import ParticipantTile, { participantName } from "./ParticipantTile";

export const PAGE_SIZE = 25;

const columns = (count) =>
  count <= 1 ? "grid-cols-1" : count <= 4 ? "grid-cols-1 sm:grid-cols-2" : count <= 9 ? "grid-cols-2 lg:grid-cols-3" : "grid-cols-2 sm:grid-cols-3 lg:grid-cols-5";

export default function StageGrid({ participants, tracks, username, layout, isHandRaised, raisedHands, pinnedId, onPin, roomCode, onCopyCode, copied }) {
  const t = useStudioTheme();
  const [page, setPage] = useState(0);
  const [showTopology, setShowTopology] = useState(false);

  const trackFor = (identity, source) =>
    tracks.find((tr) => tr.participant.identity === identity && tr.source === source && tr.publication?.isSubscribed !== false);
  const screen = tracks.find((tr) => tr.source === Track.Source.ScreenShare && tr.publication?.isSubscribed !== false);

  const tile = (p, props) => (
    <ParticipantTile
      participant={p}
      cameraTrack={trackFor(p.identity, Track.Source.Camera)}
      username={username}
      handRaised={raisedHands.has(p.identity) || (p.isLocal && isHandRaised)}
      isPinned={pinnedId === p.identity}
      onTogglePin={() => onPin(pinnedId === p.identity ? null : p.identity)}
      {...props}
    />
  );
  const strip = (list) => (
    <div className="shrink-0 flex gap-2.5 overflow-x-auto h-28">
      {list.map((p) => (
        <div key={p.identity} className="w-44 h-full shrink-0">{tile(p, { size: "compact" })}</div>
      ))}
    </div>
  );

  if (screen) {
    const presenter = screen.participant;
    const peers = participants
      .filter((p) => p.identity !== presenter.identity)
      .slice(0, 3)
      .map((p) => ({ label: p.name || "Participant", sub: String(p.connectionQuality || "connected").toUpperCase() }));
    return (
      <div className="flex-1 min-h-0 flex flex-col gap-3 sgm-media-fade">
        <div className={`flex-1 min-h-0 rounded-2xl border p-3 flex flex-col gap-2 ${t.tile}`}>
          <div className="flex items-center justify-between gap-2">
            <span className={`px-2.5 py-1 rounded-lg border text-xs font-mono flex items-center gap-2 min-w-0 ${t.sageSoft}`}>
              <MonitorUp className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Screen shared by {participantName(presenter, username)}</span>
            </span>
            <button type="button" onClick={() => setShowTopology((s) => !s)} aria-pressed={showTopology} className={`px-2.5 py-1 rounded-lg border text-xs flex items-center gap-1.5 cursor-pointer ${t.surface} ${t.hover}`}>
              <Network className="w-3.5 h-3.5" />
              Media topology
            </button>
          </div>
          <div className="flex-1 min-h-0 flex flex-col lg:flex-row gap-3">
            <div className="relative flex-1 min-h-0 rounded-xl overflow-hidden bg-black">
              <VideoTrack trackRef={screen} style={{ width: "100%", height: "100%", objectFit: "contain" }} />
              <div className="absolute right-2 bottom-2 w-40 h-24">{tile(presenter, { size: "compact", onTogglePin: undefined })}</div>
            </div>
            {showTopology && (
              <div className={`lg:w-96 shrink-0 rounded-xl border p-3 self-center w-full box-border ${t.surface}`}>
                <SfuTopologyDiagram peers={peers.length ? peers : undefined} />
              </div>
            )}
          </div>
        </div>
        {strip(participants.filter((p) => p.identity !== presenter.identity))}
      </div>
    );
  }

  if (participants.length <= 1) {
    const solo = participants[0];
    return (
      <div className="flex-1 min-h-0 flex flex-col items-center justify-center gap-3 text-center overflow-y-auto">
        <div className="w-full max-w-xl h-64 shrink-0">{solo && tile(solo, { size: "large", onTogglePin: undefined })}</div>
        <h2 className="m-0 text-lg font-semibold tracking-tight">Waiting for others to converge...</h2>
        <p className={`m-0 text-xs ${t.muted}`}>
          Share room code <strong className="font-mono">{roomCode}</strong> to start the conversation.
        </p>
        <button type="button" onClick={onCopyCode} className={`px-4 py-2 rounded-xl text-xs flex items-center gap-1.5 cursor-pointer ${t.accentBg}`}>
          <Copy className="w-3.5 h-3.5" />
          {copied ? "Code Copied!" : "Copy Room Code"}
        </button>
      </div>
    );
  }

  if (layout === "speaker") {
    const spotlight =
      participants.find((p) => p.identity === pinnedId) ||
      participants.find((p) => p.isSpeaking && !p.isLocal) ||
      participants.find((p) => !p.isLocal) ||
      participants[0];
    return (
      <div data-testid="spotlight" className="flex-1 min-h-0 flex flex-col gap-3">
        <div className="flex-1 min-h-0">{tile(spotlight, { size: "large" })}</div>
        {strip(participants.filter((p) => p.identity !== spotlight.identity))}
      </div>
    );
  }

  const totalPages = Math.ceil(participants.length / PAGE_SIZE);
  const current = Math.min(page, totalPages - 1);
  const visible = participants.slice(current * PAGE_SIZE, (current + 1) * PAGE_SIZE);
  const pageButton = `px-3 py-1 rounded-lg border cursor-pointer disabled:opacity-50 ${t.card} ${t.hover}`;

  return (
    <div className="flex-1 min-h-0 flex flex-col gap-2">
      <div data-testid="grid" className={`flex-1 min-h-0 overflow-y-auto grid gap-3 auto-rows-[minmax(150px,1fr)] ${columns(visible.length)}`}>
        {visible.map((p) => (
          <React.Fragment key={p.identity}>{tile(p)}</React.Fragment>
        ))}
      </div>
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-3 text-xs">
          <button type="button" className={pageButton} disabled={current === 0} onClick={() => setPage(current - 1)}>Previous</button>
          <span className="font-mono tabular-nums">Page {current + 1} of {totalPages} ({participants.length} participants)</span>
          <button type="button" className={pageButton} disabled={current >= totalPages - 1} onClick={() => setPage(current + 1)}>Next</button>
        </div>
      )}
    </div>
  );
}
