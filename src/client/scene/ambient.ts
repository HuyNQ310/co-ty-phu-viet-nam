import { useThree } from "@react-three/fiber";
import { useEffect, useState } from "react";
import type { PublicState } from "../../shared/engine/index.js";
import { useDirector } from "../director/director.js";

/** Ambient life renders at this rate between game animations. */
const AMBIENT_FRAME_MS = 1000 / 30;

/**
 * Whether the board's idle life plays: the town's traffic and rides, the
 * stadium, airport and the live Concert preview. Low graphics,
 * reduced motion, hidden tabs and a canvas scrolled off screen keep the board
 * still, so an idle page never keeps rendering. While it plays, this one driver
 * keeps the demand-rendered canvas ticking for every ambient component.
 */
export function useAmbientMotion({
  state,
  concertPreview = false,
  preview = false,
  lowGraphics = false,
}: {
  state: PublicState | null;
  concertPreview?: boolean;
  preview?: boolean;
  lowGraphics?: boolean;
}) {
  const { reducedMotion } = useDirector();
  const { invalidate, gl } = useThree();
  const [visible, setVisible] = useState(
    () => document.visibilityState !== "hidden",
  );
  const [onScreen, setOnScreen] = useState(true);
  useEffect(() => {
    const changed = () => setVisible(document.visibilityState !== "hidden");
    document.addEventListener("visibilitychange", changed);
    return () => document.removeEventListener("visibilitychange", changed);
  }, []);
  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver((entries) => {
      const entry = entries.at(-1);
      if (entry) setOnScreen(entry.isIntersecting);
    });
    observer.observe(gl.domElement);
    return () => observer.disconnect();
  }, [gl]);
  const animated =
    !reducedMotion &&
    !lowGraphics &&
    (concertPreview || (!preview && state?.status === "active")) &&
    state?.pause?.kind !== "paused" &&
    visible &&
    onScreen;
  useEffect(() => {
    if (!animated) {
      // One last frame settles everything in its still pose.
      invalidate();
      return;
    }
    const timer = window.setInterval(() => invalidate(), AMBIENT_FRAME_MS);
    return () => window.clearInterval(timer);
  }, [animated, invalidate]);
  return animated;
}
