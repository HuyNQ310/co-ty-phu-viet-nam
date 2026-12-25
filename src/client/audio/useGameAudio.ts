import { useEffect, useRef } from "react";
import type { Seat } from "../../shared/engine/index.js";
import {
  audioWanted,
  getSettings,
  subscribeSettings,
} from "../settings/store.js";
import { GESTURES } from "./gestures.js";

/**
 * Brings in the audio once the browser allows sound (a first click or key) and
 * the player has not muted it. Until then no sound is downloaded.
 */
export function useGameAudio(localSeats: readonly Seat[]) {
  const seats = useRef(localSeats);
  useEffect(() => {
    seats.current = localSeats;
  });
  useEffect(() => {
    let state: "idle" | "loading" | "started" | "disposed" = "idle";
    let hasGesture = false;
    let stop: (() => void) | undefined;
    const start = () => {
      if (state !== "idle" || !audioWanted(getSettings())) return;
      const activated =
        typeof navigator !== "undefined" && navigator.userActivation
          ? navigator.userActivation.hasBeenActive
          : hasGesture;
      if (!activated) return;
      state = "loading";
      import("./audio.js").then(
        ({ startAudio }) => {
          if (state !== "loading") return;
          state = "started";
          forget();
          stop = startAudio(() => seats.current);
        },
        () => {
          // The game plays on without sound. The next gesture tries again, in
          // the browsers that ask twice for a file they could not fetch.
          if (state === "loading") state = "idle";
        },
      );
    };
    const onGesture = () => {
      hasGesture = true;
      start();
    };
    const unsubscribe = subscribeSettings(start);
    const forget = () => {
      unsubscribe();
      for (const gesture of GESTURES)
        window.removeEventListener(gesture, onGesture, true);
    };
    for (const gesture of GESTURES)
      window.addEventListener(gesture, onGesture, true);
    return () => {
      state = "disposed";
      forget();
      stop?.();
    };
  }, []);
}
