import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

function stubDocument() {
  vi.stubGlobal("document", {
    hidden: false,
    addEventListener: () => {},
    documentElement: { dataset: {} },
    title: "",
    querySelector: () => null,
  });
}

let roomMod: typeof import("./room.js");

beforeAll(async () => {
  stubDocument();
  vi.stubGlobal("location", { search: "" });
  roomMod = await import("./room.js");
}, 20_000);

describe("enterRoom request payloads", () => {
  beforeEach(() => {
    stubDocument();
    vi.stubGlobal("location", { search: "" });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("omits watch on normal join, sends watch: true when spectating, and sends glbIds when creating", async () => {
    const calls: { url: string; body: unknown }[] = [];
    const store = new Map<string, string>();
    vi.stubGlobal("sessionStorage", {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => {
        store.set(key, value);
      },
      removeItem: (key: string) => {
        store.delete(key);
      },
    });
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        calls.push({
          url: String(input),
          body: JSON.parse(String(init?.body ?? "null")),
        });
        return Response.json({
          roomCode: "ABCD23",
          seat: calls.length === 2 ? null : 0,
          token: "capability-token-test",
        });
      }),
    );

    await roomMod.enterRoom("Player", undefined, "ABCD23");
    await roomMod.enterRoom("Watcher", undefined, "ABCD23", 0, true);
    await roomMod.enterRoom(
      "Host",
      undefined,
      undefined,
      0,
      false,
      [4, 1, 10, 15],
      ["yasuo", null, null, null],
    );

    expect(calls).toEqual([
      { url: "/api/rooms/ABCD23/join", body: { name: "Player" } },
      {
        url: "/api/rooms/ABCD23/join",
        body: { name: "Watcher", watch: true },
      },
      {
        url: "/api/rooms",
        body: {
          name: "Host",
          bots: 0,
          looks: [4, 1, 10, 15],
          glbIds: ["yasuo", null, null, null],
        },
      },
    ]);
  });

  it("sends look and glbId on normal join when provided and omits them when watch is true", async () => {
    const calls: { url: string; body: unknown }[] = [];
    const store = new Map<string, string>();
    vi.stubGlobal("sessionStorage", {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => {
        store.set(key, value);
      },
      removeItem: (key: string) => {
        store.delete(key);
      },
    });
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        calls.push({
          url: String(input),
          body: JSON.parse(String(init?.body ?? "null")),
        });
        return Response.json({
          roomCode: "ABCD23",
          seat: calls.length === 3 ? null : 1,
          token: "capability-token-test",
        });
      }),
    );

    await roomMod.enterRoom(
      "Guest1",
      undefined,
      "ABCD23",
      0,
      false,
      [42, 1, 10, 15],
      ["yasuo", null, null, null],
    );
    await roomMod.enterRoom(
      "Guest2",
      undefined,
      "ABCD23",
      0,
      false,
      [7, 1, 10, 15],
      [null, null, null, null],
    );
    await roomMod.enterRoom(
      "Watcher",
      undefined,
      "ABCD23",
      0,
      true,
      [42, 1, 10, 15],
      ["yasuo", null, null, null],
    );

    expect(calls).toEqual([
      {
        url: "/api/rooms/ABCD23/join",
        body: { name: "Guest1", look: 42, glbId: "yasuo" },
      },
      {
        url: "/api/rooms/ABCD23/join",
        body: { name: "Guest2", look: 7, glbId: null },
      },
      {
        url: "/api/rooms/ABCD23/join",
        body: { name: "Watcher", watch: true },
      },
    ]);
  });
});
