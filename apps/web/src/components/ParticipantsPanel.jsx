import React from "react";
import { Hand, Mic, MicOff, MonitorUp, Video, VideoOff, X } from "lucide-react";
import { useStudioTheme } from "./studio/theme";

const ROLE_LABELS = { host: "Host", cohost: "Co-host", speaker: "Speaker", attendee: "Audience" };

export default function ParticipantsPanel({
  isOpen,
  onClose,
  participants = [],
  localParticipant = {},
  isHost = false,
  isLocked = false,
  waitingParticipants = [],
  raisedHands = new Set(),
  onAdmit = () => {},
  onDeny = () => {},
  onMuteAll = () => {},
  onToggleLock = () => {},
  waitingRoomOn = false,
  onToggleWaitingRoom,
  onMuteParticipant = () => {},
  onRemoveParticipant = () => {},
  onTransferHost = () => {},
  onSetRole = () => {},
  canManageCohosts = isHost,
  embedded = false,
}) {
  const t = useStudioTheme();
  if (!isOpen) return null;

  const totalCount = 1 + participants.length;

  const getInitials = (name) => {
    if (!name) return "SC";
    const parts = name.trim().split(" ");
    if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    return parts[0].substring(0, 2).toUpperCase();
  };

  const chip = `px-1.5 py-0.5 rounded-md border text-[10px] cursor-pointer ${t.surface} ${t.hover}`;
  const dangerChip = `px-1.5 py-0.5 rounded-md border border-rose-500/40 bg-rose-500/10 text-[10px] cursor-pointer ${t.danger}`;

  const renderRow = ({ key, name, badge, subtitle, you, speaking, mic, camera, screen, hand, actions }) => (
    <li key={key} className={`rounded-xl border p-2.5 ${t.tile} ${speaking ? "ring-1 ring-[#D9A55B]" : ""}`}>
      <div className="flex items-center gap-2.5">
        <div className={`w-7 h-7 shrink-0 rounded-full bg-[#8A6020] text-[#F1EBDD] text-[10px] font-semibold flex items-center justify-center ${speaking ? "ring-2 ring-[#D9A55B]" : ""}`}>
          {getInitials(name)}
        </div>
        <div className="min-w-0 flex-1">
          <p className="m-0 text-xs font-semibold truncate">
            {name} {you && <strong>(You)</strong>}
          </p>
          <p className={`m-0 text-[10px] font-mono truncate ${t.muted}`}>
            <span>{badge}</span> · <span>{subtitle}</span>
          </p>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          {hand && <span title="Hand raised"><Hand className={`w-3.5 h-3.5 ${t.accentText}`} /></span>}
          {screen && <span title="Sharing screen"><MonitorUp className={`w-3.5 h-3.5 ${t.accentText}`} /></span>}
          <span title={camera ? "Camera active" : "Camera off"}>
            {camera ? <Video className="w-3.5 h-3.5" /> : <VideoOff className={`w-3.5 h-3.5 ${t.muted}`} />}
          </span>
          <span title={mic ? "Microphone active" : "Microphone muted"}>
            {mic ? <Mic className="w-3.5 h-3.5" /> : <MicOff className={`w-3.5 h-3.5 ${t.danger}`} />}
          </span>
        </div>
      </div>
      {actions}
    </li>
  );

  const Container = embedded ? "div" : "aside";

  return (
    <Container
      aria-label="Meeting Participants"
      className={embedded ? "flex-1 min-h-0 flex flex-col" : `sgm-root flex flex-col w-80 h-full border-l ${t.card}`}
    >
      {!embedded && (
        <div className={`h-12 px-3.5 border-b flex items-center justify-between ${t.strip}`}>
          <div className="flex items-center gap-2">
            <h2 className="m-0 text-sm font-semibold">Participants</h2>
            <span className="text-[11px] font-mono">{totalCount}</span>
          </div>
          <button type="button" className={`p-1 rounded-lg cursor-pointer ${t.hover}`} onClick={onClose} title="Close participants panel">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {isHost && (
        <div className={`flex gap-2 px-3 py-2 border-b ${t.hairline}`}>
          <button type="button" onClick={onMuteAll} className={`flex-1 py-1.5 rounded-lg border border-rose-500/40 bg-rose-500/10 text-xs font-medium cursor-pointer ${t.danger}`}>
            Mute All
          </button>
          <button type="button" onClick={onToggleLock} className={`flex-1 py-1.5 rounded-lg border text-xs font-medium cursor-pointer ${isLocked ? t.accentSoft : t.surface}`}>
            {isLocked ? "Unlock Room" : "Lock Room"}
          </button>
          {onToggleWaitingRoom && (
            <button type="button" aria-pressed={waitingRoomOn} onClick={onToggleWaitingRoom} title="New joiners wait until you admit them" className={`flex-1 py-1.5 rounded-lg border text-xs font-medium cursor-pointer ${waitingRoomOn ? t.accentSoft : t.surface}`}>
              {waitingRoomOn ? "Waiting Room On" : "Waiting Room Off"}
            </button>
          )}
        </div>
      )}

      {isHost && waitingParticipants.length > 0 && (
        <div className={`px-3 py-2 border-b ${t.hairline}`}>
          <span className={`text-xs font-semibold ${t.accentText}`}>Waiting Room ({waitingParticipants.length})</span>
          {waitingParticipants.map((wp) => (
            <div key={wp.socketId || wp.identity} className="flex items-center justify-between gap-2 mt-1.5">
              <span className="text-xs truncate">{wp.name || wp.identity}</span>
              <span className="flex gap-1.5">
                <button type="button" onClick={() => onAdmit(wp)} className={`px-2 py-0.5 rounded-md text-[11px] cursor-pointer ${t.accentBg}`}>Admit</button>
                <button type="button" onClick={() => onDeny(wp)} className={dangerChip}>Deny</button>
              </span>
            </div>
          ))}
        </div>
      )}

      <ul className="m-0 list-none flex-1 min-h-0 overflow-y-auto p-3 space-y-2">
        {renderRow({
          key: "local",
          name: localParticipant.username || "You",
          you: true,
          badge: localParticipant.isGuest ? "Guest" : "Member",
          subtitle: localParticipant.connectionStatus || "Connected",
          speaking: localParticipant.isSpeaking,
          mic: localParticipant.mic,
          camera: localParticipant.camera,
          screen: localParticipant.screenSharing,
          hand: raisedHands.has(localParticipant.socketId || "local") || localParticipant.handRaised,
        })}

        {participants.map((p) => {
          const handUp = raisedHands.has(p.socketId) || raisedHands.has(p.identity) || Boolean(p.handRaised);
          const target = p.identity || p.socketId;
          return renderRow({
            key: p.socketId,
            name: p.username || `Participant (${p.socketId.slice(0, 5)})`,
            badge: p.isGuest ? "Guest" : "Member",
            subtitle: `${p.role && p.role !== "speaker" ? `${ROLE_LABELS[p.role]} · ` : ""}${p.connectionStatus || "Connected"}`,
            speaking: p.mediaState?.isSpeaking,
            mic: p.mediaState?.mic ?? true,
            camera: p.mediaState?.camera ?? true,
            screen: p.mediaState?.screenSharing,
            hand: handUp,
            actions: isHost && p.role !== "host" && (
              <div className="flex flex-wrap gap-1 mt-2">
                {p.role === "attendee" && (
                  <button type="button" title="Let this attendee use camera and microphone" onClick={() => onSetRole(target, "speaker")} className={handUp ? `px-1.5 py-0.5 rounded-md text-[10px] cursor-pointer ${t.accentBg}` : chip}>
                    Allow to speak
                  </button>
                )}
                {p.role === "speaker" && (
                  <button type="button" title="Move to audience (listen only)" onClick={() => onSetRole(target, "attendee")} className={chip}>Audience</button>
                )}
                {canManageCohosts && (p.role === "speaker" || p.role === "cohost") && (
                  <button type="button" title={p.role === "cohost" ? "Remove co-host" : "Make co-host"} onClick={() => onSetRole(target, p.role === "cohost" ? "speaker" : "cohost")} className={chip}>
                    {p.role === "cohost" ? "Uncohost" : "Co-host"}
                  </button>
                )}
                <button type="button" title="Mute participant" onClick={() => onMuteParticipant(target)} className={dangerChip}>Mute</button>
                <button type="button" title="Remove from meeting" onClick={() => onRemoveParticipant(target)} className={chip}>Kick</button>
                {canManageCohosts && (
                  <button type="button" title="Transfer host role" onClick={() => onTransferHost(target)} className={chip}>Host</button>
                )}
              </div>
            ),
          });
        })}

        {participants.length === 0 && (
          <li className={`text-center text-xs py-6 ${t.muted}`}>No other participants yet. Share the room code to invite others.</li>
        )}
      </ul>
    </Container>
  );
}
