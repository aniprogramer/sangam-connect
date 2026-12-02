import test from "node:test";
import assert from "node:assert/strict";
import express from "express";
import jwt from "jsonwebtoken";
import bcrypt from "bcrypt";
import livekitRoutes from "../routes/livekit.routes.js";
import roomRoutes from "../routes/room.routes.js";
import userRoutes from "../routes/users.routes.js";
import { roleKeyOf, setRoomService } from "../services/livekit.service.js";
import { getMemoryRoom } from "../services/roomState.service.js";
import { connectToSocket, expireRoomImmediately, getRoomState, reviveRoom } from "../controllers/socketManager.js";
import { createServer } from "node:http";
import { User } from "../models/user.model.js";
import { Meeting } from "../models/meeting.model.js";
import { RefreshToken } from "../models/refreshToken.model.js";

process.env.JWT_SECRET = process.env.JWT_SECRET || "lifecycle-test-jwt-secret-at-least-32-chars";

const sfu = { removed: [], deleted: [], updates: [] };
setRoomService({
  listParticipants: async () => [],
  getParticipant: async (room, identity) => ({ identity, metadata: "{}" }),
  updateParticipant: async (room, identity, metadata) => sfu.updates.push({ room, identity, metadata: JSON.parse(metadata) }),
  removeParticipant: async (room, identity) => sfu.removed.push({ room, identity }),
  deleteRoom: async (room) => sfu.deleted.push(room),
});

const withServer = async (fn) => {
  const app = express();
  app.use(express.json());
  const emitted = [];
  app.set("io", { to: (room) => ({ emit: (event, data) => emitted.push({ room, event, data }) }) });
  app.use("/api/v1/livekit", livekitRoutes);
  app.use("/api/v1/rooms", roomRoutes);
  app.use("/api/v1/users", userRoutes);
  const server = app.listen(0);
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    await fn(base, emitted);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
};

const post = async (url, body, token) => {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify(body || {}),
  });
  return { status: res.status, body: await res.json() };
};
const join = (base, roomName, body = {}) => post(`${base}/api/v1/livekit/token`, { roomName, name: "P", ...body });

const KEY_A = "a".repeat(32);
const KEY_B = "b".repeat(32);

test("Guests with a guest key keep the host role when they rejoin", async () => {
  await withServer(async (base) => {
    const first = await join(base, "lc-guest", { guestKey: KEY_A });
    assert.equal(first.body.role, "host");
    assert.match(first.body.identity, /^g-[a-f0-9]{16}-[0-9a-f]{6}$/);

    const again = await join(base, "lc-guest", { guestKey: KEY_A });
    assert.equal(again.body.role, "host", "same browser rejoining stays host");
    assert.notEqual(again.body.identity, first.body.identity);
    assert.equal(roleKeyOf(again.body.identity), roleKeyOf(first.body.identity));

    const other = await join(base, "lc-guest", { guestKey: KEY_B });
    assert.equal(other.body.role, "speaker");
  });
});

test("Only the host can end the meeting for everyone", async () => {
  await withServer(async (base, emitted) => {
    const host = await join(base, "lc-end", { guestKey: KEY_A });
    const guest = await join(base, "lc-end", { guestKey: KEY_B });

    const denied = await post(`${base}/api/v1/rooms/lc-end/end`, {}, guest.body.token);
    assert.equal(denied.status, 403);

    const ok = await post(`${base}/api/v1/rooms/lc-end/end`, {}, host.body.token);
    assert.equal(ok.status, 200);
    assert.ok(emitted.some((e) => e.room === "lc-end" && e.event === "room-ended"));
    assert.ok(sfu.deleted.includes("lc-end"), "LiveKit room is closed");

    // The room can be started again right away.
    const rejoin = await join(base, "lc-end", { guestKey: KEY_B });
    assert.equal(rejoin.status, 200);
  });
});

test("Transfer host makes the old host a co-host and updates live roles", async () => {
  await withServer(async (base) => {
    const host = await join(base, "lc-transfer", { guestKey: KEY_A });
    const other = await join(base, "lc-transfer", { guestKey: KEY_B });
    sfu.updates.length = 0;

    const res = await post(
      `${base}/api/v1/rooms/lc-transfer/moderation`,
      { action: "transfer-host", targetIdentity: other.body.identity },
      host.body.token
    );
    assert.equal(res.status, 200);
    assert.deepEqual(
      sfu.updates.map((u) => [u.identity, u.metadata.role]),
      [[other.body.identity, "host"], [host.body.identity, "cohost"]]
    );

    assert.equal((await join(base, "lc-transfer", { guestKey: KEY_B })).body.role, "host");
    assert.equal((await join(base, "lc-transfer", { guestKey: KEY_A })).body.role, "cohost");
  });
});

test("Removing a participant also removes them from the SFU", async () => {
  await withServer(async (base) => {
    const host = await join(base, "lc-remove", { guestKey: KEY_A });
    const other = await join(base, "lc-remove", { guestKey: KEY_B });
    const res = await post(
      `${base}/api/v1/rooms/lc-remove/moderation`,
      { action: "remove-participant", targetIdentity: other.body.identity },
      host.body.token
    );
    assert.equal(res.status, 200);
    assert.ok(sfu.removed.some((r) => r.room === "lc-remove" && r.identity === other.body.identity));
  });
});

test("An expired room can be reopened by its creator, not by others", async () => {
  await withServer(async (base) => {
    await join(base, "lc-expired", { guestKey: KEY_A });
    getMemoryRoom("lc-expired").status = "expired";

    const stranger = await join(base, "lc-expired", { guestKey: KEY_B });
    assert.equal(stranger.status, 403);
    assert.equal(stranger.body.code, "ROOM_EXPIRED");

    const creator = await join(base, "lc-expired", { guestKey: KEY_A });
    assert.equal(creator.status, 200);
    assert.equal(creator.body.role, "host");
    assert.equal(getMemoryRoom("lc-expired").status, "active");
  });
});

test("Personal rooms never expire", async () => {
  await withServer(async (base) => {
    await join(base, "@someone", { guestKey: KEY_A });
    const room = getMemoryRoom("user-someone");
    room.status = "empty";
    room.lastParticipantLeftAt = new Date(Date.now() - 24 * 60 * 60 * 1000);

    const later = await join(base, "@someone", { guestKey: KEY_B });
    assert.equal(later.status, 200);
  });
});

test("reviveRoom lets a re-admitted room through the socket's expiry check", async () => {
  const { createLiveKitToken } = await import("../services/livekit.service.js");
  const io = connectToSocket(createServer());
  const sockets = [];
  const connect = (id) => {
    const sock = { id, emitted: [], handlers: {}, emit(event, payload) { this.emitted.push({ event, payload }); }, on(e, h) { this.handlers[e] = h; } };
    io.listeners("connection")[0](sock);
    sockets.push(sock);
    return sock;
  };
  const room = "lc-revive";
  const token = () => createLiveKitToken({ identity: "g-x", roomName: room });

  const a = connect("rv-1");
  await a.handlers["join-call"](room, { username: "A", token: token() });
  a.handlers["leave-call"]();
  expireRoomImmediately(room);

  const b = connect("rv-2");
  await b.handlers["join-call"](room, { username: "B", token: token() });
  assert.equal(b.emitted.find((e) => e.event === "room-error")?.payload.code, "ROOM_EXPIRED");

  reviveRoom(room); // what the token route does when it admits someone
  const c = connect("rv-3");
  await c.handlers["join-call"](room, { username: "C", token: token() });
  assert.equal(c.emitted.filter((e) => e.event === "room-error").length, 0);
  assert.equal(getRoomState(room).status, "active");
  io.close();
});

// ── Profile API ──────────────────────────────────────────────────────────────

const makeUser = async (overrides = {}) => {
  const user = {
    _id: "64b000000000000000000001",
    name: "Aniket",
    email: "a@example.com",
    username: "aniket-de-7x92",
    publicCallId: "aniket-de-7x92",
    isEmailVerified: true,
    password: await bcrypt.hash("old-secret", 4),
    createdAt: new Date("2026-01-01"),
    saved: 0,
    async save() {
      this.saved += 1;
    },
    ...overrides,
  };
  return user;
};

const stub = (target, key, fn) => {
  const original = target[key];
  target[key] = fn;
  return () => {
    target[key] = original;
  };
};

const authed = (user) => `Bearer ${jwt.sign({ sub: user._id }, process.env.JWT_SECRET)}`;

const send = async (base, method, path, user, body) => {
  const res = await fetch(`${base}/api/v1/users${path}`, {
    method,
    headers: { "Content-Type": "application/json", ...(user ? { Authorization: authed(user) } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: res.status, body: await res.json() };
};

test("Profile - /me returns the personal-room username", async () => {
  const user = await makeUser();
  const restore = stub(User, "findById", async () => user);
  try {
    await withServer(async (base) => {
      const res = await send(base, "GET", "/me", user);
      assert.equal(res.status, 200);
      assert.equal(res.body.user.username, "aniket-de-7x92");
      assert.ok(res.body.user.createdAt);
      assert.equal(res.body.user.password, undefined);
    });
  } finally {
    restore();
  }
});

test("Profile - PATCH /me renames, changes handle and carries history over", async () => {
  const user = await makeUser();
  const moved = [];
  const restores = [
    stub(User, "findById", async () => user),
    stub(User, "findOne", async () => null),
    stub(Meeting, "updateMany", async (filter, update) => moved.push({ filter, update })),
  ];
  try {
    await withServer(async (base) => {
      const res = await send(base, "PATCH", "/me", user, { name: "Aniket D", username: "Aniket" });
      assert.equal(res.status, 200);
      assert.equal(res.body.user.name, "Aniket D");
      assert.equal(res.body.user.username, "aniket");
      assert.deepEqual(moved[0].filter, { user_id: "aniket-de-7x92" });
      assert.deepEqual(moved[0].update, { $set: { user_id: "aniket" } });
    });
  } finally {
    restores.forEach((r) => r());
  }
});

test("Profile - PATCH /me rejects taken, reserved and malformed handles", async () => {
  const user = await makeUser();
  let taken = true;
  const restores = [
    stub(User, "findById", async () => user),
    stub(User, "findOne", async () => (taken ? { _id: "someone-else" } : null)),
  ];
  try {
    await withServer(async (base) => {
      assert.equal((await send(base, "PATCH", "/me", user, { username: "priya" })).status, 409);
      taken = false;
      assert.equal((await send(base, "PATCH", "/me", user, { username: "home" })).status, 409);
      assert.equal((await send(base, "PATCH", "/me", user, { username: "-bad" })).status, 400);
      assert.equal((await send(base, "PATCH", "/me", user, { username: "ab" })).status, 400);
      assert.equal((await send(base, "PATCH", "/me", user, {})).status, 400);
      assert.equal((await send(base, "PATCH", "/me", null, { name: "x" })).status, 401);
    });
  } finally {
    restores.forEach((r) => r());
  }
});

test("Profile - change password checks the current one and rotates sessions", async () => {
  const user = await makeUser();
  const revoked = [];
  const restores = [
    stub(User, "findById", async () => user),
    stub(RefreshToken, "updateMany", async (filter) => revoked.push(filter)),
    stub(RefreshToken, "create", async () => ({})),
  ];
  try {
    await withServer(async (base) => {
      const wrong = await send(base, "POST", "/me/password", user, { currentPassword: "nope", newPassword: "new-secret" });
      assert.equal(wrong.status, 400);

      const ok = await send(base, "POST", "/me/password", user, { currentPassword: "old-secret", newPassword: "new-secret" });
      assert.equal(ok.status, 200);
      assert.ok(ok.body.accessToken && ok.body.refreshToken);
      assert.ok(await bcrypt.compare("new-secret", user.password));
      assert.equal(revoked.length, 1);
    });
  } finally {
    restores.forEach((r) => r());
  }
});

test("Profile - delete account needs the password", async () => {
  const user = await makeUser();
  const deleted = [];
  const restores = [
    stub(User, "findById", async () => user),
    stub(User, "deleteOne", async (f) => deleted.push(["user", f])),
    stub(Meeting, "deleteMany", async (f) => deleted.push(["meetings", f])),
    stub(RefreshToken, "deleteMany", async (f) => deleted.push(["tokens", f])),
  ];
  try {
    await withServer(async (base) => {
      assert.equal((await send(base, "DELETE", "/me", user, { password: "nope" })).status, 400);
      assert.equal(deleted.length, 0);
      assert.equal((await send(base, "DELETE", "/me", user, { password: "old-secret" })).status, 200);
      assert.deepEqual(deleted.map((d) => d[0]).sort(), ["meetings", "tokens", "user"]);
    });
  } finally {
    restores.forEach((r) => r());
  }
});
