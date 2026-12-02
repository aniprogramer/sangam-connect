import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import express from "express";
import jwt from "jsonwebtoken";
import livekitRoutes from "../routes/livekit.routes.js";
import roomRoutes from "../routes/room.routes.js";
import { connectToSocket, resetRoomState } from "../controllers/socketManager.js";
import { setRoomService, verifyLiveKitToken } from "../services/livekit.service.js";
import { Room } from "../models/room.model.js";
import { Message } from "../models/message.model.js";
import { setMemoryRoom } from "../services/roomState.service.js";

process.env.JWT_SECRET = "waiting-test-jwt-secret-at-least-32-characters";
setRoomService({ listParticipants: async () => [] });
// No database: every lookup falls through to the in-memory room.
Room.findOne = async () => null;
Message.find = () => ({ sort: () => ({ limit: async () => [] }) });

const ROOM = "wr-room";
test("Waiting room - no LiveKit token until a host or co-host approves", async () => {
  setMemoryRoom(ROOM, {
    roomId: ROOM,
    creatorId: "boss",
    status: "active",
    roles: { helper: "cohost" },
    waitingRoomEnabled: true,
  });
  const app = express();
  app.use(express.json());
  app.use("/api/v1/livekit", livekitRoutes);
  app.use("/api/v1/rooms", roomRoutes);
  const server = createServer(app);
  const io = connectToSocket(server);
  await new Promise((resolve) => server.listen(0, resolve));
  const base = `http://127.0.0.1:${server.address().port}`;

  // Mock sockets on the real connection handler; io.to / io.in deliver to their inboxes.
  const sockets = new Map();
  io.to = (id) => ({ emit: (event, data) => sockets.get(id)?.inbox.push({ event, data }) });
  io.in = (id) => ({ fetchSockets: async () => (sockets.has(id) ? [sockets.get(id)] : []) });
  const open = (id) => {
    const handlers = {};
    const socket = {
      id,
      data: {},
      inbox: [],
      join() {},
      emit: (event, data) => socket.inbox.push({ event, data }),
      on: (event, fn) => (handlers[event] = fn),
      send: (event, ...args) => handlers[event](...args),
      got: (event) => socket.inbox.filter((m) => m.event === event).map((m) => m.data),
    };
    sockets.set(id, socket);
    io.listeners("connection")[0](socket);
    return socket;
  };

  const join = async (userId, roomName = ROOM) => {
    const headers = { "Content-Type": "application/json" };
    if (userId) headers.Authorization = `Bearer ${jwt.sign({ sub: userId }, process.env.JWT_SECRET)}`;
    const res = await fetch(`${base}/api/v1/livekit/token`, {
      method: "POST",
      headers,
      body: JSON.stringify({ roomName, name: userId || "Guest" }),
    });
    return res.json();
  };

  try {
    const host = await join("boss");
    const cohost = await join("helper");
    const guest = await join();

    assert.equal(guest.isWaiting, true);
    assert.equal(guest.token, undefined, "waiting user must not get a LiveKit token");
    assert.equal(verifyLiveKitToken(guest.ticket), null, "ticket must not verify as a LiveKit token");

    const hostSocket = open("host-socket");
    await hostSocket.send("join-call", ROOM, { username: "boss", token: host.token });

    const waiter = open("waiter");
    await waiter.send("waiting-room-join", { ticket: guest.ticket });
    assert.equal(hostSocket.got("waiting-room-request")[0].identity, guest.identity);

    // Self-approval, no token, forged token and another room's host are all ignored.
    const otherHost = await join(undefined, "wr-elsewhere");
    assert.equal(otherHost.role, "host");
    const attacker = open("attacker");
    for (const token of [undefined, "a.b.c", guest.ticket, otherHost.token]) {
      for (const sender of [attacker, waiter]) {
        await sender.send("waiting-room-decision", { token, targetSocketId: waiter.id, approved: true });
      }
    }
    assert.deepEqual(waiter.got("waiting-room-response"), [], "non-host must not approve");

    // Until admitted: no room join (so no events), no forged captions or hands, no history.
    const history = async (token) =>
      (await fetch(`${base}/api/v1/rooms/${ROOM}/messages`, { headers: token ? { Authorization: `Bearer ${token}` } : {} })).status;
    for (const token of [undefined, "a.b.c", guest.ticket, otherHost.token]) {
      await attacker.send("join-call", ROOM, { username: "x", token });
    }
    await attacker.send("join-call", ROOM);
    assert.deepEqual(attacker.got("room-participants"), []);
    assert.equal(attacker.got("room-error")[0].code, "NOT_AUTHORIZED");
    await attacker.send("hand-raise", { raised: true, roomId: ROOM });
    await attacker.send("transcription-chunk", { text: "spam", roomId: ROOM });
    await attacker.send("chat-message", "spam", "x");
    for (const event of ["hand-raise", "transcription-chunk", "chat-message"]) {
      assert.deepEqual(hostSocket.got(event), [], event);
    }
    assert.equal(await history(), 401);
    assert.equal(await history(guest.ticket), 401);
    assert.equal(await history(otherHost.token), 403);

    await hostSocket.send("waiting-room-decision", { token: host.token, targetSocketId: waiter.id, approved: true });
    const [approved] = waiter.got("waiting-room-response");
    assert.equal(approved.approved, true);
    const payload = verifyLiveKitToken(approved.token);
    assert.equal(payload.sub, guest.identity);
    assert.equal(payload.video.room, ROOM);
    assert.equal(payload.video.roomJoin, true);
    assert.equal(payload.video.roomAdmin, undefined);

    // The admitted guest can now join and read history, under the identity in the token.
    await waiter.send("join-call", ROOM, { username: "Guest", token: approved.token, identity: "spoofed" });
    assert.equal(waiter.got("room-participants")[0][waiter.id].identity, guest.identity);
    assert.equal(await history(approved.token), 200);

    // A forged ticket never reaches the hosts. A co-host can deny; a denial carries no token.
    const second = await join();
    const waiter2 = open("waiter-2");
    await waiter2.send("waiting-room-join", { ticket: "a.b.c" });
    assert.equal(hostSocket.got("waiting-room-request").length, 1);
    await waiter2.send("waiting-room-join", { ticket: second.ticket });
    await hostSocket.send("waiting-room-decision", { token: cohost.token, targetSocketId: waiter2.id, approved: false });
    assert.deepEqual(waiter2.got("waiting-room-response"), [{ approved: false }]);
  } finally {
    resetRoomState();
    await new Promise((resolve) => server.close(resolve));
  }
});
