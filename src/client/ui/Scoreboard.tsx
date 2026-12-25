import type { ReactNode } from "react";
import { getBoard } from "../../shared/board/index.js";
import type { PublicState } from "../../shared/engine/index.js";
import { translate as t } from "../i18n.js";
import MatchClock from "./MatchClock.js";
import type { MatchClockState } from "./match-clock.js";
import ReconnectButton from "./ReconnectButton.js";
import "./Scoreboard.css";

/**
 * The clock at the top of the board, with the tools on both sides of it. A
 * match that has ended has no time left to show: the tools close up.
 * Adapted from Polytour (Apache-2.0); see NOTICE.
 */
export default function Scoreboard({
  game,
  clock,
  ended,
  connection,
  leaving,
  onReconnect,
  onPauseMenu,
  championship,
  children,
}: {
  game: PublicState;
  clock: MatchClockState;
  /** The podium has been reached. */
  ended: boolean;
  connection: string;
  leaving: boolean;
  onReconnect: () => void;
  onPauseMenu: () => void;
  /** The city that hosts the championship. */
  championship: ReactNode;
  /** The tool buttons. */
  children: ReactNode;
}) {
  const leftOfBackCorner = getBoard(game.config).length / 2 - 1;
  const hostsOnTheLeft = game.championshipHost?.tile === leftOfBackCorner;
  const [championshipEnd, otherEnd] = hostsOnTheLeft
    ? (["right", "left"] as const)
    : (["left", "right"] as const);
  return (
    <div className="scoreboard" data-ended={ended}>
      <header className="match-topbar">
        {!ended && <MatchClock clock={clock} />}
      </header>
      <div className="match-notes" data-end={championshipEnd}>
        {championship}
      </div>
      <div className="match-notes" data-end={otherEnd}>
        {!ended &&
          game.config.timeLimitMinutes !== null &&
          game.config.roundLimit < 10_000 && (
            <span className="toy-tag">
              {t(
                `Manche ${game.round}/${game.config.roundLimit}`,
                `Round ${game.round}/${game.config.roundLimit}`,
                `Vòng ${game.round}/${game.config.roundLimit}`,
              )}
            </span>
          )}
        {clock.pausedAt !== null && (
          <button
            type="button"
            className="toy-tag match-paused"
            onClick={onPauseMenu}
          >
            {t("Partie en pause", "Game paused", "Đã tạm dừng")}
          </button>
        )}
        {/* Only a problem is worth reading: a healthy connection stays silent. */}
        <span
          className="match-connection"
          role="status"
          data-state={connection}
        >
          {connection !== "online" && (
            <>
              <span className="connection-dot" data-state={connection} />
              {connection === "offline" ? (
                <>
                  {t("Hors ligne", "Offline", "Ngoại tuyến")}
                  <ReconnectButton
                    leaving={leaving}
                    onReconnect={onReconnect}
                  />
                </>
              ) : (
                t("Reconnexion…", "Reconnecting…", "Đang kết nối lại…")
              )}
            </>
          )}
        </span>
      </div>
      <nav
        className="game-tools"
        aria-label={t("Outils de la partie", "Game tools", "Công cụ")}
      >
        {children}
      </nav>
    </div>
  );
}
