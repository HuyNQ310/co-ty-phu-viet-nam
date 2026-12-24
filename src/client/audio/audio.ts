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
import type { SoundId } from "./catalogue.js";
import { EffectsPlayer, previewEffect, setPreviewHandler } from "./effects.js";
import { GameSounds } from "./game-sounds.js";
import { MIX, volumeGain } from "./mix.js";
import { MusicPlayer } from "./music.js";
import { openTrack } from "./track.js";

function after(delay: number, callback: () => void) {
  const timer = setTimeout(callback, delay);
  return () => clearTimeout(timer);
}

export { previewEffect };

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
  const sounds = new GameSounds(
    {
      play: (sound, gain, rate) => {
        if (soundGain <= 0) return 0;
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
  );

  const preview = (sound: SoundId) => {
    if (soundGain <= 0) return;
    effects.play(sound, MIX.effect * soundGain, 1);
  };
  setPreviewHandler(preview);

  const sync = () => {
    const settings = getSettings();
    const audible = !settings.muted && !document.hidden;
    const soundActive = audible && isSoundEnabled(settings);
    soundGain = soundActive
      ? volumeGain(settings.sfxVolume ?? DEFAULT_SFX_VOLUME)
      : 0;
    if (soundGain > 0) effects.load();
    else sounds.cancel();
    const musicGain =
      MIX.music * volumeGain(settings.musicVolume ?? DEFAULT_MUSIC_VOLUME);
    music.setGain(musicGain);
    music.setActive(audible && isMusicEnabled(settings));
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
  document.addEventListener("visibilitychange", sync);
  return () => {
    setPreviewHandler(null);
    for (const stop of stops) stop();
    document.removeEventListener("visibilitychange", sync);
    music.dispose();
    effects.dispose();
  };
}
