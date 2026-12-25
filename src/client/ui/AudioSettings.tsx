import { type CSSProperties, useId } from "react";
import {
  type AudioCredit,
  LICENSE_LINKS,
  MUSIC,
  SOUND_IDS,
  SOUNDS,
} from "../audio/catalogue.js";
import { useLocale } from "../i18n.js";
import {
  DEFAULT_MUSIC_VOLUME,
  DEFAULT_SFX_VOLUME,
  isAllMuted,
  updateSettings,
  useSettings,
} from "../settings/store.js";
import { unlockSound } from "../sound.js";
import Icon from "./Icon.js";
import PlayerCrew from "./PlayerCrew.js";
import "./AudioSettings.css";

const STEP = 0.05;

function CreditList({ credits }: { credits: readonly AudioCredit[] }) {
  const { t } = useLocale();
  return (
    <ul>
      {credits.map(({ title, author, source }) => (
        <li key={source + title}>
          <a
            href={source}
            target="_blank"
            rel="noreferrer"
            aria-label={t(
              `${title} (nouvel onglet)`,
              `${title} (new tab)`,
              `${title} (tab mới)`,
            )}
          >
            {title}
          </a>{" "}
          - {author}
        </li>
      ))}
    </ul>
  );
}

export default function AudioSettings() {
  const { t } = useLocale();
  const settings = useSettings();
  const { muted, music, sound, musicVolume, sfxVolume } = settings;
  const isMuted = Boolean(muted);
  const allMuted = isAllMuted(settings);
  const musicEnabled = music !== false;
  const soundEnabled = sound !== false;
  const musicVol = musicVolume ?? DEFAULT_MUSIC_VOLUME;
  const sfxVol = sfxVolume ?? DEFAULT_SFX_VOLUME;
  const id = useId();

  return (
    <>
      <label className="settings-row settings-switch-row">
        <span>
          <Icon name={allMuted ? "muted" : "sound"} size={24} />
          {t("Couper le son", "Mute sound", "Tắt toàn bộ âm thanh")}
        </span>
        <input
          type="checkbox"
          className="settings-switch toy-switch"
          checked={isMuted}
          onChange={(event) => updateSettings({ muted: event.target.checked })}
        />
      </label>

      <label className="settings-row settings-switch-row">
        <span>
          <Icon name="music" size={24} />
          {t("Musique d'ambiance", "Background music", "Bật nhạc nền")}
        </span>
        <input
          type="checkbox"
          className="settings-switch toy-switch"
          checked={musicEnabled}
          disabled={isMuted}
          onChange={(event) => updateSettings({ music: event.target.checked })}
        />
      </label>

      <div className="settings-row">
        <label htmlFor={`${id}-music`}>
          <Icon name="music" size={24} />
          {t("Musique", "Music", "Nhạc nền")}
        </label>
        <div className="settings-zoom">
          <input
            id={`${id}-music`}
            type="range"
            className="toy-slider"
            min={0}
            max={1}
            step={STEP}
            value={musicVol}
            disabled={isMuted || !musicEnabled}
            aria-valuetext={`${Math.round(musicVol * 100)} %`}
            style={
              { "--setting-progress": `${musicVol * 100}%` } as CSSProperties
            }
            onChange={(event) =>
              updateSettings({ musicVolume: Number(event.target.value) })
            }
          />
          <output htmlFor={`${id}-music`}>
            {Math.round(musicVol * 100)} %
          </output>
        </div>
      </div>

      <label className="settings-row settings-switch-row">
        <span>
          <Icon name="sound" size={24} />
          {t("Effets sonores", "Enable sound effects", "Bật hiệu ứng âm thanh")}
        </span>
        <input
          type="checkbox"
          className="settings-switch toy-switch"
          checked={soundEnabled}
          disabled={isMuted}
          onChange={(event) => {
            const enabled = event.target.checked;
            updateSettings({ sound: enabled });
            if (enabled) {
              unlockSound();
              import("../audio/audio.js")
                .then((m) => m.previewEffect("buy", true))
                .catch(() => {});
            }
          }}
        />
      </label>

      <div className="settings-row">
        <label htmlFor={`${id}-sound`}>
          <Icon name="dice" size={24} />
          {t("Bruitages", "Sound effects", "Hiệu ứng âm thanh")}
        </label>
        <div className="settings-zoom">
          <input
            id={`${id}-sound`}
            type="range"
            className="toy-slider"
            min={0}
            max={1}
            step={STEP}
            value={sfxVol}
            disabled={isMuted || !soundEnabled}
            aria-valuetext={`${Math.round(sfxVol * 100)} %`}
            style={
              { "--setting-progress": `${sfxVol * 100}%` } as CSSProperties
            }
            onChange={(event) =>
              updateSettings({ sfxVolume: Number(event.target.value) })
            }
          />
          <output htmlFor={`${id}-sound`}>{Math.round(sfxVol * 100)} %</output>
        </div>
      </div>

      <details className="settings-credits">
        <summary>
          {t("Crédits audio", "Audio credits", "Nguồn âm thanh")}
        </summary>
        <h3>{t("Musique", "Music", "Nhạc nền")}</h3>
        <p>
          {t(
            "Kevin MacLeod (incompetech.com), sous licence",
            "Kevin MacLeod (incompetech.com), licensed under",
            "Kevin MacLeod (incompetech.com), theo giấy phép",
          )}{" "}
          <a href={LICENSE_LINKS["CC BY 4.0"]} target="_blank" rel="noreferrer">
            Creative Commons: By Attribution 4.0
          </a>
          {t(
            '. Fichiers modifiés : découpés, volume égalisé et recompressés en Opus. "Bassa Island Game Loop" est répété quatre fois.',
            '. Files modified: trimmed, loudness normalized and re-encoded as Opus. "Bassa Island Game Loop" is repeated four times.',
            '. Các tệp đã được chỉnh sửa: cắt gọn, cân bằng âm lượng và mã hóa lại sang Opus. "Bassa Island Game Loop" được lặp lại bốn lần.',
          )}
        </p>
        <CreditList credits={Object.values(MUSIC)} />
        <h3>{t("Bruitages", "Sound effects", "Hiệu ứng âm thanh")}</h3>
        <p>
          {t("Domaine public", "Public domain", "Phạm vi công cộng")} (
          <a href={LICENSE_LINKS["CC0 1.0"]} target="_blank" rel="noreferrer">
            CC0 1.0
          </a>
          ).
        </p>
        <CreditList credits={SOUND_IDS.map((item) => SOUNDS[item])} />
      </details>

      <div className="settings-floor">
        <PlayerCrew mood={() => (allMuted ? "asleep" : "joy")} />
      </div>
    </>
  );
}
