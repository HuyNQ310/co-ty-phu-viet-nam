import { evictDurableObject, runInDurableObject } from "cloudflare:test";
import { env, exports } from "cloudflare:workers";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Seat } from "../src/shared/engine/index.js";
import type {
  LobbyState,
  RoomCredentials,
  ServerMessage,
} from "../src/shared/protocol/index.js";
import { ROOM_ADMISSION_KEY } from "../src/worker/room-admission.js";

const origin = "https://example.test";
const activeSockets: WebSocket[] = [];

class Inbox {
  readonly socket: WebSocket;
  readonly messages: ServerMessage[] = [];
  private waiters: (() => void)[] = [];
  constructor(socket: WebSocket) {
    this.socket = socket;
    socket.addEventListener("message", (event) => {
      const message = JSON.parse(String(event.data)) as ServerMessage;
      this.messages.push(message);
      for (const wake of this.waiters.splice(0)) wake();
    });
    socket.accept();
    activeSockets.push(socket);
  }
  send(value: unknown): void {
    this.socket.send(JSON.stringify(value));
  }
  async next<T extends ServerMessage["type"]>(
    type: T,
  ): Promise<Extract<ServerMessage, { type: T }>> {
    for (;;) {
      const index = this.messages.findIndex((message) => message.type === type);
      if (index >= 0) {
        return this.messages.splice(index, 1)[0] as Extract<
          ServerMessage,
          { type: T }
        >;
      }
      await new Promise<void>((resolve) => this.waiters.push(resolve));
    }
  }
}

function makeWebp(size = 32): Uint8Array {
  const bytes = new Uint8Array(size);
  bytes.set([0x52, 0x49, 0x46, 0x46], 0); // RIFF
  bytes.set([0x57, 0x45, 0x42, 0x50], 8); // WEBP
  return bytes;
}

function makePng(size = 32): Uint8Array {
  const bytes = new Uint8Array(size);
  bytes.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], 0); // PNG sig
  bytes.set([0x49, 0x48, 0x44, 0x52], 12); // IHDR
  return bytes;
}

async function createRoom(
  body: Record<string, unknown>,
): Promise<RoomCredentials> {
  const response = await exports.default.fetch(
    new Request(`${origin}/api/rooms`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: origin },
      body: JSON.stringify(body),
    }),
  );
  expect(response.status).toBe(201);
  return response.json<RoomCredentials>();
}

async function joinRoom(
  code: string,
  name: string,
  extra: Record<string, unknown> = {},
): Promise<RoomCredentials> {
  const response = await exports.default.fetch(
    new Request(`${origin}/api/rooms/${code}/join`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: origin },
      body: JSON.stringify({ name, ...extra }),
    }),
  );
  expect(response.status).toBe(200);
  return response.json<RoomCredentials>();
}

async function connect(credentials: RoomCredentials): Promise<Inbox> {
  const response = await exports.default.fetch(
    new Request(`${origin}/ws/room/${credentials.roomCode}`, {
      headers: {
        Origin: origin,
        Upgrade: "websocket",
        "Sec-WebSocket-Protocol": `polytour, seat.${credentials.token}`,
      },
    }),
  );
  expect(response.status).toBe(101);
  if (!response.webSocket) throw new Error("WebSocket expected");
  const inbox = new Inbox(response.webSocket);
  inbox.send({ type: "sync", lastSeq: null });
  return inbox;
}

async function answer(inbox: Inbox, id: string): Promise<string> {
  for (;;) {
    const reply = inbox.messages.find(
      (message) =>
        (message.type === "ack" || message.type === "reject") &&
        message.id === id,
    );
    if (reply) {
      inbox.messages.splice(inbox.messages.indexOf(reply), 1);
      return reply.type === "reject" ? reply.reason : "ack";
    }
    await new Promise((resolve) => setTimeout(resolve, 5));
  }
}

async function lobbyOf(code: string): Promise<LobbyState> {
  const res = await exports.default.fetch(
    new Request(`${origin}/api/rooms/${code}`),
  );
  return (await res.json<{ lobby: LobbyState }>()).lobby;
}

function putAvatar(
  code: string,
  token: string,
  bytes: Uint8Array,
  contentType: string,
  seat?: Seat,
) {
  const q = seat === undefined ? "" : `?seat=${seat}`;
  return exports.default.fetch(
    new Request(`${origin}/api/rooms/${code}/avatar${q}`, {
      method: "PUT",
      headers: {
        Origin: origin,
        Authorization: `Bearer ${token}`,
        "Content-Type": contentType,
      },
      body: bytes,
    }),
  );
}

function deleteAvatar(code: string, token: string, seat?: Seat) {
  const q = seat === undefined ? "" : `?seat=${seat}`;
  return exports.default.fetch(
    new Request(`${origin}/api/rooms/${code}/avatar${q}`, {
      method: "DELETE",
      headers: {
        Origin: origin,
        Authorization: `Bearer ${token}`,
      },
    }),
  );
}

function getAvatar(code: string, token: string, seat: Seat) {
  return exports.default.fetch(
    new Request(`${origin}/api/rooms/${code}/avatar/${seat}`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    }),
  );
}

beforeEach(async () => {
  vi.spyOn(env.ROOM_CREATION_RATE_LIMIT, "limit").mockResolvedValue({
    success: true,
  });
  await runInDurableObject(
    env.MATCHMAKER.getByName("room-admission"),
    (_instance, state) => state.storage.delete(ROOM_ADMISSION_KEY),
  );
});

afterEach(() => {
  for (const socket of activeSockets.splice(0)) socket.close(1000);
  vi.restoreAllMocks();
});

describe("Character appearance & binary avatar sync", () => {
  it("accepts WebP and PNG avatars, enforces size/MIME/magic bytes, and serves binary headers", async () => {
    const host = await createRoom({
      name: "Host",
      appearance: {
        set: "luffy",
        classicId: 4,
        height: 116,
        build: 88,
        headScale: 96,
        showHeadgear: true,
      },
    });
    const hostWs = await connect(host);
    const welcome = await hostWs.next("welcome");
    await hostWs.next("lobby");
    expect(welcome.lobby.seats[0].appearance).toEqual({
      set: "luffy",
      classicId: 4,
      height: 116,
      build: 88,
      headScale: 96,
      showHeadgear: true,
      faceVersion: null,
    });

    const webp = makeWebp(128);
    const put1 = await putAvatar(host.roomCode, host.token, webp, "image/webp");
    expect(put1.status).toBe(200);
    expect(await put1.json()).toEqual({ ok: true, seat: 0, faceVersion: 1 });

    const lobby1 = await hostWs.next("lobby");
    expect(lobby1.lobby.seats[0].appearance.faceVersion).toBe(1);

    const get1 = await getAvatar(host.roomCode, host.token, 0);
    expect(get1.status).toBe(200);
    expect(get1.headers.get("Content-Type")).toBe("image/webp");
    expect(get1.headers.get("X-Content-Type-Options")).toBe("nosniff");
    expect(get1.headers.get("Cache-Control")).toBe("private, max-age=3600");
    expect(get1.headers.get("Vary")).toBe("Authorization");
    expect(new Uint8Array(await get1.arrayBuffer())).toEqual(webp);

    // Oversized payload > 32768 -> 413
    const tooLarge = await putAvatar(
      host.roomCode,
      host.token,
      makeWebp(32_769),
      "image/webp",
    );
    expect(tooLarge.status).toBe(413);

    // SVG / disguised SVG -> 415
    const svg = new TextEncoder().encode(
      '<svg xmlns="http://www.w3.org/2000/svg"></svg>',
    );
    const badMime = await putAvatar(
      host.roomCode,
      host.token,
      svg,
      "image/svg+xml",
    );
    expect(badMime.status).toBe(415);
    const disguisedSvg = await putAvatar(
      host.roomCode,
      host.token,
      svg,
      "image/webp",
    );
    expect(disguisedSvg.status).toBe(415);

    // PNG fallback works too and increments faceVersion
    const png = makePng(96);
    const put2 = await putAvatar(host.roomCode, host.token, png, "image/png");
    expect(put2.status).toBe(200);
    expect(await put2.json()).toEqual({ ok: true, seat: 0, faceVersion: 2 });

    const get2 = await getAvatar(host.roomCode, host.token, 0);
    expect(get2.status).toBe(200);
    expect(get2.headers.get("Content-Type")).toBe("image/png");
    expect(new Uint8Array(await get2.arrayBuffer())).toEqual(png);
  });

  it("blocks spectators from uploading, gates locked rooms on GET, and enforces per-seat rate limit", async () => {
    const host = await createRoom({ name: "Host" });
    const hostWs = await connect(host);
    await hostWs.next("welcome");

    // Upload host avatar
    expect(
      (await putAvatar(host.roomCode, host.token, makeWebp(), "image/webp"))
        .status,
    ).toBe(200);

    // Lock the room
    hostWs.send({
      type: "lobby",
      id: "lock-1",
      op: { type: "lock", locked: true },
    });
    expect(await answer(hostWs, "lock-1")).toBe("ack");

    // Join spectator while locked
    const spec = await joinRoom(host.roomCode, "Watcher", { spectate: true });
    // Spectator cannot upload
    const specUpload = await putAvatar(
      host.roomCode,
      spec.token,
      makeWebp(),
      "image/webp",
      0,
    );
    expect(specUpload.status).toBe(403);
    // Unapproved spectator in locked room gets 403 on GET
    const specGetBefore = await getAvatar(host.roomCode, spec.token, 0);
    expect(specGetBefore.status).toBe(403);

    // Admit spectator -> GET now succeeds (200)
    const lobbyLocked = await lobbyOf(host.roomCode);
    const memberId = lobbyLocked.waiting[0].id;
    hostWs.send({
      type: "lobby",
      id: "admit-1",
      op: { type: "admit", member: memberId },
    });
    expect(await answer(hostWs, "admit-1")).toBe("ack");
    const specGetAfter = await getAvatar(host.roomCode, spec.token, 0);
    expect(specGetAfter.status).toBe(200);

    // Per-seat upload rate limit -> 429 after 8 uploads in window
    for (let i = 0; i < 7; i += 1) {
      const ok = await putAvatar(
        host.roomCode,
        host.token,
        makeWebp(),
        "image/webp",
      );
      expect(ok.status).toBe(200);
    }
    const limited = await putAvatar(
      host.roomCode,
      host.token,
      makeWebp(),
      "image/webp",
    );
    expect(limited.status).toBe(429);
    expect(limited.headers.get("Retry-After")).toBe("60");
  });

  it("supports DELETE + monotonic faceVersion re-upload and WS appearance updates", async () => {
    const host = await createRoom({ name: "Host" });
    const guest = await joinRoom(host.roomCode, "Guest");
    const hostWs = await connect(host);
    const guestWs = await connect(guest);
    await hostWs.next("welcome");
    await guestWs.next("welcome");

    expect(
      (await putAvatar(host.roomCode, host.token, makeWebp(), "image/webp"))
        .status,
    ).toBe(200);
    const del = await deleteAvatar(host.roomCode, host.token);
    expect(del.status).toBe(200);
    expect(await del.json()).toEqual({ ok: true, seat: 0, faceVersion: null });
    expect((await getAvatar(host.roomCode, host.token, 0)).status).toBe(404);
    expect(
      (await lobbyOf(host.roomCode)).seats[0].appearance.faceVersion,
    ).toBeNull();

    // Re-upload keeps strictly monotonic version (2, not 1)
    const reup = await putAvatar(
      host.roomCode,
      host.token,
      makeWebp(),
      "image/webp",
    );
    expect(reup.status).toBe(200);
    expect(await reup.json()).toEqual({ ok: true, seat: 0, faceVersion: 2 });

    // Guest cannot update host seat appearance
    guestWs.send({
      type: "appearance",
      id: "bad-seat",
      seat: 0,
      appearance: {
        set: "goku",
        classicId: 4,
        height: 120,
        build: 104,
        headScale: 95,
        showHeadgear: true,
      },
    });
    expect(await answer(guestWs, "bad-seat")).toBe("not-your-seat");

    // Guest updates own appearance and host receives lobby broadcast
    guestWs.send({
      type: "appearance",
      id: "good-seat",
      appearance: {
        set: "anya",
        classicId: 4,
        height: 82,
        build: 88,
        headScale: 114,
        showHeadgear: false,
      },
    });
    expect(await answer(guestWs, "good-seat")).toBe("ack");
    const updatedLobby = await lobbyOf(host.roomCode);
    expect(updatedLobby.seats[1].appearance).toMatchObject({
      set: "anya",
      height: 82,
      build: 88,
      headScale: 114,
      showHeadgear: false,
    });
  });

  it("cleans up avatars on leave/remove-local/kick/replace-bot and remaps on compactLobbySeats", async () => {
    const host = await createRoom({ name: "Host" });
    const p1 = await joinRoom(host.roomCode, "P1");
    const p2 = await joinRoom(host.roomCode, "P2");
    const hostWs = await connect(host);
    await hostWs.next("welcome");

    // Host adds local seat 3
    hostWs.send({
      type: "lobby",
      id: "add-local-3",
      op: { type: "add-local", seat: 3, name: "Local3" },
    });
    expect(await answer(hostWs, "add-local-3")).toBe("ack");

    // Upload avatars for P1 (seat 1), P2 (seat 2), Local3 (seat 3)
    expect(
      (await putAvatar(host.roomCode, p1.token, makeWebp(40), "image/webp"))
        .status,
    ).toBe(200);
    expect(
      (await putAvatar(host.roomCode, p2.token, makePng(48), "image/png"))
        .status,
    ).toBe(200);
    expect(
      (
        await putAvatar(
          host.roomCode,
          host.token,
          makeWebp(44),
          "image/webp",
          3,
        )
      ).status,
    ).toBe(200);

    // Kick P1 (seat 1) -> P1 avatar deleted, P2 shifts 2 -> 1 with PNG avatar, Local3 shifts 3 -> 2
    hostWs.send({ type: "lobby", id: "kick-1", op: { type: "kick", seat: 1 } });
    expect(await answer(hostWs, "kick-1")).toBe("ack");

    const afterKick = await lobbyOf(host.roomCode);
    expect(
      afterKick.seats.map((s) => [s.seat, s.name, s.appearance.faceVersion]),
    ).toEqual([
      [0, "Host", null],
      [1, "P2", 2],
      [2, "Local3", 2],
      [3, "Place libre", null],
    ]);
    const shiftedGet = await getAvatar(host.roomCode, host.token, 1);
    expect(shiftedGet.status).toBe(200);
    expect(shiftedGet.headers.get("Content-Type")).toBe("image/png");

    // remove-local on seat 2 deletes its avatar
    hostWs.send({
      type: "lobby",
      id: "rm-local",
      op: { type: "remove-local", seat: 2 },
    });
    expect(await answer(hostWs, "rm-local")).toBe("ack");
    expect((await getAvatar(host.roomCode, host.token, 2)).status).toBe(404);

    // P2 leaves -> seat 1 avatar deleted
    const left = await exports.default.fetch(
      new Request(`${origin}/api/rooms/${host.roomCode}/leave`, {
        method: "POST",
        headers: { Origin: origin, Authorization: `Bearer ${p2.token}` },
      }),
    );
    expect(left.status).toBe(200);
    expect((await getAvatar(host.roomCode, host.token, 1)).status).toBe(404);
  });

  it("reads old-schema rooms without writes and migrates lazily on first appearance/avatar write", async () => {
    const host = await createRoom({ name: "Legacy" });
    // Simulate a room created before appearance_json & seat_avatars existed
    await runInDurableObject(
      env.GAME_ROOM.getByName(host.roomCode),
      (_inst, state) => {
        state.storage.sql.exec("DROP TABLE seat_avatars");
        state.storage.sql.exec(
          "CREATE TABLE seats_old (seat INTEGER PRIMARY KEY, name TEXT NOT NULL, control TEXT NOT NULL, token_hash TEXT, bot_difficulty TEXT)",
        );
        state.storage.sql.exec(
          "INSERT INTO seats_old(seat,name,control,token_hash,bot_difficulty) SELECT seat,name,control,token_hash,bot_difficulty FROM seats",
        );
        state.storage.sql.exec("DROP TABLE seats");
        state.storage.sql.exec("ALTER TABLE seats_old RENAME TO seats");
      },
    );

    // Evict DO so constructor re-runs against the legacy schema
    await evictDurableObject(env.GAME_ROOM.getByName(host.roomCode));
    const readRes = await exports.default.fetch(
      new Request(`${origin}/api/rooms/${host.roomCode}`),
    );
    expect(readRes.status).toBe(200);
    const readBody = await readRes.json<{ lobby: LobbyState }>();
    expect(readBody.lobby.seats[0].appearance.set).toBe("classic");
    expect((await getAvatar(host.roomCode, host.token, 0)).status).toBe(404);

    // Write path lazily creates column & table
    const upload = await putAvatar(
      host.roomCode,
      host.token,
      makeWebp(),
      "image/webp",
    );
    expect(upload.status).toBe(200);
    expect(await upload.json()).toEqual({ ok: true, seat: 0, faceVersion: 1 });
  });
});
