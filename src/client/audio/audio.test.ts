import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { GameEvent, PublicState } from "../../shared/engine/index.js";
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

function createMockAudioEnv(
  savedSettings?: Record<string, unknown>,
  {
    canPlayType = (type: string) =>
      type === 'audio/webm; codecs="opus"' ? "probably" : "",
    contextState = "running",
  }: {
    canPlayType?: (type: string) => CanPlayTypeResult;
    contextState?: AudioContextState;
  } = {},
) {
  const started: string[] = [];
  const stopped: string[] = [];
  const openedMusic: string[] = [];
  const musicMedia: FakeAudio[] = [];
  const fetchedUrls: string[] = [];
  const disconnectedNodes: unknown[] = [];
  const outcomes = new Map<string, FetchOutcome>();
  const pendingReleases = new Map<string, () => void>();
  const bufferOwners = new WeakMap<ArrayBuffer, string>();
  const decodedBuffers = new WeakMap<FakeBuffer, string>();
  let nextStartError: Error | null = null;

  class FakeAudio extends EventTarget {
    src: string | null;
    volume = 0;
    paused = true;
    ended = false;
    readyState = 4;
    duration = 180;
    currentTime = 0;

    constructor(src?: string) {
      super();
      this.src = src ?? null;
      if (src) {
        openedMusic.push(src);
        musicMedia.push(this);
      }
    }

    canPlayType(type: string): CanPlayTypeResult {
      return canPlayType(type);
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
    disconnect = vi.fn(() => {
      disconnectedNodes.push(this);
    });
  }

  class FakeBufferSource {
    buffer: FakeBuffer | null = null;
    playbackRate = { value: 1 };
    onended: (() => void) | null = null;
    connect = vi.fn((target: unknown) => target);
    disconnect = vi.fn(() => {
      disconnectedNodes.push(this);
    });
    addEventListener = vi.fn();
    removeEventListener = vi.fn();
    start = vi.fn(() => {
      if (nextStartError) {
        const error = nextStartError;
        nextStartError = null;
        throw error;
      }
      const sound = this.buffer ? decodedBuffers.get(this.buffer) : undefined;
      if (sound) started.push(sound);
    });
    stop = vi.fn(() => {
      const sound = this.buffer ? decodedBuffers.get(this.buffer) : undefined;
      if (sound) stopped.push(sound);
    });
  }

  class FakeOscillatorNode {
    type: OscillatorType = "sine";
    frequency = {
      value: 440,
      setValueAtTime: vi.fn(),
      linearRampToValueAtTime: vi.fn(),
      exponentialRampToValueAtTime: vi.fn(),
    };
    onended: (() => void) | null = null;
    connect = vi.fn((target: unknown) => target);
    disconnect = vi.fn(() => {
      disconnectedNodes.push(this);
    });
    start = vi.fn();
    stop = vi.fn();
  }

  const oscillators: FakeOscillatorNode[] = [];
  const createdSources: FakeBufferSource[] = [];
  const createdGains: FakeGainNode[] = [];

  class FakeAudioContext {
    state: AudioContextState = contextState;
    currentTime = 0;
    destination = {};
    resume = vi.fn(async () => {});
    close = vi.fn(async () => {});
    createGain = vi.fn(() => {
      const node = new FakeGainNode();
      createdGains.push(node);
      return node;
    });
    createBufferSource = vi.fn(() => {
      const source = new FakeBufferSource();
      createdSources.push(source);
      return source;
    });
    createOscillator = vi.fn(() => {
      const osc = new FakeOscillatorNode();
      oscillators.push(osc);
      return osc;
    });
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
    musicMedia,
    fetchedUrls,
    oscillators,
    createdSources,
    createdGains,
    disconnectedNodes,
    decodedBuffers,
    outcomes,
    release: (sound: string) => {
      outcomes.set(sound, { kind: "ok" });
      pendingReleases.get(sound)?.();
      pendingReleases.delete(sound);
    },
    failNextStart: (error = new Error("start failed")) => {
      nextStartError = error;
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

async function setupEnv({
  savedSettings,
  outcomes = {},
  canPlayType,
  contextState,
}: {
  savedSettings?: Record<string, unknown>;
  outcomes?: Record<string, FetchOutcome>;
  canPlayType?: (type: string) => CanPlayTypeResult;
  contextState?: AudioContextState;
} = {}) {
  vi.resetModules();
  const env = createMockAudioEnv(savedSettings, { canPlayType, contextState });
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

  const { updateSettings } = await import("../settings/store.js");
  return { env, page, updateSettings };
}

async function setup({
  savedSettings,
  outcomes = {},
  canPlayType,
  contextState,
}: {
  savedSettings?: Record<string, unknown>;
  outcomes?: Record<string, FetchOutcome>;
  canPlayType?: (type: string) => CanPlayTypeResult;
  contextState?: AudioContextState;
} = {}) {
  const { env, page, updateSettings } = await setupEnv({
    savedSettings,
    outcomes,
    canPlayType,
    contextState,
  });

  const { director } = await import("../director/director.js");
  const audio = await import("./audio.js");
  let sounds: SceneAnimator | undefined;
  vi.spyOn(director, "registerPresenter").mockImplementation((presenter) => {
    sounds = presenter;
    return () => {};
  });
  const play = (
    event: GameEvent,
    upcoming: readonly GameEvent[] = [],
    contextPatch: Partial<AnimationContext> = {},
  ) =>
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
      ...contextPatch,
    } as unknown as AnimationContext);

  const stop = audio.startAudio(() => [0]);
  await flushMicrotasks();

  return {
    ...env,
    play,
    stop,
    previewEffect: audio.previewEffect,
    playTurnChime: audio.playTurnChime,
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

it("plays fallback oscillators when fetch rejects, returns HTTP 500, or decodeAudioData fails", async () => {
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
  expect(game.oscillators.length).toBeGreaterThan(0);
  expect(game.oscillators.every((osc) => osc.start.mock.calls.length > 0)).toBe(
    true,
  );

  game.play(end);
  expect(game.started).toEqual([]);
  vi.advanceTimersByTime(600);
  expect(game.started).toEqual(["victory"]);
  game.stop();
});

describe("previewEffect", () => {
  it("plays fallback while unloaded, stays silent when muted/disabled, and plays buffer once loaded", async () => {
    const game = await setup({ outcomes: { buy: { kind: "pending" } } });
    // Unloaded ("buy" is still pending): plays fallback oscillator immediately.
    expect(() => game.previewEffect("buy")).not.toThrow();
    expect(game.started).toEqual([]);
    expect(game.oscillators.length).toBeGreaterThan(0);
    const fallbackCount = game.oscillators.length;

    // Finish loading "buy".
    game.release("buy");
    await flushMicrotasks();

    // Muted: returns quietly without playing buffer or oscillator.
    game.mute(true);
    expect(() => game.previewEffect("buy")).not.toThrow();
    expect(game.started).toEqual([]);
    expect(game.oscillators).toHaveLength(fallbackCount);

    // Sound disabled: returns quietly without playing buffer or oscillator.
    game.mute(false);
    game.setSound(false);
    expect(() => game.previewEffect("buy")).not.toThrow();
    expect(game.started).toEqual([]);
    expect(game.oscillators).toHaveLength(fallbackCount);

    // Re-enabled and loaded: plays real buffer with no extra fallback oscillator.
    game.setSound(true);
    await flushMicrotasks();
    game.previewEffect("buy");
    expect(game.started).toEqual(["buy"]);
    expect(game.oscillators).toHaveLength(fallbackCount);

    // After stop/unload: returns quietly without playing buffer or oscillator.
    game.stop();
    expect(() => game.previewEffect("buy")).not.toThrow();
    expect(game.started).toEqual(["buy"]);
    expect(game.oscillators).toHaveLength(fallbackCount);
  });

  it("supports fallback-if-unstarted before startAudio() when sound is enabled", async () => {
    const { env, updateSettings } = await setupEnv();
    const { previewEffect } = await import("./audio.js");

    previewEffect("buy", true);
    expect(env.started).toEqual([]);
    expect(env.oscillators.length).toBeGreaterThan(0);
    const count = env.oscillators.length;

    updateSettings({ muted: true });
    previewEffect("buy", true);
    expect(env.oscillators).toHaveLength(count);

    updateSettings({ muted: false, sound: false });
    previewEffect("buy", true);
    expect(env.oscillators).toHaveLength(count);
  });
});

it("retries failed effect downloads after the 30_000 ms cooldown and plays the real buffer on success", async () => {
  const game = await setup({
    outcomes: { buy: { kind: "http-error", status: 500 } },
  });
  const buyFetches = () =>
    game.fetchedUrls.filter((url) => url.endsWith("/buy.webm")).length;

  expect(buyFetches()).toBe(1);
  game.play({
    type: "PropertyBought",
    seat: 0,
    tile: 1,
    level: 0,
    amount: 60_000,
  });
  expect(game.started).toEqual([]);
  expect(buyFetches()).toBe(1);

  await vi.advanceTimersByTimeAsync(20_000);
  game.play({
    type: "PropertyBought",
    seat: 0,
    tile: 2,
    level: 0,
    amount: 60_000,
  });
  await flushMicrotasks();
  expect(buyFetches()).toBe(1);

  await vi.advanceTimersByTimeAsync(10_000);
  game.outcomes.set("buy", { kind: "ok" });
  game.play({
    type: "PropertyBought",
    seat: 0,
    tile: 3,
    level: 0,
    amount: 60_000,
  });
  await flushMicrotasks();
  expect(buyFetches()).toBe(2);

  game.previewEffect("buy");
  expect(game.started).toEqual(["buy"]);
  game.stop();
});

it("stops all overlapping copies of the same sound in EffectsPlayer.stop()", async () => {
  const { env } = await setupEnv();
  const { EffectsPlayer } = await import("./effects.js");
  const player = new EffectsPlayer();
  player.load();
  await flushMicrotasks();

  player.play("buy", 1, 1);
  player.play("buy", 1, 1);
  const buySources = env.createdSources.filter(
    (source) =>
      source.buffer !== null && env.decodedBuffers.get(source.buffer) === "buy",
  );
  expect(buySources).toHaveLength(2);

  player.stop("buy");
  await vi.advanceTimersByTimeAsync(AUDIO_TIMING.cut);
  expect(buySources[0]?.stop).toHaveBeenCalledTimes(1);
  expect(buySources[1]?.stop).toHaveBeenCalledTimes(1);
  player.dispose();
});

it("disconnects both source and gainNode in source.onended", async () => {
  const { env } = await setupEnv();
  const { EffectsPlayer } = await import("./effects.js");
  const player = new EffectsPlayer();
  player.load();
  await flushMicrotasks();

  const sourceIndex = env.createdSources.length;
  const gainIndex = env.createdGains.length;
  player.play("buy", 1, 1);
  const source = env.createdSources[sourceIndex];
  const gain = env.createdGains[gainIndex];

  expect(source).toBeDefined();
  expect(gain).toBeDefined();
  expect(source?.disconnect).not.toHaveBeenCalled();
  expect(gain?.disconnect).not.toHaveBeenCalled();

  source?.onended?.();
  expect(source?.disconnect).toHaveBeenCalledTimes(1);
  expect(gain?.disconnect).toHaveBeenCalledTimes(1);
  expect(env.disconnectedNodes).toContain(source);
  expect(env.disconnectedNodes).toContain(gain);
  player.dispose();
});

it("pauses music immediately when the tab becomes hidden", async () => {
  const game = await setup();
  expect(game.musicMedia[0]?.paused).toBe(false);

  game.hide(true);
  expect(game.musicMedia[0]?.paused).toBe(true);
  expect(game.musicMedia[0]?.volume).toBe(0);
  game.stop();
});

describe("playTurnChime", () => {
  const humanPlayersState = (activeSeat: number) =>
    ({
      config: {
        gameId: "g",
        startingCash: 0,
        startSalary: 0,
        roundLimit: 1,
      },
      activeSeat,
      players: [{ seat: 0, control: "human" }],
    }) as unknown as PublicState;

  it("plays the loaded turn buffer or fallback when unloaded, and fires cleanly on first turn and doubles", async () => {
    const unloaded = await setup({ outcomes: { turn: { kind: "pending" } } });
    unloaded.playTurnChime();
    expect(unloaded.started).toEqual([]);
    expect(unloaded.oscillators.length).toBeGreaterThan(0);
    unloaded.stop();

    const loaded = await setup();
    // First turn
    loaded.playTurnChime();
    expect(loaded.started).toEqual(["turn"]);

    // Doubles: TurnAdvanced stays on seat 0 (silent in cuesFor), then playTurnChime fires after repeatGap.
    await vi.advanceTimersByTimeAsync(AUDIO_TIMING.repeatGap);
    loaded.play(
      {
        type: "TurnAdvanced",
        activeSeat: 0,
        round: 1,
        roundSeatsRemaining: [],
      },
      [],
      { previous: humanPlayersState(0), next: humanPlayersState(0) },
    );
    expect(loaded.started).toEqual(["turn"]);
    loaded.playTurnChime();
    expect(loaded.started).toEqual(["turn", "turn"]);
    loaded.stop();
  });

  it("deduplicates with a recent TurnAdvanced event within repeatGap", async () => {
    const game = await setup();
    game.play(
      {
        type: "TurnAdvanced",
        activeSeat: 0,
        round: 2,
        roundSeatsRemaining: [],
      },
      [],
      { previous: humanPlayersState(1), next: humanPlayersState(0) },
    );
    expect(game.started).toEqual(["turn"]);

    await vi.advanceTimersByTimeAsync(200);
    game.playTurnChime();
    expect(game.started).toEqual(["turn"]);

    await vi.advanceTimersByTimeAsync(AUDIO_TIMING.repeatGap);
    game.playTurnChime();
    expect(game.started).toEqual(["turn", "turn"]);
    game.stop();
  });

  it("plays the turn chime exactly once when TurnAdvanced waits behind another effect", async () => {
    const game = await setup();
    game.play({
      type: "PropertyBought",
      seat: 1,
      tile: 1,
      level: 0,
      amount: 60_000,
    });
    expect(game.started).toEqual(["buy"]);

    await vi.advanceTimersByTimeAsync(100);
    game.play(
      {
        type: "TurnAdvanced",
        activeSeat: 0,
        round: 2,
        roundSeatsRemaining: [],
      },
      [],
      { previous: humanPlayersState(1), next: humanPlayersState(0) },
    );
    game.playTurnChime();
    expect(game.started).toEqual(["buy"]);

    await vi.advanceTimersByTimeAsync(
      AUDIO_TIMING.minimumHeard + AUDIO_TIMING.cut,
    );
    expect(game.started).toEqual(["buy", "turn"]);
    expect(game.stopped).toContain("buy");

    await vi.advanceTimersByTimeAsync(2_000);
    expect(game.started).toEqual(["buy", "turn"]);
    game.stop();
  });
});

it("stays silent for music with no requests and keeps generated effects when WebM/Opus is unsupported", async () => {
  const game = await setup({
    canPlayType: (type) =>
      type === 'audio/mp4; codecs="mp4a.40.2"' ? "probably" : "",
  });
  await vi.advanceTimersByTimeAsync(15_000);
  expect(game.openedMusic).toEqual([]);
  expect(game.fetchedUrls).toEqual([]);

  game.play({
    type: "PropertyBought",
    seat: 0,
    tile: 1,
    level: 0,
    amount: 60_000,
  });
  expect(game.started).toEqual([]);
  expect(game.oscillators.length).toBeGreaterThan(0);
  expect(game.fetchedUrls).toEqual([]);
  game.stop();
});

it("does not re-fetch effects after decodeAudioData fails on HTTP 200", async () => {
  const game = await setup({
    outcomes: { rent: { kind: "decode-error" } },
  });
  const rentFetches = () =>
    game.fetchedUrls.filter((url) => url.endsWith("/rent.webm")).length;

  expect(rentFetches()).toBe(1);
  game.play({
    type: "RentPaid",
    seat: 1,
    owner: 0,
    tile: 1,
    amount: 30_000,
  });
  expect(game.started).toEqual([]);
  expect(game.oscillators.length).toBeGreaterThan(0);

  await vi.advanceTimersByTimeAsync(35_000);
  game.play({
    type: "RentPaid",
    seat: 1,
    owner: 0,
    tile: 1,
    amount: 30_000,
  });
  await flushMicrotasks();
  expect(rentFetches()).toBe(1);
  game.stop();
});

it("cleans up nodes, avoids active leaks when source.start() throws, and clamps non-positive playbackRate", async () => {
  const { env } = await setupEnv();
  const { EffectsPlayer } = await import("./effects.js");
  const player = new EffectsPlayer();
  player.load();
  await flushMicrotasks();

  const okIdx = env.createdSources.length;
  expect(player.play("buy", 1, 0)).toBe(5_000);
  expect(env.createdSources[okIdx]?.playbackRate.value).toBe(1);

  env.failNextStart();
  const failedSourceIdx = env.createdSources.length;
  const failedGainIdx = env.createdGains.length;
  expect(player.play("buy", 1, -2)).toBe(0);
  const failedSource = env.createdSources[failedSourceIdx];
  const failedGain = env.createdGains[failedGainIdx];
  expect(failedSource?.playbackRate.value).toBe(1);
  expect(failedSource?.disconnect).toHaveBeenCalledTimes(1);
  expect(failedGain?.disconnect).toHaveBeenCalledTimes(1);

  player.stop("buy");
  await vi.advanceTimersByTimeAsync(AUDIO_TIMING.cut);
  expect(failedSource?.stop).not.toHaveBeenCalled();
  player.dispose();
});

it("reclaims music on window focus after yielding to another visible tab", async () => {
  const channels: {
    deliver: (data: unknown) => void;
    sent: unknown[];
  }[] = [];
  class FakeChannel extends EventTarget {
    sent: unknown[] = [];
    constructor() {
      super();
      channels.push(this);
    }
    postMessage(data: unknown) {
      this.sent.push(data);
    }
    deliver(data: unknown) {
      this.dispatchEvent(Object.assign(new Event("message"), { data }));
    }
    close() {}
  }
  const { env, page, updateSettings } = await setupEnv();
  vi.stubGlobal("BroadcastChannel", FakeChannel);
  const { director } = await import("../director/director.js");
  vi.spyOn(director, "registerPresenter").mockImplementation(() => () => {});
  const { startAudio } = await import("./audio.js");

  updateSettings({ music: true });
  const stop = startAudio(() => [0]);
  await flushMicrotasks();
  expect(env.musicMedia[0]?.paused).toBe(false);
  expect(page.hidden).toBe(false);

  const channel = channels[0];
  expect(channel).toBeDefined();
  channel?.deliver({ type: "claim", id: "other-tab" });
  expect(env.musicMedia[0]?.paused).toBe(true);

  const sentBeforeFocus = channel?.sent.length ?? 0;
  window.dispatchEvent(new Event("focus"));
  await flushMicrotasks();
  expect(env.musicMedia[0]?.paused).toBe(false);
  expect(channel?.sent.length).toBeGreaterThan(sentBeforeFocus);

  stop();
});

it("does not schedule fallback oscillators when AudioContext is suspended before startAudio()", async () => {
  const { env } = await setupEnv({ contextState: "suspended" });
  const { playTurnChime, previewEffect } = await import("./audio.js");

  playTurnChime();
  previewEffect("buy", true);
  expect(env.oscillators).toEqual([]);
});
