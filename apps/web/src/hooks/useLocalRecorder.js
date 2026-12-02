// Records the call in the host's browser: the shared tab's picture and audio, mixed with the
// local microphone, saved as a .webm download when recording stops (or the call is left).
// Server-side recording would need LiveKit Egress plus storage; this needs neither.
import { useCallback, useEffect, useRef, useState } from "react";
import { Track } from "livekit-client";
import toast from "react-hot-toast";

const MIME_TYPES = ["video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm"];

export const recordingSupported = () =>
  typeof window !== "undefined" &&
  typeof window.MediaRecorder !== "undefined" &&
  Boolean(navigator.mediaDevices?.getDisplayMedia);

const download = (blob, roomCode) => {
  const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, "-");
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `sangam-${roomCode}-${stamp}.webm`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
};

export function useLocalRecorder({ room, roomCode, onStop }) {
  const [recording, setRecording] = useState(false);
  const session = useRef(null);
  const onStopRef = useRef(onStop);
  onStopRef.current = onStop;

  const stop = useCallback(() => {
    const current = session.current;
    if (current && current.recorder.state !== "inactive") current.recorder.stop();
  }, []);

  const start = useCallback(async () => {
    if (!recordingSupported()) {
      toast.error("Recording needs a desktop browser such as Chrome, Edge or Firefox.");
      return false;
    }

    let display;
    try {
      display = await navigator.mediaDevices.getDisplayMedia({
        video: { frameRate: 30 },
        audio: true,
        preferCurrentTab: true,
        selfBrowserSurface: "include",
        systemAudio: "include",
      });
    } catch (_) {
      return false; // picker cancelled or blocked
    }

    // Mix whatever audio the shared surface carries (other people) with this person's mic.
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    const ctx = new AudioCtx();
    const mix = ctx.createMediaStreamDestination();
    if (display.getAudioTracks().length) {
      ctx.createMediaStreamSource(new MediaStream(display.getAudioTracks())).connect(mix);
    }
    const mic = room?.localParticipant?.getTrackPublication?.(Track.Source.Microphone)?.track?.mediaStreamTrack;
    if (mic) ctx.createMediaStreamSource(new MediaStream([mic])).connect(mix);

    const stream = new MediaStream([...display.getVideoTracks(), ...mix.stream.getAudioTracks()]);
    const mimeType = MIME_TYPES.find((type) => MediaRecorder.isTypeSupported(type));
    const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
    const chunks = [];

    recorder.ondataavailable = (event) => event.data.size && chunks.push(event.data);
    recorder.onstop = () => {
      display.getTracks().forEach((track) => track.stop());
      ctx.close().catch(() => {});
      session.current = null;
      setRecording(false);
      if (chunks.length) {
        download(new Blob(chunks, { type: mimeType || "video/webm" }), roomCode);
        toast.success("Recording saved to your downloads.");
      }
      onStopRef.current?.();
    };
    // "Stop sharing" in the browser bar ends the recording too.
    display.getVideoTracks()[0]?.addEventListener("ended", () => stop());

    recorder.start(1000);
    session.current = { recorder };
    setRecording(true);
    return true;
  }, [room, roomCode, stop]);

  // Leaving the call while recording still saves the file.
  useEffect(() => stop, [stop]);

  return { recording, start, stop };
}
