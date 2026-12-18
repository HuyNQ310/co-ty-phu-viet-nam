import { useLocale } from "../i18n.js";
import Icon from "./Icon.js";

export default function LanguagePicker() {
  const { locale, setLocale, t } = useLocale();
  return (
    <button
      type="button"
      className="text-button language-trigger"
      aria-label={t(
        "FR · Passer en anglais",
        "EN · Switch to Vietnamese",
        "VI · Chuyển sang tiếng Pháp",
      )}
      onClick={() =>
        setLocale(locale === "fr" ? "en" : locale === "en" ? "vi" : "fr")
      }
    >
      <Icon name="globe" size={18} />
      <span>{locale.toUpperCase()}</span>
    </button>
  );
}
