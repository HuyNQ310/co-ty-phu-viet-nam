import type { ReactNode } from "react";
import type {
  GameEvent,
  PlayerState,
  PublicState,
} from "../../shared/engine/index.js";
import { getProperty } from "../../shared/engine/index.js";
import { isVietnamBoard, translate as t } from "../i18n.js";
import { levelName, money, PLAYER_TEXTS, tileName } from "./board-display.js";
import { cardName } from "./card-names.js";
import Icon, { type IconName } from "./Icon.js";
import { eventCopy } from "./Market.js";

/** One line of the travel log, or null for events that tell nothing new.
 *  Adapted from Polytour (Apache-2.0); see NOTICE. */
export function eventText(
  event: GameEvent,
  state: PublicState,
): ReactNode | null {
  const name = (seat: PlayerState["seat"]) => (
    <strong
      className="journal-player"
      data-seat={seat}
      style={{ color: PLAYER_TEXTS[seat] }}
    >
      {state.players.find((player) => player.seat === seat)?.name ??
        t("Un joueur", "A player", "Một người chơi")}
    </strong>
  );
  /** Card effects name the hit city's owner, so everyone sees who was affected. */
  const owner = (tile: number) => {
    const seat = getProperty(state, tile)?.owner;
    return seat == null ? t("la banque", "the bank", "ngân hàng") : name(seat);
  };
  const entry = (icon: IconName, content: ReactNode) => (
    <>
      <span className="journal-icon" data-icon={icon}>
        <Icon name={icon} size={20} />
      </span>
      <span className="journal-event-text">{content}</span>
    </>
  );
  switch (event.type) {
    case "TaiXiuRolled": {
      const [a, b, c] = event.dice;
      const side =
        event.side === "tai"
          ? t("Grand", "Over", "Tài")
          : t("Petit", "Under", "Xỉu");
      return entry(
        "dice",
        <>
          {name(event.seat)} · {side} · {event.dice.join(" + ")} = {a + b + c}{" "}
          {a === b && b === c && t("Triple", "Triple", "Bão")} ·{" "}
          {event.won ? "+" : "-"}
          {money(event.amount)}
        </>,
      );
    }
    case "DiceRolled":
      return entry(
        "dice",
        <>
          {name(event.seat)}{" "}
          {t(
            `lance ${event.dice[0]} + ${event.dice[1]} = ${event.dice[0] + event.dice[1]}${event.isDouble ? " · Double !" : ""}`,
            `rolls ${event.dice[0]} + ${event.dice[1]} = ${event.dice[0] + event.dice[1]}${event.isDouble ? " · Doubles!" : ""}`,
            `gieo ${event.dice[0]} + ${event.dice[1]} = ${event.dice[0] + event.dice[1]}${event.isDouble ? " · Doubles!" : ""}`,
          )}
        </>,
      );
    case "WantedChanged": {
      const r = event.result;
      const w = event.wanted;
      return entry(
        "bank",
        r ? (
          <>
            {name(r.seat)} ·{" "}
            {r.method === "expired" || r.method === "bankrupt" ? (
              t("Fin de avis", "No longer wanted", "Hết truy nã")
            ) : (
              <>
                {t("Capturé · amende", "Caught · fine", "Bị bắt · phạt")}{" "}
                {money(r.fine)}{" "}
                {r.hunter !== null && (
                  <>
                    · {name(r.hunter)} {t("reçoit", "receives", "nhận")}{" "}
                    {money(r.reward)}
                  </>
                )}
              </>
            )}
          </>
        ) : w ? (
          <>
            🚨 {name(w.seat)} · {t("Recherché", "Wanted", "Truy nã")}{" "}
            {"★".repeat(w.stars)} · {t("Barrage", "Checkpoint", "Chốt")}{" "}
            {tileName(w.checkpoint, state.config)}
          </>
        ) : null,
      );
    }
    case "WorldEventChanged":
      return event.event
        ? entry("bank", eventCopy(event.event, state).join(" · "))
        : null;
    case "PropertyBought":
      if (event.auction)
        return entry(
          "buy",
          <>
            {name(event.seat)}{" "}
            {t("remporte", "won the auction for", "thắng đấu giá")}{" "}
            {tileName(event.tile, state.config)} · {money(event.amount)}
          </>,
        );
      return entry(
        "buy",
        <>
          {name(event.seat)}{" "}
          {t(
            `achète ${tileName(event.tile, state.config)} · ${money(event.amount)}`,
            `buys ${tileName(event.tile, state.config)} · ${money(event.amount)}`,
            `mua ${tileName(event.tile, state.config)} · ${money(event.amount)}`,
          )}
        </>,
      );
    case "PropertyUpgraded":
      return entry(
        "build",
        <>
          {name(event.seat)}{" "}
          {t(
            `construit à ${tileName(event.tile, state.config)} · ${levelName(event.level)}`,
            `builds in ${tileName(event.tile, state.config)} · ${levelName(event.level)}`,
            `xây tại ${tileName(event.tile, state.config)} · ${levelName(event.level)}`,
          )}
        </>,
      );
    case "BoughtOut":
      return entry(
        "buy",
        <>
          {name(event.seat)}{" "}
          {t(
            `rachète ${tileName(event.tile, state.config)} à`,
            `buys out ${tileName(event.tile, state.config)} from`,
            `mua lại ${tileName(event.tile, state.config)} từ`,
          )}{" "}
          {name(event.previousOwner)} · {money(event.amount)}
        </>,
      );
    case "PropertySold":
      return entry(
        "sell",
        <>
          {name(event.seat)}{" "}
          {t(
            `vend ${tileName(event.tile, state.config)} · ${money(event.amount)}`,
            `sells ${tileName(event.tile, state.config)} · ${money(event.amount)}`,
            `bán ${tileName(event.tile, state.config)} · ${money(event.amount)}`,
          )}
        </>,
      );
    case "RentPaid":
      return entry(
        "people",
        <>
          {name(event.seat)}{" "}
          {t(
            `paie ${money(event.amount)} à`,
            `pays ${money(event.amount)} to`,
            `trả ${money(event.amount)} cho`,
          )}{" "}
          {name(event.owner)}
        </>,
      );
    case "SalaryPaid":
      return entry(
        "bank",
        <>
          {name(event.seat)}{" "}
          {t(
            `reçoit ${money(event.amount)} au départ`,
            `receives ${money(event.amount)} at Start`,
            `nhận ${money(event.amount)} ở ô Xuất phát`,
          )}
          {event.bonus
            ? ` · ${t("Talent", "Skill", "Kỹ năng")} +${money(event.bonus)}`
            : null}
        </>,
      );
    case "CardDrawn":
      return entry(
        "journal",
        <>
          {name(event.seat)}{" "}
          {t(
            `tire « ${cardName(event.card)} »`,
            `draws “${cardName(event.card)}”`,
            `rút “${cardName(event.card)}”`,
          )}
          {event.roll !== undefined &&
            t(
              ` · dé ${event.roll}`,
              ` · die ${event.roll}`,
              ` · xúc xắc ${event.roll}`,
            )}
        </>,
      );
    case "PropertyDowngraded":
      return entry(
        "build",
        <>
          {tileName(event.tile, state.config)} ({owner(event.tile)}){" "}
          {t("perd un bâtiment", "loses a building", "mất một công trình")}
        </>,
      );
    case "PowerCut":
      return entry(
        "build",
        <>
          {name(event.seat)}{" "}
          {t(
            `coupe le courant à ${tileName(event.tile, state.config)}`,
            `cuts the power in ${tileName(event.tile, state.config)}`,
            `cắt điện tại ${tileName(event.tile, state.config)}`,
          )}{" "}
          ({owner(event.tile)})
        </>,
      );
    case "ShieldRaised":
      return entry(
        "shield",
        <>
          {name(event.seat)}{" "}
          {t(
            `protège ${tileName(event.tile, state.config)}`,
            `shields ${tileName(event.tile, state.config)}`,
            `bảo vệ ${tileName(event.tile, state.config)}`,
          )}
        </>,
      );
    case "ShieldBroken":
      return entry(
        "shield",
        <>
          {t(
            `Le bouclier de ${tileName(event.tile, state.config)}`,
            `The shield on ${tileName(event.tile, state.config)}`,
            `Lá chắn tại ${tileName(event.tile, state.config)}`,
          )}{" "}
          ({owner(event.tile)}){" "}
          {t("bloque l’attaque de", "blocks the attack from", "chặn đòn của")}{" "}
          {name(event.seat)}
        </>,
      );
    case "PropertyGiven":
      return entry(
        "people",
        <>
          {name(event.seat)}{" "}
          {t(
            `offre ${tileName(event.tile, state.config)} à`,
            `gives ${tileName(event.tile, state.config)} to`,
            `tặng ${tileName(event.tile, state.config)} cho`,
          )}{" "}
          {name(event.to)}
        </>,
      );
    case "PropertiesSwapped":
      return entry(
        "people",
        <>
          {name(event.seat)}{" "}
          {t(
            `échange ${tileName(event.tile, state.config)} contre ${tileName(event.otherTile, state.config)} avec`,
            `swaps ${tileName(event.tile, state.config)} for ${tileName(event.otherTile, state.config)} with`,
            `đổi ${tileName(event.tile, state.config)} lấy ${tileName(event.otherTile, state.config)} với`,
          )}{" "}
          {name(event.otherSeat)}
        </>,
      );
    case "CardUsed":
      return entry(
        "journal",
        <>
          {name(event.seat)}{" "}
          {t(
            `joue « ${cardName(event.card)} »`,
            `plays “${cardName(event.card)}”`,
            `dùng “${cardName(event.card)}”`,
          )}
        </>,
      );
    case "PlayerBankrupt":
      return entry(
        "bank",
        <>
          {name(event.seat)} {t("fait faillite", "goes bankrupt", "phá sản")}
        </>,
      );
    case "PlayerControlChanged":
      return event.control === "human"
        ? entry(
            "people",
            <>
              {name(event.seat)}{" "}
              {t(
                "prend une place en cours de partie",
                "takes a seat mid-game",
                "nhận ghế giữa trận",
              )}
            </>,
          )
        : entry(
            "bot",
            <>
              {name(event.seat)}{" "}
              {t(
                "est maintenant un bot",
                "is now played by a bot",
                "hiện do máy điều khiển",
              )}
            </>,
          );
    case "SentToIsland":
      return entry(
        "pin",
        <>
          {name(event.seat)}{" "}
          {t(
            "séjourne sur l’île",
            "arrives on the island",
            isVietnamBoard() ? "vào Nhà tù Hỏa Lò" : "đến đảo",
          )}
        </>,
      );
    case "LeftIsland":
      return entry(
        "exit",
        <>
          {name(event.seat)}{" "}
          {t(
            "quitte l’île",
            "leaves the island",
            isVietnamBoard() ? "ra tù" : "rời đảo",
          )}
        </>,
      );
    case "ChampionshipChanged":
      return event.host
        ? entry(
            "crown",
            t(
              `Championnat à ${tileName(event.host.tile, state.config)} · loyers ×${event.host.multiplier}`,
              `Championship in ${tileName(event.host.tile, state.config)} · rent ×${event.host.multiplier}`,
              isVietnamBoard()
                ? `Concert tại ${tileName(event.host.tile, state.config)} · tiền thuê ×${event.host.multiplier}`
                : `Giải đấu tại ${tileName(event.host.tile, state.config)} · tiền thuê ×${event.host.multiplier}`,
            ),
          )
        : null;
    case "MoneyTransferred":
      return entry(
        event.from === null || event.to === null ? "bank" : "people",
        <>
          {event.from === null
            ? t("La banque", "The bank", "Ngân hàng")
            : name(event.from)}{" "}
          {t(
            `verse ${money(event.amount)} à`,
            `pays ${money(event.amount)} to`,
            `trả ${money(event.amount)} cho`,
          )}{" "}
          {event.to === null
            ? t("la banque", "the bank", "ngân hàng")
            : name(event.to)}
        </>,
      );
    case "GameOver":
      return entry(
        "trophy",
        <>
          {name(event.winner)}{" "}
          {t("remporte la partie", "wins the game", "đã thắng ván này")}
        </>,
      );
    default:
      return null;
  }
}
