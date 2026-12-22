import { runInDurableObject } from "cloudflare:test";
import { env, exports } from "cloudflare:workers";
import { afterEach, describe, expect, it, vi } from "vitest";
import type {
  RoomCredentials,
  ServerMessage,
} from "../src/shared/protocol/index.js";
import type { GameRoom } from "../src/worker/GameRoom.js";

const origin = "https://polytour.example";
const activeSockets: WebSocket[] = [];
class Inbox {
  readonly socket: WebSocket;
  readonly frames: string[] = [];
  closed: { code: number; reason: string } | null = null;
  private waiters: (() => void)[] = [];
  constructor(socket: WebSocket) {
    this.socket = socket;
    socket.addEventListener("message", (event) => {
      this.frames.push(String(event.data));
      for (const wake of this.waiters.splice(0)) wake();
    });
    socket.addEventListener("close", (event) => {
      this.closed = { code: event.code, reason: event.reason };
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
      const index = this.frames.findIndex(
        (frame) =>
          frame.startsWith("{") &&
          (JSON.parse(frame) as ServerMessage).type === type,
      );
      if (index >= 0)
        return JSON.parse(this.frames.splice(index, 1)[0]) as Extract<
          ServerMessage,
          { type: T }
        >;
      await new Promise<void>((resolve) => this.waiters.push(resolve));
    }
  }
  /** Everything the room sent before it answered this ping. */
  async settle(): Promise<ServerMessage[]> {
    this.send({ type: "ping", t: 1 });
    await this.next("pong");
    return this.frames
      .splice(0)
      .filter((frame) => frame.startsWith("{"))
      .map((frame) => JSON.parse(frame) as ServerMessage);
  }
  async closedWith(): Promise<{ code: number; reason: string }> {
    while (!this.closed)
      await new Promise<void>((resolve) => this.waiters.push(resolve));
    return this.closed;
  }
}

async function create(bots = 0): Promise<RoomCredentials> {
  const response = await exports.default.fetch(
    new Request(`${origin}/api/rooms`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: origin },
      body: JSON.stringify({ name: "Alex", bots }),
    }),
  );
  expect(response.status).toBe(201);
  return response.json<RoomCredentials>();
}

function upgrade(roomCode: string, protocols: string): Promise<Response> {
  return exports.default.fetch(
    new Request(`${origin}/ws/room/${roomCode}`, {
      headers: {
        Upgrade: "websocket",
        Origin: origin,
        "Sec-WebSocket-Protocol": protocols,
      },
    }),
  );
}
async function player(credentials: RoomCredentials): Promise<Inbox> {
  const response = await upgrade(
    credentials.roomCode,
    `polytour, seat.${credentials.token}`,
  );
  expect(response.status).toBe(101);
  if (!response.webSocket) throw new Error("WebSocket expected");
  const inbox = new Inbox(response.webSocket);
  inbox.send({ type: "sync", lastSeq: null });
  await inbox.next("welcome");
  return inbox;
}
async function watch(roomCode: string): Promise<Inbox> {
  const response = await upgrade(roomCode, "polytour, spectator");
  expect(response.status).toBe(101);
  if (!response.webSocket) throw new Error("WebSocket expected");
  return new Inbox(response.webSocket);
}
async function welcomeOf(viewer: Inbox) {
  viewer.send({ type: "sync", lastSeq: null });
  return viewer.next("welcome");
}
async function lobbyOp(host: Inbox, id: string, op: unknown): Promise<void> {
  host.send({ type: "lobby", id, op });
  await host.next("ack");
}

afterEach(() => {
  for (const socket of activeSockets.splice(0)) socket.close(1000);
  vi.restoreAllMocks();
});

describe("Spectator admission", () => {
  it("welcomes a read-only viewer without a seat or a token", async () => {
    const credentials = await create(1);
    const host = await player(credentials);
    await lobbyOp(host, "start-1", { type: "start", fillBots: true });
    const hostView = await (async () => {
      host.send({ type: "sync", lastSeq: null });
      return host.next("welcome");
    })();
    const viewer = await watch(credentials.roomCode);
    const welcome = await welcomeOf(viewer);
    expect(welcome.you.seat).toBeNull();
    expect(welcome.you.member).toBeNull();
    expect(welcome.you.spectator?.name).toMatch(/^Khán giả \d+$/);
    expect(welcome.snapshot).toEqual(hostView.snapshot);
    const text = JSON.stringify(welcome);
    expect(text).not.toMatch(/token|seed/i);
  });

  it("refuses viewers in a room created before spectators existed", async () => {
    const credentials = await create();
    await runInDurableObject(
      env.GAME_ROOM.getByName(credentials.roomCode),
      (_instance: GameRoom, state) => {
        state.storage.sql.exec("DELETE FROM meta WHERE k='spectators'");
      },
    );
    const response = await upgrade(credentials.roomCode, "polytour, spectator");
    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({ error: "watch-closed" });
  });

  it("caps viewers at thirty without touching players", async () => {
    const credentials = await create();
    for (let index = 0; index < 30; index += 1)
      await watch(credentials.roomCode);
    const extra = await upgrade(credentials.roomCode, "polytour, spectator");
    expect(extra.status).toBe(429);
    expect(await extra.json()).toEqual({ error: "watch-full" });
    const host = await player(credentials);
    expect(host.closed).toBeNull();
  }, 30_000);

  it("counts viewers in the lobby and closes them when the leader turns watching off", async () => {
    const credentials = await create();
    const host = await player(credentials);
    const viewer = await watch(credentials.roomCode);
    await welcomeOf(viewer);
    let counted = await host.next("lobby");
    while (counted.lobby.spectators?.count !== 1)
      counted = await host.next("lobby");
    expect(counted.lobby.spectators).toEqual({ enabled: true, count: 1 });
    await lobbyOp(host, "off-1", { type: "spectators", enabled: false });
    expect(await viewer.closedWith()).toEqual({
      code: 1000,
      reason: "Watching closed",
    });
    const refused = await upgrade(credentials.roomCode, "polytour, spectator");
    expect(refused.status).toBe(403);
    await lobbyOp(host, "on-1", { type: "spectators", enabled: true });
    expect(
      (await upgrade(credentials.roomCode, "polytour, spectator")).status,
    ).toBe(101);
  });

  it("lets only the leader change watching", async () => {
    const credentials = await create();
    await player(credentials);
    const second = await (async () => {
      const response = await exports.default.fetch(
        new Request(`${origin}/api/rooms/${credentials.roomCode}/join`, {
          method: "POST",
          headers: { "Content-Type": "application/json", Origin: origin },
          body: JSON.stringify({ name: "Bo" }),
        }),
      );
      return player(await response.json<RoomCredentials>());
    })();
    second.send({
      type: "lobby",
      id: "off-2",
      op: { type: "spectators", enabled: false },
    });
    const rejected = await second.next("reject");
    expect(rejected.reason).toBe("host-only");
  });

  it("never lets a viewer act, and the game does not move", async () => {
    const credentials = await create(1);
    const host = await player(credentials);
    await lobbyOp(host, "start-2", { type: "start", fillBots: true });
    const viewer = await watch(credentials.roomCode);
    const welcome = await welcomeOf(viewer);
    viewer.send({
      type: "intent",
      id: "intent-1",
      atSeq: welcome.seq,
      action: { type: "Roll" },
    });
    expect((await viewer.next("reject")).reason).toBe("not-seated");
    viewer.send({
      type: "lobby",
      id: "lobby-1",
      op: { type: "return-to-lobby" },
    });
    expect((await viewer.next("reject")).reason).toBe("not-seated");
    viewer.send({ type: "reaction", target: 0, kind: "egg" });
    const frames = await viewer.settle();
    expect(frames.some((frame) => frame.type === "reaction")).toBe(false);
  });

  it("does not keep an unattended match running", async () => {
    const credentials = await create(1);
    const host = await player(credentials);
    await lobbyOp(host, "start-3", { type: "start", fillBots: true });
    const viewer = await watch(credentials.roomCode);
    await welcomeOf(viewer);
    host.socket.close(1000);
    await new Promise((resolve) => setTimeout(resolve, 50));
    const seated = await runInDurableObject(
      env.GAME_ROOM.getByName(credentials.roomCode),
      (instance: GameRoom) =>
        (
          instance as unknown as { seatedSockets(): WebSocket[] }
        ).seatedSockets().length,
    );
    expect(seated).toBe(0);
  });
});

describe("Spectator chat and cheers", () => {
  it("shows a viewer's chat to everyone with a spectator label", async () => {
    const credentials = await create();
    const host = await player(credentials);
    const viewer = await watch(credentials.roomCode);
    const welcome = await welcomeOf(viewer);
    viewer.send({ type: "chat", text: "Chúc may mắn!" });
    const seen = await host.next("chat");
    expect(seen).toMatchObject({
      seat: null,
      spectator: true,
      name: welcome.you.spectator?.name,
      text: "Chúc may mắn!",
      mine: false,
    });
    expect((await viewer.next("chat")).mine).toBe(true);
  });

  it("limits a viewer to five lines in five seconds", async () => {
    const credentials = await create();
    await player(credentials);
    const viewer = await watch(credentials.roomCode);
    await welcomeOf(viewer);
    for (let index = 0; index < 6; index += 1)
      viewer.send({ type: "chat", text: `line ${index}` });
    const frames = await viewer.settle();
    expect(frames.filter((frame) => frame.type === "chat")).toHaveLength(5);
    expect(frames.some((frame) => frame.type === "chat-limited")).toBe(true);
  });

  it("broadcasts one cheer per viewer every three seconds", async () => {
    let now = 1_000_000;
    vi.spyOn(Date, "now").mockImplementation(() => now);
    const credentials = await create();
    const host = await player(credentials);
    const viewer = await watch(credentials.roomCode);
    await welcomeOf(viewer);
    viewer.send({ type: "cheer", kind: "applause" });
    expect(await host.next("cheer")).toMatchObject({
      kind: "applause",
      mine: false,
    });
    now += 1000;
    viewer.send({ type: "cheer", kind: "confetti" });
    expect((await host.settle()).some((frame) => frame.type === "cheer")).toBe(
      false,
    );
    now += 2500;
    viewer.send({ type: "cheer", kind: "confetti" });
    expect((await host.next("cheer")).kind).toBe("confetti");
  });

  it("ignores cheers from players", async () => {
    const credentials = await create();
    const host = await player(credentials);
    host.send({ type: "cheer", kind: "applause" });
    expect((await host.settle()).some((frame) => frame.type === "cheer")).toBe(
      false,
    );
  });
});
