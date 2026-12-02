// 25-minute guest pass: session storage, countdown and expiry inside the real room route.
import React from "react";
import { render, screen, fireEvent, act } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { AuthContext } from "../../contexts/AuthContext";
import { ThemeProvider } from "../../contexts/ThemeContext";
import VideoMeet from "../VideoMeet";
import { createGuestSession, formatCountdown, getGuestSession, startGuestClock, GUEST_LIMIT_MS } from "../../lib/guestSession";

const h = vi.hoisted(() => ({ navigate: vi.fn(), code: "", socket: null, onDisconnected: null }));

vi.mock("react-router-dom", async (importOriginal) => ({
  ...(await importOriginal()),
  useNavigate: () => h.navigate,
  useParams: () => ({ url: h.code }),
}));
vi.mock("../../lib/socket", () => ({ getSocket: () => h.socket, disconnectSocket: vi.fn() }));
vi.mock("@livekit/components-react", () => {
  const local = { identity: "g-1", name: "Gia", isLocal: true, setCameraEnabled: vi.fn(), setMicrophoneEnabled: vi.fn() };
  return {
    LiveKitRoom: ({ children, onDisconnected, video }) => {
      h.onDisconnected = onDisconnected;
      return <div data-testid="lk" data-video={String(video)}>{children}</div>;
    },
    RoomAudioRenderer: () => null,
    VideoTrack: () => <video />,
    useTracks: () => [],
    useParticipants: () => [local],
    useLocalParticipant: () => ({ localParticipant: local }),
    useRoomContext: () => ({}),
    useConnectionState: () => "connected",
  };
});

const renderRoom = (auth = {}) =>
  render(
    <ThemeProvider>
      <AuthContext.Provider value={{ userData: null, accessToken: null, ...auth }}>
        <VideoMeet />
      </AuthContext.Provider>
    </ThemeProvider>
  );

const join = async () => {
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: /Join Meeting Now/ }));
  });
};

describe("guest session", () => {
  beforeEach(() => localStorage.clear());

  it("starts the clock on first join and keeps that deadline", () => {
    const code = createGuestSession({ name: " Gia ", audioOnly: true });
    expect(getGuestSession(code)).toEqual({ name: "Gia", audioOnly: true, deadline: null });
    expect(startGuestClock(code, 1000)).toBe(1000 + GUEST_LIMIT_MS);
    expect(startGuestClock(code, 999999)).toBe(1000 + GUEST_LIMIT_MS);
    expect(startGuestClock("someone-elses-room")).toBeNull();
  });

  it("formats the countdown", () => {
    expect(formatCountdown(1500)).toBe("25:00");
    expect(formatCountdown(61)).toBe("01:01");
    expect(formatCountdown(-5)).toBe("00:00");
  });
});

describe("guest call in the room route", () => {
  beforeEach(() => {
    localStorage.clear();
    h.navigate.mockClear();
    h.socket = { connected: true, connect: vi.fn(), emit: vi.fn(), on: vi.fn(), off: vi.fn() };
    vi.useFakeTimers();
    global.fetch = vi.fn(async (url) => ({
      ok: true,
      status: 200,
      json: async () => (String(url).endsWith("/livekit/token") ? { token: "t", url: "ws://lk", identity: "g-1", role: "host" } : []),
    }));
  });
  afterEach(() => vi.useRealTimers());

  it("counts down from 25:00 after joining and ends the call at zero", async () => {
    h.code = createGuestSession({ name: "Gia" });
    renderRoom();
    expect(screen.getByDisplayValue("Gia")).toBeInTheDocument();
    await join();
    expect(screen.getByRole("timer")).toHaveTextContent("25:00");

    act(() => vi.advanceTimersByTime(60_000));
    expect(screen.getByRole("timer")).toHaveTextContent("24:00");

    act(() => vi.advanceTimersByTime(GUEST_LIMIT_MS));
    expect(screen.getByRole("heading", { name: "Your 25-Min Free Call Ended" })).toBeInTheDocument();
    expect(screen.queryByTestId("lk")).not.toBeInTheDocument();
    expect(h.socket.emit).toHaveBeenCalledWith("leave-call");

    act(() => h.onDisconnected());
    expect(h.navigate).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Create Free Account" }));
    expect(h.navigate).toHaveBeenCalledWith("/register");
  });

  it("stays expired after a reload", () => {
    h.code = createGuestSession();
    startGuestClock(h.code, Date.now() - GUEST_LIMIT_MS - 1000);
    renderRoom();
    expect(screen.getByRole("heading", { name: "Your 25-Min Free Call Ended" })).toBeInTheDocument();
  });

  it("joins an audio-only pass without video", async () => {
    h.code = createGuestSession({ name: "Gia", audioOnly: true });
    renderRoom();
    await join();
    expect(screen.getByTestId("lk")).toHaveAttribute("data-video", "false");
  });

  it.each([
    ["an invite link", () => "invite-room", {}],
    ["a signed-in user", () => createGuestSession({ name: "Gia" }), { accessToken: "jwt", userData: { name: "Gia" } }],
  ])("does not limit %s", async (_label, code, auth) => {
    h.code = code();
    renderRoom(auth);
    fireEvent.change(screen.getByLabelText("Your Display Name"), { target: { value: "Gia" } });
    await join();
    expect(screen.queryByRole("timer")).not.toBeInTheDocument();
  });
});
