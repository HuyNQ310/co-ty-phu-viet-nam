import { useEffect, useState } from "react";
import type { ChatLine, LobbyState } from "../../shared/protocol/index.js";
import { translate as t } from "../i18n.js";
import "./WatchBanner.css";

/** Shown to a read-only viewer in place of any seat or waiting notice. */
export function WatchBanner({
  lobby,
  name,
}: {
  lobby: LobbyState | null;
  name: string | undefined;
}) {
  const count = lobby?.spectators?.count ?? 1;
  return (
    <div className="watch-banner" role="status">
      <strong>
        {t("Vous regardez la partie", "You are watching", "Bạn đang xem trận")}
      </strong>
      <span>
        {name ?? ""}
        {" · "}
        {t(`${count} spectateur(s)`, `${count} watching`, `${count} khán giả`)}
      </span>
    </div>
  );
}

/** The room leader's switch and link for spectators. */
export function SpectatorControls({
  lobby,
  leader,
  disabled,
  copied,
  onToggle,
  onCopy,
}: {
  lobby: LobbyState | null;
  leader: boolean;
  disabled: boolean;
  copied: boolean;
  onToggle: (enabled: boolean) => void;
  onCopy: () => void;
}) {
  const spectators = lobby?.spectators;
  // Rooms from before spectators existed report nothing and stay closed.
  if (!spectators) return null;
  const count = spectators.count;
  return (
    <div className="spectator-controls">
      <span>
        {spectators.enabled
          ? t(
              `Spectateurs : ${count}`,
              `Spectators: ${count}`,
              `Khán giả đang xem: ${count}`,
            )
          : t(
              "Spectateurs désactivés",
              "Spectating is off",
              "Chế độ xem trận đang tắt",
            )}
      </span>
      {spectators.enabled && (
        <button type="button" className="button secondary" onClick={onCopy}>
          {copied
            ? t("Lien copié", "Link copied", "Đã sao chép liên kết")
            : t("Lien de spectateur", "Watch link", "Link xem trận")}
        </button>
      )}
      {leader && (
        <button
          type="button"
          className="button secondary"
          disabled={disabled}
          aria-pressed={spectators.enabled}
          onClick={() => onToggle(!spectators.enabled)}
        >
          {spectators.enabled
            ? t("Fermer l’accès", "Turn off watching", "Tắt xem trận")
            : t("Autoriser les spectateurs", "Allow watching", "Cho xem trận")}
        </button>
      )}
    </div>
  );
}

/** What a visitor sees while the room is checked, or when it cannot be watched. */
export function WatchGate({
  message,
  onHome,
}: {
  message: string | null;
  onHome: () => void;
}) {
  return (
    <section className="watch-gate" role="status">
      <h2>
        {message ??
          t("Connexion à la partie…", "Opening the match…", "Đang mở trận…")}
      </h2>
      {message && (
        <button type="button" className="button" onClick={onHome}>
          {t("Retour à l’accueil", "Back to home", "Về trang chủ")}
        </button>
      )}
    </section>
  );
}

const FEED_MS = 9000;
/** Recent spectator lines over the board, so players see them mid-game. */
export function AudienceChat({
  lines,
  hidden,
}: {
  lines: (ChatLine & { received: number })[];
  hidden: boolean;
}) {
  const [now, setNow] = useState(() => Date.now());
  const newest = lines.at(-1)?.received ?? 0;
  useEffect(() => {
    if (hidden || now - newest >= FEED_MS) return;
    const timer = setTimeout(() => setNow(Date.now()), 1000);
    return () => clearTimeout(timer);
  }, [hidden, now, newest]);
  if (hidden) return null;
  const recent = lines
    .filter((line) => line.spectator && now - line.received < FEED_MS)
    .slice(-3);
  if (!recent.length) return null;
  return (
    <div className="audience-chat" aria-hidden="true">
      {recent.map((line) => (
        <p key={line.id}>
          <b>
            <bdi>{line.name}</bdi>
          </b>{" "}
          <span dir="auto">{line.text}</span>
        </p>
      ))}
    </div>
  );
}
