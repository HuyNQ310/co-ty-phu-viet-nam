import { useEffect, useRef } from "react";
import { useLocale } from "../i18n.js";
import ActionButton from "./ActionButton.js";
import { useSeatCharacterLabel } from "./Characters.js";
import Icon from "./Icon.js";
import PlayerAvatar from "./PlayerAvatar.js";

export default function InvitationEntry({
  name,
  watch = false,
  characterOpen = false,
  onName,
  onOpenCharacter,
  onJoin,
  loading,
  error,
  invalid,
}: {
  watch?: boolean;
  characterOpen?: boolean;
  name: string;
  onName: (name: string) => void;
  onOpenCharacter?: () => void;
  onJoin: () => void;
  loading: boolean;
  error: string | null;
  invalid: boolean;
}) {
  const { t } = useLocale();
  const input = useRef<HTMLInputElement>(null);
  const characterLabel = useSeatCharacterLabel(0);
  useEffect(() => {
    if (!loading) input.current?.focus();
  }, [loading]);

  const nameField = (
    <>
      <label htmlFor="player-name">
        {t("Votre nom de joueur", "Player name", "Tên người chơi")}
      </label>
      <input
        ref={input}
        id="player-name"
        value={name}
        maxLength={24}
        autoComplete="nickname"
        placeholder={t("Votre pseudo", "Your nickname", "Biệt danh của bạn")}
        disabled={loading}
        aria-describedby={error ? "invitation-error" : undefined}
        onChange={(event) => onName(event.target.value)}
      />
    </>
  );

  return (
    <div className="welcome-copy">
      <div className="welcome-head">
        <h1>
          {watch
            ? t("Regarder", "Watch match", "Xem trận")
            : t("Rejoindre la salle", "Join room", "Vào phòng")}
        </h1>
        <p className="welcome-intro">
          {watch
            ? t(
                "Spectateur",
                "Spectator only",
                "Bạn chỉ xem, không chiếm ghế người chơi.",
              )
            : t(
                "Choisissez votre pseudo pour rejoindre vos amis.",
                "Choose a nickname to join your friends.",
                "Chọn biệt danh để vào phòng cùng bạn bè.",
              )}
        </p>
        <span className="toy-tag welcome-seats">
          <Icon name="people" size={16} />
          {t("Invitation", "Invitation", "Lời mời")}
        </span>
      </div>
      {invalid ? (
        <p className="error-message" role="alert">
          {t(
            "Lien d’invitation invalide. Demandez un nouveau lien à l’hôte.",
            "Invalid invitation link. Ask the host for a new link.",
            "Liên kết mời không hợp lệ. Hãy xin chủ phòng liên kết mới.",
          )}
        </p>
      ) : (
        <form
          className="welcome-form invitation-form"
          aria-busy={loading}
          onSubmit={(event) => {
            event.preventDefault();
            onJoin();
          }}
        >
          {!watch && onOpenCharacter ? (
            <div className="welcome-player-row">
              <div className="welcome-name-col">{nameField}</div>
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
          ) : (
            nameField
          )}
          <ActionButton
            type="submit"
            className="button primary welcome-play"
            disabled={loading}
          >
            {loading ? (
              <span className="spinner" />
            ) : (
              <Icon name="people" size={26} />
            )}
            {loading
              ? t("Connexion à la salle…", "Joining room…", "Đang vào phòng…")
              : watch
                ? t("Regarder", "Watch", "Xem trận")
                : t("Rejoindre", "Join", "Tham gia")}
            <Icon name="arrow" size={22} />
          </ActionButton>
          {error && (
            <p id="invitation-error" className="error-message" role="alert">
              {error}
            </p>
          )}
        </form>
      )}
    </div>
  );
}
