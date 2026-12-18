import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

describe("enterRoom request payloads", () => {
  beforeAll(() => {
    vi.stubGlobal("document", {
      hidden: false,
      addEventListener: () => {},
      documentElement: { dataset: {} },
      title: "",
      querySelector: () => null,
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("omits spectate on normal join and sends spectate: true when spectating", async () => {
    const { enterRoom } = await import("./room.js");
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
          seat: calls.length === 2 ? null : 1,
          token: "capability-token-test",
        });
      }),
    );

    await enterRoom("Player", undefined, "ABCD23");
    await enterRoom("Watcher", undefined, "ABCD23", 0, true);

    expect(calls).toEqual([
      { url: "/api/rooms/ABCD23/join", body: { name: "Player" } },
      {
        url: "/api/rooms/ABCD23/join",
        body: { name: "Watcher", spectate: true },
      },
    ]);
  });
});

describe("handleRoomSocketClose", () => {
  beforeAll(() => {
    vi.stubGlobal("document", {
      hidden: false,
      addEventListener: () => {},
      documentElement: { dataset: {} },
      title: "",
      querySelector: () => null,
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("clears sessionStorage and calls onRemoved when kicked with 4003 Removed from room", async () => {
    const store = new Map<string, string>([
      [
        "polytour-room-v1",
        JSON.stringify({ roomCode: "ABCD23", seat: 1, token: "tok" }),
      ],
    ]);
    vi.stubGlobal("sessionStorage", {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => store.set(key, value),
      removeItem: (key: string) => store.delete(key),
    });

    const { handleRoomSocketClose } = await import("./room.js");
    const updateConnection = vi.fn();
    const setError = vi.fn();
    const onRemoved = vi.fn();

    const handled = handleRoomSocketClose(
      { code: 4003, reason: "Removed from room" },
      {
        leavingRequest: false,
        updateConnection,
        setError,
        onRemoved,
      },
    );

    expect(handled).toBe(true);
    expect(store.has("polytour-room-v1")).toBe(false);
    expect(updateConnection).toHaveBeenCalledWith("offline");
    expect(onRemoved).toHaveBeenCalledTimes(1);
    expect(onRemoved.mock.calls[0][0]).toMatch(
      /chef de salle|room leader|chủ phòng/i,
    );
    expect(setError).not.toHaveBeenCalled();
  });

  it("keeps Not admitted 4003 handling without calling onRemoved or clearing sessionStorage", async () => {
    const store = new Map<string, string>([
      [
        "polytour-room-v1",
        JSON.stringify({ roomCode: "ABCD23", seat: null, token: "tok" }),
      ],
    ]);
    vi.stubGlobal("sessionStorage", {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => store.set(key, value),
      removeItem: (key: string) => store.delete(key),
    });

    const { handleRoomSocketClose } = await import("./room.js");
    const updateConnection = vi.fn();
    const setError = vi.fn();
    const onRemoved = vi.fn();

    const handled = handleRoomSocketClose(
      { code: 4003, reason: "Not admitted" },
      {
        leavingRequest: false,
        updateConnection,
        setError,
        onRemoved,
      },
    );

    expect(handled).toBe(true);
    expect(store.has("polytour-room-v1")).toBe(true);
    expect(updateConnection).toHaveBeenCalledWith("offline");
    expect(onRemoved).not.toHaveBeenCalled();
    expect(setError).toHaveBeenCalledTimes(1);
  });
});
