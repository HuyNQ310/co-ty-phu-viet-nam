import { ensureSoundContext } from "../sound.js";
import { audioUrl, SOUND_IDS, type SoundId } from "./catalogue.js";
import { AUDIO_TIMING } from "./mix.js";

type ActiveEffect = {
  source: AudioBufferSourceNode;
  gain: GainNode;
};

let previewHandler: ((sound: SoundId) => void) | null = null;

/** Registers or clears the active preview handler for settings audio tests. */
export function setPreviewHandler(handler: ((sound: SoundId) => void) | null) {
  previewHandler = handler;
}

/** Plays a loaded UI/settings preview effect when sound is enabled. */
export function previewEffect(sound: SoundId) {
  previewHandler?.(sound);
}

function decodeAudio(
  ctx: AudioContext,
  data: ArrayBuffer,
): Promise<AudioBuffer | undefined> {
  return new Promise((resolve) => {
    let settled = false;
    const finish = (buffer: AudioBuffer | undefined) => {
      if (settled) return;
      settled = true;
      resolve(buffer);
    };
    try {
      const maybePromise = ctx.decodeAudioData(
        data,
        (buffer) => finish(buffer),
        () => finish(undefined),
      );
      if (maybePromise && typeof maybePromise.then === "function") {
        maybePromise.then(
          (buffer) => finish(buffer),
          () => finish(undefined),
        );
      }
    } catch {
      finish(undefined);
    }
  });
}

/**
 * Loads and plays sampled sound effects using the shared Web Audio API
 * context with zero external dependencies.
 */
export class EffectsPlayer {
  private buffers = new Map<SoundId, AudioBuffer>();
  private active = new Map<SoundId, ActiveEffect>();
  private stopTimers = new Set<ReturnType<typeof setTimeout>>();
  private ctx: AudioContext | undefined;
  private loaded = false;
  private disposed = false;

  load() {
    if (this.loaded || this.disposed) return;
    const ctx = ensureSoundContext();
    if (!ctx) return;
    this.ctx = ctx;
    this.loaded = true;
    for (const id of SOUND_IDS) void this.loadOne(id, ctx);
  }

  play(sound: SoundId, gain: number, rate: number): number {
    if (this.disposed) return 0;
    const buffer = this.buffers.get(sound);
    if (!buffer) return 0;
    const ctx = this.ctx ?? ensureSoundContext();
    if (!ctx) return 0;
    this.ctx = ctx;
    if (ctx.state === "suspended") void ctx.resume().catch(() => {});
    try {
      const source = ctx.createBufferSource();
      const gainNode = ctx.createGain();
      source.buffer = buffer;
      source.playbackRate.value = rate;
      gainNode.gain.value = gain;
      source.connect(gainNode);
      gainNode.connect(ctx.destination);
      const entry: ActiveEffect = { source, gain: gainNode };
      this.active.set(sound, entry);
      source.onended = () => {
        if (this.active.get(sound) === entry) this.active.delete(sound);
      };
      source.start();
      const safeRate = rate > 0 ? rate : 1;
      return (buffer.duration * 1000) / safeRate;
    } catch {
      return 0;
    }
  }

  stop(sound: SoundId) {
    const entry = this.active.get(sound);
    if (!entry) return;
    this.active.delete(sound);
    const ctx = this.ctx;
    if (ctx) {
      const now = ctx.currentTime;
      try {
        entry.gain.gain.cancelScheduledValues(now);
        entry.gain.gain.setValueAtTime(entry.gain.gain.value, now);
        entry.gain.gain.linearRampToValueAtTime(
          0,
          now + AUDIO_TIMING.cut / 1000,
        );
      } catch {
        // Ignore ramp errors on detached or mock gain nodes.
      }
    }
    const timer = setTimeout(() => {
      this.stopTimers.delete(timer);
      try {
        entry.source.stop();
      } catch {
        // Source may already be stopped.
      }
    }, AUDIO_TIMING.cut);
    this.stopTimers.add(timer);
  }

  dispose() {
    this.disposed = true;
    for (const timer of this.stopTimers) clearTimeout(timer);
    this.stopTimers.clear();
    for (const entry of this.active.values()) {
      try {
        entry.source.stop();
      } catch {
        // Source may already be stopped.
      }
    }
    this.active.clear();
    this.buffers.clear();
    this.ctx = undefined;
  }

  private async loadOne(id: SoundId, ctx: AudioContext) {
    try {
      if (typeof fetch !== "function") return;
      const response = await fetch(audioUrl(id));
      if (!response.ok || this.disposed) return;
      const data = await response.arrayBuffer();
      if (this.disposed) return;
      const buffer = await decodeAudio(ctx, data);
      if (this.disposed || !buffer) return;
      this.buffers.set(id, buffer);
    } catch {
      // Missing or undecodable audio is ignored quietly.
    }
  }
}
