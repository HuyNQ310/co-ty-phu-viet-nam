import type { ReactNode } from "react";
import type { RoomConfig } from "../../shared/protocol/index.js";
import { isVietnamBoard, useLocale } from "../i18n.js";
import { updateSettings } from "../settings/store.js";
import ActionButton from "./ActionButton.js";
import { useSeatCharacterLabel } from "./Characters.js";
import Icon from "./Icon.js";
import PlayerAvatar from "./PlayerAvatar.js";
import { QuickSettings } from "./RoomSettings.js";
import "./Home.css";

export type HomeFormError = { from: "play" | "join"; message: string } | null;

/** The first page: one console to start or join a game, and the board. */
export default function Home({
  name,
  onName,
  code,
  onCode,
  config,
  onConfig,
  onPlay,
  onJoin,
  onOpenCharacter,
  characterOpen,
  loading,
  formError,
  streamer,
  children,
}: {
  name: string;
  onName: (name: string) => void;
  code: string;
  onCode: (code: string) => void;
  config: RoomConfig;
  onConfig: (config: RoomConfig) => void;
  onPlay: () => void;
  onJoin: () => void;
  onOpenCharacter: () => void;
  characterOpen: boolean;
  loading: boolean;
  formError: HomeFormError;
  streamer: boolean;
  /** The board preview. */
  children: ReactNode;
}) {
  const { t } = useLocale();
  const characterLabel = useSeatCharacterLabel(0);
  const playError = formError?.from === "play" ? formError.message : null;
  const joinError = formError?.from === "join" ? formError.message : null;

  return (
    <section className="welcome-grid">
      <div className="welcome-copy">
        <div className="welcome-head">
          <h1>{t("Nouvelle partie", "New game", "Ván mới")}</h1>
          <p className="welcome-intro">
            {t(
              "Achetez. Construisez. Améliorez. Encaissez.",
              "Buy. Build. Upgrade. Collect.",
              "Mua đất. Xây nhà. Nâng cấp. Thu tiền.",
            )}
          </p>
          <span className="toy-tag welcome-seats">
            {t(
              "4 / 6 / 8 places · amis ou bots",
              "4 / 6 / 8 seats · friends or bots",
              "4 / 6 / 8 ghế · bạn bè hoặc máy",
            )}
          </span>
        </div>
        <div className="map-choice">
          {(["vietnam", "world"] as const).map((map) => (
            <button
              key={map}
              type="button"
              aria-pressed={isVietnamBoard() === (map === "vietnam")}
              onClick={() => updateSettings({ boardMap: map })}
            >
              {map === "vietnam"
                ? "🇻🇳 Việt Nam"
                : t("Monde", "World", "🌐 Thế giới")}
            </button>
          ))}
        </div>
        <fieldset
          className="map-choice"
          aria-label={t("Plateau", "Board", "Bản đồ")}
        >
          {([4, 6, 8] as const).map((n) => (
            <button
              key={n}
              type="button"
              disabled={loading}
              aria-pressed={(config.capacity ?? 4) === n}
              onClick={() => onConfig({ ...config, capacity: n })}
            >
              {n} {t("places", "seats", "ghế")} · {16 + 4 * n}{" "}
              {t("cases", "tiles", "ô")}
            </button>
          ))}
        </fieldset>
        <div className="welcome-form">
          <div className="welcome-player-row">
            <div className="welcome-name-col">
              <label htmlFor="player-name">
                {t("Votre nom de joueur", "Player name", "Tên người chơi")}
              </label>
              <input
                id="player-name"
                value={name}
                maxLength={24}
                autoComplete="nickname"
                placeholder={t(
                  "Votre pseudo",
                  "Your nickname",
                  "Biệt danh của bạn",
                )}
                aria-describedby={playError ? "welcome-error" : undefined}
                aria-invalid={(playError !== null && !name.trim()) || undefined}
                onChange={(event) => onName(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") onPlay();
                }}
              />
            </div>
            <button
              type="button"
              className="welcome-character-btn"
              aria-haspopup="dialog"
              aria-expanded={characterOpen}
              disabled={loading}
              onClick={onOpenCharacter}
            >
              <PlayerAvatar seat={0} />
              <span className="welcome-character-meta">
                <strong>{t("Personnage", "Character", "Nhân vật")}</strong>
                <small>{characterLabel}</small>
              </span>
            </button>
          </div>
          <ActionButton
            type="button"
            className="button primary welcome-play"
            disabled={loading}
            onClick={onPlay}
          >
            {loading ? (
              <span className="spinner" />
            ) : (
              <Icon name="dice" size={32} />
            )}
            {loading
              ? t(
                  "Préparation du salon…",
                  "Preparing the lobby…",
                  "Đang tạo phòng…",
                )
              : t("Jouer", "Play", "Chơi")}
            <Icon name="arrow" size={24} />
          </ActionButton>
          {playError && (
            <p id="welcome-error" className="error-message" role="alert">
              {playError}
            </p>
          )}
        </div>
        <section
          className="welcome-quick-settings"
          aria-label={t("Réglages rapides", "Quick settings", "Cài đặt nhanh")}
        >
          <QuickSettings config={config} onChange={onConfig} />
        </section>
        <div className="join-form">
          <label htmlFor="room-code">
            {t("Vous avez un code ?", "Have a room code?", "Bạn có mã phòng?")}
          </label>
          <input
            id="room-code"
            className="code-input"
            type={streamer ? "password" : "text"}
            value={code}
            maxLength={6}
            placeholder={streamer ? "••••••" : "ABCD23"}
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            aria-describedby={joinError ? "join-error" : undefined}
            aria-invalid={joinError !== null || undefined}
            onChange={(event) => onCode(event.target.value.toUpperCase())}
            onKeyDown={(event) => {
              if (event.key === "Enter") onJoin();
            }}
          />
          <ActionButton
            type="button"
            className="button ink"
            disabled={loading}
            onClick={onJoin}
          >
            {t("Rejoindre", "Join", "Tham gia")}
          </ActionButton>
          {joinError && (
            <p id="join-error" className="error-message" role="alert">
              {joinError}
            </p>
          )}
        </div>
      </div>
      <div className="welcome-world">
        <div className="welcome-board-preview">{children}</div>
      </div>
    </section>
  );
}
