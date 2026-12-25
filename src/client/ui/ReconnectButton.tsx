import { translate as t, useLocale } from "../i18n.js";
import ActionButton from "./ActionButton.js";

export default function ReconnectButton({
  leaving,
  onReconnect,
}: {
  leaving: boolean;
  onReconnect: () => void;
}) {
  useLocale();
  return (
    <ActionButton
      type="button"
      className="text-button"
      onClick={onReconnect}
      disabled={leaving}
      disabledReason={t(
        "Vous quittez la salle. Veuillez patienter.",
        "You are leaving the room. Please wait.",
        "Đang rời phòng. Vui lòng đợi.",
      )}
    >
      {t("Reconnecter", "Reconnect", "Kết nối lại")}
    </ActionButton>
  );
}
