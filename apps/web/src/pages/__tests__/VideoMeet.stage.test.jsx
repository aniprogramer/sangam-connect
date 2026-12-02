// Behaviour of the real VideoMeet component, with LiveKit, Socket.IO and fetch mocked.
// Guards the stage refactor: lobby -> token -> join, controls, shortcuts, chat, leave.
import React from "react";
import { render, screen, fireEvent, waitFor, act } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { AuthContext } from "../../contexts/AuthContext";
import { ThemeProvider } from "../../contexts/ThemeContext";
import VideoMeet from "../VideoMeet";

const h = vi.hoisted(() => ({
  navigate: vi.fn(),
  handlers: {},
  socket: null,
  local: null,
  roomProps: null,
  audioMuted: null,
}));

vi.mock("react-router-dom", async (importOriginal) => ({
  ...(await importOriginal()),
  useNavigate: () => h.navigate,
  useParams: () => ({ url: "test-room" }),
}));

vi.mock("../../lib/socket", () => ({
  getSocket: () => h.socket,
  disconnectSocket: vi.fn(),
}));

vi.mock("@livekit/components-react", () => ({
  LiveKitRoom: ({ children, ...props }) => {
    h.roomProps = props;
    return <div>{children}</div>;
  },
  RoomAudioRenderer: ({ muted }) => {
    h.audioMuted = muted;
    return null;
  },
  VideoTrack: () => <video />,
  useTracks: () => [],
  useParticipants: () => [h.local],
  useLocalParticipant: () => ({ localParticipant: h.local }),
  useRoomContext: () => ({ switchActiveDevice: vi.fn() }),
  useConnectionState: () => "connected",
}));

async function joinCall(tokenResponse = {}, auth = {}) {
  global.fetch = vi.fn(async (url) => ({
    ok: true,
    status: 200,
    json: async () =>
      String(url).endsWith("/livekit/token")
        ? { token: "lk-token", url: "ws://lk", identity: "g-1", role: "speaker", ...tokenResponse }
        : [],
  }));
  render(
    <ThemeProvider>
      <AuthContext.Provider value={{ userData: null, accessToken: null, ...auth }}>
        <VideoMeet />
      </AuthContext.Provider>
    </ThemeProvider>
  );
  fireEvent.change(screen.getByPlaceholderText("Enter your name"), { target: { value: "Asha" } });
  fireEvent.click(screen.getByRole("button", { name: /Join Meeting Now/i }));
  await screen.findByTitle("Leave Call (Esc)");
  await act(async () => {}); // flush effects so keyboard listeners are bound
}

describe("VideoMeet stage", () => {
  beforeEach(() => {
    localStorage.clear();
    h.navigate.mockClear();
    h.handlers = {};
    h.roomProps = null;
    h.socket = {
      id: "sock-1",
      connected: true,
      connect: vi.fn(),
      emit: vi.fn(),
      on: vi.fn((event, fn) => {
        h.handlers[event] = fn;
      }),
      off: vi.fn(),
    };
    h.local = {
      identity: "g-1",
      name: "Asha",
      isLocal: true,
      isCameraEnabled: true,
      isMicrophoneEnabled: true,
      isScreenShareEnabled: false,
      setCameraEnabled: vi.fn(),
      setMicrophoneEnabled: vi.fn(),
      setScreenShareEnabled: vi.fn(),
    };
  });

  it("holds a waiting guest outside the call until the approval brings a token", async () => {
    const joined = joinCall({ token: undefined, isWaiting: true, ticket: "wait-ticket" });
    await screen.findByText("Waiting for Host");
    expect(h.socket.emit).toHaveBeenCalledWith("waiting-room-join", { ticket: "wait-ticket" });
    expect(h.socket.emit).not.toHaveBeenCalledWith("join-call", expect.anything(), expect.anything());
    expect(h.roomProps).toBeNull();

    act(() => h.handlers["waiting-room-response"]({ approved: true, token: "admitted-token" }));
    await joined;
    expect(h.roomProps.token).toBe("admitted-token");
    expect(h.socket.emit).toHaveBeenCalledWith("join-call", "test-room", { username: "Asha", token: "admitted-token" });
  });

  it("signs an admit decision with the host's meeting token", async () => {
    await joinCall({ role: "host" });
    act(() => h.handlers["waiting-room-request"]({ socketId: "w-1", identity: "g-2", name: "Ravi" }));
    fireEvent.click(screen.getByRole("button", { name: "Admit" }));
    expect(h.socket.emit).toHaveBeenCalledWith("waiting-room-decision", {
      token: "lk-token",
      targetSocketId: "w-1",
      approved: true,
    });
  });

  it("requests a token and joins the socket room", async () => {
    await joinCall();
    const [url, options] = global.fetch.mock.calls.find(([u]) => String(u).endsWith("/livekit/token"));
    expect(url).toMatch(/\/api\/v1\/livekit\/token$/);
    expect(JSON.parse(options.body)).toEqual({ roomName: "test-room", name: "Asha", guestKey: expect.stringMatching(/^[a-f0-9]{32}$/) });
    expect(h.socket.emit).toHaveBeenCalledWith(
      "join-call",
      "test-room",
      { username: "Asha", token: "lk-token" }
    );
    expect(global.fetch).toHaveBeenCalledWith(
      expect.stringMatching(/\/rooms\/test-room\/messages$/),
      { headers: { Authorization: "Bearer lk-token" } }
    );
    expect(h.roomProps).toMatchObject({ token: "lk-token", serverUrl: "ws://lk", video: true, audio: true });
  });

  it("toggles media from the dock and from the keyboard", async () => {
    await joinCall();
    fireEvent.click(screen.getByTitle("Mute microphone (M)"));
    fireEvent.click(screen.getByTitle("Turn camera off (V)"));
    fireEvent.click(screen.getByTitle("Share screen (S)"));
    fireEvent.keyDown(window, { key: "m" });
    fireEvent.keyDown(window, { key: "v" });
    fireEvent.keyDown(window, { key: "s" });
    expect(h.local.setMicrophoneEnabled.mock.calls).toEqual([[false], [false]]);
    expect(h.local.setCameraEnabled.mock.calls).toEqual([[false], [false]]);
    expect(h.local.setScreenShareEnabled.mock.calls).toEqual([[true], [true]]);
  });

  it("raises a hand with H", async () => {
    await joinCall();
    fireEvent.keyDown(window, { key: "h" });
    expect(h.socket.emit).toHaveBeenCalledWith("hand-raise", { raised: true, roomId: "test-room" });
  });

  it("sends chat over the socket and ignores shortcuts while typing", async () => {
    await joinCall();
    fireEvent.click(screen.getByTitle("Toggle chat (C)"));
    const input = screen.getByPlaceholderText(/Type a message/i);
    fireEvent.keyDown(input, { key: "m" });
    fireEvent.change(input, { target: { value: "hello" } });
    fireEvent.keyDown(input, { key: "Enter" });
    expect(h.local.setMicrophoneEnabled).not.toHaveBeenCalled();
    expect(h.socket.emit).toHaveBeenCalledWith("chat-message", "hello", "Asha", expect.any(String));
    expect(screen.getByText("hello")).toBeInTheDocument();
  });

  it("hides publish controls for attendees", async () => {
    await joinCall({ role: "attendee" });
    expect(screen.queryByTitle("Mute microphone (M)")).not.toBeInTheDocument();
    expect(h.roomProps).toMatchObject({ video: false, audio: false });
  });

  it.each([
    ["guest", {}, "/"],
    ["signed-in user", { userData: { name: "Asha" }, accessToken: "jwt" }, "/home"],
  ])("leaves the call: %s goes to %s", async (_who, auth, destination) => {
    await joinCall({}, auth);
    fireEvent.click(screen.getByTitle("Leave Call (Esc)"));
    expect(h.socket.emit).toHaveBeenCalledWith("leave-call");
    await waitFor(() => expect(h.navigate).toHaveBeenCalledWith(destination));
  });

  it("asks before leaving on Escape", async () => {
    await joinCall();
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.getByRole("dialog", { name: "Leave the call?" })).toBeInTheDocument();
    expect(h.socket.emit).not.toHaveBeenCalledWith("leave-call");
    fireEvent.click(screen.getByRole("button", { name: "Stay" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("sends reactions and mutes incoming audio when deafened", async () => {
    await joinCall();
    fireEvent.click(screen.getByTitle("Reactions"));
    fireEvent.click(screen.getByRole("button", { name: "React 🔥" }));
    expect(h.socket.emit).toHaveBeenCalledWith("reaction", "🔥");

    expect(h.audioMuted).toBe(false);
    fireEvent.click(screen.getByTitle("Deafen"));
    expect(h.audioMuted).toBe(true);
  });

  it("opens the thread and roster drawer and switches to room notes", async () => {
    await joinCall();
    fireEvent.keyDown(window, { key: "p" });
    expect(screen.getByRole("tab", { name: /People \(1\)/ })).toHaveAttribute("aria-selected", "true");
    fireEvent.click(screen.getByRole("tab", { name: "Thread" }));
    expect(screen.getByPlaceholderText(/Type a message/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Room Notes" }));
    fireEvent.change(screen.getByLabelText("Room notes"), { target: { value: "agenda" } });
    expect(localStorage.getItem("sangam_notes_test-room")).toBe("agenda");
  });

  it("lets a host end the meeting for everyone", async () => {
    await joinCall({ role: "host" });
    fireEvent.click(screen.getByTitle("Leave Call (Esc)"));
    expect(screen.getByText("Leave or end the meeting?")).toBeInTheDocument();
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "End for everyone" }));
    });
    expect(global.fetch).toHaveBeenCalledWith(
      expect.stringMatching(/\/rooms\/test-room\/end$/),
      expect.objectContaining({ method: "POST", headers: expect.objectContaining({ Authorization: "Bearer lk-token" }) })
    );
    expect(h.navigate).toHaveBeenCalledWith("/");
  });

  it("leaves straight away for non-hosts", async () => {
    await joinCall();
    fireEvent.click(screen.getByTitle("Leave Call (Esc)"));
    expect(screen.queryByText("Leave or end the meeting?")).not.toBeInTheDocument();
    expect(h.navigate).toHaveBeenCalledWith("/");
    expect(h.socket.emit).toHaveBeenCalledWith("leave-call");
  });

  it("leaves when the host ends the meeting", async () => {
    await joinCall();
    act(() => h.handlers["room-ended"]({ endedBy: "u-host-abc123" }));
    expect(h.navigate).toHaveBeenCalledWith("/");
  });

  it("does not mute the host who pressed Mute All, but mutes everyone else", async () => {
    await joinCall();
    act(() => h.handlers["room-moderation"]({ action: "mute-all", callerIdentity: "g-1" }));
    expect(h.local.setMicrophoneEnabled).not.toHaveBeenCalled();
    act(() => h.handlers["room-moderation"]({ action: "mute-all", callerIdentity: "g-host" }));
    expect(h.local.setMicrophoneEnabled).toHaveBeenCalledWith(false);
  });

  it("turns the outgoing host into a co-host on transfer", async () => {
    await joinCall({ role: "host" });
    expect(screen.getByTitle("Start recording")).toBeInTheDocument();
    act(() => h.handlers["room-moderation"]({ action: "transfer-host", targetIdentity: "g-2", callerIdentity: "g-1" }));
    // Co-hosts keep host tools but no longer get the end-meeting choice.
    fireEvent.click(screen.getByTitle("Leave Call (Esc)"));
    expect(screen.queryByText("Leave or end the meeting?")).not.toBeInTheDocument();
  });

  it("lets a host turn the waiting room on", async () => {
    await joinCall({ role: "host" });
    fireEvent.click(screen.getByTitle("Participants list (P)"));
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Waiting Room Off" }));
    });
    expect(screen.getByRole("button", { name: "Waiting Room On" })).toBeInTheDocument();
    const call = global.fetch.mock.calls.find(([url]) => String(url).endsWith("/rooms/test-room/moderation"));
    expect(JSON.parse(call[1].body)).toEqual({ action: "toggle-waiting-room" });
  });

  it("records the room in a signed-in user's history on join", async () => {
    const addToUserHistory = vi.fn().mockResolvedValue({});
    localStorage.setItem("accessToken", "jwt");
    await joinCall({}, { accessToken: "jwt", userData: { name: "Asha", username: "asha" }, addToUserHistory });
    expect(addToUserHistory).toHaveBeenCalledWith("test-room");
    const [, options] = global.fetch.mock.calls.find(([u]) => String(u).endsWith("/livekit/token"));
    expect(options.headers.Authorization).toBe("Bearer jwt");
    expect(JSON.parse(options.body).guestKey).toBeUndefined();
  });
});
