import { useLocale } from "../i18n.js";
import { CharacterPicker } from "./Characters.js";
import Icon from "./Icon.js";
import { handleDialogCancel, useModalDialog } from "./useModalDialog.js";
import "./WelcomeCharacterDialog.css";

export default function WelcomeCharacterDialog({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { t } = useLocale();
  const dialog = useModalDialog(open, onClose, { restoreFocus: true });

  return (
    <dialog
      ref={dialog}
      className="welcome-character-dialog"
      aria-labelledby="welcome-character-heading"
      onCancel={handleDialogCancel(onClose)}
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
