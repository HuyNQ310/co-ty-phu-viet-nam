import type { Seat } from "../../shared/engine/index.js";
import { director } from "../director/director.js";
import {
  DEFAULT_MUSIC_VOLUME,
  DEFAULT_SFX_VOLUME,
  getSettings,
  isMusicEnabled,
  isSoundEnabled,
  subscribeSettings,
} from "../settings/store.js";
import { ensureSoundContext } from "../sound.js";
import type { SoundId } from "./catalogue.js";
import { EffectsPlayer, previewEffect, setPreviewHandler } from "./effects.js";
import { playFallbackEffect } from "./fallback.js";
import { GameSounds } from "./game-sounds.js";
import { MIX, volumeGain } from "./mix.js";
import { MusicPlayer } from "./music.js";
import { createMusicTabGuard } from "./music-tab.js";
import { openTrack } from "./track.js";

function after(delay: number, callback: () => void) {
  const timer = setTimeout(callback, delay);
  return () => clearTimeout(timer);
}

let turnChimeHandler: (() => void) | null = null;

export { previewEffect };

/** Plays the local player's turn alert, deduplicated against `TurnAdvanced`. */
export function playTurnChime() {
  if (turnChimeHandler) {
    turnChimeHandler();
    return;
  }
  if (
    (typeof document !== "undefined" && document.hidden) ||
    !isSoundEnabled(getSettings())
  )
    return;
  const ctx = ensureSoundContext();
  if (!ctx || ctx.state !== "running") return;
  playFallbackEffect(
    ctx,
    "turn",
    MIX.effect * volumeGain(getSettings().sfxVolume ?? DEFAULT_SFX_VOLUME),
    1,
  );
}

/**
 * Starts the music and the game sounds. Loaded after the first interaction, so
 * neither this code nor any audio file weighs on the first screen.
 */
export function startAudio(localSeats: () => readonly Seat[]) {
  const effects = new EffectsPlayer();
  const music = new MusicPlayer({
    open: openTrack,
    after,
    random: Math.random,
  });
  let soundGain = 0;
  let hasTabFocus = typeof document === "undefined" ? true : !document.hidden;
  let musicActive = false;

  const sounds = new GameSounds(
    {
      play: (sound, gain, rate) => {
        if (soundGain <= 0) return 0;
        if (
          sound === "travel" &&
          gain >= MIX.effect &&
          effects.isLoading("travel")
        ) {
          effects.load();
          return 0;
        }
        const length = effects.play(sound, gain * soundGain, rate);
        if (length > 0 && sound === "victory") music.duck(MIX.duck, length);
        return length;
      },
      stop: (sound) => effects.stop(sound),
      now: () => performance.now(),
      after,
      random: Math.random,
    },
    localSeats,
    () => getSettings().boardMap,
  );

  const tabGuard = createMusicTabGuard(() => {
    hasTabFocus = false;
    musicActive = false;
    music.setActive(false, { immediate: true });
  });

  const preview = (sound: SoundId) => {
    if (soundGain <= 0) return;
    effects.play(sound, MIX.effect * soundGain, 1);
  };
  setPreviewHandler(preview);

  turnChimeHandler = () => {
    if (
      soundGain <= 0 ||
      sounds.playedRecently("turn") ||
      sounds.isWaiting("turn")
    )
      return;
    const length = effects.play("turn", MIX.effect * soundGain, 1);
    if (length > 0) sounds.notePlayed("turn");
  };

  const sync = () => {
    const settings = getSettings();
    const hidden = typeof document !== "undefined" && document.hidden;
    const audible = !settings.muted && !hidden;
    const soundActive = audible && isSoundEnabled(settings);
    soundGain = soundActive
      ? volumeGain(settings.sfxVolume ?? DEFAULT_SFX_VOLUME)
      : 0;
    if (soundGain > 0) effects.load();
    else sounds.cancel();
    const musicGain =
      MIX.music * volumeGain(settings.musicVolume ?? DEFAULT_MUSIC_VOLUME);
    music.setGain(musicGain);
    const musicShouldPlay = audible && isMusicEnabled(settings);
    if (musicShouldPlay && hasTabFocus) {
      if (!musicActive) tabGuard.claim();
      musicActive = true;
      music.setActive(true);
    } else {
      musicActive = false;
      music.setActive(false, { immediate: hidden });
    }
  };
  const onFocus = () => {
    if (typeof document !== "undefined" && !document.hidden) hasTabFocus = true;
    sync();
  };
  const follow = () =>
    music.setScene(director.getSnapshot().viewState ? "game" : "lobby");
  follow();
  sync();
  const stops = [
    director.registerPresenter(sounds),
    director.subscribe(follow),
    subscribeSettings(sync),
  ];
  document.addEventListener("visibilitychange", onFocus);
  if (typeof window !== "undefined") window.addEventListener("focus", onFocus);
  return () => {
    turnChimeHandler = null;
    setPreviewHandler(null);
    for (const stop of stops) stop();
    document.removeEventListener("visibilitychange", onFocus);
    if (typeof window !== "undefined")
      window.removeEventListener("focus", onFocus);
    tabGuard.dispose();
    music.dispose();
    effects.dispose();
  };
}
