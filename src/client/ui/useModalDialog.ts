import type { RefObject, SyntheticEvent } from "react";
import { createElement, useEffect, useRef } from "react";
import { useLocale } from "../i18n.js";

/**
 * Manages modal `<dialog>` open/close state, mouse backdrop-click dismissal,
 * and optional focus restoration when closed.
 */
export function useModalDialog(
  open: boolean,
  onClose: () => void,
  options?: { restoreFocus?: boolean },
): RefObject<HTMLDialogElement | null> {
  const dialog = useRef<HTMLDialogElement>(null);
  const previousFocus = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const restoreFocus = options?.restoreFocus ?? false;

  useEffect(() => {
    const el = dialog.current;
    if (!el) return;

    const closeAndRestore = () => {
      if (typeof el.close === "function" && el.open) el.close();
      else el.removeAttribute("open");
      if (restoreFocus) {
        const target = previousFocus.current;
        previousFocus.current = null;
        if (target?.isConnected) target.focus();
      }
    };

    if (!open) {
      closeAndRestore();
      return;
    }

    if (
      restoreFocus &&
      !previousFocus.current &&
      document.activeElement instanceof HTMLElement
    ) {
      previousFocus.current = document.activeElement;
    }
    if (typeof el.showModal === "function") {
      if (!el.open) el.showModal();
    } else {
      el.setAttribute("open", "");
    }

    // The backdrop click is a mouse shortcut; Escape and the close button cover the keyboard.
    const handleBackdropClick = (event: MouseEvent) => {
      if (event.target === el) onCloseRef.current();
    };
    el.addEventListener("click", handleBackdropClick);
    return () => {
      el.removeEventListener("click", handleBackdropClick);
      closeAndRestore();
    };
  }, [open, restoreFocus]);

  return dialog;
}

export function handleDialogCancel(onClose: () => void) {
  return (event: SyntheticEvent<HTMLDialogElement>) => {
    event.preventDefault();
    onClose();
  };
}

export function EditorLoadErrorText() {
  const { t } = useLocale();
  return createElement(
    "p",
    { role: "alert" },
    t(
      "Impossible d'afficher l'éditeur de personnage.",
      "Could not load the character editor.",
      "Không thể tải trình chỉnh sửa nhân vật.",
    ),
  );
}
