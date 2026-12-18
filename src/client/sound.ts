import type { GameEvent } from "../shared/engine/index.js";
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
