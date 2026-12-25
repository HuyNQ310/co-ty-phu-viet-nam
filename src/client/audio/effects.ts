import {
  DEFAULT_SFX_VOLUME,
  getSettings,
  isSoundEnabled,
} from "../settings/store.js";
import { ensureSoundContext } from "../sound.js";
import { audioUrl, SOUND_IDS, type SoundId } from "./catalogue.js";
import { playFallbackEffect } from "./fallback.js";
import { AUDIO_TIMING, MIX, volumeGain } from "./mix.js";

const RETRY_COOLDOWN = 30_000;

type ActiveEffect =
  | {
      kind: "buffer";
      source: AudioBufferSourceNode;
      gain: GainNode;
    }
  | {
      kind: "fallback";
      stop: () => void;
    };

let previewHandler: ((sound: SoundId) => void) | null = null;

/** Registers or clears the active preview handler for settings audio tests. */
export function setPreviewHandler(handler: ((sound: SoundId) => void) | null) {
  previewHandler = handler;
}

/**
 * Plays a loaded UI/settings preview effect when sound is enabled, optionally
 * falling back to synthesized Web Audio before `startAudio` mounts.
 */
export function previewEffect(sound: SoundId, fallbackIfUnstarted = false) {
  if (previewHandler) {
    previewHandler(sound);
    return;
  }
  if (!fallbackIfUnstarted) return;
  if (
    (typeof document !== "undefined" && document.hidden) ||
    !isSoundEnabled(getSettings())
  )
    return;
  const ctx = ensureSoundContext();
  if (!ctx || ctx.state !== "running") return;
  playFallbackEffect(
    ctx,
    sound,
    MIX.effect * volumeGain(getSettings().sfxVolume ?? DEFAULT_SFX_VOLUME),
    1,
  );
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

function disconnectBufferNodes(
  source?: AudioBufferSourceNode,
  gain?: GainNode,
) {
  if (source) {
    try {
      source.disconnect();
    } catch {
      // Ignore already disconnected source.
    }
  }
  if (gain) {
    try {
      gain.disconnect();
    } catch {
      // Ignore already disconnected gain node.
    }
  }
}

/**
 * Loads and plays sampled sound effects using the shared Web Audio API
 * context with zero external dependencies.
 */
export class EffectsPlayer {
  private buffers = new Map<SoundId, AudioBuffer>();
  private inFlight = new Set<SoundId>();
  private failedAt = new Map<SoundId, number>();
  private unsupported = new Set<SoundId>();
  private active = new Map<SoundId, Set<ActiveEffect>>();
  private stopTimers = new Set<ReturnType<typeof setTimeout>>();
  private ctx: AudioContext | undefined;
  private webmSupported: boolean | undefined;
  private disposed = false;

  isLoading(sound: SoundId): boolean {
    return !this.buffers.has(sound) && this.inFlight.has(sound);
  }

  load() {
    if (this.disposed || !this.canLoadWebm()) return;
    const ctx = this.ctx ?? ensureSoundContext();
    if (!ctx) return;
    this.ctx = ctx;
    const now = Date.now();
    for (const id of SOUND_IDS) {
      if (
        this.buffers.has(id) ||
        this.unsupported.has(id) ||
        this.inFlight.has(id)
      )
        continue;
      const failedTime = this.failedAt.get(id);
      if (failedTime !== undefined && now - failedTime < RETRY_COOLDOWN)
        continue;
      this.inFlight.add(id);
      void this.loadOne(id, ctx);
    }
  }

  play(sound: SoundId, gain: number, rate: number): number {
    if (this.disposed) return 0;
    const ctx = this.ctx ?? ensureSoundContext();
    if (!ctx) return 0;
    this.ctx = ctx;
    if (ctx.state === "suspended") void ctx.resume().catch(() => {});
    if (this.buffers.size + this.unsupported.size < SOUND_IDS.length)
      this.load();
    const buffer = this.buffers.get(sound);
    if (buffer) {
      let createdSource: AudioBufferSourceNode | undefined;
      let createdGain: GainNode | undefined;
      try {
        const safeRate = Number.isFinite(rate) && rate > 0 ? rate : 1;
        const source = ctx.createBufferSource();
        createdSource = source;
        const gainNode = ctx.createGain();
        createdGain = gainNode;
        source.buffer = buffer;
        source.playbackRate.value = safeRate;
        gainNode.gain.value = gain;
        source.connect(gainNode);
        gainNode.connect(ctx.destination);
        const entry: ActiveEffect = {
          kind: "buffer",
          source,
          gain: gainNode,
        };
        source.onended = () => {
          this.untrackActive(sound, entry);
          disconnectBufferNodes(source, gainNode);
        };
        source.start();
        this.trackActive(sound, entry);
        return (buffer.duration * 1000) / safeRate;
      } catch {
        if (createdSource) createdSource.onended = null;
        if (createdSource || createdGain)
          disconnectBufferNodes(createdSource, createdGain);
        return 0;
      }
    }
    const fallback = playFallbackEffect(ctx, sound, gain, rate);
    if (!fallback) return 0;
    const entry: ActiveEffect = { kind: "fallback", stop: fallback.stop };
    this.trackActive(sound, entry);
    const timer = setTimeout(() => {
      this.stopTimers.delete(timer);
      this.untrackActive(sound, entry);
    }, fallback.durationMs + 50);
    this.stopTimers.add(timer);
    return fallback.durationMs;
  }

  stop(sound: SoundId) {
    const entries = this.active.get(sound);
    if (!entries) return;
    this.active.delete(sound);
    const ctx = this.ctx;
    const now = ctx?.currentTime ?? 0;
    for (const entry of entries) {
      if (entry.kind === "fallback") {
        entry.stop();
        continue;
      }
      if (ctx) {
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
        disconnectBufferNodes(entry.source, entry.gain);
      }, AUDIO_TIMING.cut);
      this.stopTimers.add(timer);
    }
  }

  dispose() {
    this.disposed = true;
    for (const timer of this.stopTimers) clearTimeout(timer);
    this.stopTimers.clear();
    for (const entries of this.active.values()) {
      for (const entry of entries) {
        if (entry.kind === "fallback") {
          entry.stop();
          continue;
        }
        try {
          entry.source.stop();
        } catch {
          // Source may already be stopped.
        }
        disconnectBufferNodes(entry.source, entry.gain);
      }
    }
    this.active.clear();
    this.buffers.clear();
    this.inFlight.clear();
    this.failedAt.clear();
    this.unsupported.clear();
    this.webmSupported = undefined;
    this.ctx = undefined;
  }

  private canLoadWebm(): boolean {
    if (this.webmSupported !== undefined) return this.webmSupported;
    if (typeof Audio === "undefined") {
      this.webmSupported = true;
      return true;
    }
    const media = new Audio();
    this.webmSupported =
      typeof media.canPlayType !== "function" ||
      media.canPlayType('audio/webm; codecs="opus"') !== "";
    return this.webmSupported;
  }

  private trackActive(sound: SoundId, entry: ActiveEffect) {
    let entries = this.active.get(sound);
    if (!entries) {
      entries = new Set();
      this.active.set(sound, entries);
    }
    entries.add(entry);
  }

  private untrackActive(sound: SoundId, entry: ActiveEffect) {
    const entries = this.active.get(sound);
    if (!entries) return;
    entries.delete(entry);
    if (entries.size === 0) this.active.delete(sound);
  }

  private async loadOne(id: SoundId, ctx: AudioContext) {
    try {
      if (typeof fetch !== "function") return;
      const response = await fetch(audioUrl(id));
      if (this.disposed) return;
      if (!response.ok) {
        this.failedAt.set(id, Date.now());
        return;
      }
      const data = await response.arrayBuffer();
      if (this.disposed) return;
      const buffer = await decodeAudio(ctx, data);
      if (this.disposed) return;
      if (!buffer) {
        this.failedAt.delete(id);
        this.unsupported.add(id);
        return;
      }
      this.failedAt.delete(id);
      this.buffers.set(id, buffer);
    } catch {
      if (!this.disposed) this.failedAt.set(id, Date.now());
    } finally {
      this.inFlight.delete(id);
    }
  }
}
