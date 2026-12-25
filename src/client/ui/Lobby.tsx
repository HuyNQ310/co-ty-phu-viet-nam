import type { ReactNode } from "react";
import { ECONOMY } from "../../shared/board/index.js";
import type { RoomConfig } from "../../shared/protocol/index.js";
import { useLocale } from "../i18n.js";
import type { useRoom } from "../net/room.js";
import ActionButton from "./ActionButton.js";
import { money } from "./board-display.js";
import Icon from "./Icon.js";
import {
  LobbySeats,
  RoomLock,
  WaitingNotice,
  WaitingRoom,
} from "./RoomPeople.js";
import { SpectatorControls, WatchBanner } from "./WatchBanner.js";
import "./Lobby.css";

/** The three settings people ask about before a game starts. */
function rulesSummary(
  config: RoomConfig,
  t: (fr: string, en: string, vi?: string) => string,
) {
  const festivals = config.festivalCount;
  return [
    money(config.startingCash),
    t(
      `${festivals} festival${festivals > 1 ? "s" : ""}`,
      `${festivals} festival${festivals === 1 ? "" : "s"}`,
      `${festivals} lễ hội`,
    ),
    config.timeLimitMinutes === null
      ? t("durée illimitée", "no time limit", "không giới hạn")
      : t(
          `${config.timeLimitMinutes} min`,
          `${config.timeLimitMinutes} min`,
          `${config.timeLimitMinutes} phút`,
        ),
  ].join(" · ");
}

export default function Lobby({
  room,
  config,
  code,
  streamer,
  copied,
  onCopy,
  copiedWatch,
  onCopyWatch,
  settingsDirty,
  rulesOpen,
  onRules,
  children,
}: {
  room: ReturnType<typeof useRoom>;
  config: RoomConfig;
  code: string;
  streamer: boolean;
  copied: boolean;
  onCopy: () => void;
  copiedWatch: boolean;
  onCopyWatch: () => void;
  /** Rule changes the server has not confirmed yet. */
  settingsDirty: boolean;
  rulesOpen: boolean;
  onRules: () => void;
  /** The board preview. */
  children: ReactNode;
}) {
  const { t } = useLocale();
  const { lobby } = room;
  const you = room.you?.seat ?? null;
  const leader = you !== null && you === lobby?.hostSeat;
  const offline = room.leaving || room.connection !== "online";
  const starting = room.pendingOp === "start";
  const leaderName = lobby?.seats.find(
    (entry) => entry.seat === lobby.hostSeat,
  )?.name;
  const seated =
    lobby?.seats.filter((seat) => seat.control !== null).length ?? 0;
  const places = lobby?.seats.length ?? config.capacity ?? 4;

  return (
    <section className="room-lobby">
      <div className="room-lobby-main">
        <div className="lobby-head">
          <div>
            <h1>{t("Joueurs", "Players", "Người chơi")}</h1>
            {leader && (
              <RoomLock
                locked={lobby?.locked ?? false}
                pending={room.pending}
                disabled={offline}
                onChange={room.lock}
              />
            )}
          </div>
          <div className="room-code-block" data-copied={copied || undefined}>
            <div>
              <span>{t("Code de la salle", "Room code", "Mã phòng")}</span>
              <strong data-hidden={streamer || undefined}>
                {streamer ? t("Code masqué", "Code hidden", "Đã ẩn mã") : code}
              </strong>
            </div>
            <button type="button" className="ticket-stub" onClick={onCopy}>
              <Icon name={copied ? "check" : "copy"} size={26} />
              <span>
                {copied
                  ? t("Lien copié", "Link copied", "Đã sao chép liên kết")
                  : t("Copier l’invitation", "Copy invite", "Sao chép lời mời")}
              </span>
            </button>
          </div>
        </div>
        <SpectatorControls
          lobby={lobby}
          leader={leader}
          disabled={offline}
          copied={copiedWatch}
          onToggle={room.allowSpectators}
          onCopy={onCopyWatch}
        />
        <LobbySeats
          onCharacter={room.character}
          lobby={lobby}
          you={you}
          leader={leader}
          disabled={offline}
          pending={room.pending}
          error={room.error}
          onAddBot={room.addBot}
          onRemoveBot={room.removeBot}
          onBotDifficulty={room.botDifficulty}
          onAddLocal={room.addLocal}
          onRemoveLocal={room.removeLocal}
          onTransferHost={room.transferHost}
          onKick={room.kick}
        />
        {room.kickNotice &&
          leader &&
          lobby &&
          lobby.status === "lobby" &&
          !lobby.locked && (
            <div className="kick-rejoin-notice" role="status">
              <span>
                {t(
                  "Ce joueur peut rejoindre tant que la salle est ouverte.",
                  "That player can rejoin while the room is unlocked.",
                  "Người vừa bị kích vẫn có thể vào lại khi phòng chưa khóa.",
                )}
              </span>
              <div className="kick-rejoin-actions">
                <ActionButton
                  type="button"
                  className="text-button kick-lock-button"
                  disabled={offline || room.pending}
                  onClick={() => room.lock(true)}
                >
                  {t("Verrouiller", "Lock room", "Khóa phòng")}
                </ActionButton>
                <button
                  type="button"
                  className="kick-notice-dismiss"
                  aria-label={t(
                    "Fermer l'avis",
                    "Dismiss notice",
                    "Đóng thông báo",
                  )}
                  onClick={room.dismissKickNotice}
                >
                  <Icon name="close" size={16} />
                </button>
              </div>
            </div>
          )}
        <div className="lobby-launch">
          {leader && (
            <ActionButton
              type="button"
              className="button primary welcome-play"
              disabledReason={
                starting
                  ? undefined
                  : offline
                    ? t(
                        "Reconnectez-vous au serveur avant de démarrer.",
                        "Reconnect to the server before starting.",
                        "Kết nối lại trước khi bắt đầu.",
                      )
                    : settingsDirty
                      ? t(
                          "Les réglages s’enregistrent à la fermeture de leur fenêtre.",
                          "Settings save when their window closes.",
                          "Cài đặt được lưu khi đóng cửa sổ.",
                        )
                      : t(
                          "Ajoutez un bot ou invitez un ami : il faut au moins 2 joueurs.",
                          "Add a bot or invite a friend: at least 2 players are needed.",
                          "Thêm máy hoặc mời bạn bè để có ít nhất 2 người.",
                        )
              }
              disabled={
                offline ||
                starting ||
                settingsDirty ||
                seated < ECONOMY.minimumPlayers
              }
              onClick={() => room.start(false)}
            >
              {starting ? (
                <span className="spinner" />
              ) : (
                <Icon name="dice" size={32} />
              )}
              {starting
                ? t(
                    "Le plateau se prépare…",
                    "Preparing board…",
                    "Đang chuẩn bị bàn cờ…",
                  )
                : t("Démarrer la partie", "Start game", "Bắt đầu")}
              <Icon name="arrow" size={22} />
            </ActionButton>
          )}
          {!leader && you !== null && (
            <p className="waiting-host">
              <span className="spinner" />
              {t(
                `En attente du démarrage par ${leaderName ?? "le chef de salle"}.`,
                `Waiting for ${leaderName ?? "the room leader"} to start.`,
                `Đợi ${leaderName ?? "chủ phòng"} bắt đầu.`,
              )}
            </p>
          )}
          {you === null && room.you?.spectator && (
            <WatchBanner lobby={lobby} name={room.you.spectator.name} />
          )}
          {you === null && room.you && !room.you.spectator && (
            <WaitingNotice lobby={lobby} member={room.you.member} />
          )}
          <button
            type="button"
            className="settings-trigger toy-button"
            aria-haspopup="dialog"
            aria-expanded={rulesOpen}
            onClick={onRules}
          >
            <Icon name="sliders" size={28} />
            <span className="settings-trigger-title">
              {t("Règles de la partie", "Game rules", "Luật chơi")}
              <small>{rulesSummary(config, t)}</small>
            </span>
            <span className="toy-tag settings-trigger-hint">
              {leader
                ? t("Personnaliser", "Customize", "Tùy chỉnh")
                : t("Consulter", "View", "Xem")}
            </span>
          </button>
        </div>
        <div className="lobby-notes">
          <p className="lobby-intro">
            {t(
              "Avec le code, un ami prend une place libre, ou celle d’un bot si la salle est pleine.",
              "With the code, a friend takes an open seat, or a bot’s seat if the room is full.",
              "Bạn bè nhập mã để vào ghế trống hoặc thay chỗ máy. Có thể thêm người chơi chung máy tính.",
            )}
          </p>
          {leader && (
            <p
              className="lobby-count"
              role="status"
              data-missing={seated < ECONOMY.minimumPlayers || undefined}
            >
              {seated < ECONOMY.minimumPlayers
                ? t(
                    "Il faut au moins 2 joueurs : ajoutez un bot ou invitez un ami.",
                    "At least 2 players are needed: add a bot or invite a friend.",
                    "Cần ít nhất 2 người. Hãy thêm máy hoặc mời bạn bè.",
                  )
                : seated < places
                  ? t(
                      `Partie à ${seated} joueurs. Les places libres resteront vides.`,
                      `${seated}-player game. Open seats will stay empty.`,
                      `Ván ${seated} người. Ghế trống sẽ được giữ nguyên.`,
                    )
                  : t(
                      `Partie à ${seated} joueurs.`,
                      `${seated}-player game.`,
                      `Ván ${seated} người.`,
                    )}
            </p>
          )}
        </div>
      </div>
      <div className="lobby-side">
        <WaitingRoom
          lobby={lobby}
          leader={leader}
          disabled={offline}
          onAdmit={room.admit}
          onDeny={room.deny}
          onReplaceBot={room.replaceBot}
        />
      </div>
      <div className="room-preview">{children}</div>
    </section>
  );
}
