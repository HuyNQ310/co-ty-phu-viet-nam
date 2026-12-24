import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createMusicTabGuard } from "./music-tab.js";

class FakeBroadcastChannel extends EventTarget {
  static channels = new Set<FakeBroadcastChannel>();
  static sent: { channel: FakeBroadcastChannel; data: unknown }[] = [];

  readonly name: string;
  closed = false;
  onmessage: ((event: MessageEvent) => void) | null = null;

  constructor(name: string) {
    super();
    this.name = name;
    FakeBroadcastChannel.channels.add(this);
  }

  postMessage(data: unknown) {
    if (this.closed) return;
    FakeBroadcastChannel.sent.push({ channel: this, data });
    for (const peer of FakeBroadcastChannel.channels) {
      if (peer === this || peer.closed || peer.name !== this.name) continue;
      peer.deliver(data);
    }
  }

  deliver(data: unknown) {
    if (this.closed) return;
    const event = Object.assign(new Event("message"), {
      data,
    }) as MessageEvent;
    this.dispatchEvent(event);
    this.onmessage?.(event);
  }

  close() {
    this.closed = true;
    FakeBroadcastChannel.channels.delete(this);
  }
}

describe("music tab guard", () => {
  beforeEach(() => {
    FakeBroadcastChannel.channels.clear();
    FakeBroadcastChannel.sent = [];
    vi.stubGlobal("BroadcastChannel", FakeBroadcastChannel);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("broadcasts a claim message with this tab's id", () => {
    const guard = createMusicTabGuard(() => {});
    guard.claim();

    expect(FakeBroadcastChannel.sent).toHaveLength(1);
    const message = FakeBroadcastChannel.sent[0]?.data as {
      type?: unknown;
      id?: unknown;
    };
    expect(message).toMatchObject({ type: "claim" });
    expect(typeof message.id).toBe("string");
    expect((message.id as string).length).toBeGreaterThan(0);

    guard.dispose();
  });

  it("triggers onYield when receiving a claim message from another tab id", () => {
    const onYieldA = vi.fn();
    const onYieldB = vi.fn();
    const guardA = createMusicTabGuard(onYieldA);
    const guardB = createMusicTabGuard(onYieldB);

    guardB.claim();
    expect(onYieldA).toHaveBeenCalledTimes(1);
    expect(onYieldB).not.toHaveBeenCalled();

    guardA.dispose();
    guardB.dispose();
  });

  it("ignores a claim message with the same tab id", () => {
    const onYield = vi.fn();
    const guard = createMusicTabGuard(onYield);
    guard.claim();

    const sent = FakeBroadcastChannel.sent[0];
    expect(sent).toBeDefined();
    sent?.channel.deliver(sent.data);

    expect(onYield).not.toHaveBeenCalled();
    guard.dispose();
  });

  it("closes the channel and ignores further messages on dispose", () => {
    const onYield = vi.fn();
    const guard = createMusicTabGuard(onYield);
    const [channel] = [...FakeBroadcastChannel.channels];
    expect(channel).toBeDefined();

    guard.dispose();
    expect(channel?.closed).toBe(true);

    channel?.deliver({ type: "claim", id: "other-tab" });
    const other = createMusicTabGuard(() => {});
    other.claim();

    expect(onYield).not.toHaveBeenCalled();
    other.dispose();
  });

  it("treats claim and dispose as safe no-ops when BroadcastChannel is undefined", () => {
    vi.stubGlobal("BroadcastChannel", undefined);
    const onYield = vi.fn();
    const guard = createMusicTabGuard(onYield);

    expect(() => {
      guard.claim();
      guard.dispose();
    }).not.toThrow();
    expect(onYield).not.toHaveBeenCalled();
  });
});
