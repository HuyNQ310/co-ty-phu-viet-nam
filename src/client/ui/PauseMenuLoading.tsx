import { useId } from "react";
import { useLocale } from "../i18n.js";
import Icon from "./Icon.js";
import { handleDialogCancel, useModalDialog } from "./useModalDialog.js";

/**
 * Immediate modal frame shown if PauseMenu's lazy chunk is still loading when
 * opened, so clicks never appear silent while the 3D scene or chunk loads.
 */
export default function PauseMenuLoading({
  settings,
  inGame = false,
  onClose,
}: {
  settings: boolean;
  inGame?: boolean;
  onClose: () => void;
}) {
  const { t } = useLocale();
  const headingId = useId();
  const dialogRef = useModalDialog(true, onClose, { restoreFocus: true });

  return (
    <dialog
      ref={dialogRef}
      className="pause-dialog pause-dialog--loading"
      data-page={settings ? "settings" : "menu"}
      aria-labelledby={headingId}
      aria-busy="true"
      onCancel={handleDialogCancel(onClose)}
    >
      <header className="toy-plate pause-loading-head">
        <h2 id={headingId} className="stroked">
          {settings
            ? t("Réglages", "Settings", "Cài đặt")
            : t("Menu pause", "Pause menu", "Menu tạm dừng")}
        </h2>
        <button
          type="button"
          className="icon-button"
          aria-label={
            inGame
              ? t("Revenir au plateau", "Back to the board", "Trở lại bàn cờ")
              : t("Fermer les réglages", "Close settings", "Đóng cài đặt")
          }
          onClick={onClose}
        >
          <Icon name="close" size={23} />
        </button>
      </header>
      <div className="scene-loading">
        <span className="spinner" />
        {t("Chargement…", "Loading…", "Đang tải…")}
      </div>
    </dialog>
  );
}
