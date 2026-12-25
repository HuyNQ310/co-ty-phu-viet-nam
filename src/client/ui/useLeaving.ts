import { usePresence } from "motion/react";
import { type RefObject, useLayoutEffect } from "react";

/** The longest of the `leave-` animations. */
export const LEAVE_MS = 160;

/**
 * True once AnimatePresence has let this piece go. It then stays mounted for
 * the `leave-` animations of its stylesheet and not a frame longer.
 */
export function useLeaving(piece: RefObject<HTMLElement | null>): boolean {
  const [present, remove] = usePresence();
  useLayoutEffect(() => {
    const element = piece.current;
    if (present) return;
    if (!element) {
      remove();
      return;
    }
    element.dataset.leaving = "true";
    if (element instanceof HTMLDialogElement) element.close();
    element.inert = true;
    const named = [...element.querySelectorAll("[id]:not(svg *)")].map(
      (part) => [part, part.id] as const,
    );
    for (const [part] of named) part.removeAttribute("id");
    let current = true;
    const exits = element
      .getAnimations({ subtree: true })
      .filter(
        (animation) =>
          animation instanceof CSSAnimation &&
          animation.animationName.startsWith("leave-"),
      )
      .map((animation) => animation.finished);
    void Promise.allSettled(exits).then(() => {
      if (current) remove();
    });
    return () => {
      current = false;
      delete element.dataset.leaving;
      element.inert = false;
      for (const [part, id] of named) part.id = id;
    };
  }, [present, remove, piece]);
  return !present;
}
