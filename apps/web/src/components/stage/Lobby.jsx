// Pre-join device check.
import React from "react";
import { Lock, Mic, MicOff, Settings, Video, VideoOff } from "lucide-react";
import { getUserInitials } from "@sangam/shared";
import NetworkStatusBadge from "../NetworkStatusBadge";
import { Brand, StudioPage } from "../studio/ui";
import { useStudioTheme } from "../studio/theme";
import { CornerReticles } from "../studio/artifacts";

export default function Lobby({
  roomCode, username, onUsername, videoRef, videoAvailable, audioAvailable, cameraEnabled, micEnabled,
  onToggleCamera, onToggleMic, onOpenSettings, notice, guestNotice, onJoin, onHome,
}) {
  const t = useStudioTheme();
  const showVideo = videoAvailable && cameraEnabled;
  const control = (off) => `p-2.5 rounded-xl border cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${off ? "bg-rose-700 text-white border-rose-500" : "bg-[#0E1622]/80 text-[#F1EBDD] border-white/20"}`;

  return (
    <StudioPage className="min-h-screen">
      <header className="relative z-20 px-5 sm:px-8 h-16 flex items-center justify-between gap-3">
        <Brand onClick={onHome} tag="PRE-JOIN" />
        <div className="flex items-center gap-2">
          <NetworkStatusBadge />
          <span className={`hidden sm:inline px-2.5 py-1 rounded-lg border text-[11px] font-mono ${t.card}`}>Room: <strong>{roomCode}</strong></span>
        </div>
      </header>

      <main className="relative z-10 flex-1 w-full box-border max-w-5xl mx-auto px-5 py-6 grid gap-5 lg:grid-cols-5 content-center">
        <div className={`lg:col-span-3 relative aspect-video rounded-3xl border overflow-hidden flex items-center justify-center ${t.card}`}>
          <video
            ref={videoRef}
            autoPlay
            muted
            playsInline
            aria-label="Local camera preview"
            className="absolute inset-0 w-full h-full object-cover -scale-x-100"
            style={{ display: showVideo ? "block" : "none" }}
          />
          {!showVideo && (
            <div className="flex flex-col items-center gap-2">
              <div className="w-20 h-20 rounded-full bg-[#8A6020] text-[#F1EBDD] text-xl font-semibold flex items-center justify-center">{getUserInitials(username)}</div>
              <span className={`text-xs ${t.muted}`}>{notice ? "Camera in use" : !videoAvailable ? "Camera unavailable" : "Camera is turned off"}</span>
            </div>
          )}
          <CornerReticles />
          <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex gap-2">
            <button type="button" title="Toggle Camera" aria-pressed={cameraEnabled} disabled={!videoAvailable} onClick={onToggleCamera} className={control(!cameraEnabled)}>
              {cameraEnabled ? <Video className="w-4 h-4" /> : <VideoOff className="w-4 h-4" />}
            </button>
            <button type="button" title="Toggle Microphone" aria-pressed={micEnabled} disabled={!audioAvailable} onClick={onToggleMic} className={control(!micEnabled)}>
              {micEnabled ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
            </button>
            <button type="button" title="Audio & Video Settings" onClick={onOpenSettings} className={control(false)}>
              <Settings className="w-4 h-4" />
            </button>
          </div>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            onJoin();
          }}
          className={`lg:col-span-2 rounded-3xl border p-6 flex flex-col justify-center gap-4 ${t.card}`}
        >
          <div>
            <h1 className="m-0 text-2xl font-semibold tracking-tight">Ready to Join?</h1>
            <p className={`m-0 mt-1 text-sm ${t.muted}`}>Check your name and devices before entering the room.</p>
          </div>
          {notice && <div role="alert" className={`rounded-xl border px-3 py-2 text-xs ${t.accentSoft}`}>{notice}</div>}
          {guestNotice && <div className={`rounded-xl border px-3 py-2 text-xs ${t.accentSoft}`}>{guestNotice}</div>}
          <div>
            <label htmlFor="lobby-name" className={`block text-xs font-medium mb-1.5 ${t.muted}`}>Your Display Name</label>
            <input id="lobby-name" value={username} onChange={(e) => onUsername(e.target.value)} placeholder="Enter your name" required className={`w-full box-border px-3.5 py-2.5 rounded-xl border text-sm outline-none ${t.input}`} />
          </div>
          <button type="submit" disabled={!username.trim()} className={`py-3 rounded-xl text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed ${t.accentBg}`}>
            <Video className="w-4 h-4" />
            Join Meeting Now
          </button>
          <p className={`m-0 flex items-center gap-1.5 text-[11px] ${t.muted}`}>
            <Lock className="w-3 h-3" />
            LiveKit SFU audio and video, encrypted in transit
          </p>
        </form>
      </main>
    </StudioPage>
  );
}
