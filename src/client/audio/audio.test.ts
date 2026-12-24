import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { GameEvent } from "../../shared/engine/index.js";
import type { AnimationContext, SceneAnimator } from "../director/director.js";
import { SETTINGS_KEY } from "../settings/store.js";
import { AUDIO_TIMING } from "./mix.js";

type FakeBuffer = { duration: number; sound: string };
type FetchOutcome =
  | { kind: "ok" }
  | { kind: "http-error"; status: number }
  | { kind: "reject" }
  | { kind: "decode-error" }
  | { kind: "pending" };

function createMockAudioEnv(savedSettings?: Record<string, unknown>) {
  const started: string[] = [];
  const stopped: string[] = [];
  const openedMusic: string[] = [];
  const fetchedUrls: string[] = [];
  const outcomes = new Map<string, FetchOutcome>();
  const pendingReleases = new Map<string, () => void>();
  const bufferOwners = new WeakMap<ArrayBuffer, string>();
  const decodedBuffers = new WeakMap<FakeBuffer, string>();

  class FakeAudio extends EventTarget {
    src: string | null;
    volume = 0;
    paused = true;
    ended = false;
    readyState = 4;
    duration = 180;
    currentTime = 0;

    constructor(src: string) {
      super();
      this.src = src;
      openedMusic.push(src);
    }

    play = async () => {
      this.paused = false;
    };
    pause = () => {
      this.paused = true;
    };
    load = () => {};
    removeAttribute = () => {
      this.src = null;
    };
  }

  class FakeGainNode {
    gain = {
      value: 1,
      setValueAtTime: vi.fn(),
      linearRampToValueAtTime: vi.fn(),
      exponentialRampToValueAtTime: vi.fn(),
      cancelScheduledValues: vi.fn(),
      setTargetAtTime: vi.fn(),
    };
    connect = vi.fn((target: unknown) => target);
  }

  class FakeBufferSource {
    buffer: FakeBuffer | null = null;
    playbackRate = { value: 1 };
    onended: (() => void) | null = null;
    connect = vi.fn((target: unknown) => target);
    addEventListener = vi.fn();
    removeEventListener = vi.fn();
    start = vi.fn(() => {
      const sound = this.buffer ? decodedBuffers.get(this.buffer) : undefined;
      if (sound) started.push(sound);
    });
    stop = vi.fn(() => {
      const sound = this.buffer ? decodedBuffers.get(this.buffer) : undefined;
      if (sound) stopped.push(sound);
    });
  }

  class FakeAudioContext {
    state: AudioContextState = "running";
    currentTime = 0;
    destination = {};
    resume = vi.fn(async () => {});
    close = vi.fn(async () => {});
    createGain = vi.fn(() => new FakeGainNode());
    createBufferSource = vi.fn(() => new FakeBufferSource());
    decodeAudioData = vi.fn(async (data: ArrayBuffer) => {
      const sound = bufferOwners.get(data) ?? "";
      if (outcomes.get(sound)?.kind === "decode-error")
        throw new DOMException("Unable to decode audio data", "EncodingError");
      const decoded: FakeBuffer = { duration: 5, sound };
      if (sound) decodedBuffers.set(decoded, sound);
      return decoded as unknown as AudioBuffer;
    });
  }

  const fakeFetch = vi.fn(async (input: string | URL | Request) => {
    const url = typeof input === "string" ? input : input.toString();
    fetchedUrls.push(url);
    const sound = url.match(/([^/]+)\.webm$/)?.[1] ?? "";
    const outcome = outcomes.get(sound) ?? { kind: "ok" };
    if (outcome.kind === "pending") {
      await new Promise<void>((resolve) => {
        pendingReleases.set(sound, resolve);
      });
    } else if (outcome.kind === "reject") {
      throw new TypeError("Failed to fetch");
    } else if (outcome.kind === "http-error") {
      return {
        ok: false,
        status: outcome.status,
        arrayBuffer: async () => new ArrayBuffer(0),
      } as Response;
    }
    const bytes = new ArrayBuffer(8);
    if (sound) bufferOwners.set(bytes, sound);
    return {
      ok: true,
      status: 200,
      arrayBuffer: async () => bytes,
    } as Response;
  });

  const storage = new Map<string, string>();
  if (savedSettings)
    storage.set(
      SETTINGS_KEY,
      JSON.stringify({
        version: 1,
        graphics: "high",
        boardZoom: 1,
        boardViewLocked: false,
        reducedMotion: "system",
        locale: "en",
        ...savedSettings,
      }),
    );

  return {
    started,
    stopped,
    openedMusic,
    fetchedUrls,
    outcomes,
    release: (sound: string) => {
      outcomes.set(sound, { kind: "ok" });
      pendingReleases.get(sound)?.();
      pendingReleases.delete(sound);
    },
    FakeAudio,
    FakeAudioContext,
    fakeFetch,
    storage,
  };
}

/** The Workers runtime that runs the tests has no capture phase. */
class FakeWindow extends EventTarget {
  override addEventListener(type: string, listener: EventListener) {
    super.addEventListener(type, listener);
  }
  override removeEventListener(type: string, listener: EventListener) {
    super.removeEventListener(type, listener);
  }
}

async function flushMicrotasks() {
  for (let i = 0; i < 6; i++) await Promise.resolve();
}

async function setup({
  savedSettings,
  outcomes = {},
}: {
  savedSettings?: Record<string, unknown>;
  outcomes?: Record<string, FetchOutcome>;
} = {}) {
  vi.resetModules();
  const env = createMockAudioEnv(savedSettings);
  for (const [sound, outcome] of Object.entries(outcomes))
    env.outcomes.set(sound, outcome);

  const page = Object.assign(new EventTarget(), {
    documentElement: { dataset: {} as Record<string, string>, lang: "" },
    querySelector: () => null,
    title: "",
    hidden: false,
  });
  vi.stubGlobal("document", page);
  vi.stubGlobal(
    "window",
    Object.assign(new FakeWindow(), {
      localStorage: {
        getItem: (key: string) => env.storage.get(key) ?? null,
        setItem: (key: string, value: string) => env.storage.set(key, value),
      },
      matchMedia: () => Object.assign(new EventTarget(), { matches: false }),
    }),
  );
  vi.stubGlobal("Audio", env.FakeAudio);
  vi.stubGlobal("AudioContext", env.FakeAudioContext);
  vi.stubGlobal("fetch", env.fakeFetch);

  const { director } = await import("../director/director.js");
  const { updateSettings } = await import("../settings/store.js");
  const audio = await import("./audio.js");
  let sounds: SceneAnimator | undefined;
  vi.spyOn(director, "registerPresenter").mockImplementation((presenter) => {
    sounds = presenter;
    return () => {};
  });
  const play = (event: GameEvent, upcoming: readonly GameEvent[] = []) =>
    sounds?.animate(event, {
      previous: null,
      next: {
        config: {
          gameId: "g",
          startingCash: 0,
          startSalary: 0,
          roundLimit: 1,
        },
        players: [],
      },
      upcoming,
      salary: false,
      playbackRate: 1,
      reducedMotion: false,
    } as unknown as AnimationContext);

  const stop = audio.startAudio(() => [0]);
  await flushMicrotasks();

  return {
    ...env,
    play,
    stop,
    previewEffect: audio.previewEffect,
    mute: (muted: boolean) => updateSettings({ muted }),
    setSound: (sound: boolean) => updateSettings({ sound }),
    hide: (hidden: boolean) => {
      page.hidden = hidden;
      page.dispatchEvent(new Event("visibilitychange"));
    },
  };
}

const walk: GameEvent = {
  type: "PlayerMoved",
  seat: 0,
  from: 1,
  position: 9,
  steps: 8,
} as GameEvent;
const end = { type: "GameOver" } as GameEvent;

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe.each(["mute", "hide"] as const)("to %s the game", (silence) => {
  it("stops the sound that is playing", async () => {
    const game = await setup();
    game.play(end);
    expect(game.started).toEqual(["victory"]);
    await vi.advanceTimersByTimeAsync(1_000);
    game[silence](true);
    await vi.advanceTimersByTimeAsync(AUDIO_TIMING.cut + 20);
    expect(game.stopped).toEqual(["victory"]);
    game.stop();
  });

  it("drops the knocks of a pawn on its way, even once sound is back", async () => {
    const game = await setup();
    game.play(walk);
    await vi.advanceTimersByTimeAsync(700);
    const knocks = game.started.length;
    expect(knocks).toBeGreaterThan(0);
    game[silence](true);
    await vi.advanceTimersByTimeAsync(100);
    game[silence](false);
    await vi.advanceTimersByTimeAsync(5_000);
    expect(game.started).toHaveLength(knocks);
    game.stop();
  });

  it("plays nothing new meanwhile", async () => {
    const game = await setup();
    game[silence](true);
    game.play(end);
    await vi.advanceTimersByTimeAsync(1_000);
    expect(game.started).toEqual([]);
    game.stop();
  });
});

it("waits for the plane of one's own flight when its file is still loading", async () => {
  const game = await setup({ outcomes: { travel: { kind: "pending" } } });
  const leave: GameEvent = {
    type: "TravelOptionChanged",
    seat: 0,
    available: false,
  };
  game.play(leave, [walk]);
  await vi.advanceTimersByTimeAsync(250);
  expect(game.started).toEqual([]);
  game.release("travel");
  await flushMicrotasks();
  await vi.advanceTimersByTimeAsync(AUDIO_TIMING.retry);
  expect(game.started).toEqual(["travel"]);
  game.stop();
});

it("does not open a music Audio element when saved settings have music disabled", async () => {
  const game = await setup({ savedSettings: { music: false, sound: true } });
  expect(game.openedMusic).toEqual([]);
  expect(game.fetchedUrls.some((url) => url.endsWith(".webm"))).toBe(true);
  game.stop();
});

it("does not fetch any effect .webm URL when saved settings have sound disabled", async () => {
  const game = await setup({ savedSettings: { sound: false, music: true } });
  expect(game.fetchedUrls).toEqual([]);
  expect(game.openedMusic.length).toBeGreaterThan(0);
  game.stop();
});

it("falls back quietly when fetch rejects, returns HTTP 500, or decodeAudioData fails", async () => {
  const game = await setup({
    outcomes: {
      buy: { kind: "reject" },
      sell: { kind: "http-error", status: 500 },
      rent: { kind: "decode-error" },
    },
  });
  expect(() =>
    game.play({
      type: "PropertyBought",
      seat: 0,
      tile: 1,
      level: 0,
      amount: 60_000,
    }),
  ).not.toThrow();
  expect(() =>
    game.play({ type: "PropertySold", seat: 0, tile: 1, amount: 60_000 }),
  ).not.toThrow();
  expect(() =>
    game.play({
      type: "RentPaid",
      seat: 1,
      owner: 0,
      tile: 1,
      amount: 30_000,
    }),
  ).not.toThrow();
  expect(game.started).toEqual([]);

  game.play(end);
  expect(game.started).toEqual(["victory"]);
  game.stop();
});

describe("previewEffect", () => {
  it("returns quietly when unloaded or muted and plays when loaded and enabled", async () => {
    const game = await setup({ outcomes: { buy: { kind: "pending" } } });
    // Unloaded ("buy" is still pending): returns quietly.
    expect(() => game.previewEffect("buy")).not.toThrow();
    expect(game.started).toEqual([]);

    // Finish loading "buy".
    game.release("buy");
    await flushMicrotasks();

    // Muted: returns quietly without playing.
    game.mute(true);
    expect(() => game.previewEffect("buy")).not.toThrow();
    expect(game.started).toEqual([]);

    // Sound disabled: returns quietly without playing.
    game.mute(false);
    game.setSound(false);
    expect(() => game.previewEffect("buy")).not.toThrow();
    expect(game.started).toEqual([]);

    // Re-enabled and loaded: plays.
    game.setSound(true);
    await flushMicrotasks();
    game.previewEffect("buy");
    expect(game.started).toEqual(["buy"]);

    // After stop/unload: returns quietly.
    game.stop();
    expect(() => game.previewEffect("buy")).not.toThrow();
    expect(game.started).toEqual(["buy"]);
  });
});
