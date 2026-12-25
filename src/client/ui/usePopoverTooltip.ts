import type {
  KeyboardEvent as ReactKeyboardEvent,
  MouseEvent as ReactMouseEvent,
  PointerEvent as ReactPointerEvent,
  RefObject,
} from "react";
import { useCallback, useEffect, useRef } from "react";

/**
 * Manages a `popover="manual"` tooltip in the browser top layer so ancestor
 * stacking contexts cannot cover or clip it.
 */
export function usePopoverTooltip(
  triggerRef: RefObject<HTMLButtonElement | null>,
  tipRef: RefObject<HTMLDivElement | null>,
  options?: {
    enabled?: () => boolean;
    onShow?: (trigger: HTMLButtonElement, tip: HTMLDivElement) => void;
  },
) {
  const optionsRef = useRef(options);
  optionsRef.current = options;
  const wasOpenTouchRef = useRef(false);

  const isOpen = useCallback(() => {
    const tip = tipRef.current;
    if (!tip) return false;
    try {
      return tip.matches(":popover-open");
    } catch {
      return false;
    }
  }, [tipRef]);

  const hide = useCallback(() => {
    const tip = tipRef.current;
    if (!tip) return;
    try {
      if (tip.matches(":popover-open")) tip.hidePopover();
    } catch {
      // Ignore when the Popover API is unavailable.
    }
  }, [tipRef]);

  const show = useCallback(() => {
    const trigger = triggerRef.current;
    const tip = tipRef.current;
    if (!trigger || !tip) return;
    if (optionsRef.current?.enabled && !optionsRef.current.enabled()) {
      hide();
      return;
    }
    try {
      if (!tip.matches(":popover-open")) tip.showPopover();
    } catch {
      // Ignore when the Popover API is unavailable.
    }
    optionsRef.current?.onShow?.(trigger, tip);
  }, [triggerRef, tipRef, hide]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || !isOpen()) return;
      event.preventDefault();
      event.stopPropagation();
      hide();
      if (document.activeElement === triggerRef.current) {
        triggerRef.current?.blur();
      }
    };
    const handlePointerDown = (event: PointerEvent) => {
      if (!isOpen()) return;
      const target = event.target as Node | null;
      if (
        target &&
        (triggerRef.current?.contains(target) ||
          tipRef.current?.contains(target))
      ) {
        return;
      }
      hide();
    };
    const handleViewportChange = () => {
      if (!isOpen()) return;
      if (optionsRef.current?.enabled && !optionsRef.current.enabled()) {
        hide();
        return;
      }
      if (triggerRef.current && tipRef.current) {
        optionsRef.current?.onShow?.(triggerRef.current, tipRef.current);
      }
    };
    document.addEventListener("keydown", handleKeyDown, true);
    document.addEventListener("pointerdown", handlePointerDown, true);
    window.addEventListener("resize", handleViewportChange);
    window.addEventListener("blur", hide);
    return () => {
      document.removeEventListener("keydown", handleKeyDown, true);
      document.removeEventListener("pointerdown", handlePointerDown, true);
      window.removeEventListener("resize", handleViewportChange);
      window.removeEventListener("blur", hide);
      hide();
    };
  }, [triggerRef, tipRef, isOpen, hide]);

  return {
    onPointerDown: (event: ReactPointerEvent<HTMLButtonElement>) => {
      wasOpenTouchRef.current = event.pointerType === "touch" && isOpen();
    },
    onPointerEnter: (event: ReactPointerEvent<HTMLButtonElement>) => {
      if (event.pointerType !== "touch") show();
    },
    onPointerLeave: (event: ReactPointerEvent<HTMLButtonElement>) => {
      if (
        event.pointerType !== "touch" &&
        document.activeElement !== event.currentTarget
      ) {
        hide();
      }
    },
    onFocus: () => show(),
    onBlur: () => hide(),
    onClick: (event: ReactMouseEvent<HTMLButtonElement>) => {
      if (wasOpenTouchRef.current) {
        wasOpenTouchRef.current = false;
        hide();
        event.currentTarget.blur();
      } else {
        show();
      }
    },
    onKeyDown: (event: ReactKeyboardEvent<HTMLButtonElement>) => {
      if (event.key === "Escape" && isOpen()) {
        event.stopPropagation();
        hide();
        event.currentTarget.blur();
      }
    },
  };
}
