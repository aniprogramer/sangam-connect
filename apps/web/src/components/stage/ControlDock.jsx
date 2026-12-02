// Floating control dock. Button titles double as accessible names and test selectors.
import React, { useState } from "react";
import { Captions, CircleDot, Hand, Headphones, MessageSquare, Mic, MicOff, MonitorUp, MonitorX, PhoneOff, Settings, Smile, Users, Video, VideoOff } from "lucide-react";
import { useStudioTheme } from "../studio/theme";

export const QUICK_REACTIONS = ["👍", "👏", "🔥", "🎉", "❤️", "💡"];

const STYLES = {
  idle: "bg-white/10 text-[#F1EBDD] hover:bg-white/20 border-white/10",
  danger: "bg-rose-500/25 text-rose-200 hover:bg-rose-500/40 border-rose-400/50",
  on: "bg-[#D9A55B] text-[#0E1622] hover:bg-[#C8924A] border-white/30",
};

function DockButton({ title, onClick, tone = "idle", pressed, badge, children }) {
  return (
    <button type="button" title={title} aria-label={title} aria-pressed={pressed} onClick={onClick} className={`relative shrink-0 p-2 rounded-xl border flex items-center justify-center cursor-pointer ${STYLES[tone]}`}>
      {children}
      {badge > 0 && <span className="absolute -top-1.5 -right-1.5 min-w-4 px-1 rounded-full bg-[#8A6020] text-[#F1EBDD] text-[9px] font-mono">{badge}</span>}
    </button>
  );
}

export default function ControlDock({
  canPublish, micOn, camOn, sharing, deafened, handRaised, captionsOn, isHost, isRecording, peopleOpen, chatOpen, unread,
  onToggleMic, onToggleCamera, onToggleShare, onToggleDeafen, onToggleHand, onToggleCaptions, onToggleRecording,
  onTogglePeople, onToggleChat, onOpenSettings, onReaction, onLeave,
}) {
  const t = useStudioTheme();
  const [trayOpen, setTrayOpen] = useState(false);
  const icon = "w-4 h-4";

  return (
    <nav aria-label="Meeting Controls" className={`relative z-20 mx-auto mb-3 max-w-[calc(100%-1.5rem)] flex flex-wrap items-center justify-center gap-1.5 px-3 py-1.5 rounded-2xl border backdrop-blur-2xl backdrop-saturate-150 ${t.dock}`}>
      {canPublish && (
        <>
          <DockButton title={micOn ? "Mute microphone (M)" : "Unmute microphone (M)"} tone={micOn ? "idle" : "danger"} onClick={onToggleMic}>
            {micOn ? <Mic key="mic-on" className={`${icon} sgm-media-fade`} /> : <MicOff key="mic-off" className={`${icon} sgm-media-fade`} />}
          </DockButton>
          <DockButton title={camOn ? "Turn camera off (V)" : "Turn camera on (V)"} tone={camOn ? "idle" : "danger"} onClick={onToggleCamera}>
            {camOn ? <Video key="cam-on" className={`${icon} sgm-media-fade`} /> : <VideoOff key="cam-off" className={`${icon} sgm-media-fade`} />}
          </DockButton>
          <DockButton title={sharing ? "Stop sharing screen (S)" : "Share screen (S)"} tone={sharing ? "on" : "idle"} onClick={onToggleShare}>
            {sharing ? <MonitorX key="share-on" className={`${icon} sgm-media-fade`} /> : <MonitorUp key="share-off" className={`${icon} sgm-media-fade`} />}
          </DockButton>
        </>
      )}
      <DockButton title={deafened ? "Undeafen" : "Deafen"} tone={deafened ? "danger" : "idle"} pressed={deafened} onClick={onToggleDeafen}>
        <Headphones className={icon} />
      </DockButton>
      <DockButton title={handRaised ? "Lower hand (H)" : "Raise hand (H)"} tone={handRaised ? "on" : "idle"} onClick={onToggleHand}>
        <Hand className={icon} />
      </DockButton>
      <div className="relative">
        <DockButton title="Reactions" pressed={trayOpen} onClick={() => setTrayOpen((o) => !o)}>
          <Smile className={icon} />
        </DockButton>
        {trayOpen && (
          <div className={`sgm-pop origin-bottom absolute bottom-12 left-1/2 -translate-x-1/2 flex gap-1 px-2 py-1.5 rounded-xl border backdrop-blur-xl ${t.dock}`}>
            {QUICK_REACTIONS.map((emoji) => (
              <button
                key={emoji}
                type="button"
                aria-label={`React ${emoji}`}
                onClick={() => {
                  onReaction(emoji);
                  setTrayOpen(false);
                }}
                className="w-7 h-7 p-0 rounded-lg hover:bg-white/10 flex items-center justify-center text-base cursor-pointer"
              >
                {emoji}
              </button>
            ))}
          </div>
        )}
      </div>
      <DockButton title={captionsOn ? "Turn off captions" : "Turn on captions"} tone={captionsOn ? "on" : "idle"} onClick={onToggleCaptions}>
        <Captions className={icon} />
      </DockButton>
      {isHost && (
        <DockButton title={isRecording ? "Stop recording" : "Start recording"} tone={isRecording ? "danger" : "idle"} onClick={onToggleRecording}>
          <CircleDot className={icon} />
        </DockButton>
      )}
      <DockButton title="Participants list (P)" tone={peopleOpen ? "on" : "idle"} onClick={onTogglePeople}>
        <Users className={icon} />
      </DockButton>
      <DockButton title="Toggle chat (C)" tone={chatOpen ? "on" : "idle"} badge={unread} onClick={onToggleChat}>
        <MessageSquare className={icon} />
      </DockButton>
      <DockButton title="Device Settings" onClick={onOpenSettings}>
        <Settings className={icon} />
      </DockButton>
      <span className="hidden lg:block px-2 text-[10px] font-mono text-[#BCC4CF] border-l border-white/15">M · V · H</span>
      <button type="button" title="Leave Call (Esc)" onClick={onLeave} className="px-3.5 py-2 rounded-xl bg-rose-700 hover:bg-rose-600 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer">
        <PhoneOff className="w-3.5 h-3.5" />
        <span className="hidden sm:inline">Leave</span>
      </button>
    </nav>
  );
}
