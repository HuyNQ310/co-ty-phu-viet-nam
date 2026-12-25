import type { CSSProperties } from "react";
import type {
  PlayerState,
  PublicState,
  WinKind,
} from "../../shared/engine/index.js";
import { translate as t } from "../i18n.js";
import ActionButton from "./ActionButton.js";
import { money, playerStyle } from "./board-display.js";
import Icon from "./Icon.js";
import { PlayerAvatar, ReturnToLobby } from "./RoomPeople.js";

function victoryReason(kind: WinKind) {
  const reasons: Record<WinKind, string> = {
    "last-standing": t(
      "Tous les autres joueurs ont fait faillite.",
      "All other players went bankrupt.",
      "Tất cả đối thủ đã phá sản.",
    ),
    "triple-monopoly": t(
      "Trois collections complètes.",
      "Three complete city groups.",
      "Hoàn thành ba nhóm thành phố.",
    ),
    "line-monopoly": t(
      "Une ligne entière du plateau à votre nom.",
      "You own every property on one side of the board.",
      "Bạn sở hữu toàn bộ một cạnh bàn cờ.",
    ),
    "resort-monopoly": t(
      "Toutes les destinations de vacances réunies.",
      "You own all four beaches.",
      "Bạn sở hữu cả bốn bãi biển.",
    ),
    "round-limit": t(
      "La plus grande fortune à la fin des manches.",
      "Highest net worth at the round limit.",
      "Tài sản cao nhất khi hết số vòng.",
    ),
    "time-limit": t(
      "La plus grande fortune à la fin du temps imparti.",
      "Highest net worth when time runs out.",
      "Tài sản cao nhất khi hết giờ.",
    ),
  };
  return reasons[kind];
}

export default function MatchResults({
  players,
  result,
  leader,
  leaderName,
  disabled,
  onLobby,
  onLeave,
  onJournal,
  leaving,
  winnerGlbId,
  winnerAllowCustom,
}: {
  players: readonly PlayerState[];
  result: NonNullable<PublicState["result"]>;
  /** Only the room leader brings everyone back for another game. */
  leader: boolean;
  leaderName: string | undefined;
  disabled: boolean;
  onLobby: () => void;
  onLeave: () => void;
  onJournal: (button: HTMLButtonElement) => void;
  leaving: boolean;
  winnerGlbId?: string | null;
  winnerAllowCustom?: boolean;
}) {
  const winner = players.find((player) => player.seat === result.winner);
  const winnerWealth =
    result.standings.find((standing) => standing.seat === result.winner)
      ?.netWorth ?? 0;
  return (
    <>
      <div className="winner-portrait" style={playerStyle(result.winner)}>
        <PlayerAvatar
          seat={result.winner}
          look={winner?.character}
          glbId={winnerGlbId}
          allowCustom={winnerAllowCustom}
        />
        <span className="winner-trophy" aria-hidden="true">
          <Icon name="trophy" size={31} />
        </span>
      </div>
      <p className="victory-call">
        {t("Victoire !", "Victory!", "Chiến thắng!")}
      </p>
      <h2 id="winner-heading">
        {winner?.name}
        <span>
          {t("remporte la partie", "wins the game", "đã thắng ván này")}
        </span>
      </h2>
      <p className="victory-reason">{victoryReason(result.kind)}</p>
      <div className="winner-wealth">
        <span>
          {t("Fortune finale", "Final net worth", "Tổng tài sản cuối ván")}
        </span>
        <strong>{money(winnerWealth)}</strong>
      </div>
      <div className="standings-label">
        <span>{t("Classement final", "Final standings", "Bảng xếp hạng")}</span>
        <span>
          {t(
            "Argent + propriétés",
            "Cash + properties",
            "Tiền mặt + bất động sản",
          )}
        </span>
      </div>
      <ol className="results-podium" aria-hidden="true">
        {[1, 0, 2].map((pos) => {
          const entry = result.standings[pos];
          if (!entry) return null;
          const p = players.find((item) => item.seat === entry.seat);
          const isFirst = pos === 0;
          return (
            <li
              key={entry.seat}
              className="podium-step"
              data-place={pos + 1}
              style={
                {
                  ...playerStyle(entry.seat),
                } as CSSProperties
              }
            >
              <span className="podium-emote">{isFirst ? "🏆" : "😢"}</span>
              <span className="podium-name">{p?.name}</span>
              <span className="podium-block">{pos + 1}</span>
            </li>
          );
        })}
      </ol>
      <ol className="standings">
        {result.standings.map((standing, index) => (
          <li
            key={standing.seat}
            data-winner={standing.seat === result.winner}
            style={
              {
                ...playerStyle(standing.seat),
              } as CSSProperties
            }
          >
            <span className="standing-rank">{index + 1}</span>
            <span className="standing-color" aria-hidden="true" />
            <b>
              {players.find((player) => player.seat === standing.seat)?.name}
            </b>
            <strong>{money(standing.netWorth)}</strong>
          </li>
        ))}
      </ol>
      {leader ? (
        <ReturnToLobby
          finished
          disabled={disabled || leaving}
          onConfirm={onLobby}
        />
      ) : (
        <p className="results-leader-note">
          {t(
            `${leaderName ?? "Le chef de salle"} peut ramener tout le monde au salon pour une autre partie.`,
            `${leaderName ?? "The room leader"} can bring everyone back to the lobby for another game.`,
            `${leaderName ?? "The room leader"} có thể đưa mọi người về phòng chờ để chơi ván mới.`,
          )}
        </p>
      )}
      <ActionButton
        type="button"
        className="button secondary"
        onClick={onLeave}
        disabled={leaving}
        disabledReason={t(
          "Vous quittez la salle. Veuillez patienter.",
          "You are leaving the room. Please wait.",
          "Đang rời phòng. Vui lòng đợi.",
        )}
      >
        {t("Quitter la salle", "Leave the room", "Rời phòng")}
      </ActionButton>
      <button
        type="button"
        className="text-button"
        onClick={(event) => onJournal(event.currentTarget)}
      >
        {t("Voir le journal de la partie", "View game log", "Xem nhật ký")}
        <Icon name="journal" size={16} />
      </button>
    </>
  );
}
