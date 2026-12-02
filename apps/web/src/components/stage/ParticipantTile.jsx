import React from "react";
import { VideoTrack } from "@livekit/components-react";
import { Hand, MicOff, PictureInPicture2, Pin } from "lucide-react";
import { getUserInitials } from "@sangam/shared";
import { useStudioTheme } from "../studio/theme";
import { AudioEqualizer, CameraStudioBackdrop } from "../studio/artifacts";

const TINTS = ["bg-[#8A6020]", "bg-[#1B2632]", "bg-[#6B4A1A]", "bg-[#22324A]", "bg-[#0E1622]"];
const tintFor = (key = "") => TINTS[[...key].reduce((sum, c) => sum + c.charCodeAt(0), 0) % TINTS.length];

const togglePiP = (video) => {
  if (document.pictureInPictureElement) document.exitPictureInPicture().catch(() => {});
  else video?.requestPictureInPicture?.().catch(() => {});
};

export const participantName = (p, username) =>
  p.isLocal ? `You (${username || "Me"})` : p.name || `Participant (${p.identity?.slice(0, 5) ?? "?????"})`;

const AVATAR_SIZES = { large: "w-20 h-20 text-xl", compact: "w-10 h-10 text-xs", regular: "w-16 h-16 text-base" };

export default function ParticipantTile({ participant, cameraTrack, username, handRaised, isPinned, onTogglePin, size = "regular" }) {
  const t = useStudioTheme();
  const speaking = Boolean(participant.isSpeaking);
  const showVideo = Boolean(participant.isCameraEnabled && cameraTrack);
  const name = participantName(participant, username);
  const overlay = "rounded-lg bg-[#0E1622]/75 backdrop-blur-md border border-white/20 text-[#F1EBDD]";
  const hoverAction = `p-1.5 cursor-pointer opacity-0 group-hover:opacity-100 focus-visible:opacity-100 ${overlay}`;

  return (
    <div data-testid="participant-tile" className={`relative w-full h-full min-h-0 rounded-2xl border overflow-hidden flex flex-col items-center justify-center group ${t.tile} ${speaking ? "ring-2 ring-[#D9A55B]" : ""}`}>
      {showVideo ? (
        <VideoTrack
          key="video"
          trackRef={cameraTrack}
          className="sgm-media-fade"
          style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", transform: participant.isLocal ? "scaleX(-1)" : "none" }}
        />
      ) : (
        <div key="avatar" className="absolute inset-0 flex flex-col items-center justify-center sgm-media-fade">
          <CameraStudioBackdrop isSpeaking={speaking} />
          <div className="relative flex items-center justify-center">
            {speaking && <span className="absolute inset-0 -m-2 rounded-full border border-[#D9A55B]/65 sgm-halo-pulse" />}
            <div className={`relative rounded-full ${AVATAR_SIZES[size]} ${tintFor(participant.identity)} text-[#F1EBDD] font-semibold flex items-center justify-center`}>
              {getUserInitials(participant.name || (participant.isLocal ? username : participant.identity))}
            </div>
          </div>
          {size !== "compact" && <span className={`relative mt-2 text-[11px] font-mono ${t.muted}`}>VIDEO OFF</span>}
        </div>
      )}

      {/* Corner framing brackets */}
      <span className={`pointer-events-none absolute top-1.5 left-1.5 w-2.5 h-2.5 border-t border-l opacity-0 group-hover:opacity-100 ${t.hairline}`} />
      <span className={`pointer-events-none absolute bottom-1.5 right-1.5 w-2.5 h-2.5 border-b border-r opacity-0 group-hover:opacity-100 ${t.hairline}`} />

      {handRaised && (
        <span title="Hand raised" className="absolute top-2 left-2 px-2 py-0.5 rounded-md bg-[#D9A55B] text-[#0E1622] flex items-center">
          <Hand className="w-3.5 h-3.5" />
        </span>
      )}

      <div className="absolute top-2 right-2 flex gap-1.5">
        {showVideo && (
          <button type="button" title="Picture-in-Picture" className={hoverAction} onClick={(e) => togglePiP(e.currentTarget.closest("[data-testid]").querySelector("video"))}>
            <PictureInPicture2 className="w-3.5 h-3.5" />
          </button>
        )}
        {onTogglePin && (
          <button type="button" title={isPinned ? "Unpin" : "Pin to spotlight"} aria-pressed={isPinned} className={hoverAction} onClick={onTogglePin}>
            <Pin className={`w-3.5 h-3.5 ${isPinned ? "text-[#D9A55B] fill-[#D9A55B]" : ""}`} />
          </button>
        )}
      </div>

      <div className="absolute bottom-2 left-2 right-2 flex items-center justify-between gap-2">
        <span className={`px-2.5 py-1 text-xs font-medium truncate min-w-0 ${overlay}`}>{name}</span>
        {participant.isMicrophoneEnabled ? (
          <span key="mic-on" className={`p-1.5 text-[#D9A55B] sgm-media-fade ${overlay}`}>
            <AudioEqualizer active={speaking} />
          </span>
        ) : (
          <span key="mic-off" title="Microphone muted" className="p-1.5 rounded-lg bg-rose-700 text-white sgm-media-fade">
            <MicOff className="w-3.5 h-3.5" />
          </span>
        )}
      </div>
    </div>
  );
}
