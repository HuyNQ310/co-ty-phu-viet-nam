import {
  type CSSProperties,
  lazy,
  Suspense,
  useEffect,
  useId,
  useState,
} from "react";
import { BOARD_ZOOM, clampBoardZoom } from "../board-view.js";
import { useLocale } from "../i18n.js";
import { updateSettings, useSettings } from "../settings/store.js";
import ActionButton from "./ActionButton.js";
import Icon from "./Icon.js";
import SegmentedSetting from "./SegmentedSetting.js";

const ModelGallery = lazy(() => import("./ModelGallery.js"));

export type VideoSettingsProps = {
  /** Recentres the 3D board; the control is disabled without it. */
  onViewReset: () => void;
  /** False while the flat fallback board is on screen. */
  zoomAvailable: boolean;
};

function useFullscreen() {
  const [active, setActive] = useState(Boolean(document.fullscreenElement));
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const changed = () => setActive(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", changed);
    return () => document.removeEventListener("fullscreenchange", changed);
  }, []);
  async function toggle() {
    setFailed(false);
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      setFailed(true);
    }
  }
  return { active, failed, supported: document.fullscreenEnabled, toggle };
}

export default function VideoSettings({
  onViewReset,
  zoomAvailable,
}: VideoSettingsProps) {
  const { t } = useLocale();
  const { graphics, lighting, boardMap, boardZoom, boardViewLocked } =
    useSettings();
  const fullscreen = useFullscreen();
  const id = useId();
  const zoomDisabled = !zoomAvailable || boardViewLocked;
  const zoomDisabledReason = !zoomAvailable
    ? t(
        "Le zoom est disponible sur le plateau 3D.",
        "Zoom is available on the 3D board.",
        "Có thể thu phóng trên bàn cờ 3D.",
      )
    : t(
        "Déverrouillez la vue du plateau pour ajuster le zoom.",
        "Unlock the board view to adjust zoom.",
        "Mở khóa góc nhìn để thu phóng.",
      );
  const setZoom = (value: number) =>
    updateSettings({ boardZoom: clampBoardZoom(value) });
  const shortcuts = [
    [
      t("Glisser", "Drag", "Kéo chuột"),
      t("Tourner et incliner", "Turn and tilt", "Xoay và nghiêng"),
    ],
    [
      t("Maj + glisser", "Shift + drag", "Shift + kéo"),
      t("Déplacer", "Move", "Di chuyển"),
    ],
    [
      t("Molette ou + / -", "Wheel or + / -", "Cuộn hoặc + / -"),
      t("Zoomer", "Zoom", "Thu phóng"),
    ],
  ] as const;

  return (
    <>
      <SegmentedSetting
        className="graphics-quality"
        icon="graphics"
        label={t("Graphismes", "Graphics", "Đồ họa")}
        options={[
          { value: "low", label: t("Faible", "Low", "Thấp") },
          { value: "high", label: t("Élevé", "High", "Cao") },
        ]}
        value={graphics}
        onChange={(value) => updateSettings({ graphics: value })}
      />
      <SegmentedSetting
        icon="globe"
        label={t("Plateau sur ce PC", "Map on this PC", "Bản đồ trên máy này")}
        options={[
          { value: "vietnam", label: "🇻🇳 Việt Nam" },
          { value: "world", label: t("Monde", "World", "Thế giới") },
        ]}
        value={boardMap ?? "world"}
        onChange={(value) => updateSettings({ boardMap: value })}
      />
      <div className="settings-row">
        <label htmlFor={`${id}-lighting`}>
          <Icon name="screen" size={24} />
          {t("Éclairage", "Board lighting", "Ánh sáng bàn cờ")}
        </label>
        <select
          id={`${id}-lighting`}
          value={lighting ?? "auto"}
          onChange={(event) =>
            updateSettings({
              lighting:
                event.target.value === "night"
                  ? "night"
                  : event.target.value === "day"
                    ? "day"
                    : "auto",
            })
          }
        >
          <option value="auto">
            {t("Auto (3 manches)", "Auto (3 rounds)", "Tự động (3 vòng)")}
          </option>
          <option value="day">{t("Jour", "Day", "Ban ngày")}</option>
          <option value="night">{t("Nuit", "Night", "Ban đêm")}</option>
        </select>
      </div>
      {boardMap === "vietnam" && (
        <div className="settings-row">
          <span>
            <Icon name="build" size={24} />
            {t("Monuments 3D", "3D landmarks", "Địa danh 3D")}
          </span>
          <Suspense fallback={null}>
            <ModelGallery />
          </Suspense>
        </div>
      )}
      <div className="settings-row">
        <span id={`${id}-zoom-label`}>
          <Icon name="search" size={24} />
          {t("Zoom du plateau", "Board zoom", "Thu phóng bàn cờ")}
        </span>
        <fieldset
          className="settings-zoom"
          aria-labelledby={`${id}-zoom-label`}
        >
          <ActionButton
            type="button"
            className="icon-button"
            aria-label={t("Dézoomer le plateau", "Zoom out", "Thu nhỏ")}
            disabled={zoomDisabled || boardZoom <= BOARD_ZOOM.min}
            disabledReason={
              zoomDisabled
                ? zoomDisabledReason
                : t(
                    "Le plateau est déjà dézoomé au maximum.",
                    "The board is already zoomed out as far as possible.",
                    "Đã thu nhỏ tối đa.",
                  )
            }
            onClick={() => setZoom(boardZoom - BOARD_ZOOM.step)}
          >
            -
          </ActionButton>
          <input
            type="range"
            className="toy-slider"
            min={BOARD_ZOOM.min}
            max={BOARD_ZOOM.max}
            step={BOARD_ZOOM.step}
            value={boardZoom}
            disabled={zoomDisabled}
            aria-labelledby={`${id}-zoom-label`}
            aria-describedby={`${id}-view-help`}
            aria-valuetext={`${Math.round(boardZoom * 100)} %`}
            style={
              {
                "--setting-progress": `${((boardZoom - BOARD_ZOOM.min) / (BOARD_ZOOM.max - BOARD_ZOOM.min)) * 100}%`,
              } as CSSProperties
            }
            onChange={(event) => setZoom(Number(event.target.value))}
          />
          <ActionButton
            type="button"
            className="icon-button"
            aria-label={t("Zoomer le plateau", "Zoom in", "Phóng to")}
            disabled={zoomDisabled || boardZoom >= BOARD_ZOOM.max}
            disabledReason={
              zoomDisabled
                ? zoomDisabledReason
                : t(
                    "Le plateau est déjà zoomé au maximum.",
                    "The board is already zoomed in as far as possible.",
                    "Đã phóng to tối đa.",
                  )
            }
            onClick={() => setZoom(boardZoom + BOARD_ZOOM.step)}
          >
            +
          </ActionButton>
          <output aria-labelledby={`${id}-zoom-label`}>
            {Math.round(boardZoom * 100)} %
          </output>
        </fieldset>
      </div>
      <label className="settings-row settings-switch-row">
        <span>
          <Icon name="lock" size={24} />
          {t(
            "Verrouiller la vue du plateau",
            "Lock board view",
            "Khóa góc nhìn",
          )}
        </span>
        <input
          type="checkbox"
          className="settings-switch toy-switch"
          checked={boardViewLocked}
          onChange={(event) =>
            updateSettings({ boardViewLocked: event.target.checked })
          }
        />
      </label>
      <div className="settings-actions">
        <ActionButton
          type="button"
          className="button secondary pause-action"
          aria-keyshortcuts="0"
          disabled={!zoomAvailable}
          disabledReason={t(
            "Le recentrage est disponible sur le plateau 3D.",
            "Reset view is available on the 3D board.",
            "Có thể đặt lại góc nhìn trên bàn cờ 3D.",
          )}
          onClick={onViewReset}
        >
          <Icon name="reset" size={18} />
          {t("Vue par défaut", "Default view", "Góc nhìn mặc định")}
          <span className="settings-key" aria-hidden="true">
            0
          </span>
        </ActionButton>
        <ActionButton
          type="button"
          className="button secondary pause-action"
          aria-pressed={fullscreen.active}
          disabled={!fullscreen.supported}
          disabledReason={t(
            "Le plein écran est indisponible dans ce navigateur.",
            "Fullscreen is unavailable in this browser.",
            "Trình duyệt không hỗ trợ toàn màn hình.",
          )}
          onClick={() => void fullscreen.toggle()}
        >
          <Icon name="fullscreen" size={18} />
          {fullscreen.active
            ? t(
                "Quitter le plein écran",
                "Exit fullscreen",
                "Thoát toàn màn hình",
              )
            : t("Plein écran", "Fullscreen", "Toàn màn hình")}
        </ActionButton>
      </div>
      {fullscreen.failed && (
        <p className="pause-error" role="status">
          {t(
            "Le navigateur n’a pas pu changer le mode plein écran. Réessayez.",
            "The browser could not change fullscreen mode. Try again.",
            "Không chuyển được chế độ toàn màn hình.",
          )}
        </p>
      )}
      <div className="settings-shortcuts" id={`${id}-view-help`}>
        {zoomAvailable ? (
          <>
            <h3>
              {t(
                "Bouger la vue pendant la partie",
                "Moving the view in a match",
                "Di chuyển góc nhìn trong ván",
              )}
            </h3>
            {boardViewLocked && (
              <p>
                {t(
                  "La vue est verrouillée : ces gestes sont désactivés.",
                  "The view is locked, so these gestures are off.",
                  "Góc nhìn đang khóa: các thao tác này tạm tắt.",
                )}
              </p>
            )}
            <dl>
              {shortcuts.map(([keys, action]) => (
                <div key={keys}>
                  <dt>{keys}</dt>
                  <dd>{action}</dd>
                </div>
              ))}
            </dl>
          </>
        ) : (
          <p>
            {t(
              "Le plateau simplifié ne permet pas de zoomer ni de déplacer la vue.",
              "The flat board does not support zooming or moving the view.",
              "Bàn cờ phẳng không hỗ trợ thu phóng.",
            )}
          </p>
        )}
      </div>
    </>
  );
}
