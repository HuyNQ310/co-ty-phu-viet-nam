import type { GameEvent } from "../shared/engine/index.js";
import type { Cheer } from "../shared/protocol/index.js";
import { getSettings } from "./settings/store.js";

let context: AudioContext | undefined;
export function unlockSound() {
  if (!getSettings().sound || typeof AudioContext === "undefined") return;
  try {
    context ??= new AudioContext();
    if (context.state === "suspended") void context.resume().catch(() => {});
  } catch {
    /* Sound is optional on devices without audio output. */
  }
}
const melodies: Partial<Record<GameEvent["type"], number[]>> = {
  DiceRolled: [180, 248, 165, 320],
  PropertyBought: [523, 659, 784],
  PropertyUpgraded: [523, 659, 784, 1047],
  RentPaid: [784, 523, 392],
  SalaryPaid: [988, 1319],
  SentToIsland: [392, 294, 196],
  ChampionshipChanged: [523, 784, 880, 1047, 1319],
  GameOver: [523, 659, 784, 1047, 784, 1047],
};
export function soundCue(type: GameEvent["type"]) {
  const ctx = context,
    notes = melodies[type];
  if (!ctx || !notes || !getSettings().sound || document.hidden) return;
  const dice = type === "DiceRolled";
  notes.forEach((hz, i) => {
    const start = ctx.currentTime + i * (dice ? 0.055 : 0.093),
      end = start + (dice ? 0.048 : 0.23);
    const tone = ctx.createOscillator(),
      gain = ctx.createGain();
    tone.type = dice ? "triangle" : "sine";
    tone.frequency.value = hz;
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(0.072, start + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, end);
    tone.connect(gain).connect(ctx.destination);
    tone.start(start);
    tone.stop(end + 0.01);
  });
}

const cheerNotes: Record<Cheer, number[]> = {
  applause: [],
  cheer: [392, 523, 659, 784],
  confetti: [659, 880, 1175],
  spotlight: [330, 494],
  gasp: [440, 587],
  boo: [196, 175],
};
/** Crowd sounds for a viewer's cheer; a bigger crowd plays louder, never longer. */
export function cheerCue(kind: Cheer, intensity = 1) {
  const ctx = context;
  if (!ctx || !getSettings().sound || document.hidden) return;
  const level = Math.min(0.05 + intensity * 0.01, 0.12);
  if (kind === "applause" || kind === "boo") {
    const length = Math.floor(ctx.sampleRate * 0.6);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    // A steady pseudo-noise keeps the sound the same on every device.
    let seed = 12345;
    for (let i = 0; i < length; i += 1) {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      data[i] = (seed / 4294967296 - 0.5) * (1 - i / length);
    }
    const source = ctx.createBufferSource();
    const gain = ctx.createGain();
    gain.gain.value = level * (kind === "boo" ? 0.7 : 1);
    source.buffer = buffer;
    source.connect(gain).connect(ctx.destination);
    source.start();
    return;
  }
  cheerNotes[kind].forEach((hz, i) => {
    const start = ctx.currentTime + i * 0.09;
    const end = start + 0.2;
    const tone = ctx.createOscillator();
    const gain = ctx.createGain();
    tone.type = "sine";
    tone.frequency.value = hz;
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(level, start + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, end);
    tone.connect(gain).connect(ctx.destination);
    tone.start(start);
    tone.stop(end + 0.01);
  });
}
