import { afterEach, describe, expect, it, vi } from "vitest";
import type { GameEvent } from "../shared/engine/index.js";
import { SETTINGS_KEY } from "./settings/store.js";

type RecordedNode = {
  kind: "oscillator" | "buffer";
  peakGain: number;
};

function createSoundContextSpy() {
  const nodes: RecordedNode[] = [];
  let state: AudioContextState = "running";

  class FakeAudioParam {
    value = 0;
    private onValue: (value: number) => void;

    constructor(onValue: (value: number) => void) {
      this.onValue = onValue;
    }

    setValueAtTime = vi.fn((value: number) => {
      this.value = value;
      this.onValue(value);
    });
    linearRampToValueAtTime = vi.fn((value: number) => {
      this.value = value;
      this.onValue(value);
    });
    exponentialRampToValueAtTime = vi.fn((value: number) => {
      this.value = value;
      this.onValue(value);
    });
    cancelScheduledValues = vi.fn();
    setTargetAtTime = vi.fn((value: number) => {
      this.value = value;
      this.onValue(value);
    });
  }

  class FakeGainNode {
    peak = 0;
    private backingValue = 1;
    gain: FakeAudioParam;

    constructor() {
      this.gain = new FakeAudioParam((value) => {
        if (value > this.peak) this.peak = value;
      });
      const param = this.gain;
      Object.defineProperty(param, "value", {
        get: () => this.backingValue,
        set: (value: number) => {
          this.backingValue = value;
          if (value > this.peak) this.peak = value;
        },
      });
    }

    connect = vi.fn((target: unknown) => target);
  }

  class FakeFilterNode {
    type: BiquadFilterType = "lowpass";
    frequency = { value: 350 };
    connect = vi.fn((target: unknown) => target);
  }

  class FakeOscillatorNode {
    type: OscillatorType = "sine";
    frequency = new FakeAudioParam(() => {});
    private gainNode: FakeGainNode | null = null;
    connect = vi.fn((target: unknown) => {
      if (target instanceof FakeGainNode) this.gainNode = target;
      return target;
    });
    start = vi.fn(() => {
      nodes.push({ kind: "oscillator", peakGain: this.gainNode?.peak ?? 0 });
    });
    stop = vi.fn();
  }

  class FakeBufferSourceNode {
    buffer: AudioBuffer | null = null;
    private gainNode: FakeGainNode | null = null;
    connect = vi.fn((target: unknown) => {
      if (target instanceof FakeGainNode) this.gainNode = target;
      return target;
    });
    start = vi.fn(() => {
      nodes.push({ kind: "buffer", peakGain: this.gainNode?.peak ?? 0 });
    });
    stop = vi.fn();
  }

  class FakeAudioContext {
    currentTime = 0;
    sampleRate = 44_100;
    destination = {};
    get state(): AudioContextState {
      return state;
    }
    resume = vi.fn(async () => {});
    createOscillator = vi.fn(() => new FakeOscillatorNode());
    createGain = vi.fn(() => new FakeGainNode());
    createBiquadFilter = vi.fn(() => new FakeFilterNode());
    createBuffer = vi.fn(
      (_channels: number, length: number) =>
        ({
          getChannelData: () => new Float32Array(length),
        }) as unknown as AudioBuffer,
    );
    createBufferSource = vi.fn(() => new FakeBufferSourceNode());
  }

  return {
    nodes,
    FakeAudioContext,
    setState: (next: AudioContextState) => {
      state = next;
    },
    clear: () => {
      nodes.length = 0;
    },
  };
}

async function setup(savedSettings?: Record<string, unknown>) {
  vi.resetModules();
  const spy = createSoundContextSpy();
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

  const document = Object.assign(new EventTarget(), {
    documentElement: { dataset: {} as Record<string, string>, lang: "" },
    querySelector: () => null,
    title: "",
    hidden: false,
  });
  const window = Object.assign(new EventTarget(), {
    localStorage: {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => storage.set(key, value),
    },
    matchMedia: () => Object.assign(new EventTarget(), { matches: false }),
  });

  vi.stubGlobal("window", window);
  vi.stubGlobal("document", document);
  vi.stubGlobal("navigator", { languages: ["en-GB"], language: "en-GB" });
  vi.stubGlobal("AudioContext", spy.FakeAudioContext);

  const store = await import("./settings/store.js");
  const sound = await import("./sound.js");
  return { ...spy, store, sound, document };
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const replacedEvents: readonly GameEvent[] = [
  {
    type: "DiceRolled",
    seat: 0,
    dice: [3, 4],
    isDouble: false,
    purpose: "move",
  },
  {
    type: "PropertyBought",
    seat: 0,
    tile: 1,
    level: 0,
    amount: 60_000,
  },
  {
    type: "RentPaid",
    seat: 1,
    owner: 0,
    tile: 1,
    amount: 30_000,
  },
  {
    type: "SalaryPaid",
    seat: 0,
    amount: 400_000,
    cash: 2_400_000,
  },
  {
    type: "ChampionshipChanged",
    host: { tile: 1, multiplier: 2 },
  },
  {
    type: "SentToIsland",
    seat: 0,
    reason: "tile",
  },
  {
    type: "GameOver",
    winner: 0,
    kind: "last-standing",
    standings: [{ seat: 0, netWorth: 2_000_000 }],
  },
];

const keptEvents: readonly GameEvent[] = [
  {
    type: "TaiXiuRolled",
    seat: 0,
    tile: 20,
    side: "tai",
    dice: [4, 5, 6],
    won: true,
    amount: 100_000,
  },
  {
    type: "PropertyUpgraded",
    seat: 0,
    tile: 1,
    level: 2,
    amount: 50_000,
    free: false,
  },
  {
    type: "BoughtOut",
    seat: 1,
    previousOwner: 0,
    tile: 1,
    amount: 100_000,
  },
  {
    type: "MoneyTransferred",
    from: 0,
    to: null,
    amount: 50_000,
    reason: "Tax",
  },
  {
    type: "CardDrawn",
    seat: 0,
    card: "Windfall",
    kept: false,
  },
  {
    type: "CardUsed",
    seat: 0,
    card: "Escape",
  },
  {
    type: "WorldEventChanged",
    event: null,
    nextEventRound: 5,
  },
  {
    type: "LeftIsland",
    seat: 0,
    method: "paid",
  },
  {
    type: "PowerCut",
    seat: 0,
    tile: 1,
    untilLap: 3,
  },
  {
    type: "ShieldRaised",
    seat: 0,
    tile: 1,
  },
  {
    type: "ShieldBroken",
    seat: 0,
    tile: 1,
  },
  {
    type: "PlayerBankrupt",
    seat: 0,
    creditor: null,
    writtenOff: 0,
    turnOrder: [1, 2],
    roundSeatsRemaining: [1, 2],
  },
];

describe("synthesized Web Audio helpers", () => {
  it("does not export syncMusic, soundStep, or playYourTurnChime", async () => {
    const { sound } = await setup();
    const exports = Object.keys(sound);
    expect(exports).not.toContain("syncMusic");
    expect(exports).not.toContain("soundStep");
    expect(exports).not.toContain("playYourTurnChime");
  });

  it("does not play Web Audio tones for events replaced by sampled audio", async () => {
    const { sound, nodes } = await setup();
    sound.unlockSound();

    for (const event of replacedEvents) {
      sound.soundCue(event);
      sound.soundCue(event.type);
    }

    expect(nodes).toEqual([]);
  });

  it("plays Web Audio tones for kept special and regional events", async () => {
    const { sound, nodes, clear } = await setup();
    sound.unlockSound();

    for (const event of keptEvents) {
      clear();
      sound.soundCue(event);
      expect(nodes.length).toBeGreaterThan(0);
    }
  });

  it.each([
    { label: "sound: false", patch: { sound: false } },
    { label: "muted: true", patch: { muted: true } },
  ])("silences every helper when $label", async ({ patch }) => {
    const { sound, store, nodes, clear } = await setup();
    sound.unlockSound();
    clear();

    store.updateSettings(patch);
    sound.unlockSound();
    for (const event of keptEvents) sound.soundCue(event);
    sound.soundUi("click");
    sound.soundUi("card-open");
    sound.soundTick(3);
    sound.soundReaction("bomb");
    sound.cheerCue("applause");
    sound.cheerCue("cheer");
    sound.speakGreeting("Ha Noi", "north");
    sound.playPoliceSiren();
    sound.playPrisonClang();
    sound.playFreedomFanfare();

    expect(nodes).toEqual([]);
  });

  it("scales output gain monotonically with sfxVolume and produces no nodes at 0", async () => {
    const { sound, store, nodes, clear } = await setup();
    sound.unlockSound();

    store.updateSettings({ sfxVolume: 0 });
    clear();
    sound.soundUi("click");
    sound.soundTick(2);
    sound.soundReaction("kiss");
    sound.cheerCue("cheer");
    sound.speakGreeting("Hue", "central");
    sound.playPoliceSiren();
    sound.playPrisonClang();
    sound.playFreedomFanfare();
    expect(nodes).toEqual([]);

    const measurePeak = (sfxVolume: number) => {
      store.updateSettings({ sfxVolume });
      clear();
      sound.soundCue({
        type: "ShieldRaised",
        seat: 0,
        tile: 1,
      });
      return Math.max(...nodes.map((node) => node.peakGain));
    };

    const low = measurePeak(0.25);
    const mid = measurePeak(0.5);
    const high = measurePeak(1);
    expect(low).toBeGreaterThan(0);
    expect(mid).toBeGreaterThan(low);
    expect(high).toBeGreaterThan(mid);
  });
});
