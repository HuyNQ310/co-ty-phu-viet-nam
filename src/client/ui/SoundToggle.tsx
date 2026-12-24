import { useLocale } from "../i18n.js";
import {
  DEFAULT_MUSIC_VOLUME,
  DEFAULT_SFX_VOLUME,
  isAllMuted,
  updateSettings,
  useSettings,
} from "../settings/store.js";
import Icon from "./Icon.js";
import "./SoundToggle.css";

/** Mutes or restores all sound in one click, from the lobby or a match. */
export default function SoundToggle({
  compact = false,
}: {
  compact?: boolean;
}) {
  const { t } = useLocale();
  const settings = useSettings();
  const muted = isAllMuted(settings);
  const label = t("Couper le son", "Mute sound", "Tắt âm thanh");
  return (
    <button
      type="button"
      className={`sound-toggle ${compact ? "game-tool-button" : "text-button"}`}
      aria-label={label}
      aria-pressed={muted}
      data-help-title={label}
      data-help-message={t(
        "Coupe la musique et les bruitages. Volumes dans Réglages, Audio.",
        "Mutes the music and the sound effects. Volumes in Settings, Audio.",
        "Tắt nhạc nền và hiệu ứng âm thanh. Chỉnh âm lượng trong Cài đặt, Âm thanh.",
      )}
      data-help-pin="false"
      onClick={() => {
        if (muted) {
          const bothDisabled =
            settings.sound === false && settings.music === false;
          const willSoundEnabled = settings.sound !== false || bothDisabled;
          const willMusicEnabled = settings.music !== false || bothDisabled;
          updateSettings({
            muted: false,
            ...(bothDisabled ? { sound: true, music: true } : {}),
            ...(willSoundEnabled &&
            (settings.sfxVolume ?? DEFAULT_SFX_VOLUME) <= 0
              ? { sfxVolume: DEFAULT_SFX_VOLUME }
              : {}),
            ...(willMusicEnabled &&
            (settings.musicVolume ?? DEFAULT_MUSIC_VOLUME) <= 0
              ? { musicVolume: DEFAULT_MUSIC_VOLUME }
              : {}),
          });
        } else {
          updateSettings({ muted: true });
        }
      }}
    >
      <Icon name={muted ? "muted" : "sound"} size={18} />
    </button>
  );
}
