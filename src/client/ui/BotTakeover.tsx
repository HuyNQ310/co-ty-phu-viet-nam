import { useId } from "react";
import type {
  PlayerState,
  PublicState,
  Seat,
} from "../../shared/engine/index.js";
import type { LobbyState } from "../../shared/protocol/index.js";
import { useLocale } from "../i18n.js";
import { money } from "./board-display.js";
import { botDifficultyName } from "./bot-display.js";
import Icon from "./Icon.js";
import PlayerAvatar from "./PlayerAvatar.js";
import "./BotTakeover.css";

/** True when a seated human player is currently disconnected from the room. */
export function isOffline(lobby: LobbyState | null, seat: Seat): boolean {
  const entry = lobby?.seats.find((candidate) => candidate.seat === seat);
  return entry?.control === "human" && !entry.online;
}

/** Active bots whose seat can be handed to a friend joining the room. */
export function replaceableBots(state: PublicState): PlayerState[] {
  if (state.status !== "active") return [];
  return state.players.filter(
    (player) => !player.bankrupt && player.control === "bot",
  );
}

/**
 * The leader's list of bots in the current match whose seat can be given to
 * a waiting friend via the Waiting Room controls.
 * Adapted from Polytour (Apache-2.0); see NOTICE.
 */
export function ReplaceBots({
  state,
  lobby,
}: {
  state: PublicState;
  lobby: LobbyState | null;
}) {
  const { t } = useLocale();
  const id = useId();
  const bots = replaceableBots(state);
  if (!bots.length) return null;
  return (
    <section className="replace-bots" aria-labelledby={`${id}-title`}>
      <h3 id={`${id}-title`}>
        {t(
          "Remplacer un bot par un ami",
          "Replace a bot with a friend",
          "Thay máy bằng bạn bè",
        )}
      </h3>
      <p>
        {t(
          "Envoyez l’invitation. Une fois votre ami dans la salle d’attente, donnez-lui la place d’un bot ci-dessus.",
          "Send the invite. Once your friend is in the waiting room, give them a bot’s seat above.",
          "Gửi lời mời cho bạn. Khi bạn vào phòng chờ, chọn ghế của máy ở danh sách trên.",
        )}
      </p>
      <ul>
        {bots.map((player) => {
          const count = player.properties.length;
          const properties = t(
            `${count} propriété${count > 1 ? "s" : ""}`,
            `${count} ${count === 1 ? "property" : "properties"}`,
            `${count} tài sản`,
          );
          const seatInfo = lobby?.seats.find((s) => s.seat === player.seat);
          const difficulty = botDifficultyName(
            player.botDifficulty ?? state.config.botDifficulty ?? "medium",
          );
          return (
            <li key={player.seat}>
              <PlayerAvatar
                seat={player.seat}
                look={player.character}
                glbId={seatInfo?.glbId ?? null}
              />
              <span className="take-seat-facts">
                <strong>{player.name}</strong>
                <small>
                  <span>{`Bot · ${difficulty}`}</span>
                  <span>{money(player.cash)}</span>
                  <span
                    className="take-seat-lots"
                    role="img"
                    aria-label={properties}
                  >
                    <Icon name="build" size={17} />
                    {count}
                  </span>
                </small>
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
