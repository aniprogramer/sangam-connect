// In-call view. Must render inside <LiveKitRoom>.
import React, { useCallback, useEffect, useRef, useState } from "react";
import { RoomAudioRenderer, useConnectionState, useLocalParticipant, useParticipants, useRoomContext, useTracks } from "@livekit/components-react";
import { Track } from "livekit-client";
import { Check, CircleDot, Clock, Copy, FileText, LayoutGrid, PanelTop, Video } from "lucide-react";
import toast from "react-hot-toast";
import { ROOM_OPTIONS, copyToClipboard, formatDuration } from "@sangam/shared";
import SERVER_URL from "../../environment";
import DeviceSettingsModal from "../DeviceSettingsModal";
import ParticipantsPanel from "../ParticipantsPanel";
import { useRoomSocket } from "../../hooks/useRoomSocket";
import { useLocalRecorder } from "../../hooks/useLocalRecorder";
import { useStageShortcuts } from "../../hooks/useStageShortcuts";
import { formatCountdown } from "../../lib/guestSession";
import { useStudioTheme } from "../studio/theme";
import { Modal } from "../studio/ui";
import ControlDock from "./ControlDock";
import LiveRoomsStrip from "./LiveRoomsStrip";
import RoomNotes from "./RoomNotes";
import SfuDiagnosticsPopover from "./SfuDiagnosticsPopover";
import StageGrid from "./StageGrid";
import ThreadDrawer from "./ThreadDrawer";
import TopCommandBar from "./TopCommandBar";

// Role is set server-side in LiveKit participant metadata.
const parseRole = (metadata) => {
  try {
    return JSON.parse(metadata || "{}").role || "speaker";
  } catch (_) {
    return "speaker";
  }
};

export default function LiveStage({
  roomCode, username, user, socketRef, livekitToken, rooms,
  role: initialRole = "speaker", isLocked: initialLocked = false, isRecording: initialRecording = false,
  waitingRoomEnabled = false, guestSeconds, onLeave, onEnded, onNavigate, onCreateRoom, onSignOut,
}) {
  const t = useStudioTheme();
  const room = useRoomContext();
  const tracks = useTracks([Track.Source.Camera, Track.Source.ScreenShare], { onlySubscribed: false });
  const participants = useParticipants();
  const { localParticipant } = useLocalParticipant();
  const connectionState = useConnectionState();

  const [panel, setPanel] = useState(null); // null | "chat" | "people"
  const [stageMode, setStageMode] = useState("video"); // "video" | "notes"
  const [layout, setLayout] = useState(() => localStorage.getItem("sangam_view_mode") || "gallery");
  const [pinnedId, setPinnedId] = useState(null);
  const [captionsOn, setCaptionsOn] = useState(false);
  const [deafened, setDeafened] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [copied, setCopied] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const cameraIdRef = useRef(localStorage.getItem("sangam_camera_id") || "");
  const micIdRef = useRef(localStorage.getItem("sangam_mic_id") || "");

  const socket = useRoomSocket({
    socketRef, livekitToken, roomCode, username, localParticipant, onLeave,
    chatOpen: panel === "chat", initialRole, initialLocked, initialRecording, initialWaitingRoom: waitingRoomEnabled,
  });
  const { role, isLocked, setIsLocked, isRecording, setIsRecording, isHandRaised, raisedHands } = socket;
  const isHost = role === "host" || role === "cohost";
  // Attendees join listen-only; LiveKit permissions update live when promoted.
  const canPublish = localParticipant?.permissions?.canPublish ?? role !== "attendee";

  useEffect(() => {
    const timer = setInterval(() => setElapsed((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, []);

  // A blocked or busy device rejects: say so, or the button looks dead.
  const deviceError = (device) => (err) => {
    console.error(`${device} toggle error:`, err);
    toast.error(`Could not switch the ${device}. Check browser permission and that no other app is using it.`);
  };
  const toggleCamera = () => localParticipant?.setCameraEnabled(!localParticipant.isCameraEnabled).catch(deviceError("camera"));
  const toggleMic = () => localParticipant?.setMicrophoneEnabled(!localParticipant.isMicrophoneEnabled).catch(deviceError("microphone"));
  const toggleShare = async () => {
    try {
      await localParticipant?.setScreenShareEnabled(!localParticipant.isScreenShareEnabled);
    } catch (err) {
      console.error("Screen share toggle error:", err);
    }
  };

  const openPanel = (name) => {
    setPanel(name);
    if (name === "chat") socket.markRead();
  };
  const togglePanel = (name) => openPanel(panel === name ? null : name);

  const changeLayout = (next) => {
    setLayout(next);
    localStorage.setItem("sangam_view_mode", next);
  };
  const pin = (identity) => {
    setPinnedId(identity);
    if (identity) changeLayout("speaker");
  };

  const copyCode = async () => {
    if (await copyToClipboard(roomCode)) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    }
  };

  const selectDevice = (ref, storageKey, kind) => async (deviceId) => {
    ref.current = deviceId;
    localStorage.setItem(storageKey, deviceId);
    try {
      await room?.switchActiveDevice?.(kind, deviceId);
    } catch (_) {}
  };

  // Host/cohost actions authenticate with this participant's LiveKit token; the server
  // checks the role and broadcasts the result over Socket.IO.
  const moderate = useCallback(
    (path, body = {}) =>
      fetch(`${SERVER_URL}/api/v1/rooms/${roomCode}/${path}`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${livekitToken}` },
        body: JSON.stringify(body),
      }).catch(() => {}),
    [roomCode, livekitToken]
  );
  const moderation = (action, targetIdentity) => moderate("moderation", { action, targetIdentity });

  const recorder = useLocalRecorder({
    room,
    roomCode,
    onStop: () => {
      setIsRecording(false);
      moderate("recording/stop");
    },
  });
  const toggleRecording = async () => {
    if (recorder.recording) return recorder.stop();
    if (isRecording) {
      // Someone else's recording indicator: clear it.
      setIsRecording(false);
      return moderate("recording/stop");
    }
    if (await recorder.start()) {
      setIsRecording(true);
      moderate("recording/start");
    }
  };

  const captionsSupported = typeof window !== "undefined" && Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);
  const toggleCaptions = () => {
    if (!captionsOn && !captionsSupported) {
      toast.error("Live captions need Chrome, Edge or Safari.");
      return;
    }
    setCaptionsOn((c) => !c);
  };

  // Hosts choose between leaving and ending the meeting; everyone else just leaves.
  const requestLeave = () => (role === "host" ? setConfirmLeave(true) : onLeave());
  const [ending, setEnding] = useState(false);
  const endForEveryone = async () => {
    setEnding(true);
    const res = await moderate("end");
    if (res?.ok) {
      toast.success("Meeting ended for everyone.");
      (onEnded || onLeave)();
    } else {
      setEnding(false);
      toast.error("Could not end the meeting. Try again.");
    }
  };

  useStageShortcuts({
    M: () => canPublish && toggleMic(),
    V: () => canPublish && toggleCamera(),
    S: () => canPublish && toggleShare(),
    H: socket.toggleHand,
    C: () => togglePanel("chat"),
    P: () => togglePanel("people"),
    // The device dialog handles its own Escape.
    Escape: () => !settingsOpen && setConfirmLeave((open) => !open),
  });

  // Live captions: send local speech to the room.
  useEffect(() => {
    if (!captionsOn) return;
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRec) return;
    let recognition = null;
    try {
      recognition = new SpeechRec();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = "en-US";
      recognition.onresult = (event) => {
        const last = event.results[event.results.length - 1];
        const text = last?.[0]?.transcript?.trim();
        if (text) socketRef.current?.emit("transcription-chunk", { text, speaker: username, isFinal: last.isFinal, roomId: roomCode });
      };
      recognition.onerror = () => {};
      recognition.start();
    } catch (_) {}
    return () => {
      try {
        recognition?.stop();
      } catch (_) {}
    };
  }, [captionsOn, roomCode, username, socketRef]);

  const remotePeople = participants
    .filter((p) => !p.isLocal)
    .map((p) => ({
      socketId: p.identity,
      identity: p.identity,
      role: parseRole(p.metadata),
      username: p.name || `Participant (${p.identity.slice(0, 5)})`,
      isGuest: p.identity.startsWith("g-"),
      connectionStatus: p.connectionQuality === "poor" ? "degraded" : "connected",
      mediaState: { mic: p.isMicrophoneEnabled, camera: p.isCameraEnabled, screenSharing: p.isScreenShareEnabled, isSpeaking: p.isSpeaking },
    }));
  const localPerson = {
    username: localParticipant?.name || username || "You",
    isGuest: !user,
    camera: localParticipant?.isCameraEnabled ?? true,
    mic: localParticipant?.isMicrophoneEnabled ?? true,
    screenSharing: localParticipant?.isScreenShareEnabled ?? false,
    isSpeaking: localParticipant?.isSpeaking ?? false,
    handRaised: isHandRaised,
    connectionStatus: "connected",
  };

  const chip = `whitespace-nowrap px-2.5 py-1.5 rounded-lg border text-[11px] font-mono tabular-nums flex items-center gap-1.5 ${t.card}`;
  const segment = (active) => `whitespace-nowrap px-2.5 py-1 rounded-md text-xs font-medium flex items-center gap-1.5 cursor-pointer ${active ? t.card : t.muted}`;
  const banner = `mx-3 mt-2 px-3.5 py-2 rounded-xl border flex items-center justify-between gap-3 text-xs ${t.accentSoft}`;
  const countdown = guestSeconds != null && (
    <div role="timer" aria-label="Free call time remaining" title="Remaining free guest call time" className={`px-2.5 py-1.5 rounded-lg border text-xs font-mono tabular-nums font-semibold flex items-center gap-1.5 ${guestSeconds <= 180 ? `border-rose-500/50 bg-rose-500/15 ${t.danger}` : t.accentSoft}`}>
      <Clock className="w-3 h-3" />
      {formatCountdown(guestSeconds)}
    </div>
  );

  return (
    <div className="relative z-10 flex-1 flex flex-col min-h-0">
      <RoomAudioRenderer muted={deafened} />
      <DeviceSettingsModal
        isOpen={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        activeCameraId={cameraIdRef.current}
        activeMicId={micIdRef.current}
        onSelectCamera={selectDevice(cameraIdRef, "sangam_camera_id", "videoinput")}
        onSelectMic={selectDevice(micIdRef, "sangam_mic_id", "audioinput")}
      />

      <TopCommandBar
        user={user}
        guestName={username}
        workspaceName={roomCode}
        onNavigate={onNavigate}
        onSignOut={onSignOut}
        center={
          <>
            <div className={`p-0.5 rounded-lg border flex gap-0.5 ${t.surface}`}>
              <button type="button" aria-pressed={stageMode === "video"} className={segment(stageMode === "video")} onClick={() => setStageMode("video")}>
                <Video className="w-3.5 h-3.5" />
                Live Stage
              </button>
              <button type="button" aria-pressed={stageMode === "notes"} className={segment(stageMode === "notes")} onClick={() => setStageMode("notes")}>
                <FileText className="w-3.5 h-3.5" />
                Room Notes
              </button>
            </div>
            <SfuDiagnosticsPopover room={room} connectionState={connectionState} codec={`${ROOM_OPTIONS.publishDefaults.videoCodec.toUpperCase()} + Opus`} />
            <button type="button" onClick={copyCode} title="Copy room code" className={`${chip} cursor-pointer ${t.hover}`}>
              <span>{copied ? "Code Copied!" : roomCode}</span>
              {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
            </button>
          </>
        }
        actions={
          <>
            {countdown}
            {!user && (
              <button type="button" onClick={() => onNavigate("/register")} className={`hidden xl:block px-2.5 py-1.5 rounded-lg text-xs cursor-pointer ${t.rustBg}`}>
                Save &amp; Unlock Unlimited
              </button>
            )}
            {isRecording && (
              <span className={`${chip} font-bold ${t.danger}`}>
                <CircleDot className="w-3 h-3" />
                REC
              </span>
            )}
            <div className={`hidden sm:flex p-0.5 rounded-lg border ${t.surface}`}>
              <button type="button" title="Gallery View" aria-pressed={layout === "gallery"} className={segment(layout === "gallery")} onClick={() => changeLayout("gallery")}>
                <LayoutGrid className="w-3.5 h-3.5" />
              </button>
              <button type="button" title="Speaker View" aria-pressed={layout === "speaker"} className={segment(layout === "speaker")} onClick={() => changeLayout("speaker")}>
                <PanelTop className="w-3.5 h-3.5" />
              </button>
            </div>
          </>
        }
      />

      <LiveRoomsStrip rooms={rooms} activeCode={roomCode} activeDuration={formatDuration(elapsed)} onJoin={(code) => onNavigate(`/${code}`)} onCreate={onCreateRoom} />

      {isHost && socket.waiting.length > 0 && (
        <div role="status" className={banner}>
          <span>
            <strong>{socket.waiting[0].name || socket.waiting[0].identity}</strong> is waiting to join ({socket.waiting.length} total)
          </span>
          <span className="flex gap-1.5">
            <button type="button" onClick={() => socket.admit(socket.waiting[0])} className={`px-2.5 py-1 rounded-md cursor-pointer ${t.accentBg}`}>Admit</button>
            <button type="button" onClick={() => socket.deny(socket.waiting[0])} className={`px-2.5 py-1 rounded-md border cursor-pointer ${t.surface}`}>Deny</button>
          </span>
        </div>
      )}
      {socket.breakout && (
        <div role="status" className={banner}>
          <span>Assigned to Breakout Room: <strong>{socket.breakout.roomName}</strong></span>
          <button type="button" onClick={socket.dismissBreakout} className={`px-2.5 py-1 rounded-md cursor-pointer ${t.accentBg}`}>Got It</button>
        </div>
      )}

      <div className="flex-1 flex min-h-0">
        <div className="flex-1 flex flex-col min-w-0 min-h-0 relative">
          <main className="flex-1 flex flex-col min-h-0 p-3 sm:p-4">
            {stageMode === "notes" ? (
              <RoomNotes roomCode={roomCode} onClose={() => setStageMode("video")} />
            ) : (
              <StageGrid
                participants={participants}
                tracks={tracks}
                username={username}
                layout={layout}
                isHandRaised={isHandRaised}
                raisedHands={raisedHands}
                pinnedId={pinnedId}
                onPin={pin}
                roomCode={roomCode}
                onCopyCode={copyCode}
                copied={copied}
              />
            )}
          </main>

          <div className="pointer-events-none absolute inset-0 overflow-hidden z-30" aria-hidden="true">
            {socket.reactions.map((r) => (
              <span key={r.reactId} style={{ left: `${r.left}%`, bottom: 90 }} className="absolute text-3xl sgm-float">{r.emoji}</span>
            ))}
          </div>

          {captionsOn && socket.captions.length > 0 && (
            <div className="absolute bottom-20 left-1/2 -translate-x-1/2 z-30 max-w-[80%] px-5 py-2 rounded-xl bg-[#0E1622]/90 border border-white/15 text-[#F1EBDD] text-sm text-center">
              <span className="font-semibold text-[#D9A55B] mr-2">{socket.captions.at(-1).speaker}:</span>
              {socket.captions.at(-1).text}
            </div>
          )}

          {socket.chatToast && panel !== "chat" && (
            <button type="button" role="alert" onClick={() => openPanel("chat")} className={`absolute right-4 top-3 z-30 w-64 text-left rounded-xl border p-3 cursor-pointer ${t.card}`}>
              <span className="block text-xs font-semibold">{socket.chatToast.sender}</span>
              <span className={`block text-xs truncate ${t.muted}`}>{socket.chatToast.data}</span>
            </button>
          )}

          <ControlDock
            canPublish={canPublish}
            micOn={localParticipant?.isMicrophoneEnabled}
            camOn={localParticipant?.isCameraEnabled}
            sharing={localParticipant?.isScreenShareEnabled}
            deafened={deafened}
            handRaised={isHandRaised}
            captionsOn={captionsOn}
            isHost={isHost}
            isRecording={isRecording}
            peopleOpen={panel === "people"}
            chatOpen={panel === "chat"}
            unread={socket.unread}
            onToggleMic={toggleMic}
            onToggleCamera={toggleCamera}
            onToggleShare={toggleShare}
            onToggleDeafen={() => setDeafened((d) => !d)}
            onToggleHand={socket.toggleHand}
            onToggleCaptions={toggleCaptions}
            onToggleRecording={toggleRecording}
            onTogglePeople={() => togglePanel("people")}
            onToggleChat={() => togglePanel("chat")}
            onOpenSettings={() => setSettingsOpen(true)}
            onReaction={socket.sendReaction}
            onLeave={requestLeave}
          />
        </div>

        <ThreadDrawer
          tab={panel}
          onTab={openPanel}
          onClose={() => setPanel(null)}
          peopleCount={participants.length}
          messages={socket.messages}
          username={username}
          onSend={socket.sendMessage}
          onSendFile={socket.sendFile}
          people={
            <ParticipantsPanel
              embedded
              isOpen
              participants={remotePeople}
              localParticipant={localPerson}
              isHost={isHost}
              isLocked={isLocked}
              waitingParticipants={socket.waiting}
              raisedHands={raisedHands}
              onAdmit={socket.admit}
              onDeny={socket.deny}
              onMuteAll={() => moderation("mute-all")}
              onToggleLock={() => {
                setIsLocked(!isLocked);
                moderation(isLocked ? "unlock-room" : "lock-room");
              }}
              waitingRoomOn={socket.waitingRoomOn}
              onToggleWaitingRoom={() => {
                socket.setWaitingRoomOn(!socket.waitingRoomOn);
                moderation("toggle-waiting-room");
              }}
              onMuteParticipant={(id) => moderation("mute-individual", id)}
              onRemoveParticipant={(id) => moderation("remove-participant", id)}
              onTransferHost={(id) => moderation("transfer-host", id)}
              onSetRole={(id, nextRole) => moderate(`participants/${encodeURIComponent(id)}/role`, { role: nextRole })}
              canManageCohosts={role === "host"}
            />
          }
        />
      </div>

      {confirmLeave && (
        <Modal title={role === "host" ? "Leave or end the meeting?" : "Leave the call?"} onClose={null}>
          {role === "host" && (
            <p className={`m-0 mb-4 text-xs leading-relaxed ${t.muted}`}>
              Leaving keeps the meeting running for everyone else. Ending it disconnects all participants.
            </p>
          )}
          <div className="flex flex-wrap justify-end gap-2">
            <button type="button" onClick={() => setConfirmLeave(false)} className={`px-4 py-2 rounded-xl border text-xs cursor-pointer ${t.surface}`}>Stay</button>
            <button type="button" autoFocus onClick={onLeave} className={`px-4 py-2 rounded-xl border text-xs font-semibold cursor-pointer ${role === "host" ? t.surface : "bg-rose-700 border-rose-700 text-white"}`}>
              Leave
            </button>
            {role === "host" && (
              <button type="button" disabled={ending} onClick={endForEveryone} className="px-4 py-2 rounded-xl bg-rose-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-60">
                {ending ? "Ending..." : "End for everyone"}
              </button>
            )}
          </div>
        </Modal>
      )}
    </div>
  );
}
