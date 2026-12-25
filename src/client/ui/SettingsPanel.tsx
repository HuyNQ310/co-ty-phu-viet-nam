import { motion } from "motion/react";
import {
  type KeyboardEvent,
  type ReactNode,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import type { Seat } from "../../shared/engine/index.js";
import { useDirector } from "../director/director.js";
import { useLocale } from "../i18n.js";
import type { RoomDebugState } from "../net/room-debug.js";
import type { PingState } from "../net/use-cloudflare-ping.js";
import AccessibilitySettings from "./AccessibilitySettings.js";
import AudioSettings from "./AudioSettings.js";
import DebugSettings from "./DebugSettings.js";
import Icon, { type IconName } from "./Icon.js";
import RoomSettingsFields, { type RoomSettingsProps } from "./RoomSettings.js";
import VideoSettings from "./VideoSettings.js";
import "./SettingsPanel.css";

export type SettingsTab =
  | "rules"
  | "video"
  | "accessibility"
  | "audio"
  | "debug";

const TAB_ICONS = {
  rules: "sliders",
  video: "screen",
  accessibility: "accessibility",
  audio: "sound",
  debug: "pulse",
} as const satisfies Record<SettingsTab, IconName>;

/** Height of one entry of the rail plus its gap; SettingsPanel.css agrees. */
const TAB_STEP = 54;

const TAB_MOVES: Partial<
  Record<string, (index: number, count: number) => number>
> = {
  ArrowDown: (index, count) => (index + 1) % count,
  ArrowRight: (index, count) => (index + 1) % count,
  ArrowUp: (index, count) => (index + count - 1) % count,
  ArrowLeft: (index, count) => (index + count - 1) % count,
  Home: () => 0,
  End: (_, count) => count - 1,
};

export type SettingsPanelProps = {
  initialTab?: SettingsTab;
  /** Recentres the 3D board; the control is disabled without it. */
  onViewReset: () => void;
  /** False while the flat fallback board is on screen. */
  zoomAvailable: boolean;
  streamer: boolean;
  onStreamerChange: (enabled: boolean) => void;
  debugAvailable: boolean;
  hasGame: boolean;
  connection: string;
  ping: PingState;
  roomDebug: RoomDebugState | null;
  ownSeat: Seat | null;
  onDebugActiveChange: (active: boolean) => void;
  bank: { received: number; paidOut: number; balance: number } | null;
  /** The room rules, when this screen belongs to a room. Null on the home screen. */
  rules?: RoomSettingsProps | null;
  /** Lets the dialog shell size itself for the tab in view. */
  onTabChange?: (tab: SettingsTab) => void;
};

/**
 * Personal preferences shared by the lobby and the match pause dialog. The rail
 * keeps its place while the page beside it changes and scrolls.
 */
export default function SettingsPanel({
  initialTab = "video",
  onViewReset,
  zoomAvailable,
  streamer,
  onStreamerChange,
  debugAvailable,
  hasGame,
  connection,
  ping,
  roomDebug,
  ownSeat,
  onDebugActiveChange,
  bank,
  rules = null,
  onTabChange,
}: SettingsPanelProps) {
  const { locale, setLocale, t } = useLocale();
  const { reducedMotion } = useDirector();
  const id = useId();
  const tabs: readonly SettingsTab[] = [
    ...(rules ? (["rules"] as const) : []),
    "video",
    "accessibility",
    "audio",
    ...(debugAvailable ? (["debug"] as const) : []),
  ];
  const [selectedTab, setTab] = useState<SettingsTab>(initialTab);
  // A tab this screen does not offer falls back to the first one it has.
  const tab = tabs.includes(selectedTab) ? selectedTab : (tabs[0] ?? "video");
  useEffect(() => {
    onTabChange?.(tab);
  }, [tab, onTabChange]);
  const tabRefs = useRef<
    Partial<Record<SettingsTab, HTMLButtonElement | null>>
  >({});
  const debugActive = debugAvailable && tab === "debug";

  // Stop diagnostic traffic before timers or events can see a closed tab.
  useLayoutEffect(() => {
    onDebugActiveChange(debugActive);
    return () => onDebugActiveChange(false);
  }, [debugActive, onDebugActiveChange]);

  const handleTabKey = (event: KeyboardEvent<HTMLButtonElement>) => {
    const next =
      tabs[TAB_MOVES[event.key]?.(tabs.indexOf(tab), tabs.length) ?? -1];
    if (!next) return;
    event.preventDefault();
    setTab(next);
    tabRefs.current[next]?.focus();
  };
  const tabLabels: Record<SettingsTab, string> = {
    rules: t("Règles", "Rules", "Luật chơi"),
    video: t("Vidéo", "Video", "Hình ảnh"),
    accessibility: t("Accessibilité", "Accessibility", "Trợ năng"),
    audio: t("Audio", "Audio", "Âm thanh"),
    debug: t("Débogage", "Debug", "Chẩn đoán"),
  };
  const rulesNote = hasGame
    ? t(
        "Les réglages sont fixés pour toute la durée de cette partie.",
        "Settings are fixed for the duration of this game.",
        "Cài đặt được giữ cố định suốt ván.",
      )
    : !rules?.save
      ? t(
          "Le chef de salle choisit les règles de la partie.",
          "The room leader chooses the rules of the game.",
          "Chủ phòng chọn luật cho ván chơi.",
        )
      : rules.disabled
        ? t(
            "Reconnexion en cours. Vos changements seront envoyés ensuite.",
            "Reconnecting. Your changes will be sent afterwards.",
            "Đang kết nối lại. Thay đổi sẽ được gửi sau.",
          )
        : null;
  const pages: Record<SettingsTab, () => ReactNode> = {
    rules: () =>
      rules && (
        <div className="pause-rules">
          {rulesNote && <p className="field-note">{rulesNote}</p>}
          <RoomSettingsFields {...rules} />
        </div>
      ),
    video: () => (
      <VideoSettings onViewReset={onViewReset} zoomAvailable={zoomAvailable} />
    ),
    accessibility: () => (
      <AccessibilitySettings
        streamer={streamer}
        onStreamerChange={onStreamerChange}
      />
    ),
    audio: () => <AudioSettings />,
    debug: () =>
      debugActive && (
        <DebugSettings
          hasGame={hasGame}
          connection={connection}
          ping={ping}
          roomDebug={roomDebug}
          ownSeat={ownSeat}
          bank={bank}
        />
      ),
  };

  return (
    <div className="personal-settings">
      <div className="settings-rail">
        <div
          className="settings-tabs"
          role="tablist"
          aria-orientation="vertical"
          aria-label={t(
            "Catégories de réglages",
            "Settings categories",
            "Nhóm cài đặt",
          )}
        >
          <motion.span
            className="settings-tab-marker"
            aria-hidden="true"
            initial={false}
            animate={{ y: tabs.indexOf(tab) * TAB_STEP }}
            transition={{
              duration: reducedMotion ? 0 : 0.18,
              ease: "easeOut",
            }}
          />
          {tabs.map((value) => (
            <button
              key={value}
              ref={(element) => {
                tabRefs.current[value] = element;
              }}
              id={`${id}-tab-${value}`}
              type="button"
              role="tab"
              aria-selected={tab === value}
              aria-controls={`${id}-panel-${value}`}
              tabIndex={tab === value ? 0 : -1}
              onClick={() => setTab(value)}
              onKeyDown={handleTabKey}
            >
              <Icon name={TAB_ICONS[value]} size={20} />
              <span>{tabLabels[value]}</span>
            </button>
          ))}
        </div>
        <div className="settings-language">
          <label htmlFor={`${id}-language`}>
            {t("Langue", "Language", "Ngôn ngữ")}
          </label>
          <select
            id={`${id}-language`}
            value={locale}
            onChange={(event) =>
              setLocale(
                event.target.value === "vi"
                  ? "vi"
                  : event.target.value === "en"
                    ? "en"
                    : "fr",
              )
            }
          >
            <option value="fr">Français</option>
            <option value="en">English</option>
            <option value="vi">Tiếng Việt</option>
          </select>
        </div>
      </div>
      {tabs.map((value) => (
        <div
          key={value}
          id={`${id}-panel-${value}`}
          className="settings-panel"
          role="tabpanel"
          aria-labelledby={`${id}-tab-${value}`}
          hidden={tab !== value}
          // biome-ignore lint/a11y/noNoninteractiveTabindex: WAI-ARIA panels without controls need a keyboard focus target.
          tabIndex={0}
        >
          {tab === value && pages[value]()}
        </div>
      ))}
    </div>
  );
}
