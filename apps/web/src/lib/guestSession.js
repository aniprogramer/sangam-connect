// Client-side 25-minute pass for calls a guest starts from the landing or auth page.
// ponytail: browser-only and bypassable (clear storage, or start another room). A real limit needs the
// API to issue a deadline with the LiveKit token and remove the participant when it passes.
import { useEffect, useState } from "react";

export const GUEST_LIMIT_MS = 25 * 60 * 1000;
const KEY = "sangam_guest_calls";

const readAll = () => {
  try {
    return JSON.parse(localStorage.getItem(KEY)) || {};
  } catch (_) {
    return {};
  }
};
const write = (code, session) => localStorage.setItem(KEY, JSON.stringify({ ...readAll(), [code]: session }));

/** Random per-browser secret sent with guest token requests, so a guest keeps their role on rejoin. */
export const getGuestKey = () => {
  let key = localStorage.getItem("sangam_guest_key");
  if (!/^[a-f0-9]{32}$/.test(key || "")) {
    const bytes = new Uint8Array(16);
    crypto.getRandomValues(bytes);
    key = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
    localStorage.setItem("sangam_guest_key", key);
  }
  return key;
};

export const createRoomCode = () => `sangam-${Math.random().toString(36).slice(2, 8)}`;

/** Registers a new guest call and returns its room code. The clock starts on join, not here. */
export const createGuestSession = ({ name = "", audioOnly = false } = {}) => {
  const code = createRoomCode();
  write(code, { name: name.trim(), audioOnly, deadline: null });
  return code;
};

export const getGuestSession = (code) => readAll()[code] || null;

/** Starts the clock once; later joins of the same room keep the first deadline. */
export const startGuestClock = (code, now = Date.now()) => {
  const session = getGuestSession(code);
  if (!session) return null;
  const deadline = session.deadline || now + GUEST_LIMIT_MS;
  write(code, { ...session, deadline });
  return deadline;
};

export const formatCountdown = (seconds) => {
  const safe = Math.max(0, seconds);
  return `${String(Math.floor(safe / 60)).padStart(2, "0")}:${String(safe % 60).padStart(2, "0")}`;
};

const remaining = (deadline) => (deadline ? Math.max(0, Math.ceil((deadline - Date.now()) / 1000)) : null);

/** Seconds left until `deadline` (epoch ms), or null when there is no limit. */
export function useGuestCountdown(deadline) {
  const [, setTick] = useState(0);
  useEffect(() => {
    if (!deadline) return;
    const timer = setInterval(() => setTick((t) => t + 1), 1000);
    return () => clearInterval(timer);
  }, [deadline]);
  return remaining(deadline);
}
