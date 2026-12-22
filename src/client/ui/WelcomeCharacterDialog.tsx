import { useEffect, useRef } from "react";
import { useLocale } from "../i18n.js";
import { CharacterPicker } from "./Characters.js";
import Icon from "./Icon.js";
import "./WelcomeCharacterDialog.css";

export default function WelcomeCharacterDialog({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { t } = useLocale();
  const dialog = useRef<HTMLDialogElement>(null);
  const previousFocus = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const el = dialog.current;
    if (!el) return;
    if (!open) {
      if (el.open) el.close();
      const target = previousFocus.current;
      previousFocus.current = null;
      if (target?.isConnected) target.focus();
      return;
    }
    if (
      !previousFocus.current &&
      document.activeElement instanceof HTMLElement
    ) {
      previousFocus.current = document.activeElement;
    }
    if (!el.open) el.showModal();
    return () => {
      if (el.open) el.close();
      const target = previousFocus.current;
      previousFocus.current = null;
      if (target?.isConnected) target.focus();
    };
  }, [open]);

  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: the backdrop click is a mouse shortcut; Escape and the close button cover the keyboard.
    <dialog
      ref={dialog}
      className="welcome-character-dialog"
      aria-labelledby="welcome-character-heading"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="welcome-character-top">
        <h2 id="welcome-character-heading">
          {t("Choisir un personnage", "Choose a character", "Chọn nhân vật")}
        </h2>
        <button
          type="button"
          className="icon-button"
          aria-label={t("Fermer", "Close", "Đóng")}
          onClick={onClose}
        >
          <Icon name="close" />
        </button>
      </div>
      <div className="welcome-character-body">
        <CharacterPicker />
      </div>
      <div className="welcome-character-footer">
        <button type="button" className="button primary" onClick={onClose}>
          {t("Terminé", "Done", "Xong")}
        </button>
      </div>
    </dialog>
  );
}
