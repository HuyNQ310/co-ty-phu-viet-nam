import { AnimatePresence, motion } from "motion/react";
import { type RefObject, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { getBoard, ruleEconomy } from "../../shared/board/index.js";
import {
  type Action,
  boardRule,
  economyRule,
  type GameEvent,
  getProperty,
  legalActions,
  type PublicState,
  type Seat,
  skillCooldownRemaining,
} from "../../shared/engine/index.js";
import type { RandomnessStatus } from "../../shared/protocol/index.js";
import { director, useDirector } from "../director/director.js";
import { isVietnamBoard, ofName, translate as t, useLocale } from "../i18n.js";
import { soundTick } from "../sound.js";
import ActionButton from "./ActionButton.js";
import { money, PLAYER_COLORS, tileName, tilePrice } from "./board-display.js";
import { boardPickActions } from "./board-pick.js";
import CardArt from "./CardArt.js";
import CityIllustration from "./CityIllustration.js";
import { cardName } from "./chance-display.js";
import DecisionTimer from "./DecisionTimer.js";
import DecisionTray from "./DecisionTray.js";
import {
  actionKey,
  actionLabel,
  cardTargetCopy,
  decisionCopy,
  settledSale,
} from "./decision-copy.js";
import { buildShortfall } from "./decision-shortfall.js";
import Icon from "./Icon.js";
import { catchFocus } from "./keyboard-focus.js";
import { BankOffer, WorldNotice } from "./Market.js";
import PickStrip from "./PickStrip.js";
import RollButton from "./RollButton.js";
import SaleStrip from "./SaleStrip.js";
import { SkillButton } from "./SkillButton.js";
import SpaceArt from "./SpaceArt.js";
import { TRAY_MOTION } from "./tray-motion.js";
import { useLasting } from "./useLasting.js";
import { useModal } from "./useLeaving.js";
import "./Tray.css";
import "./DecisionPanel.css";

const ANSWER =
  ".roll-button, .decision-resume, .decision-strip:not([data-leaving]) h2";

export type DecisionPanelProps = {
  state: PublicState;
  /** The seat this screen acts for now; null for someone watching. */
  seat: Seat | null;
  /** Names the deciding player when several people share this screen. */
  playerName?: string;
  act: (action: Action, power?: number) => void;
  blocked: boolean;
  randomness: RandomnessStatus | null;
  selected: number | null;
  onSelect: (tile: number) => void;
  onClearSale?: () => void;
  obscured?: boolean;
  picked: number | null;
  onPick: (tile: number) => void;
  /** Holds the focus of a keyboard player between two answers. */
  place?: RefObject<HTMLElement | null>;
};

function TaiXiuDie({ value }: { value: number }) {
  const pips: Record<number, readonly [number, number][]> = {
    1: [[16, 16]],
    2: [
      [10, 10],
      [22, 22],
    ],
    3: [
      [10, 10],
      [16, 16],
      [22, 22],
    ],
    4: [
      [10, 10],
      [22, 10],
      [10, 22],
      [22, 22],
    ],
    5: [
      [10, 10],
      [22, 10],
      [16, 16],
      [10, 22],
      [22, 22],
    ],
    6: [
      [10, 9],
      [22, 9],
      [10, 16],
      [22, 16],
      [10, 23],
      [22, 23],
    ],
  };
  return (
    <svg className="taixiu-die-svg" viewBox="0 0 32 32" aria-hidden="true">
      <rect
        x="2"
        y="2"
        width="28"
        height="28"
        rx="6"
        fill="var(--surface)"
        stroke="var(--edge)"
        strokeWidth="2"
      />
      {(pips[value] ?? pips[1]).map(([cx, cy]) => (
        <circle
          key={`${cx}:${cy}`}
          cx={cx}
          cy={cy}
          r="2.4"
          fill={value === 1 ? "var(--red-text)" : "var(--nuit)"}
        />
      ))}
    </svg>
  );
}

type TaiResult = Extract<GameEvent, { type: "TaiXiuRolled" }>;
type RollInfo = Pick<TaiResult, "side" | "amount" | "won" | "dice">;

function TaiWheel({ last, spin }: { last?: RollInfo; spin: boolean }) {
  const { reducedMotion } = useDirector();
  const dice = last?.dice;
  const total = dice ? dice[0] + dice[1] + dice[2] : 0;
  const triple = dice && dice[0] === dice[1] && dice[1] === dice[2];
  const outcome = triple
    ? t("Triple", "Triple", "Bão")
    : total >= 11
      ? t("Grand", "Over", "Tài")
      : t("Petit", "Under", "Xỉu");
  const angle = total >= 11 ? 345 : 315;
  return (
    <div className="taixiu-wheel-stage" data-spin={spin && !reducedMotion}>
      {!triple && <span className="taixiu-pointer" aria-hidden="true" />}
      <div className="taixiu-wheel-ring">
        <motion.div
          className="taixiu-wheel-face"
          initial={spin && !reducedMotion ? { rotate: angle - 720 } : false}
          animate={{ rotate: angle }}
          transition={{
            duration: spin && !reducedMotion ? 0.72 : 0,
            ease: "easeOut",
          }}
        />
      </div>
      <div className="taixiu-wheel-core">
        <div className="taixiu-dice-row">
          <TaiXiuDie value={dice?.[0] ?? 4} />
          <TaiXiuDie value={dice?.[1] ?? 5} />
          <TaiXiuDie value={dice?.[2] ?? 6} />
        </div>
        <span className="taixiu-result-text">
          {last
            ? `${outcome} · ${total}`
            : t("Grand / Petit", "Over / Under", "Tài / Xỉu")}
        </span>
        {last && (
          <span className="taixiu-result-text" data-won={last.won}>
            {last.won ? "+" : "-"}
            {money(last.amount)}
          </span>
        )}
      </div>
    </div>
  );
}

function useTaiResult() {
  const [result, setResult] = useState<TaiResult | null>(null);
  useEffect(() => {
    let finish: (() => void) | undefined;
    function clear() {
      finish?.();
    }
    const off = director.registerPresenter({
      snap: clear,
      cancel: clear,
      async animate(event, ctx) {
        if (event.type !== "TaiXiuRolled" || ctx.playbackRate > 1) return;
        setResult(event);
        await new Promise<void>((resolve) => {
          const timer = window.setTimeout(clear, 1600);
          finish = () => {
            window.clearTimeout(timer);
            finish = undefined;
            setResult(null);
            resolve();
          };
        });
      },
    });
    return () => {
      off();
      clear();
    };
  }, []);
  return result;
}

function AuctionModal({
  state,
  pending,
  activeName,
  activeCash,
  countdown,
  actions,
  blocked,
  unavailableReason,
  decisionKey,
  onDismiss,
  act,
}: {
  state: PublicState;
  pending: Extract<NonNullable<PublicState["pending"]>, { kind: "auction" }>;
  activeName: string;
  activeCash: number;
  countdown: number;
  actions: readonly Action[];
  blocked: boolean;
  unavailableReason: string;
  decisionKey: string;
  onDismiss: () => void;
  act: (action: Action) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  useModal(dialog);
  useEffect(() => {
    heading.current?.focus();
  }, []);
  const location = tileName(pending.tile, state.config);
  const leader = state.players.find((player) => player.seat === pending.leader);
  const top = leader
    ? `${leader.name} · ${money(pending.bid)}`
    : t("Aucune offre", "No bids yet", "Chưa có người trả giá");
  return createPortal(
    <dialog
      className="market-dialog"
      ref={dialog}
      data-decision={decisionKey}
      aria-labelledby="auction-title"
      onKeyDown={(e) => {
        if (e.key === "Escape") e.stopPropagation();
      }}
      onCancel={(e) => {
        e.preventDefault();
        e.stopPropagation();
        onDismiss();
      }}
    >
      <header>
        <CardArt
          card={
            getBoard(state.config)[pending.tile].kind === "resort"
              ? "Beach Auction"
              : "City Auction"
          }
        />
        <div>
          <small>
            {t("Enchères", "Auction", "Đấu giá")} · {countdown}s
          </small>
          <h2 id="auction-title" ref={heading} tabIndex={-1}>
            {location}
          </h2>
        </div>
        <button
          type="button"
          onClick={onDismiss}
          aria-label={t("Réduire", "Minimize", "Thu gọn")}
        >
          ×
        </button>
      </header>
      <div className="market-body">
        <WorldNotice state={state} />
        <div className="market-total">
          {t("Prix du terrain", "Land price", "Giá đất")}{" "}
          <b>{money(tilePrice(pending.tile, state) ?? 0)}</b>
        </div>
        <div className="market-total">
          {t("En tête", "Leading", "Dẫn giá")} <b>{top}</b>
        </div>
        <p>
          {activeName} ·{" "}
          {t("Solde si vous gagnez", "Cash if you win", "Còn lại nếu thắng")}{" "}
          <b>{money(activeCash - pending.asking)}</b>
        </p>
        <div className="auction-actions">
          <ActionButton
            type="button"
            waiting={blocked}
            waitingReason={unavailableReason}
            onClick={() => act({ type: "Decline" })}
          >
            {t("Passer", "Pass", "Bỏ lượt")}
          </ActionButton>
          <ActionButton
            type="button"
            disabled={!actions.some((a) => a.type === "Bid")}
            disabledReason={t(
              "Pas assez d’argent",
              "Not enough cash",
              "Thiếu tiền mặt",
            )}
            waiting={blocked}
            waitingReason={unavailableReason}
            onClick={() => act({ type: "Bid" })}
          >
            {actionLabel({ type: "Bid" }, state)} · {money(pending.asking)}
          </ActionButton>
        </div>
        <small className="auction-hint">
          {t(
            "Passer vous retire de cette vente. Seul le gagnant paie.",
            "Passing exits this auction. Only the winner pays.",
            "Bỏ lượt là rời phiên đấu giá. Chỉ người thắng mới trả tiền.",
          )}
        </small>
      </div>
    </dialog>,
    document.body,
  );
}

function TaiXiuModal({
  state,
  title,
  description,
  pending,
  countdown,
  blocked,
  unavailableReason,
  reducedMotion,
  decisionKey,
  onDismiss,
  act,
}: {
  state: PublicState;
  title: string;
  description: string;
  pending: Extract<NonNullable<PublicState["pending"]>, { kind: "tai-xiu" }>;
  countdown: number;
  blocked: boolean;
  unavailableReason: string;
  reducedMotion: boolean;
  decisionKey: string;
  onDismiss: () => void;
  act: (action: Action) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const [bet, setBet] = useState<number | null>(null);
  const [side, setSide] = useState<"tai" | "xiu" | null>(null);
  useModal(dialog);
  useEffect(() => {
    heading.current?.focus();
  }, []);
  const activeBet =
    bet !== null && pending.bets.includes(bet)
      ? bet
      : (pending.bets[0] ?? 100_000);

  return createPortal(
    <dialog
      ref={dialog}
      className="decision-panel decision-popup"
      data-kind="tai-xiu"
      data-decision={decisionKey}
      data-own="true"
      data-busy={blocked}
      aria-labelledby="decision-heading"
      aria-describedby="decision-description"
      onKeyDown={(e) => {
        if (e.key === "Escape") e.stopPropagation();
      }}
      onCancel={(e) => {
        e.preventDefault();
        e.stopPropagation();
        onDismiss();
      }}
    >
      <motion.div
        className="decision-popup-inner"
        {...TRAY_MOTION}
        initial={reducedMotion ? false : TRAY_MOTION.initial}
      >
        <div className="tray-piece taixiu-tray-piece">
          <div className="tray-head decision-head taixiu-head">
            <div className="tray-ribbon decision-popup-ribbon">
              <h2 ref={heading} tabIndex={-1} id="decision-heading">
                {title}
              </h2>
            </div>
          </div>
          <div className="decision-corner">
            <DecisionTimer seconds={countdown} />
            <button
              type="button"
              className="icon-button"
              aria-label={t(
                "Réduire le choix",
                "Minimize the decision",
                "Thu nhỏ lựa chọn",
              )}
              onClick={onDismiss}
            >
              <Icon name="minimize" size={20} />
            </button>
          </div>
          <p id="decision-description" className="taixiu-description">
            {description}
          </p>
          <WorldNotice state={state} />
          <div className="taixiu-wheel-box">
            <div className="taixiu-top-row">
              <span className="taixiu-round-badge">
                {t(
                  `Tour ${pending.round}/3`,
                  `Round ${pending.round}/3`,
                  `Lượt ${pending.round}/3`,
                )}
              </span>
              {pending.bets.length > 1 && (
                <div className="taixiu-bets">
                  {pending.bets.map((option) => (
                    <ActionButton
                      key={option}
                      type="button"
                      className={
                        option === activeBet ? "button primary" : "button quiet"
                      }
                      waiting={blocked}
                      waitingReason={unavailableReason}
                      onClick={() => setBet(option)}
                    >
                      {money(option)}
                    </ActionButton>
                  ))}
                </div>
              )}
            </div>
            <TaiWheel last={pending.lastRoll} spin={false} />
            <div className="taixiu-sides">
              <ActionButton
                type="button"
                className="button taixiu-side-btn"
                data-side="tai"
                data-selected={side === "tai"}
                aria-pressed={side === "tai"}
                waiting={blocked}
                waitingReason={unavailableReason}
                onClick={() => setSide("tai")}
              >
                <span>{t("Grand", "Over", "TÀI")}</span>
                <small>11-17</small>
              </ActionButton>
              <ActionButton
                type="button"
                className="button taixiu-side-btn"
                data-side="xiu"
                data-selected={side === "xiu"}
                aria-pressed={side === "xiu"}
                waiting={blocked}
                waitingReason={unavailableReason}
                onClick={() => setSide("xiu")}
              >
                <span>{t("Petit", "Under", "XỈU")}</span>
                <small>4-10</small>
              </ActionButton>
            </div>
            <div className="taixiu-actions-row">
              <ActionButton
                type="button"
                className="button quiet"
                waiting={blocked}
                waitingReason={unavailableReason}
                onClick={() => act({ type: "Decline" })}
              >
                {t("Quitter", "Stop", "Dừng chơi")}
              </ActionButton>
              <ActionButton
                type="button"
                className="button primary"
                disabled={!side}
                disabledReason={t(
                  "Choisissez Grand ou Petit",
                  "Pick Over or Under",
                  "Chọn Tài hoặc Xỉu trước",
                )}
                waiting={blocked}
                waitingReason={unavailableReason}
                onClick={() => {
                  if (!side) return;
                  act({
                    type: "PlayTaiXiu",
                    side,
                    amount: activeBet,
                  });
                }}
              >
                {side
                  ? t(
                      `Lancer · ${money(activeBet)}`,
                      `Spin · ${money(activeBet)}`,
                      `Bắt đầu quay · ${money(activeBet)}`,
                    )
                  : t(
                      "Choisir Grand / Petit",
                      "Pick Over / Under",
                      "Chọn Tài hoặc Xỉu",
                    )}
              </ActionButton>
            </div>
          </div>
        </div>
      </motion.div>
    </dialog>,
    document.body,
  );
}

/**
 * What the player has to answer now, at the foot of the board: the roll button
 * with throw power, skill cards & bank trigger, a Grand Jeu tray for decisions
 * to read, a strip for board picks / forced sales, or Auction / Tai Xiu.
 * Adapted from Polytour (Apache-2.0); see NOTICE.
 */
export default function DecisionPanel({
  state,
  seat: viewer,
  playerName,
  act,
  blocked,
  randomness,
  selected,
  onSelect,
  onClearSale,
  obscured = false,
  picked,
  onPick,
  place,
}: DecisionPanelProps) {
  const { t } = useLocale();
  const { busy, reducedMotion, viewState } = useDirector();
  const taiResult = useTaiResult();
  const [now, setNow] = useState(Date.now());
  const [selection, setSelection] = useState<{
    decision: string;
    action: string;
    tile?: number | null;
  } | null>(null);
  const [dismissed, setDismissed] = useState<string | null>(null);
  const resumeRef = useRef<HTMLButtonElement>(null);
  const obscuredRef = useRef(obscured);
  obscuredRef.current = obscured;

  const pending = state.pending;
  const decisionSeat = pending?.seat ?? state.activeSeat;
  const seat = viewer ?? decisionSeat;
  const active = state.players.find((player) => player.seat === decisionSeat);
  const ownTurn =
    viewer !== null &&
    decisionSeat === viewer &&
    !active?.bankrupt &&
    state.status === "active";
  const named = (text: string) =>
    playerName ? `${playerName} · ${text}` : text;
  const rngBusy = randomness !== null && randomness.status !== "resolved";
  const rngLong = useLasting(rngBusy, 500);
  const decisionKey = `${pending?.kind ?? "roll"}:${decisionSeat}:${pending?.deadline ?? 0}:${pending && "tile" in pending ? pending.tile : ""}`;
  const actions = ownTurn
    ? legalActions(state, seat).filter((a) => a.type !== "Hunt")
    : [];
  const decline = actions.find((action) => action.type === "Decline");
  const unavailableReason = blocked
    ? t(
        "Attendez la fin de l’action ou la reconnexion au serveur.",
        "Wait for the current action to finish or for the server to reconnect.",
        "Chờ hành động hiện tại hoàn tất hoặc kết nối lại.",
      )
    : t(
        "Choisissez une propriété en surbrillance sur le plateau.",
        "Choose a highlighted property on the board.",
        "Chọn tài sản đang sáng trên bàn cờ.",
      );

  const countdown = pending
    ? Math.max(
        0,
        Math.ceil(
          (pending.deadline -
            (state.pause?.kind === "paused" ? state.pause.startedAt : now)) /
            1000,
        ),
      )
    : 0;

  const lastTick = useRef<string | null>(null);
  useEffect(() => {
    if (
      !ownTurn ||
      !pending ||
      state.pause?.kind === "paused" ||
      countdown < 1 ||
      countdown > 5
    ) {
      if (!pending || !ownTurn) lastTick.current = null;
      return;
    }
    const tickKey = `${decisionKey}:${countdown}`;
    if (lastTick.current === tickKey) return;
    lastTick.current = tickKey;
    soundTick(countdown);
  }, [countdown, decisionKey, ownTurn, pending, state.pause?.kind]);

  const saleSettled = settledSale(state);
  const shortfall = ownTurn ? buildShortfall(state) : null;

  // In forced sale, clicking a board tile passes it via `selected`, or picking
  // "Declare bankruptcy" puts DECLINE in local selection state.
  const selectedFromBoard =
    pending?.kind === "sell" && selected !== null
      ? actions.find((a) => a.type === "Sell" && a.tile === selected)
      : undefined;
  const selectedInState =
    selection?.decision === decisionKey
      ? actions.find((a) => actionKey(a) === selection.action)
      : undefined;
  const suggested =
    pending?.kind === "sell"
      ? selectedFromBoard
      : shortfall
        ? decline
        : (actions.find((action) => action.type !== "Decline") ?? decline);
  const selectedAction =
    pending?.kind === "sell"
      ? selectedInState?.type === "Decline" && selection?.tile === selected
        ? selectedInState
        : selectedFromBoard
      : (selectedInState ?? suggested);
  const bankruptcy =
    pending?.kind === "sell" &&
    !saleSettled &&
    selectedAction?.type === "Decline";

  const trayPending =
    ownTurn &&
    (pending?.kind === "buy" ||
      pending?.kind === "build" ||
      pending?.kind === "buyout" ||
      pending?.kind === "island" ||
      pending?.kind === "rent-card")
      ? pending
      : null;
  const auctionPending =
    ownTurn && pending?.kind === "auction" ? pending : null;
  const taiPending = ownTurn && pending?.kind === "tai-xiu" ? pending : null;

  const modalWanted =
    (trayPending !== null || auctionPending !== null || taiPending !== null) &&
    !busy &&
    !rngBusy &&
    !obscured &&
    dismissed !== decisionKey;
  const trayOpen = trayPending !== null && modalWanted;
  const auctionOpen = auctionPending !== null && modalWanted;
  const taiOpen = taiPending !== null && modalWanted;
  const modalTile = pending && "tile" in pending ? pending.tile : null;

  const [kindTitle, kindDescription] = decisionCopy(pending?.kind ?? "roll");
  let title = kindTitle;
  let description = kindDescription;
  if (pending?.kind === "island") {
    const left = Math.max(
      0,
      ruleEconomy(economyRule(state.config)).islandMaxFailedEscapes -
        (active?.islandTurns ?? 0),
    );
    const plural = left === 1 ? "" : "s";
    description = `${
      state.config.escapeCard === true
        ? t(
            `Faites un double, utilisez votre carte d’évasion ou payez ${money(pending.fee)} pour repartir.`,
            `Roll doubles, use your escape card or pay ${money(pending.fee)} to leave.`,
            isVietnamBoard()
              ? `Gieo đôi, dùng thẻ ra tù hoặc trả ${money(pending.fee)} để ra tù.`
              : `Gieo đôi, dùng thẻ thoát đảo hoặc trả ${money(pending.fee)} để rời đảo.`,
          )
        : t(
            `Faites un double ou payez ${money(pending.fee)} pour repartir.`,
            `Roll doubles or pay ${money(pending.fee)} to leave.`,
            isVietnamBoard()
              ? `Gieo đôi hoặc trả ${money(pending.fee)} để ra tù.`
              : `Gieo đôi hoặc trả ${money(pending.fee)} để rời đảo.`,
          )
    } ${t(
      `Vous serez libéré après ${left} lancer${plural} raté${plural} supplémentaire${plural}.`,
      `You are released after ${left} more failed roll${plural}.`,
      `Bạn được thả sau ${left} lần gieo hụt nữa.`,
    )}`;
  } else if (pending?.kind === "card-target") {
    title = cardName(pending.card);
    description =
      pending.card === "Land Swap" && pending.sourceTile !== undefined
        ? t(
            `Votre ville ${ofName(tileName(pending.sourceTile, state.config))} sera échangée avec la ville choisie. Les constructions restent sur chaque propriété.`,
            `Your city of ${tileName(pending.sourceTile, state.config)} will be swapped for the selected city. Buildings stay on each property.`,
            `Thành phố ${tileName(pending.sourceTile, state.config)} của bạn sẽ đổi lấy thành phố đã chọn. Công trình giữ nguyên vị trí.`,
          )
        : cardTargetCopy(state, pending.card, pending.seat);
  } else if (
    pending?.kind === "buy" &&
    getBoard(state.config)[pending.tile].kind === "resort"
  ) {
    title = t("Acheter une plage", "Buy a beach", "Mua bãi biển");
  } else if (pending?.kind === "host" && decline) {
    const fee = money(ruleEconomy(economyRule(state.config)).championshipFee);
    description = t(
      `Déplacer le championnat coûte ${fee}, le renouveler est gratuit. Chaque édition ajoute ×1 au loyer de la ville hôte.`,
      `Moving the championship costs ${fee}; renewing it is free. Each edition adds ×1 to the host city’s rent.`,
      isVietnamBoard()
        ? `Chuyển địa điểm Concert tốn ${fee}, gia hạn miễn phí. Mỗi kỳ tăng thêm ×1 tiền thuê.`
        : `Chuyển giải tốn ${fee}, gia hạn miễn phí. Mỗi kỳ tăng thêm ×1 tiền thuê.`,
    );
  } else if (shortfall) {
    title = t(
      "Travaux hors budget",
      "Can’t afford to build",
      "Không đủ tiền xây",
    );
    description = t(
      `Pas assez d’argent pour construire : il vous manque ${money(shortfall.missing)}.`,
      `Not enough cash to build: you are ${money(shortfall.missing)} short.`,
      `Thiếu ${money(shortfall.missing)} để xây dựng.`,
    );
  }

  useEffect(() => {
    if (state.pause?.kind === "paused") return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [state.pause?.kind]);

  useEffect(() => {
    if (dismissed === decisionKey && !modalWanted && !obscuredRef.current)
      resumeRef.current?.focus();
  }, [dismissed, decisionKey, modalWanted]);

  const modalOpen = trayOpen || auctionOpen || taiOpen;
  const hadModal = useRef(false);
  useEffect(() => {
    if (modalOpen) {
      hadModal.current = true;
      return;
    }
    if (!hadModal.current || busy || rngBusy || obscured) return;
    hadModal.current = false;
    if (dismissed === decisionKey) return;
    if (document.querySelector("dialog[open]")) return;
    document.querySelector<HTMLElement>(ANSWER)?.focus();
  }, [modalOpen, busy, rngBusy, obscured, dismissed, decisionKey]);

  useEffect(() => {
    const waiting =
      place?.current ??
      document.querySelector<HTMLElement>(".contextual-action");
    catchFocus(waiting?.querySelector<HTMLElement>(ANSWER) ?? waiting, waiting);
  });

  function confirm(action: Action | undefined) {
    if (
      action &&
      !blocked &&
      ownTurn &&
      actions.some((candidate) => actionKey(candidate) === actionKey(action))
    )
      act(action);
  }

  const selling = ownTurn && pending?.kind === "sell" && !busy && !rngBusy;
  const pickPending =
    ownTurn &&
    !busy &&
    !rngBusy &&
    (pending?.kind === "travel" ||
      pending?.kind === "host" ||
      pending?.kind === "card-target")
      ? pending
      : null;
  const choices = pickPending ? boardPickActions(state, seat) : [];

  const shownSeat =
    busy && viewState
      ? (viewState.pending?.seat ?? viewState.activeSeat)
      : decisionSeat;
  const shownName =
    state.players.find((player) => player.seat === shownSeat)?.name ??
    t("Votre adversaire", "Your opponent", "Đối thủ");
  const statusTitle = rngBusy
    ? randomness?.status === "error"
      ? t(
          "Le lancer se fait attendre",
          "Waiting for the dice",
          "Đang chờ xúc xắc",
        )
      : t("Les dés se préparent", "Preparing the dice", "Chuẩn bị xúc xắc")
    : ownTurn && !busy
      ? named(title)
      : viewer !== null && shownSeat === viewer
        ? t("Votre tour", "Your turn", "Đến lượt bạn")
        : t(
            `${shownName} joue`,
            `${shownName} is playing`,
            `${shownName} đang chơi`,
          );

  const rolling = !pending || pending.kind === "roll";
  const saleTile =
    selectedFromBoard?.type === "Sell" ? selectedFromBoard.tile : null;

  // Watchers during Tai Xiu or opponent Auction
  const taiWatcher =
    !obscured &&
    (taiResult || (!ownTurn && !busy && pending?.kind === "tai-xiu"));
  const auctionWatcher =
    !obscured && !ownTurn && !busy && pending?.kind === "auction" && active;

  const waitingForDice = (
    <section
      className="decision-panel decision-compact decision-wait tray-piece"
      data-kind={pending?.kind ?? "roll"}
      data-own={ownTurn}
      data-busy="true"
      aria-labelledby="decision-heading"
    >
      <h2 id="decision-heading">{statusTitle}</h2>
      {randomness?.commitment?.mode === "drand" && (
        <p>
          {t(
            "Le serveur attend le signal drand annoncé et vérifie sa signature.",
            "Waiting for the announced drand beacon and verifying its signature.",
            "Đang chờ tín hiệu drand đã công bố.",
          )}
        </p>
      )}
      <div className="rng-wait" role="status">
        <span className="spinner" />
        {randomness?.commitment?.round
          ? t(
              `Signal drand #${randomness.commitment.round}`,
              `Drand beacon #${randomness.commitment.round}`,
              `Tín hiệu drand #${randomness.commitment.round}`,
            )
          : t("Tirage serveur…", "Rolling dice…", "Đang gieo…")}
      </div>
    </section>
  );

  const skillControl =
    pending?.kind === "roll" &&
    active &&
    (() => {
      const skillActions = actions.filter(
        (a): a is Extract<typeof a, { type: "UseSkill" }> =>
          a.type === "UseSkill",
      );
      const canUseSkill = skillActions.length > 0;
      const skillCooldown = skillCooldownRemaining(state, active);
      const hasActiveSkill =
        active.skill !== undefined &&
        ((state.config.trollSkills === true &&
          active.skill >= 0 &&
          active.skill <= 11) ||
          (state.config.activeSkills === true &&
            active.skill >= 8 &&
            active.skill <= 11));
      const showSkillCooldown =
        !canUseSkill && hasActiveSkill && skillCooldown > 0;
      if (!canUseSkill && !showSkillCooldown) return null;
      const button = (
        <SkillButton
          key={`skill:${decisionKey}`}
          state={state}
          skill={active.skill ?? 0}
          actions={skillActions}
          blocked={blocked || showSkillCooldown}
          onUse={act}
        />
      );
      if (!showSkillCooldown) return button;
      return (
        <div className="skill-cooldown-wrap">
          {button}
          <span className="skill-cooldown-badge" role="status">
            {t(
              `Recharge : ${skillCooldown} ${skillCooldown === 1 ? "manche" : "manches"}`,
              `Cooldown: ${skillCooldown} ${skillCooldown === 1 ? "round" : "rounds"}`,
              `Còn ${skillCooldown} vòng`,
            )}
          </span>
        </div>
      );
    })();

  const answering = (
    <section
      className="decision-panel decision-compact"
      data-kind={pending?.kind ?? "roll"}
      data-own="true"
      data-busy="false"
      aria-labelledby="decision-heading"
    >
      <h2 id="decision-heading" className="sr-only">
        {statusTitle}
      </h2>
      {rolling && pending && (
        <span
          className="sr-only"
          role="timer"
          aria-label={t(
            `${countdown} secondes pour lancer`,
            `${countdown} seconds to roll`,
            `Còn ${countdown} giây để gieo`,
          )}
        >
          {countdown}s
        </span>
      )}
      <div className="decision-actions">
        {rolling ? (
          <>
            {actions
              .filter(
                (a) =>
                  a.type !== "Deposit" &&
                  a.type !== "Borrow" &&
                  a.type !== "UseSkill",
              )
              .map((action) =>
                action.type === "Roll" ? (
                  <RollButton
                    key={actionKey(action)}
                    label={actionLabel(action, state)}
                    again={state.doublesInTurn > 0}
                    waiting={blocked}
                    reason={unavailableReason}
                    roll={(power) => act(action, power)}
                  />
                ) : (
                  <ActionButton
                    type="button"
                    key={actionKey(action)}
                    className="button primary roll-button"
                    aria-label={actionLabel(action, state)}
                    waiting={blocked}
                    waitingReason={unavailableReason}
                    onClick={() => act(action)}
                  >
                    <Icon name="dice" size={24} />
                    {actionLabel(action, state)}
                  </ActionButton>
                ),
              )}
            {skillControl}
            {active && state.config.marketEvents && (
              <BankOffer
                key={decisionKey}
                player={active}
                actions={actions}
                act={act}
                blocked={blocked}
                countdown={countdown}
              />
            )}
            {active?.chosenRoll === true &&
              actions.some((a) => a.type === "Roll") && (
                <div className="chosen-roll-picker">
                  <span className="chosen-roll-label">
                    {t(
                      "Choisir le total (2-12)",
                      "Pick roll total (2-12)",
                      "Chọn tổng xúc xắc (2-12)",
                    )}
                  </span>
                  <div className="chosen-roll-grid">
                    {[2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((total) => (
                      <ActionButton
                        key={total}
                        type="button"
                        className="chosen-roll-chip"
                        waiting={blocked}
                        waitingReason={unavailableReason}
                        onClick={() =>
                          act({ type: "Roll", chosenTotal: total })
                        }
                      >
                        {total}
                      </ActionButton>
                    ))}
                  </div>
                </div>
              )}
          </>
        ) : (
          <button
            ref={resumeRef}
            type="button"
            className="button primary decision-resume"
            onClick={() => setDismissed(null)}
          >
            <span className="decision-resume-art">
              {modalTile === null || pending?.kind === "tai-xiu" ? (
                <SpaceArt
                  kind={pending?.kind === "tai-xiu" ? "tai-xiu" : "island"}
                />
              ) : (
                <CityIllustration
                  tile={modalTile}
                  boardRule={boardRule(state.config)}
                  level={getProperty(state, modalTile)?.level ?? 0}
                  color={
                    PLAYER_COLORS[getProperty(state, modalTile)?.owner ?? seat]
                  }
                />
              )}
            </span>
            <span className="decision-resume-text">
              {title}
              <small>
                {t("Reprendre le choix", "Resume decision", "Tiếp tục chọn")}
              </small>
            </span>
            <DecisionTimer seconds={countdown} />
          </button>
        )}
      </div>
    </section>
  );

  const watching = taiWatcher ? (
    (() => {
      const last =
        taiResult ??
        (pending?.kind === "tai-xiu" ? pending.lastRoll : undefined);
      const who = state.players.find(
        (p) => p.seat === (taiResult?.seat ?? decisionSeat),
      );
      return createPortal(
        <section className="tai-watch tray-piece" role="status">
          <strong>
            {who?.name} · {t("Grand ou petit", "Over / Under", "Tài Xỉu")}
          </strong>
          <TaiWheel
            key={taiResult ? "roll" : "wait"}
            last={last}
            spin={!!taiResult}
          />
          {last && (
            <span>
              {last.side === "tai"
                ? t("Grand", "Over", "Tài")
                : t("Petit", "Under", "Xỉu")}{" "}
              · {money(last.amount)}
            </span>
          )}
          {!taiResult && pending?.kind === "tai-xiu" && (
            <small>
              {t("Choix", "Choosing", "Đang chọn cược")} · {pending.round}/3 ·{" "}
              {countdown}s
            </small>
          )}
        </section>,
        document.body,
      );
    })()
  ) : auctionWatcher ? (
    (() => {
      const location = tileName(pending.tile, state.config);
      const leader = state.players.find(
        (player) => player.seat === pending.leader,
      );
      const top = leader
        ? `${leader.name} · ${money(pending.bid)}`
        : t("Aucune offre", "No bids yet", "Chưa có người trả giá");
      return (
        <section className="auction-watch tray-piece" role="status">
          <strong>
            {t("Enchères", "Auction", "Đấu giá")} · {location}
          </strong>
          <span>{top}</span>
          <span>
            {active.name} · {money(pending.asking)} · {countdown}s
          </span>
        </section>
      );
    })()
  ) : (
    <p className="sr-only" role="status">
      {statusTitle}
    </p>
  );

  return (
    <>
      <AnimatePresence>
        {trayPending && trayOpen && (
          <DecisionTray
            key={decisionKey}
            state={state}
            pending={trayPending}
            seat={seat}
            title={named(title)}
            description={description}
            countdown={countdown}
            actions={actions}
            selectedAction={selectedAction}
            blocked={blocked}
            unavailableReason={unavailableReason}
            reducedMotion={reducedMotion}
            decisionKey={decisionKey}
            obscured={obscuredRef}
            onChoose={(action) => {
              setSelection({
                decision: decisionKey,
                action: actionKey(action),
              });
              if ("tile" in action) onSelect(action.tile);
            }}
            onConfirm={() => confirm(selectedAction)}
            onDecline={act}
            onDismiss={() => setDismissed(decisionKey)}
          />
        )}
        {selling && (
          <SaleStrip
            key="sale"
            state={state}
            seat={seat}
            named={named}
            settled={saleSettled}
            bankruptcy={bankruptcy}
            countdown={countdown}
            decline={decline}
            tile={saleTile}
            selected={selectedAction}
            blocked={blocked}
            unavailableReason={unavailableReason}
            reducedMotion={reducedMotion}
            onConfirm={() => confirm(selectedAction)}
            onBankruptcyStep={() => {
              if (!decline) return;
              onClearSale?.();
              setSelection({
                decision: decisionKey,
                action: actionKey(decline),
                tile: onClearSale ? null : selected,
              });
            }}
            onBackToSales={() => setSelection(null)}
            act={act}
          />
        )}
        {pickPending && (
          <PickStrip
            key={decisionKey}
            state={state}
            pending={pickPending}
            seat={seat}
            title={named(title)}
            instruction={description}
            countdown={countdown}
            actions={actions}
            choices={choices}
            picked={choices.find((action) => action.tile === picked)}
            blocked={blocked}
            unavailableReason={unavailableReason}
            reducedMotion={reducedMotion}
            onPick={onPick}
            act={act}
          />
        )}
        {auctionPending && auctionOpen && active && (
          <AuctionModal
            key={decisionKey}
            state={state}
            pending={auctionPending}
            activeName={active.name}
            activeCash={active.cash}
            countdown={countdown}
            actions={actions}
            blocked={blocked}
            unavailableReason={unavailableReason}
            decisionKey={decisionKey}
            onDismiss={() => setDismissed(decisionKey)}
            act={act}
          />
        )}
        {taiPending && taiOpen && (
          <TaiXiuModal
            key={decisionKey}
            state={state}
            title={named(title)}
            description={description}
            pending={taiPending}
            countdown={countdown}
            blocked={blocked}
            unavailableReason={unavailableReason}
            reducedMotion={reducedMotion}
            decisionKey={decisionKey}
            onDismiss={() => setDismissed(decisionKey)}
            act={act}
          />
        )}
      </AnimatePresence>
      {trayOpen || auctionOpen || taiOpen || selling || pickPending
        ? null
        : rngBusy && (rngLong || !rolling)
          ? waitingForDice
          : ownTurn && !busy
            ? answering
            : watching}
    </>
  );
}
