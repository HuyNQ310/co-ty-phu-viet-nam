import type { SoundId } from "./catalogue.js";

export type FallbackHandle = {
  durationMs: number;
  stop: () => void;
};

type ScheduledNode = {
  osc: OscillatorNode;
  gain: GainNode;
};

type EffectSpec =
  | {
      kind: "notes";
      notes: readonly number[];
      step: number;
      duration: number;
      wave: OscillatorType;
      gainPeak: number;
    }
  | {
      kind: "sweep";
      fromHz: number;
      toHz: number;
      duration: number;
      wave: OscillatorType;
      gainPeak: number;
      scalePitch?: boolean;
    };

const EFFECTS: Record<SoundId, EffectSpec> = {
  dice: {
    kind: "notes",
    notes: [210, 290, 175, 340, 240],
    step: 0.045,
    duration: 0.045,
    wave: "triangle",
    gainPeak: 0.085,
  },
  "step-1": {
    kind: "sweep",
    fromHz: 360,
    toHz: 140,
    duration: 0.055,
    wave: "sine",
    gainPeak: 0.16,
    scalePitch: true,
  },
  "step-2": {
    kind: "sweep",
    fromHz: 420,
    toHz: 140,
    duration: 0.055,
    wave: "sine",
    gainPeak: 0.16,
    scalePitch: true,
  },
  "step-3": {
    kind: "sweep",
    fromHz: 480,
    toHz: 140,
    duration: 0.055,
    wave: "sine",
    gainPeak: 0.16,
    scalePitch: true,
  },
  buy: {
    kind: "notes",
    notes: [523.25, 659.25, 783.99],
    step: 0.08,
    duration: 0.22,
    wave: "sine",
    gainPeak: 0.08,
  },
  sell: {
    kind: "notes",
    notes: [783.99, 659.25, 523.25],
    step: 0.075,
    duration: 0.2,
    wave: "triangle",
    gainPeak: 0.08,
  },
  rent: {
    kind: "notes",
    notes: [987.77, 1318.51, 783.99],
    step: 0.065,
    duration: 0.18,
    wave: "sine",
    gainPeak: 0.07,
  },
  salary: {
    kind: "notes",
    notes: [783.99, 987.77, 1174.66],
    step: 0.07,
    duration: 0.24,
    wave: "sine",
    gainPeak: 0.08,
  },
  island: {
    kind: "notes",
    notes: [392, 293.66, 196],
    step: 0.11,
    duration: 0.24,
    wave: "sawtooth",
    gainPeak: 0.045,
  },
  travel: {
    kind: "sweep",
    fromHz: 240,
    toHz: 780,
    duration: 0.36,
    wave: "sine",
    gainPeak: 0.08,
  },
  championship: {
    kind: "notes",
    notes: [523.25, 783.99, 880, 1046.5, 1318.51],
    step: 0.08,
    duration: 0.3,
    wave: "triangle",
    gainPeak: 0.085,
  },
  turn: {
    kind: "notes",
    notes: [523.25, 659.25],
    step: 0.09,
    duration: 0.18,
    wave: "triangle",
    gainPeak: 0.22,
  },
  victory: {
    kind: "notes",
    notes: [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5],
    step: 0.095,
    duration: 0.35,
    wave: "triangle",
    gainPeak: 0.095,
  },
};

function disconnectPair(osc: OscillatorNode, gain: GainNode) {
  for (const node of [osc, gain]) {
    try {
      node.disconnect();
    } catch {
      // Ignore already disconnected node.
    }
  }
}

function stopNodes(nodes: readonly ScheduledNode[]) {
  for (const { osc, gain } of nodes) {
    try {
      osc.stop();
    } catch {
      // Oscillator may already have stopped.
    }
    disconnectPair(osc, gain);
  }
}

function scheduleTone(
  ctx: AudioContext,
  created: ScheduledNode[],
  {
    start,
    durSec,
    wave,
    peak,
    attackCap,
    setFrequency,
  }: {
    start: number;
    durSec: number;
    wave: OscillatorType;
    peak: number;
    attackCap: number;
    setFrequency: (osc: OscillatorNode, end: number) => void;
  },
) {
  const end = start + durSec;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = wave;
  setFrequency(osc, end);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.linearRampToValueAtTime(
    peak,
    start + Math.min(attackCap, durSec * 0.3),
  );
  gain.gain.exponentialRampToValueAtTime(0.0001, end);
  osc.onended = () => disconnectPair(osc, gain);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(start);
  osc.stop(end + 0.015);
  created.push({ osc, gain });
}

/**
 * Zero-dependency Web Audio fallback synthesizer mirroring the original
 * generated effects when sampled `.webm` files are still loading or failed.
 */
export function playFallbackEffect(
  ctx: AudioContext,
  sound: SoundId,
  gainScale: number,
  rate = 1,
): FallbackHandle | null {
  if (
    typeof ctx.createOscillator !== "function" ||
    typeof ctx.createGain !== "function"
  )
    return null;
  const scale = Number.isFinite(gainScale) ? Math.max(0, gainScale) : 0;
  if (scale <= 0) return null;
  const safeRate = Number.isFinite(rate) && rate > 0 ? rate : 1;
  const spec = EFFECTS[sound];
  const created: ScheduledNode[] = [];
  let durationSec = 0;

  try {
    const baseTime = ctx.currentTime;
    const peak = Math.max(0.0002, spec.gainPeak * scale);
    if (spec.kind === "notes") {
      const stepSec = spec.step / safeRate;
      const durSec = spec.duration / safeRate;
      spec.notes.forEach((hz, index) => {
        scheduleTone(ctx, created, {
          start: baseTime + index * stepSec,
          durSec,
          wave: spec.wave,
          peak,
          attackCap: 0.008,
          setFrequency: (osc) => {
            osc.frequency.value = hz;
          },
        });
      });
      durationSec = Math.max(0, (spec.notes.length - 1) * stepSec + durSec);
    } else {
      const durSec = spec.scalePitch
        ? spec.duration
        : spec.duration / safeRate;
      const fromHz = spec.scalePitch ? spec.fromHz * safeRate : spec.fromHz;
      const toHz = spec.scalePitch ? spec.toHz * safeRate : spec.toHz;
      scheduleTone(ctx, created, {
        start: baseTime,
        durSec,
        wave: spec.wave,
        peak,
        attackCap: 0.01,
        setFrequency: (osc, end) => {
          osc.frequency.setValueAtTime(Math.max(20, fromHz), baseTime);
          osc.frequency.exponentialRampToValueAtTime(Math.max(20, toHz), end);
        },
      });
      durationSec = durSec;
    }
  } catch {
    stopNodes(created);
    return null;
  }

  return {
    durationMs: Math.max(1, Math.round(durationSec * 1000)),
    stop: () => stopNodes(created),
  };
}
