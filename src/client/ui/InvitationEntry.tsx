import { useEffect, useRef } from "react";
import { translate as t } from "../i18n.js";
import ActionButton from "./ActionButton.js";
import Icon from "./Icon.js";

export default function InvitationEntry({
  name,
  watch = false,
  onName,
  onJoin,
  loading,
  error,
  invalid,
}: {
  watch?: boolean;
  name: string;
  onName: (name: string) => void;
  onJoin: () => void;
  loading: boolean;
  error: string | null;
  invalid: boolean;
}) {
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!loading) input.current?.focus();
  }, [loading]);

  return (
    <div className="welcome-copy">
      <span className="travel-stamp">
        <Icon name="people" size={17} />
        {t("Invitation", "Invitation", "Lời mời")}
      </span>
      <h1>
        {watch
          ? t("Regarder", "Watch match", "Xem trận")
          : t("Rejoindre la salle", "Join room", "Vào phòng")}
      </h1>
      {invalid ? (
        <p className="error-message" role="alert">
          {t(
            "Lien d’invitation invalide. Demandez un nouveau lien à l’hôte.",
            "Invalid invitation link. Ask the host for a new link.",
            "Liên kết mời không hợp lệ. Hãy xin chủ phòng liên kết mới.",
          )}
        </p>
      ) : (
        <>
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
          <form
            className="welcome-form invitation-form"
            aria-busy={loading}
            onSubmit={(event) => {
              event.preventDefault();
              onJoin();
            }}
          >
            <label htmlFor="player-name">
              {t("Votre nom de joueur", "Player name", "Tên người chơi")}
            </label>
            <input
              ref={input}
              id="player-name"
              value={name}
              maxLength={24}
              autoComplete="nickname"
              placeholder={t(
                "Votre pseudo",
                "Your nickname",
                "Biệt danh của bạn",
              )}
              disabled={loading}
              aria-describedby={error ? "invitation-error" : undefined}
              onChange={(event) => onName(event.target.value)}
            />
            <ActionButton
              type="submit"
              className="button primary welcome-play"
              disabled={loading}
            >
              {loading ? <span className="spinner" /> : <Icon name="people" />}
              {loading
                ? t("Connexion à la salle…", "Joining room…", "Đang vào phòng…")
                : watch
                  ? t("Regarder", "Watch", "Xem trận")
                  : t("Rejoindre", "Join", "Tham gia")}
              <Icon name="arrow" />
            </ActionButton>
            {error && (
              <p id="invitation-error" className="error-message" role="alert">
                {error}
              </p>
            )}
          </form>
        </>
      )}
    </div>
  );
}
