/**
 * VideoMeet — room route container.
 *
 * Owns the pre-join lobby, the LiveKit token request, the Socket.IO room join and the
 * <LiveKitRoom> lifecycle. The in-call UI lives in components/stage.
 */
import React, { useCallback, useContext, useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { LiveKitRoom } from "@livekit/components-react";
import "@livekit/components-styles";
import { Clock, Hourglass, Lock, TimerOff } from "lucide-react";
import toast from "react-hot-toast";
import { ROOM_OPTIONS, extractRoomCode, resolvePersonalRoomCode } from "@sangam/shared";

import { AuthContext } from "../contexts/AuthContext";
import SERVER_URL from "../environment";
import { freshAccessToken } from "../lib/api";
import { disconnectSocket, getSocket } from "../lib/socket";
import { createRoomCode, getGuestKey, getGuestSession, startGuestClock, useGuestCountdown } from "../lib/guestSession";
import DeviceSettingsModal from "../components/DeviceSettingsModal";
import Lobby from "../components/stage/Lobby";
import LiveStage from "../components/stage/LiveStage";
import RoomGate from "../components/stage/RoomGate";
import { StudioPage } from "../components/studio/ui";

function VideoRoom({ roomCode, displayCode }) {
  const navigate = useNavigate();
  const { userData, accessToken, getHistoryOfUser, addToUserHistory, handleLogout } = useContext(AuthContext);
  // Only calls started from "Free 25-Min Call" are limited; invite links are not.
  const [guest] = useState(() => (accessToken ? null : getGuestSession(roomCode)));

  const socketRef = useRef(null);
  const leavingRef = useRef(false);
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const cameraIdRef = useRef(localStorage.getItem("sangam_camera_id") || "");
  const micIdRef = useRef(localStorage.getItem("sangam_mic_id") || "");

  const [phase, setPhase] = useState("lobby"); // lobby | waiting | call
  const [blocked, setBlocked] = useState(null); // { kind: "expired" | "locked" | "full", message }
  const [session, setSession] = useState(null); // LiveKit token response
  const [deadline, setDeadline] = useState(guest?.deadline || null);
  const [username, setUsername] = useState(guest?.name || "");
  const [cameraEnabled, setCameraEnabled] = useState(!guest?.audioOnly);
  const [micEnabled, setMicEnabled] = useState(true);
  const [videoAvailable, setVideoAvailable] = useState(false);
  const [audioAvailable, setAudioAvailable] = useState(false);
  const [notice, setNotice] = useState("");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [history, setHistory] = useState([]);

  const secondsLeft = useGuestCountdown(deadline);
  const guestExpired = secondsLeft === 0;
  // A gate screen unmounts <LiveKitRoom>; its disconnect must not navigate away from the notice.
  const gatedRef = useRef(false);
  gatedRef.current = guestExpired || Boolean(blocked);

  useEffect(() => {
    if (userData?.name) setUsername((current) => current || userData.name);
  }, [userData]);

  // Recent rooms for the strip (signed-in users only).
  useEffect(() => {
    if (!accessToken || !getHistoryOfUser) return;
    let cancelled = false;
    getHistoryOfUser()
      .then((items) => !cancelled && Array.isArray(items) && setHistory(items))
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [accessToken, getHistoryOfUser]);

  const stopPreview = () => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
  };

  // Local preview stream for the lobby. Audio-only calls never ask for the camera.
  const audioOnly = Boolean(guest?.audioOnly);
  const initPreview = useCallback(async () => {
    setNotice("");
    if (!navigator.mediaDevices?.getUserMedia) return;
    const device = (id) => (id ? { deviceId: { exact: id } } : true);
    const audio = device(micIdRef.current);
    try {
      stopPreview();
      const stream = await navigator.mediaDevices.getUserMedia({ video: audioOnly ? false : device(cameraIdRef.current), audio });
      streamRef.current = stream;
      setVideoAvailable(stream.getVideoTracks().length > 0);
      setAudioAvailable(stream.getAudioTracks().length > 0);
      if (videoRef.current) videoRef.current.srcObject = stream;
    } catch (err) {
      if (["NotReadableError", "TrackStartError", "OverconstrainedError"].includes(err.name)) {
        setNotice("Camera is in use by another application. Continuing with audio only.");
        try {
          streamRef.current = await navigator.mediaDevices.getUserMedia({ video: false, audio });
          setAudioAvailable(true);
          setVideoAvailable(false);
          setCameraEnabled(false);
        } catch (_) {}
      }
    }
  }, [audioOnly]);

  useEffect(() => {
    if (phase !== "lobby" || blocked || guestExpired) return;
    initPreview();
    return stopPreview;
  }, [phase, blocked, guestExpired, initPreview]);

  const closeSocket = useCallback(() => {
    if (!socketRef.current) return;
    socketRef.current.emit("leave-call");
    disconnectSocket();
    socketRef.current = null;
  }, []);

  /** Leaves the room, then moves on. Guards against LiveKit's onDisconnected re-navigating. */
  const leaveTo = useCallback(
    (path) => {
      leavingRef.current = true;
      closeSocket();
      navigate(path);
    },
    [closeSocket, navigate]
  );
  const homePath = accessToken ? "/home" : "/";
  const connectedRef = useRef(false);
  const handleLeave = useCallback(() => {
    if (leavingRef.current || gatedRef.current) return;
    // Dropped before the media connection ever came up: say why instead of silently leaving.
    if (!connectedRef.current) toast.error("Could not connect to the call. Check your connection and try again.");
    leaveTo(homePath);
  }, [leaveTo, homePath]);

  // Leaving by browser back or an expired pass must not keep the socket in the room.
  useEffect(() => closeSocket, [closeSocket]);
  useEffect(() => {
    if (guestExpired) closeSocket();
  }, [guestExpired, closeSocket]);

  const handleJoin = async () => {
    const name = username.trim();
    if (!name) return;
    stopPreview(); // release devices before LiveKit acquires them

    try {
      // Server assigns identity and role. A signed-in user's token is refreshed first: an
      // expired one would silently turn them into a guest (and cost them host rights).
      const authToken = accessToken ? await freshAccessToken() : null;
      const res = await fetch(`${SERVER_URL}/api/v1/livekit/token`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}) },
        body: JSON.stringify({ roomName: roomCode, name, ...(authToken ? {} : { guestKey: getGuestKey() }) }),
      });
      if (res.status === 403) {
        const body = await res.json();
        const kind = { ROOM_EXPIRED: "expired", ROOM_LOCKED: "locked", ROOM_FULL: "full" }[body.code];
        if (kind) return setBlocked({ kind, message: body.message });
      }
      if (!res.ok) throw new Error("Failed to authenticate into meeting room.");
      const data = await res.json();

      // Socket.IO carries chat persistence and room metadata
      const socket = getSocket(authToken);
      socketRef.current = socket;
      if (!socket.connected) socket.connect();
      socket.on("room-error", (err) => {
        if (err?.code === "ROOM_EXPIRED") setBlocked({ kind: "expired", message: err.message });
      });
      socket.on("room-ended", () => {
        if (leavingRef.current) return;
        toast("The host ended the meeting for everyone.", { icon: "👋" });
        leaveTo(homePath);
      });

      const enter = (token) => {
        socket.emit("join-call", roomCode, { username: name, token });
        if (guest) setDeadline(startGuestClock(roomCode));
        // History records rooms actually joined, from any entry point (dashboard, link, strip).
        if (authToken) addToUserHistory?.(displayCode || roomCode).catch(() => {});
        setPhase("call");
      };
      setSession(data); // while waiting this has a ticket and no LiveKit token

      if (data.isWaiting) {
        setPhase("waiting");
        socket.emit("waiting-room-join", { ticket: data.ticket });
        socket.on("waiting-room-response", (resp) => {
          if (resp?.approved && resp.token) {
            setSession({ ...data, token: resp.token });
            enter(resp.token);
          } else {
            toast.error("The host declined your request to join.");
            leaveTo(homePath);
          }
        });
        return;
      }
      enter(data.token);
    } catch (err) {
      console.error("Join meeting error:", err);
      toast.error("Could not join the room. Check your connection and try again.");
      initPreview();
    }
  };

  const handle = userData?.username || userData?.publicCallId;
  const personal = handle ? [{ code: `@${handle}`, label: "Personal room" }] : [];
  const seen = new Set();
  const rooms = [{ code: roomCode }, ...personal, ...history.map((m) => ({ code: m.meetingCode }))]
    .map((r) => (resolvePersonalRoomCode(r.code) === roomCode ? { ...r, code: roomCode } : r))
    .filter((r) => r.code && !seen.has(r.code) && seen.add(r.code))
    .slice(0, 6);

  const switchRoom = (path) => leaveTo(path);
  const createRoom = accessToken
    ? async () => {
        leaveTo(`/${createRoomCode()}`);
      }
    : undefined;

  const homeAction = { label: "Return to Home", onClick: () => leaveTo(homePath) };
  const gate = (props) => <RoomGate onHome={() => leaveTo(homePath)} actions={[homeAction]} {...props} />;

  if (guestExpired) {
    return gate({
      tag: "FREE PASS",
      icon: Clock,
      title: "Your 25-Min Free Call Ended",
      message: "Create a free account to continue with unlimited calls, your own room and meeting history.",
      actions: [
        { label: "Create Free Account", primary: true, onClick: () => leaveTo("/register") },
        homeAction,
      ],
    });
  }
  if (blocked) {
    const views = {
      expired: { tag: "ROOM EXPIRED", icon: TimerOff, title: "Meeting Expired", fallback: "This meeting room has expired due to 15 minutes of inactivity." },
      locked: { tag: "ROOM LOCKED", icon: Lock, title: "Room Locked", fallback: "This meeting room is locked by the host." },
      full: { tag: "MEETING FULL", icon: Lock, title: "Meeting Full", fallback: "This meeting is full." },
    };
    const { fallback, ...view } = views[blocked.kind];
    return gate({ ...view, message: blocked.message || fallback });
  }
  if (phase === "waiting") {
    return gate({
      tag: "WAITING ROOM",
      icon: Hourglass,
      title: "Waiting for Host",
      message: "The host has been notified. You will join automatically once approved.",
      actions: [{ label: "Leave Waiting Room", onClick: () => leaveTo(homePath) }],
    });
  }

  if (phase === "call" && session?.token) {
    const role = session.role || (session.isHost ? "host" : "speaker");
    return (
      <StudioPage className="h-screen overflow-hidden">
        <LiveKitRoom
          token={session.token}
          serverUrl={session.url}
          connect={true}
          // VITE_ADAPTIVE_MEDIA=false restores the SDK defaults (no adaptiveStream/dynacast).
          options={import.meta.env.VITE_ADAPTIVE_MEDIA === "false" ? undefined : ROOM_OPTIONS}
          video={role !== "attendee" && cameraEnabled}
          audio={role !== "attendee" && micEnabled}
          onConnected={() => {
            connectedRef.current = true;
          }}
          onDisconnected={handleLeave}
          style={{ display: "contents" }}
        >
          <LiveStage
            roomCode={roomCode}
            username={username}
            user={userData}
            socketRef={socketRef}
            livekitToken={session.token}
            rooms={rooms}
            role={role}
            isLocked={Boolean(session.isLocked)}
            isRecording={Boolean(session.isRecording)}
            waitingRoomEnabled={Boolean(session.waitingRoomEnabled)}
            guestSeconds={secondsLeft}
            onLeave={handleLeave}
            onEnded={() => leaveTo(homePath)}
            onNavigate={switchRoom}
            onCreateRoom={createRoom}
            onSignOut={userData ? () => { leavingRef.current = true; closeSocket(); handleLogout?.(); } : undefined}
          />
        </LiveKitRoom>
      </StudioPage>
    );
  }

  return (
    <>
      <DeviceSettingsModal
        isOpen={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        activeCameraId={cameraIdRef.current}
        activeMicId={micIdRef.current}
        onSelectCamera={(id) => {
          cameraIdRef.current = id;
          localStorage.setItem("sangam_camera_id", id);
          initPreview();
        }}
        onSelectMic={(id) => {
          micIdRef.current = id;
          localStorage.setItem("sangam_mic_id", id);
          initPreview();
        }}
        activeStream={streamRef.current}
      />
      <Lobby
        roomCode={roomCode}
        username={username}
        onUsername={setUsername}
        videoRef={videoRef}
        videoAvailable={videoAvailable}
        audioAvailable={audioAvailable}
        cameraEnabled={cameraEnabled}
        micEnabled={micEnabled}
        onToggleCamera={() => setCameraEnabled((v) => !v)}
        onToggleMic={() => setMicEnabled((v) => !v)}
        onOpenSettings={() => setSettingsOpen(true)}
        notice={notice}
        guestNotice={guest ? `Free ${guest.audioOnly ? "audio" : "video"} call: 25 minutes, starting when you join.` : ""}
        onJoin={handleJoin}
        onHome={() => leaveTo(homePath)}
      />
    </>
  );
}

export default function VideoMeetComponent() {
  const { url } = useParams();
  const displayCode = extractRoomCode(url);
  const roomCode = resolvePersonalRoomCode(displayCode);
  // Remount per room so switching rooms starts from a clean lobby.
  return <VideoRoom key={roomCode} roomCode={roomCode} displayCode={displayCode} />;
}
