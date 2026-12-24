import type { SoundId } from "./catalogue.js";

export type FallbackHandle = {
  durationMs: number;
  stop: () => void;
};

type ScheduledNode = {
  osc: OscillatorNode;
  gain: GainNode;
};

function disconnectPair(osc: OscillatorNode, gain: GainNode) {
  try {
    osc.disconnect();
  } catch {
    // Ignore already disconnected oscillator.
  }
  try {
    gain.disconnect();
  } catch {
    // Ignore already disconnected gain node.
  }
}

function scheduleNotes(
  ctx: AudioContext,
  created: ScheduledNode[],
  notes: readonly number[],
  scale: number,
  safeRate: number,
  {
    step = 0.09,
    duration = 0.23,
    wave = "sine",
    gainPeak = 0.08,
  }: {
    step?: number;
    duration?: number;
    wave?: OscillatorType;
    gainPeak?: number;
  },
): number {
  const stepSec = step / safeRate;
  const durSec = duration / safeRate;
  const peak = Math.max(0.0002, gainPeak * scale);
  const baseTime = ctx.currentTime;
  notes.forEach((hz, index) => {
    const start = baseTime + index * stepSec;
    const end = start + durSec;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = wave;
    osc.frequency.value = hz;
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(
      peak,
      start + Math.min(0.008, durSec * 0.3),
    );
    gain.gain.exponentialRampToValueAtTime(0.0001, end);
    osc.onended = () => disconnectPair(osc, gain);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(end + 0.015);
    created.push({ osc, gain });
  });
  return Math.max(0, (notes.length - 1) * stepSec + durSec);
}

function scheduleSweep(
  ctx: AudioContext,
  created: ScheduledNode[],
  fromHz: number,
  toHz: number,
  duration: number,
  scale: number,
  safeRate: number,
  wave: OscillatorType = "sine",
  gainPeak = 0.075,
): number {
  const durSec = duration / safeRate;
  const start = ctx.currentTime;
  const end = start + durSec;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = wave;
  osc.frequency.setValueAtTime(Math.max(20, fromHz), start);
  osc.frequency.exponentialRampToValueAtTime(Math.max(20, toHz), end);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.linearRampToValueAtTime(
    Math.max(0.0002, gainPeak * scale),
    start + Math.min(0.01, durSec * 0.3),
  );
  gain.gain.exponentialRampToValueAtTime(0.0001, end);
  osc.onended = () => disconnectPair(osc, gain);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(start);
  osc.stop(end + 0.015);
  created.push({ osc, gain });
  return durSec;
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
  const created: ScheduledNode[] = [];
  let durationSec = 0;

  try {
    switch (sound) {
      case "dice":
        durationSec = scheduleNotes(
          ctx,
          created,
          [210, 290, 175, 340, 240],
          scale,
          safeRate,
          {
            step: 0.045,
            duration: 0.045,
            wave: "triangle",
            gainPeak: 0.085,
          },
        );
        break;
      case "step-1":
      case "step-2":
      case "step-3": {
        const startHz =
          sound === "step-1" ? 360 : sound === "step-2" ? 420 : 480;
        durationSec = scheduleSweep(
          ctx,
          created,
          startHz * safeRate,
          140 * safeRate,
          0.055,
          scale,
          1,
          "sine",
          0.16,
        );
        break;
      }
      case "buy":
        durationSec = scheduleNotes(
          ctx,
          created,
          [523.25, 659.25, 783.99],
          scale,
          safeRate,
          {
            step: 0.08,
            duration: 0.22,
            wave: "sine",
            gainPeak: 0.08,
          },
        );
        break;
      case "sell":
        durationSec = scheduleNotes(
          ctx,
          created,
          [783.99, 659.25, 523.25],
          scale,
          safeRate,
          {
            step: 0.075,
            duration: 0.2,
            wave: "triangle",
            gainPeak: 0.08,
          },
        );
        break;
      case "rent":
        durationSec = scheduleNotes(
          ctx,
          created,
          [987.77, 1318.51, 783.99],
          scale,
          safeRate,
          {
            step: 0.065,
            duration: 0.18,
            wave: "sine",
            gainPeak: 0.07,
          },
        );
        break;
      case "salary":
        durationSec = scheduleNotes(
          ctx,
          created,
          [783.99, 987.77, 1174.66],
          scale,
          safeRate,
          {
            step: 0.07,
            duration: 0.24,
            wave: "sine",
            gainPeak: 0.08,
          },
        );
        break;
      case "island":
        durationSec = scheduleNotes(
          ctx,
          created,
          [392, 293.66, 196],
          scale,
          safeRate,
          {
            step: 0.11,
            duration: 0.24,
            wave: "sawtooth",
            gainPeak: 0.045,
          },
        );
        break;
      case "travel":
        durationSec = scheduleSweep(
          ctx,
          created,
          240,
          780,
          0.36,
          scale,
          safeRate,
          "sine",
          0.08,
        );
        break;
      case "championship":
        durationSec = scheduleNotes(
          ctx,
          created,
          [523.25, 783.99, 880, 1046.5, 1318.51],
          scale,
          safeRate,
          {
            step: 0.08,
            duration: 0.3,
            wave: "triangle",
            gainPeak: 0.085,
          },
        );
        break;
      case "turn":
        durationSec = scheduleNotes(
          ctx,
          created,
          [523.25, 659.25],
          scale,
          safeRate,
          {
            step: 0.09,
            duration: 0.18,
            wave: "triangle",
            gainPeak: 0.22,
          },
        );
        break;
      case "victory":
        durationSec = scheduleNotes(
          ctx,
          created,
          [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5],
          scale,
          safeRate,
          {
            step: 0.095,
            duration: 0.35,
            wave: "triangle",
            gainPeak: 0.095,
          },
        );
        break;
      default: {
        const exhaustive: never = sound;
        return exhaustive;
      }
    }
  } catch {
    for (const { osc, gain } of created) {
      try {
        osc.stop();
      } catch {
        // Ignore stop failures during cleanup.
      }
      disconnectPair(osc, gain);
    }
    return null;
  }

  return {
    durationMs: Math.max(1, Math.round(durationSec * 1000)),
    stop: () => {
      for (const { osc, gain } of created) {
        try {
          osc.stop();
        } catch {
          // Oscillator may already have stopped.
        }
        disconnectPair(osc, gain);
      }
    },
  };
}
