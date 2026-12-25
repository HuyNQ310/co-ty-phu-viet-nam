import { motion } from "motion/react";
import {
  type CSSProperties,
  type ReactNode,
  type RefObject,
  useLayoutEffect,
  useRef,
} from "react";
import { createPortal } from "react-dom";
import { getBoard, ruleEconomy } from "../../shared/board/index.js";
import type { BuildLevel } from "../../shared/board/types.js";
import {
  type Action,
  actionCost,
  boardRule,
  buyoutPriceAt,
  economyRule,
  getProperty,
  maxBuildLevel,
  type PublicState,
  previewPropertyRent,
  rentCardPayment,
  type Seat,
} from "../../shared/engine/index.js";
import { useDirector } from "../director/director.js";
import { isVietnamBoard, useLocale } from "../i18n.js";
import ActionButton from "./ActionButton.js";
import { levelName, money, PLAYER_COLORS, tileName } from "./board-display.js";
import CardArt from "./CardArt.js";
import CityIllustration from "./CityIllustration.js";
import DecisionTimer from "./DecisionTimer.js";
import { actionKey, actionLabel, confirmLabel } from "./decision-copy.js";
import { buildShortfall } from "./decision-shortfall.js";
import Icon from "./Icon.js";
import { WorldNotice } from "./Market.js";
import PlayerAvatar from "./PlayerAvatar.js";
import PriceLabel from "./PriceLabel.js";
import RentEffects from "./RentEffects.js";
import { rentEffects } from "./rent-effects.js";
import SpaceArt, { type SpaceArtKind } from "./SpaceArt.js";
import { TRAY_MOTION } from "./tray-motion.js";
import { useBoardFocus } from "./useBoardFocus.js";
import { useLasting } from "./useLasting.js";
import { useModal } from "./useLeaving.js";
import "./Tray.css";
import "./DecisionTray.css";

type ConstructionAction = Extract<Action, { type: "Buy" | "Build" }>;
export type TrayPending = Extract<
  NonNullable<PublicState["pending"]>,
  { kind: "buy" | "build" | "buyout" | "island" | "rent-card" }
>;
const ISLAND_WAYS: readonly { action: Action; art: SpaceArtKind }[] = [
  { action: { type: "Roll" }, art: "roll" },
  { action: { type: "PayIsland" }, art: "ferry" },
  { action: { type: "UseEscapeCard" }, art: "escape" },
];

function ruleCap(state: PublicState, pending: TrayPending, seat: Seat): number {
  if (pending.kind !== "buy" && pending.kind !== "build") return 0;
  return state.config.hotelPurchaseRule === "staged-hotels"
    ? Math.min(
        pending.maxLevel,
        maxBuildLevel(state, seat, pending.tile, pending.kind === "buy"),
      )
    : pending.maxLevel;
}

function levelSteps(
  state: PublicState,
  pending: TrayPending,
  seat: Seat,
  legal: readonly ConstructionAction[],
): { action: ConstructionAction; legal: boolean }[] {
  if (pending.kind !== "buy" && pending.kind !== "build") return [];
  if (getBoard(state.config)[pending.tile].kind === "resort") return [];
  const first =
    pending.kind === "buy"
      ? 0
      : (getProperty(state, pending.tile)?.level ?? 0) + 1;
  const last = Math.min(
    ruleEconomy(economyRule(state.config)).topLevel,
    Math.max(4, ruleCap(state, pending, seat)),
  );
  const steps: { action: ConstructionAction; legal: boolean }[] = [];
  for (let level = first; level <= last; level++) {
    const action = legal.find((choice) => choice.level === level);
    steps.push({
      action: action ?? {
        type: pending.kind === "buy" ? "Buy" : "Build",
        level: level as BuildLevel,
      },
      legal: Boolean(action),
    });
  }
  return steps;
}

/**
 * The decisions that need reading: buy, build, buy out, leave the island, rent.
 * Adapted from Polytour (Apache-2.0); see NOTICE.
 */
export default function DecisionTray({
  state,
  pending,
  seat,
  title,
  description,
  countdown,
  actions,
  selectedAction,
  blocked,
  unavailableReason,
  reducedMotion,
  decisionKey,
  obscured,
  onChoose,
  onConfirm,
  onDecline,
  onDismiss,
}: {
  state: PublicState;
  pending: TrayPending;
  seat: Seat;
  title: string;
  description: string;
  countdown: number;
  actions: readonly Action[];
  selectedAction: Action | undefined;
  blocked: boolean;
  unavailableReason: string;
  reducedMotion: boolean;
  decisionKey: string;
  obscured: RefObject<boolean>;
  onChoose: (action: Action) => void;
  onConfirm: () => void;
  onDecline: (action: Action) => void;
  onDismiss: () => void;
}) {
  const { t } = useLocale();
  const { busy } = useDirector();
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const previousFocus = useRef<Element | null>(null);
  useLayoutEffect(() => {
    previousFocus.current = document.activeElement;
  }, []);
  const leaving = useModal(dialog);
  useLayoutEffect(() => {
    if (!leaving) {
      heading.current?.focus();
      return;
    }
    if (obscured.current || busy) return;
    if (document.querySelector("dialog[open]")) return;
    const activeDecision = document.querySelector<HTMLElement>(
      ".decision-strip:not([data-leaving]) h2, .decision-compact .roll-button, .decision-compact .decision-resume",
    );
    if (activeDecision) {
      activeDecision.focus();
      return;
    }
    const previous = previousFocus.current;
    if (
      previous instanceof HTMLElement &&
      previous !== document.body &&
      previous.isConnected &&
      !previous.matches(":disabled, [aria-disabled='true']")
    )
      previous.focus();
  }, [leaving, obscured, busy]);

  const waited = useLasting(blocked);
  const player = state.players.find((each) => each.seat === seat);
  const decline = actions.find((action) => action.type === "Decline");
  const shortfall = buildShortfall(state);
  const tile = "tile" in pending ? pending.tile : null;
  const marker = useBoardFocus(
    dialog,
    [tile ?? player?.position ?? 0],
    !leaving,
  );
  const property = tile === null ? undefined : getProperty(state, tile);
  const owner =
    property?.owner != null
      ? state.players.find((each) => each.seat === property.owner)
      : undefined;
  const resort =
    tile !== null && getBoard(state.config)[tile].kind === "resort";
  const construction = pending.kind === "buy" || pending.kind === "build";
  const cap = ruleCap(state, pending, seat);
  const steps = levelSteps(
    state,
    pending,
    seat,
    actions.filter(
      (action): action is ConstructionAction =>
        action.type === "Buy" || action.type === "Build",
    ),
  );
  const cards = actions.filter((action) => action.type === "UseRentCard");
  const count =
    pending.kind === "island"
      ? ISLAND_WAYS.length
      : steps.length || cards.length;
  const level =
    selectedAction && "level" in selectedAction
      ? selectedAction.level
      : (shortfall?.level ?? property?.level ?? 0);
  const cost = !selectedAction
    ? 0
    : pending.kind === "rent-card"
      ? rentCardPayment(
          pending.amount,
          selectedAction.type === "UseRentCard" ? selectedAction.card : null,
        )
      : actionCost(state, selectedAction);
  const spends =
    pending.kind === "rent-card" ||
    (selectedAction !== undefined &&
      ["Buy", "Build", "Buyout", "PayIsland"].includes(selectedAction.type));
  const effects =
    tile !== null && pending.kind !== "rent-card"
      ? rentEffects(state, tile, seat, level)
      : [];

  const lockedReason = (locked: BuildLevel) =>
    locked <= cap
      ? t("Pas assez d’argent", "Not enough cash", "Thiếu tiền mặt")
      : locked === 4 && state.config.hotelPurchaseRule === "staged-hotels"
        ? t(
            "Hôtel : 3 maisons, un tour complet, puis revenir ici",
            "Hotel: three houses, one complete lap, then land here again",
            "Khách sạn cần ba nhà, đủ một vòng và quay lại thành phố.",
          )
        : locked === 4
          ? t(
              "Hôtel après votre premier tour complet",
              "Hotel after your first complete lap",
              "Khách sạn sau vòng đầu tiên",
            )
          : locked === 3
            ? t(
                "3 maisons après votre premier tour complet",
                "Three houses after your first complete lap",
                "Ba nhà sau vòng đầu tiên",
              )
            : t("Pas encore disponible", "Not available yet", "Chưa khả dụng");

  const islandReason = (action: Action) =>
    action.type !== "UseEscapeCard"
      ? t("Pas assez d’argent", "Not enough cash", "Thiếu tiền mặt")
      : player?.heldCards.includes("Escape")
        ? t(
            "Cette carte ne peut pas être utilisée maintenant.",
            "This card cannot be used right now.",
            "Chưa thể dùng thẻ này.",
          )
        : state.config.escapeCard === true
          ? t(
              "Vous n’avez pas de carte d’évasion. Obtenez-la sur une case Surprise.",
              "You do not have an escape card. Draw one on a Chance space.",
              isVietnamBoard()
                ? "Bạn chưa có thẻ ra tù. Hãy rút thẻ cơ hội."
                : "Bạn chưa có thẻ thoát đảo. Hãy rút thẻ cơ hội.",
            )
          : t(
              "Les cartes d’évasion ne font pas partie des règles de cette salle.",
              "Escape cards are not part of this room’s rules.",
              isVietnamBoard()
                ? "Phòng này không có thẻ ra tù."
                : "Phòng này không có thẻ thoát đảo.",
            );

  const ledger: [
    label: string,
    amount: string,
    name?: string,
    loss?: boolean,
  ][] = [];
  if (shortfall)
    ledger.push(
      [
        t("Coût des travaux", "Building cost", "Chi phí"),
        money(shortfall.cost),
      ],
      [t("Votre argent", "Your cash", "Tiền hiện có"), money(shortfall.cash)],
      [
        t("Il vous manque", "Short by", "Còn thiếu"),
        money(shortfall.missing),
        "ledger-balance",
        true,
      ],
    );
  else {
    if (pending.kind === "rent-card")
      ledger.push(
        [
          t(
            "Loyer avant protection",
            "Rent before protection",
            "Tiền thuê gốc",
          ),
          money(pending.amount),
        ],
        [t("À payer", "Amount due", "Cần thanh toán"), money(cost)],
      );
    if (!spends)
      ledger.push([
        t("Votre argent", "Your cash", "Tiền hiện có"),
        money(player?.cash ?? 0),
      ]);
    if (tile !== null && pending.kind !== "rent-card")
      ledger.push([
        t("Nouveau loyer", "New rent", "Tiền thuê mới"),
        money(previewPropertyRent(state, tile, seat, level)),
      ]);
    if (construction && tile !== null) {
      const price = buyoutPriceAt(state, tile, level);
      ledger.push([
        t("Rachat par un adversaire", "Opponent buyout", "Đối thủ mua lại"),
        price === null
          ? t("Protégé", "Protected", "Được bảo vệ")
          : money(price),
      ]);
    }
    if (spends && player)
      ledger.push([
        t("Argent restant", "Cash remaining", "Tiền còn lại"),
        money(player.cash - cost),
        "ledger-balance",
        player.cash < cost,
      ]);
  }

  function choiceCard(action: Action, art: ReactNode, index: number) {
    const legal = actions.some((each) => actionKey(each) === actionKey(action));
    const chosen =
      legal &&
      selectedAction !== undefined &&
      actionKey(selectedAction) === actionKey(action);
    return (
      <ActionButton
        type="button"
        key={actionKey(action)}
        className="choice-card"
        style={{ "--index": index } as CSSProperties}
        data-locked={!legal}
        aria-pressed={legal ? chosen : undefined}
        disabled={!legal}
        disabledReason={islandReason(action)}
        waiting={blocked}
        waitingReason={unavailableReason}
        onClick={() => onChoose(action)}
      >
        <span className="choice-art bay" data-side="left">
          {art}
        </span>
        <span className="choice-label">
          <PriceLabel text={actionLabel(action, state)} />
        </span>
        <CardMark locked={!legal} chosen={chosen} />
      </ActionButton>
    );
  }

  const headline = (text: string) => (
    <h2 ref={heading} tabIndex={-1} id="decision-heading">
      {text}
    </h2>
  );

  return createPortal(
    <dialog
      ref={dialog}
      className="decision-panel decision-popup"
      data-kind={pending.kind}
      data-decision={decisionKey}
      data-own="true"
      data-busy={blocked}
      data-layout={count === 0 ? "plain" : count > 3 ? "hand" : "wide"}
      aria-labelledby="decision-heading"
      aria-describedby={description ? "decision-description" : undefined}
      aria-busy={blocked}
      onKeyDown={(event) => {
        if (event.key === "Escape") event.stopPropagation();
      }}
      onCancel={(event) => {
        event.preventDefault();
        event.stopPropagation();
        onDismiss();
      }}
    >
      <i
        className="tray-scrim"
        aria-hidden="true"
        style={
          marker
            ? ({
                "--spot-x": `${marker.x}px`,
                "--spot-y": `${marker.y}px`,
              } as CSSProperties)
            : undefined
        }
      />
      {marker && tile !== null && (
        <span
          className="lot-marker"
          style={{ left: marker.x, top: marker.y }}
          aria-hidden="true"
        >
          <b className="pointed" data-point="down">
            {tileName(tile, state.config)}
          </b>
        </span>
      )}
      <motion.div
        className="decision-popup-inner"
        {...TRAY_MOTION}
        initial={reducedMotion ? false : TRAY_MOTION.initial}
      >
        <div className="tray-piece decision-sheet">
          <div className="tray-head decision-head">
            <div
              className="tray-ribbon decision-popup-ribbon"
              data-tone={shortfall ? "loss" : undefined}
            >
              {pending.kind === "island" ? (
                headline(title)
              ) : (
                <span>{title}</span>
              )}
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
          <div className="decision-art" key={`${tile}:${level}`}>
            {tile === null ? (
              <SpaceArt kind="island" className="decision-island-art" />
            ) : (
              <CityIllustration
                tile={tile}
                boardRule={boardRule(state.config)}
                level={level}
                color={
                  PLAYER_COLORS[construction ? seat : (owner?.seat ?? seat)]
                }
              />
            )}
          </div>
          <div className="decision-names">
            {tile !== null && headline(tileName(tile, state.config))}
            {tile !== null && (
              <span className="decision-preview-name">
                {shortfall
                  ? t(
                      `Prochain niveau : ${levelName(shortfall.level)}`,
                      `Next level: ${levelName(shortfall.level)}`,
                      `Cấp tiếp theo: ${levelName(shortfall.level)}`,
                    )
                  : resort
                    ? t("Plage", "Beach", "Bãi biển")
                    : levelName(level)}
              </span>
            )}
            {owner && !construction && pending.kind !== "buyout" && (
              <span className="decision-owner">
                <span
                  className="player-dot"
                  style={{ color: PLAYER_COLORS[owner.seat] }}
                  aria-hidden="true"
                />
                {t(
                  `À ${owner.name}`,
                  `Owned by ${owner.name}`,
                  `Của ${owner.name}`,
                )}
              </span>
            )}
            <RentEffects effects={effects} />
            {description && (
              <p
                id="decision-description"
                className={shortfall ? "decision-shortfall sr-only" : undefined}
              >
                {description}
              </p>
            )}
          </div>
          {pending.kind === "buyout" && owner && (
            <span className="decision-transfer">
              <PlayerAvatar seat={owner.seat} />
              <Icon name="arrow" size={24} />
              <PlayerAvatar seat={seat} />
              <span className="sr-only">
                {t(
                  `À ${owner.name}`,
                  `Owned by ${owner.name}`,
                  `Của ${owner.name}`,
                )}
              </span>
            </span>
          )}
          <dl className="decision-ledger">
            {ledger.map(([label, amount, name, loss]) => (
              <div key={label} className={name} data-negative={loss}>
                <dt>{label}</dt>
                <dd>{amount}</dd>
              </div>
            ))}
          </dl>
        </div>

        <div className="tray decision-hand">
          {(steps.length > 0 ||
            cards.length > 0 ||
            pending.kind === "island") && (
            <div className="decision-actions">
              {steps.length > 0 ? (
                <fieldset
                  className="decision-construction-steps"
                  aria-label={t(
                    "Choisir une construction",
                    "Choose a building level",
                    "Chọn cấp xây dựng",
                  )}
                >
                  {steps.map(({ action, legal }, index) => {
                    const rent =
                      tile === null
                        ? 0
                        : previewPropertyRent(state, tile, seat, action.level);
                    const chosen =
                      legal &&
                      selectedAction !== undefined &&
                      actionKey(selectedAction) === actionKey(action);
                    return (
                      <ActionButton
                        type="button"
                        className="choice-card construction-choice"
                        key={actionKey(action)}
                        style={{ "--index": index } as CSSProperties}
                        data-level={action.level}
                        data-locked={!legal}
                        aria-pressed={legal ? chosen : undefined}
                        aria-label={
                          legal
                            ? t(
                                `${actionLabel(action, state)} · loyer futur ${money(rent)}`,
                                `${actionLabel(action, state)} · future rent ${money(rent)}`,
                                `${actionLabel(action, state)} · tiền thuê mới ${money(rent)}`,
                              )
                            : `${levelName(action.level)} · ${lockedReason(action.level)}`
                        }
                        disabled={!legal}
                        disabledReason={lockedReason(action.level)}
                        waiting={blocked}
                        waitingReason={unavailableReason}
                        onClick={() => onChoose(action)}
                      >
                        <span
                          className="choice-art bay"
                          data-side={steps.length > 3 ? "top" : "left"}
                        >
                          {tile !== null && (
                            <CityIllustration
                              tile={tile}
                              boardRule={boardRule(state.config)}
                              level={action.level}
                              color={PLAYER_COLORS[seat]}
                            />
                          )}
                        </span>
                        <span className="construction-name">
                          {levelName(action.level)}
                        </span>
                        <b className="price-tag">
                          {money(actionCost(state, action))}
                        </b>
                        <span className="construction-rent">
                          {t("Loyer", "Rent", "Thuê")} <b>{money(rent)}</b>
                        </span>
                        <CardMark locked={!legal} chosen={chosen} />
                      </ActionButton>
                    );
                  })}
                </fieldset>
              ) : (
                <fieldset
                  className="decision-other-choices"
                  aria-label={
                    pending.kind === "island"
                      ? t(
                          "Choisir comment quitter l’île",
                          "Choose how to leave the Island",
                          isVietnamBoard()
                            ? "Chọn cách ra tù"
                            : "Chọn cách rời đảo",
                        )
                      : t(
                          "Choisir une action",
                          "Choose an action",
                          "Chọn hành động",
                        )
                  }
                >
                  {pending.kind === "island"
                    ? ISLAND_WAYS.map(({ action, art }, index) =>
                        choiceCard(action, <SpaceArt kind={art} />, index),
                      )
                    : cards.map((action, index) =>
                        choiceCard(
                          action,
                          <CardArt
                            className="choice-luck"
                            card={action.card}
                          />,
                          index,
                        ),
                      )}
                </fieldset>
              )}
            </div>
          )}
          {pending.kind === "buy" &&
            state.config.marketEvents &&
            state.config.auctions !== false && (
              <small className="auction-hint">
                {t(
                  "Passez pour ouvrir les enchères à 80 % du prix du terrain.",
                  "Pass to start an auction at 80% of land price.",
                  "Bỏ qua để mở đấu giá từ 80% giá đất.",
                )}
              </small>
            )}
          <WorldNotice state={state} />
          <div className="decision-confirmation">
            {decline && !shortfall && (
              <ActionButton
                type="button"
                className="button quiet decision-decline"
                waiting={blocked}
                waitingReason={unavailableReason}
                onClick={() => onDecline(decline)}
              >
                <PriceLabel text={actionLabel(decline, state)} />
              </ActionButton>
            )}
            <ActionButton
              type="button"
              className="button primary decision-confirm"
              data-refusal={selectedAction?.type === "Decline" || undefined}
              disabled={!selectedAction}
              disabledReason={unavailableReason}
              waiting={blocked}
              waitingReason={unavailableReason}
              onClick={onConfirm}
            >
              {waited ? (
                <>
                  <span className="spinner" />
                  {t("Veuillez patienter…", "Please wait…", "Vui lòng đợi…")}
                </>
              ) : selectedAction ? (
                <PriceLabel text={confirmLabel(selectedAction, state)} />
              ) : (
                t("Choisir une option", "Choose an option", "Chọn phương án")
              )}
            </ActionButton>
          </div>
        </div>
      </motion.div>
    </dialog>,
    document.body,
  );
}

function CardMark({ locked, chosen }: { locked: boolean; chosen: boolean }) {
  if (!locked && !chosen) return null;
  return (
    <span className="choice-mark" aria-hidden="true">
      <Icon name={locked ? "lock" : "check"} size={20} />
    </span>
  );
}
