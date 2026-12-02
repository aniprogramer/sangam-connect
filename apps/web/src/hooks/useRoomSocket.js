// Socket.IO side of a live room: chat history and delivery, reactions, waiting room,
// hand raise, captions, moderation, recording and breakout notices.
import { useCallback, useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import { parseEmojiShortcodes, safeCloseAudioContext } from "@sangam/shared";
import SERVER_URL from "../environment";

const playChatChime = () => {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(1174.66, ctx.currentTime + 0.08);
    gain.gain.setValueAtTime(0.15, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.18);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.18);
    setTimeout(() => safeCloseAudioContext(ctx), 250);
  } catch (_) {}
};

const newId = (socket) => `${Date.now()}-${socket?.id || "local"}-${Math.random().toString(36).slice(2, 7)}`;

// Attachments travel over the socket as data URLs (server limit 4 MB, base64 adds a third).
export const MAX_ATTACHMENT_BYTES = 2.5 * 1024 * 1024;

export function useRoomSocket({ socketRef, livekitToken, roomCode, username, localParticipant, onLeave, chatOpen, initialRole, initialLocked, initialRecording, initialWaitingRoom = false }) {
  const [role, setRole] = useState(initialRole);
  const [waitingRoomOn, setWaitingRoomOn] = useState(initialWaitingRoom);
  const [isLocked, setIsLocked] = useState(initialLocked);
  const [isRecording, setIsRecording] = useState(initialRecording);
  const [messages, setMessages] = useState([]);
  const [unread, setUnread] = useState(0);
  const [chatToast, setChatToast] = useState(null);
  const [reactions, setReactions] = useState([]);
  const [waiting, setWaiting] = useState([]);
  const [raisedHands, setRaisedHands] = useState(new Set());
  const [isHandRaised, setIsHandRaised] = useState(false);
  const [captions, setCaptions] = useState([]);
  const [breakout, setBreakout] = useState(null);
  const toastTimer = useRef(null);

  // Persisted chat history
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(`${SERVER_URL}/api/v1/rooms/${roomCode}/messages`, {
          headers: { Authorization: `Bearer ${livekitToken}` },
        });
        if (!res.ok) return;
        const history = await res.json();
        if (cancelled || !Array.isArray(history)) return;
        setMessages((prev) => {
          const seen = new Set(prev.map((m) => m.id));
          const older = history
            .filter((h) => !seen.has(h._id))
            .map((h) => ({
              id: h._id,
              data: h.text,
              sender: h.senderName,
              socketId: h.senderId,
              fileUrl: h.fileUrl || null,
              fileName: h.fileName || null,
              fileType: h.fileType || null,
            }));
          return [...older, ...prev];
        });
      } catch (_) {}
    })();
    return () => {
      cancelled = true;
    };
  }, [roomCode, livekitToken]);

  useEffect(() => {
    const socket = socketRef.current;
    if (!socket) return;
    const isMe = (target) => target === localParticipant?.identity || target === socket.id;

    const handlers = {
      "chat-message": (data, sender, senderSocketId, msgId) => {
        const id = msgId || newId();
        const isObject = typeof data === "object" && data !== null;
        setMessages((prev) =>
          prev.some((m) => m.id === id)
            ? prev
            : [
                ...prev,
                {
                  id,
                  data: isObject ? data.data : data,
                  sender,
                  socketId: senderSocketId,
                  fileUrl: isObject ? data.fileUrl : null,
                  fileName: isObject ? data.fileName : null,
                  fileType: isObject ? data.fileType : null,
                },
              ]
        );
        if (sender !== username && senderSocketId !== socket.id && !chatOpen) {
          setUnread((n) => n + 1);
          playChatChime();
          setChatToast({ id, data: isObject ? data.data : data, sender });
          clearTimeout(toastTimer.current);
          toastTimer.current = setTimeout(() => setChatToast(null), 4000);
        }
      },
      reaction: (payload) => {
        const reactId = newId();
        setReactions((prev) => [...prev, { ...payload, reactId, left: 28 + Math.random() * 44 }]);
        setTimeout(() => setReactions((prev) => prev.filter((r) => r.reactId !== reactId)), 1800);
      },
      "waiting-room-request": (req) =>
        setWaiting((prev) =>
          prev.some((p) => p.socketId === req.socketId || p.identity === req.identity) ? prev : [...prev, req]
        ),
      "hand-raise": ({ raised, socketId, identity }) =>
        setRaisedHands((prev) => {
          const next = new Set(prev);
          [socketId, identity].filter(Boolean).forEach((key) => (raised ? next.add(key) : next.delete(key)));
          return next;
        }),
      "transcription-chunk": (chunk) =>
        setCaptions((prev) => [...prev.slice(-2), { text: chunk.text, speaker: chunk.speaker }]),
      "room-moderation": (data) => {
        const { action, targetIdentity, callerIdentity } = data;
        if ((action === "mute-all" && !isMe(callerIdentity)) || (action === "mute-individual" && isMe(targetIdentity))) {
          if (localParticipant?.isMicrophoneEnabled) toast("The host muted your microphone.", { icon: "🔇" });
          localParticipant?.setMicrophoneEnabled(false);
        } else if (action === "remove-participant" && isMe(targetIdentity)) {
          toast.error("You were removed from the meeting by the host.");
          onLeave();
        } else if (action === "lock-room") setIsLocked(true);
        else if (action === "unlock-room") setIsLocked(false);
        else if (action === "toggle-waiting-room") setWaitingRoomOn(Boolean(data.waitingRoomEnabled));
        else if (action === "transfer-host") {
          if (isMe(targetIdentity)) {
            setRole("host");
            toast.success("You are now the host.");
          } else if (isMe(callerIdentity)) {
            setRole("cohost");
          }
        } else if (action === "role-changed" && targetIdentity === localParticipant?.identity) {
          setRole(data.role);
          if (data.role !== "attendee") setIsHandRaised(false);
          toast(`Your role is now ${data.role === "cohost" ? "co-host" : data.role}.`);
        }
      },
      "recording-status": (data) => setIsRecording(Boolean(data.isRecording)),
      "breakout-broadcast": (data) => {
        if (data.action === "closed") return setBreakout(null);
        const mine = data.breakoutRooms?.find(
          (r) => r.participants?.includes(localParticipant?.identity) || r.participants?.includes(username)
        );
        if (data.action === "created" && mine) setBreakout({ roomName: mine.name, roomId: mine.id });
      },
    };

    Object.entries(handlers).forEach(([event, fn]) => socket.on(event, fn));
    return () => Object.entries(handlers).forEach(([event, fn]) => socket.off(event, fn));
  }, [socketRef, username, chatOpen, localParticipant, onLeave]);

  const emitChat = (payload, id) => {
    if (socketRef.current?.connected) socketRef.current.emit("chat-message", payload, username, id);
  };

  const sendMessage = (text) => {
    const parsed = parseEmojiShortcodes(text.trim());
    if (!parsed) return;
    const id = newId(socketRef.current);
    setMessages((prev) => [...prev, { id, data: parsed, sender: username, socketId: socketRef.current?.id }]);
    emitChat(parsed, id);
  };

  const sendFile = (file) => {
    if (file.size > MAX_ATTACHMENT_BYTES) {
      toast.error("Files can be up to 2.5 MB.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const id = newId(socketRef.current);
      const payload = {
        id,
        data: file.type.startsWith("image/") ? `[Image: ${file.name}]` : `[File: ${file.name}]`,
        sender: username,
        socketId: socketRef.current?.id,
        fileUrl: reader.result,
        fileName: file.name,
        fileType: file.type,
      };
      setMessages((prev) => [...prev, payload]);
      emitChat(payload, id);
    };
    reader.readAsDataURL(file);
  };

  const sendReaction = (emoji) => socketRef.current?.emit("reaction", emoji);

  const toggleHand = useCallback(() => {
    setIsHandRaised((prev) => {
      const next = !prev;
      socketRef.current?.emit("hand-raise", { raised: next, roomId: roomCode });
      return next;
    });
  }, [roomCode, socketRef]);

  const decide = useCallback(
    (person, approved) => {
      socketRef.current?.emit("waiting-room-decision", {
        token: livekitToken, // proves to the server that this is a host or co-host
        targetSocketId: person.socketId,
        approved,
      });
      setWaiting((prev) => prev.filter((p) => p.socketId !== person.socketId));
    },
    [livekitToken, socketRef]
  );

  const markRead = useCallback(() => {
    setUnread(0);
    setChatToast(null);
  }, []);

  return {
    role, isLocked, setIsLocked, isRecording, setIsRecording, waitingRoomOn, setWaitingRoomOn,
    messages, unread, chatToast, markRead,
    reactions, waiting, raisedHands, isHandRaised, captions, breakout,
    dismissBreakout: () => setBreakout(null),
    sendMessage, sendFile, sendReaction, toggleHand,
    admit: (person) => decide(person, true),
    deny: (person) => decide(person, false),
  };
}
