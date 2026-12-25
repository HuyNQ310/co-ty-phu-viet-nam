import { AnimatePresence, animate, motion } from "motion/react";
import type { CSSProperties } from "react";
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { ECONOMY, ruleEconomy } from "../../shared/board/index.js";
import type {
  PlayerState,
  PublicState,
  Seat,
} from "../../shared/engine/index.js";
import { economyRule, netWorth } from "../../shared/engine/index.js";
import type { ChatLine, Reaction } from "../../shared/protocol/index.js";
import { useDirector } from "../director/director.js";
import { isVietnamBoard, translate as t } from "../i18n.js";
import { fullMoney, money, playerStyle } from "./board-display.js";
import { botDifficultyName } from "./bot-display.js";
import CoinIcon from "./CoinIcon.js";
import { cardName } from "./card-names.js";
import Digits from "./Digits.js";
import Icon from "./Icon.js";
import PlayerAvatar from "./PlayerAvatar.js";
import { PlayerStatuses } from "./PlayerStatuses.js";
import { ReactionPicker } from "./Reactions.js";
import { PlayerSpeech } from "./RoomChat.js";
import { SkillSlot } from "./SkillSlot.js";
import TurnRing from "./TurnRing.js";
import { cardPlace } from "./table.js";
import { useLeaving } from "./useLeaving.js";
import type { MoneyMoves } from "./useMoneyMoves.js";
import "./PriceLabel.css";
import "./PlayerHud.css";

const HeldCardHand = lazy(() => import("./HeldCardHand.js"));
const PrisonSpeech = lazy(() =>
  import("./PrisonOverlay.js").then((m) => ({ default: m.PrisonSpeech })),
);

/** Where a player stands on every screen: their own set and their news. */
export function seatCorner(seat: Seat, seats: readonly Seat[]) {
  const { side, edge, rank } = cardPlace(seat, seats);
  return { corner: `${edge}-${side}`, rank } as const;
}

/** Two words over the active player: what everybody is waiting for. */
function turnLabel(pending: PublicState["pending"], mine: boolean) {
  if (mine) return t("À vous !", "Your turn!", "Đến lượt!");
  switch (pending?.kind) {
    case undefined:
      return t("Joue", "Playing", "Đang chơi");
    case "roll":
      return t("Lance les dés", "Rolling", "Gieo xúc xắc");
    case "island":
      return isVietnamBoard()
        ? t("En prison", "In prison", "Trong tù")
        : t("Sur l’île", "On the island", "Trên đảo");
    case "travel":
      return t("Voyage", "Travelling", "Đang bay");
    case "buy":
      return t("Achète ?", "Buying?", "Mua đất?");
    case "build":
      return t("Construit ?", "Building?", "Xây nhà?");
    case "buyout":
      return t("Rachète ?", "Buying out?", "Mua lại?");
    case "auction":
      return t("Enchères", "Auction", "Đấu giá");
    case "rent-card":
      return t("Doit un loyer", "Owes rent", "Trả thuê");
    case "host":
      return t("Choisit", "Choosing", "Chọn nơi");
    case "card-target":
      return t("Joue une carte", "Plays a card", "Dùng thẻ");
    case "tai-xiu":
      return t("Tài Xỉu", "Over / Under", "Tài Xỉu");
    case "sell":
      return t("Vend", "Selling", "Bán tài sản");
  }
}

/** The count fits inside the 650 ms the bills take to fly. */
const COUNT_SECONDS = 0.45;
/** How long an amount stays beside its medallion. */
const TAG_MS = 1500;

function MoneyCounter({
  value,
  playbackRate,
}: {
  value: number;
  playbackRate: number;
}) {
  const [display, setDisplay] = useState(value);
  const previous = useRef(value);
  const { reducedMotion } = useDirector();
  const seconds = useRef(COUNT_SECONDS);
  seconds.current = COUNT_SECONDS / playbackRate;
  const change = value - display;
  useEffect(() => {
    if (reducedMotion) {
      setDisplay(value);
      previous.current = value;
      return;
    }
    const controls = animate(previous.current, value, {
      duration: seconds.current,
      ease: "easeOut",
      onUpdate: (amount) => setDisplay(Math.round(amount)),
    });
    previous.current = value;
    return () => controls.stop();
  }, [value, reducedMotion]);
  return (
    <span
      className="player-money"
      data-change={change > 0 ? "gain" : change < 0 ? "loss" : undefined}
      data-debt={display < 0 || undefined}
    >
      <Digits text={fullMoney(display)} />
    </span>
  );
}

/** What a player just paid or received, hung on their set like a price tag. */
function MoneyTag({ amount }: { amount: number }) {
  const { reducedMotion } = useDirector();
  const tag = useRef<HTMLElement>(null);
  useLeaving(tag);
  const gain = amount > 0;
  return (
    <motion.b
      ref={tag}
      className="money-tag price-tag"
      data-gain={gain}
      aria-hidden="true"
      initial={reducedMotion ? false : { scale: 0.4, y: gain ? 26 : -26 }}
      animate={{ scale: 1, y: 0 }}
      transition={{ type: "spring", stiffness: 520, damping: 20 }}
    >
      {gain ? "+" : "-"} {money(Math.abs(amount))}
    </motion.b>
  );
}

/** The last amount that moved, while it is news. Recovery never replays one. */
function useMoneyTag(cash: number, { quiet, playbackRate }: MoneyMoves) {
  const [tag, setTag] = useState<{ id: number; amount: number } | null>(null);
  const previous = useRef(cash);
  const told = useRef({ quiet, playbackRate });
  told.current = { quiet, playbackRate };
  useEffect(() => {
    if (quiet) setTag(null);
  }, [quiet]);
  useEffect(() => {
    const amount = cash - previous.current;
    previous.current = cash;
    if (!amount || told.current.quiet) {
      setTag(null);
      return;
    }
    setTag((last) => ({ id: (last?.id ?? 0) + 1, amount }));
    const timer = setTimeout(
      () => setTag(null),
      TAG_MS / told.current.playbackRate,
    );
    return () => clearTimeout(timer);
  }, [cash]);
  return tag;
}

/**
 * Corner player medallion, name ribbon, cash capsule, status pills and tags.
 * Adapted from Polytour (Apache-2.0); see NOTICE.
 */
export default function PlayerHud({
  player,
  game,
  seats,
  active,
  own,
  shared,
  onDevice,
  online,
  gone,
  swap,
  swapOpen,
  onSwap,
  pausedAt,
  moves,
  glbId,
  speech,
  partyThrows,
  reactionDisabled,
  onReact,
}: {
  player: PlayerState;
  game: PublicState;
  /** Everyone at the table: two players may share a corner. */
  seats: readonly Seat[];
  /** This player decides now. */
  active: boolean;
  /** The seat this browser joined with. */
  own: boolean;
  /** Several players use this screen: "You" would name only one of them. */
  shared: boolean;
  /** Played on this screen: your seat and the local players sharing it. */
  onDevice: boolean;
  online: boolean;
  /** A human player whose connection is currently away. */
  gone: boolean;
  /** The leader can hand a bot's seat to a waiting friend. */
  swap: "bot" | null;
  swapOpen: boolean;
  onSwap: (button: HTMLButtonElement) => void;
  pausedAt: number | null;
  /** The money the current event moves. */
  moves: MoneyMoves;
  glbId?: string | null;
  speech?: (ChatLine & { received: number }) | undefined;
  partyThrows: boolean;
  reactionDisabled: boolean;
  onReact: (target: Seat, kind: Reaction) => void;
}) {
  const cash = moves.cash.get(player.seat) ?? player.cash;
  const tag = useMoneyTag(cash, moves);
  const held = player.heldCards.length;
  const { corner, rank } = seatCorner(player.seat, seats);
  const crowded = seats.length > ECONOMY.maximumPlayers;
  const orderIndex = game.turnOrder.indexOf(player.seat);
  const turnRank = !player.bankrupt && orderIndex >= 0 ? orderIndex + 1 : null;
  const botLabel = `Bot · ${botDifficultyName(player.botDifficulty ?? game.config.botDifficulty)}`;
  const you = own && !shared;
  const status = you
    ? t("Vous", "You", "Bạn")
    : player.bankrupt
      ? t("Faillite", "Bankrupt", "Phá sản")
      : onDevice
        ? t("Ce PC", "This PC", "Máy này")
        : player.control === "bot"
          ? crowded
            ? "Bot"
            : botLabel
          : gone
            ? t("Absent", "Away", "Vắng mặt")
            : online
              ? null
              : t("Hors ligne", "Offline", "Ngoại tuyến");
  const lots = t(
    `${player.properties.length} propriété${player.properties.length > 1 ? "s" : ""}`,
    `${player.properties.length} ${player.properties.length === 1 ? "property" : "properties"}`,
    `${player.properties.length} tài sản`,
  );
  const turn = active && (
    <span
      className="player-turn"
      data-yours={onDevice || undefined}
      aria-hidden="true"
    >
      {turnLabel(game.pending, onDevice)}
    </span>
  );
  const avatar = partyThrows ? (
    <ReactionPicker
      self={own}
      look={player.character}
      glbId={glbId}
      allowCustom={onDevice}
      seat={player.seat}
      name={player.name}
      disabled={reactionDisabled}
      send={onReact}
    />
  ) : (
    <PlayerAvatar
      seat={player.seat}
      look={player.character}
      glbId={glbId}
      allowCustom={onDevice}
    />
  );
  return (
    <article
      data-seat={player.seat}
      data-corner={corner}
      data-rank={rank}
      data-own={own || undefined}
      data-absent={gone || undefined}
      className={`player-card ${active ? "active" : ""} ${player.bankrupt ? "bankrupt" : ""}`}
      style={{ ...playerStyle(player.seat), "--stack": rank } as CSSProperties}
    >
      {speech ? (
        <PlayerSpeech key={speech.id} line={speech} />
      ) : (
        player.onIsland &&
        game.status === "active" && (
          <Suspense fallback={null}>
            <PrisonSpeech seat={player.seat} round={game.round} />
          </Suspense>
        )
      )}
      <div className="player-medallion">
        <TurnRing
          // A new decision restarts the clock, even for the same seat.
          key={active ? game.pending?.deadline : "idle"}
          pending={active ? game.pending : null}
          config={game.config}
          pausedAt={pausedAt}
        />
        {player.onIsland ? (
          <div className="avatar-prison-wrap">
            {avatar}
            <span className="avatar-prison-bars" aria-hidden="true" />
            <span className="prison-turns-badge">
              {t(
                `${Math.max(1, ruleEconomy(economyRule(game.config)).islandMaxFailedEscapes - player.islandTurns)} tours`,
                `${Math.max(1, ruleEconomy(economyRule(game.config)).islandMaxFailedEscapes - player.islandTurns)} left`,
                `Còn ${Math.max(1, ruleEconomy(economyRule(game.config)).islandMaxFailedEscapes - player.islandTurns)} lượt`,
              )}
            </span>
          </div>
        ) : (
          avatar
        )}
        {turnRank !== null && (
          <span
            className="player-order"
            role="img"
            aria-label={t(
              `Ordre de jeu : ${turnRank} sur ${game.turnOrder.length}`,
              `Turn order: ${turnRank} of ${game.turnOrder.length}`,
              `Thứ tự lượt: ${turnRank}/${game.turnOrder.length}`,
            )}
            title={t(
              `Ordre de jeu : ${turnRank} sur ${game.turnOrder.length}`,
              `Turn order: ${turnRank} of ${game.turnOrder.length}`,
              `Thứ tự lượt: ${turnRank}/${game.turnOrder.length}`,
            )}
          >
            {turnRank}
          </span>
        )}
        {!crowded && turn}
      </div>
      <div className="player-card-body">
        <div className="player-head">
          <strong className="player-name" title={player.name}>
            {player.name}
          </strong>
          {crowded &&
            (turn ||
              (gone && (
                <span className="player-turn player-away">
                  {t("Absent", "Away", "Vắng mặt")}
                </span>
              )))}
        </div>
        <div
          className="player-cash"
          style={{ "--glyphs": fullMoney(cash).length } as CSSProperties}
          title={t(
            `Fortune ${money(netWorth(game, player.seat))} · ${lots}`,
            `Net worth ${money(netWorth(game, player.seat))} · ${lots}`,
            `Tài sản ${money(netWorth(game, player.seat))} · ${lots}`,
          )}
        >
          <CoinIcon />
          <MoneyCounter value={cash} playbackRate={moves.playbackRate} />
        </div>
        <div className="player-tags">
          {!player.bankrupt && (
            <span
              className="player-lots"
              role="img"
              aria-label={lots}
              title={lots}
            >
              <Icon name="build" size={17} />
              {player.properties.length}
            </span>
          )}
          {swap === "bot" ? (
            <button
              type="button"
              className="bot-swap"
              aria-expanded={swapOpen}
              aria-label={t(
                `${botLabel}. Remplacer ${player.name} par un ami`,
                `${botLabel}. Replace ${player.name} with a friend`,
                `${botLabel}. Thay ${player.name} bằng bạn bè`,
              )}
              title={t(
                "Remplacer par un ami",
                "Replace with a friend",
                "Thay bằng bạn bè",
              )}
              onClick={(event) => onSwap(event.currentTarget)}
            >
              {status}
            </button>
          ) : (
            status &&
            !(crowded && gone && !own) && (
              <span
                data-status={
                  you
                    ? "own"
                    : player.bankrupt
                      ? "bankrupt"
                      : gone
                        ? "absent"
                        : player.control
                }
                title={player.control === "bot" ? botLabel : undefined}
              >
                {status}
              </span>
            )
          )}
          {held > 0 && (
            <Suspense fallback={null}>
              <HeldCardHand
                cards={player.heldCards}
                config={game.config}
                below={corner.startsWith("top")}
              />
            </Suspense>
          )}
          {held > (crowded ? 1 : 0) && (
            <span
              className="player-held-cards"
              role="img"
              title={player.heldCards.map(cardName).join(" · ")}
              aria-label={t(
                `${held} carte${held > 1 ? "s" : ""}`,
                `${held} card${held === 1 ? "" : "s"}`,
                `${held} thẻ`,
              )}
            >
              ×{held}
            </span>
          )}
        </div>
        <PlayerStatuses state={game} player={player} />
      </div>
      {onDevice && !player.bankrupt && (
        <SkillSlot state={game} player={player} />
      )}
      <AnimatePresence>
        {tag && <MoneyTag key={tag.id} amount={tag.amount} />}
      </AnimatePresence>
    </article>
  );
}
