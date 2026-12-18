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
