import { getBoard } from "../../shared/board/index.js";
import {
  getProperty,
  type PublicState,
  propertyRent,
} from "../../shared/engine/index.js";
import { isVietnamBoard, useLocale } from "../i18n.js";
import { money, tileName } from "./board-display.js";
import stadiumArt from "./cards/stadium-call.webp";
import Icon from "./Icon.js";
import "./Championship.css";

const Stadium = () => (
  <img
    className="championship-stadium"
    src={stadiumArt}
    alt=""
    draggable={false}
  />
);

/**
 * Always in the top bar: the city that hosts the championship and what it
 * does to the rent. It opens that city's card, or the rule while there is none.
 * Adapted from Polytour (Apache-2.0); see NOTICE.
 */
export default function ChampionshipChip({
  state,
  disabled,
  onInspect,
}: {
  state: PublicState;
  /** The board is asking for a choice, so no card may open over it. */
  disabled: boolean;
  onInspect: (tile: number) => void;
}) {
  const { t } = useLocale();
  const host = state.championshipHost;
  const stadiumTile =
    getBoard(state.config).find((tile) => tile.kind === "championship")
      ?.index ?? 16;
  const vn = isVietnamBoard();
  if (!host)
    return (
      <button
        type="button"
        className="championship-chip"
        data-empty
        disabled={disabled}
        title={t(
          "Aucune ville n’organise le championnat pour le moment",
          "No city hosts the championship yet",
          vn
            ? "Chưa có thành phố nào tổ chức Concert"
            : "Chưa có thành phố nào đăng cai Giải đấu",
        )}
        onClick={() => onInspect(stadiumTile)}
      >
        <Icon name="trophy" size={20} />
        <span className="championship-city">
          {t(
            "Pas de championnat",
            "No championship",
            vn ? "Chưa có Concert" : "Chưa có Giải đấu",
          )}
        </span>
      </button>
    );
  const city = tileName(host.tile, state.config);
  const owner = getProperty(state, host.tile)?.owner ?? null;
  const ownerName = state.players.find((player) => player.seat === owner)?.name;
  const rent = money(propertyRent(state, host.tile));
  const label = ownerName
    ? t(
        `Championnat à ${city}, chez ${ownerName} : loyer ×${host.multiplier}, soit ${rent}`,
        `Championship in ${city}, owned by ${ownerName}: rent ×${host.multiplier}, ${rent}`,
        vn
          ? `Concert tại ${city}, của ${ownerName}: tiền thuê ×${host.multiplier}, ${rent}`
          : `Giải đấu tại ${city}, của ${ownerName}: tiền thuê ×${host.multiplier}, ${rent}`,
      )
    : t(
        `Championnat à ${city} : loyer ×${host.multiplier}`,
        `Championship in ${city}: rent ×${host.multiplier}`,
        vn
          ? `Concert tại ${city}: tiền thuê ×${host.multiplier}`
          : `Giải đấu tại ${city}: tiền thuê ×${host.multiplier}`,
      );
  return (
    <button
      type="button"
      className="championship-chip"
      disabled={disabled}
      title={label}
      aria-label={label}
      onClick={() => onInspect(host.tile)}
    >
      <Stadium />
      <span className="championship-city">{city}</span>
      <span className="championship-multiplier">
        <span className="championship-word">{t("loyer", "rent", "thuê")} </span>
        {`×${host.multiplier}`}
      </span>
    </button>
  );
}
