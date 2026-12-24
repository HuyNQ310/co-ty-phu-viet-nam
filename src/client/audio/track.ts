import { audioUrl, type MusicFormat, type MusicId } from "./catalogue.js";
import { GESTURES } from "./gestures.js";
import type { MusicTrack } from "./music.js";

const RAMP_STEP = 40;
/** HTMLMediaElement.HAVE_FUTURE_DATA: there is something to hear. */
const CAN_PLAY = 3;
const MAX_READY_WAIT = 15_000;

export function pickMusicFormat(
  probe?: (type: string) => string,
): MusicFormat | null {
  let canPlay = probe;
  if (!canPlay) {
    if (typeof Audio === "undefined") return null;
    const media = new Audio();
    if (typeof media.canPlayType !== "function") return "webm";
    canPlay = (type) => media.canPlayType(type);
  }
  if (canPlay('audio/webm; codecs="opus"') !== "") return "webm";
  if (canPlay('audio/mp4; codecs="mp4a.40.2"') !== "") return "m4a";
  return null;
}

/**
 * Streams a piece instead of decoding minutes of audio into memory.
 *
 * Uses a bare media element and never sets `currentTime`: pausing/resuming in
 * place avoids restarting or seeking unnecessarily, and while Cloudflare Workers
 * Static Assets serves HTTP 206 byte ranges, some proxies or dev hosts ignore
 * range requests and seek back to start.
 */
export function openTrack(id: MusicId, onFailure: () => void): MusicTrack {
  const format = pickMusicFormat();
  if (!format) {
    onFailure();
    return {
      play: () => {},
      pause: () => {},
      fade: () => {},
      remaining: () => null,
      unload: () => {},
    };
  }
  const media = new Audio(audioUrl(id, format));
  media.volume = 0;
  let wanted = false;
  let ramp: ReturnType<typeof setInterval> | undefined;

  const forget = () => {
    for (const gesture of GESTURES)
      window.removeEventListener(gesture, start, true);
  };
  const start = () => {
    forget();
    if (!wanted) return;
    media.play().catch((error: unknown) => {
      // The browser still wants a gesture: start at the next one. A pause
      // before the start is no problem, and a broken file has its own event.
      if (!(error instanceof DOMException && error.name === "NotAllowedError"))
        return;
      for (const gesture of GESTURES)
        window.addEventListener(gesture, start, true);
    });
  };
  media.addEventListener("error", onFailure);

  return {
    play: () => {
      wanted = true;
      if (media.paused) start();
    },
    pause: () => {
      wanted = false;
      forget();
      clearInterval(ramp);
      ramp = undefined;
      media.pause();
    },
    // Two overlapping pieces keep a constant power. A piece that comes in waits
    // for its first sound, so a slow connection does not swallow the fade.
    fade: (gain, duration) => {
      clearInterval(ramp);
      ramp = undefined;
      if (duration <= 0) {
        media.volume = gain;
        return;
      }
      const from = media.volume;
      const waitStarted = performance.now();
      let since = waitStarted;
      ramp = setInterval(() => {
        const now = performance.now();
        if (gain > from && media.paused && !wanted) {
          clearInterval(ramp);
          ramp = undefined;
          return;
        }
        const silent = media.paused || media.readyState < CAN_PLAY;
        // A clock set back would ask for a volume the element refuses.
        if (now < since || (gain > from && silent)) {
          if (gain > from && silent && now - waitStarted >= MAX_READY_WAIT) {
            clearInterval(ramp);
            ramp = undefined;
            return;
          }
          since = now;
          return;
        }
        const progress = Math.min(1, (now - since) / duration);
        const angle = (progress * Math.PI) / 2;
        media.volume =
          progress === 1
            ? gain
            : gain > from
              ? from + (gain - from) * Math.sin(angle)
              : gain + (from - gain) * Math.cos(angle);
        if (progress === 1) {
          clearInterval(ramp);
          ramp = undefined;
        }
      }, RAMP_STEP);
    },
    remaining: () => {
      if (media.ended) return 0;
      return !media.paused && Number.isFinite(media.duration)
        ? (media.duration - media.currentTime) * 1000
        : null;
    },
    unload: () => {
      wanted = false;
      forget();
      clearInterval(ramp);
      ramp = undefined;
      media.removeEventListener("error", onFailure);
      media.pause();
      // Dropping the source is what frees the download.
      media.removeAttribute("src");
      media.load();
    },
  };
}
