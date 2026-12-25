import { motion } from "motion/react";
import { type ReactNode, useRef } from "react";
import { getBoard } from "../../shared/board/index.js";
import {
  type Action,
  actionCost,
  boardRule,
  championshipCost,
  getProperty,
  nextChampionship,
  type PublicState,
  propertyRent,
  type Seat,
  travelSalary,
} from "../../shared/engine/index.js";
import { isVietnamBoard, useLocale } from "../i18n.js";
import ActionButton from "./ActionButton.js";
import { money, PLAYER_COLORS, tileName } from "./board-display.js";
import type { BoardPickAction } from "./board-pick.js";
import CardArt from "./CardArt.js";
import CityIllustration from "./CityIllustration.js";
import DecisionTimer from "./DecisionTimer.js";
import {
  actionKey,
  actionLabel,
  pickConfirmLabel,
  pickDetail,
} from "./decision-copy.js";
import Icon from "./Icon.js";
import PriceLabel from "./PriceLabel.js";
import RentEffects from "./RentEffects.js";
import SpaceArt from "./SpaceArt.js";
import { TRAY_MOTION } from "./tray-motion.js";
import { useBoardFocus } from "./useBoardFocus.js";
import { useLasting } from "./useLasting.js";
import { useLeaving } from "./useLeaving.js";
import "./Tray.css";
import "./DecisionStrip.css";

/**
 * Travel, championship and card targets: the board is the control, and this
 * strip under it says what the clicked space means and confirms it.
 * Adapted from Polytour (Apache-2.0); see NOTICE.
 */
export default function PickStrip({
  state,
  pending,
  seat,
  title,
  instruction,
  countdown,
  actions,
  choices,
  picked,
  blocked,
  unavailableReason,
  reducedMotion,
  question,
  onPick,
  act,
}: {
  state: PublicState;
  pending: Extract<
    NonNullable<PublicState["pending"]>,
    { kind: "travel" | "host" | "card-target" }
  >;
  seat: Seat;
  title: string;
  instruction: string;
  countdown: number;
  actions: readonly Action[];
  choices: readonly BoardPickAction[];
  picked: BoardPickAction | undefined;
  blocked: boolean;
  unavailableReason: string;
  reducedMotion: boolean;
  question?: ReactNode;
  onPick: (tile: number) => void;
  act: (action: Action) => void;
}) {
  const { t } = useLocale();
  const strip = useRef<HTMLElement>(null);
  const leaving = useLeaving(strip);
  const waited = useLasting(blocked);
  useBoardFocus(
    strip,
    choices.map((action) => action.tile),
    !leaving,
  );
  const roll = actions.find((action) => action.type === "Roll");
  const decline = actions.find((action) => action.type === "Decline");
  const travel = pending.kind === "travel";
  const list = t(
    `Liste des cases (${choices.length})`,
    `List of spaces (${choices.length})`,
    `Danh sách ô (${choices.length})`,
  );
  const hint =
    travel && choices.length === 0
      ? t(
          `Il faut ${money(pending.fee)} pour voyager. Lancez les dés pour continuer.`,
          `Travel costs ${money(pending.fee)}. Roll the dice to continue.`,
          `Chuyến đi tốn ${money(pending.fee)}. Gieo xúc xắc để tiếp tục.`,
        )
      : pending.kind === "card-target"
        ? `${instruction} ${t("Cliquez-la sur le plateau.", "Click it on the board.", "Nhấn vào ô trên bàn cờ.")}`
        : instruction;

  return (
    <motion.section
      ref={strip}
      className="decision-panel decision-compact decision-strip decision-pick tray"
      data-kind={pending.kind}
      data-own="true"
      data-busy={blocked}
      data-picked={Boolean(picked)}
      aria-labelledby="decision-heading"
      aria-describedby="decision-description"
      aria-busy={blocked}
      {...TRAY_MOTION}
      initial={reducedMotion ? false : TRAY_MOTION.initial}
    >
      <div className="tray-head strip-head">
        <div className="tray-ribbon strip-ribbon">
          <h2 id="decision-heading" tabIndex={-1}>
            {title}
          </h2>
        </div>
        {question}
      </div>
      <DecisionTimer seconds={countdown} />
      <div className="tray-piece strip-piece">
        <span
          className="strip-art"
          key={picked?.tile ?? "none"}
          aria-hidden="true"
        >
          {picked ? (
            <PickedArt state={state} tile={picked.tile} seat={seat} />
          ) : pending.kind === "card-target" ? (
            <CardArt className="strip-luck" card={pending.card} />
          ) : (
            <SpaceArt kind={travel ? "world-tour" : "championship"} />
          )}
        </span>
        {picked ? (
          <>
            <div className="strip-name">
              <span className="strip-title">
                <strong>{tileName(picked.tile, state.config)}</strong>
                {picked.type === "ChooseHost" && (
                  <RentEffects
                    effects={[
                      {
                        source: "championship",
                        multiplier: nextChampionship(state, picked.tile)
                          .multiplier,
                      },
                    ]}
                  />
                )}
              </span>
              {picked.type !== "ChooseHost" && (
                <span>{pickDetail(picked, state)}</span>
              )}
              <PickLedger state={state} seat={seat} picked={picked} />
            </div>
            <p id="decision-description" className="sr-only">
              {hint}
            </p>
          </>
        ) : (
          <p id="decision-description" className="strip-hint">
            {hint}
          </p>
        )}
      </div>
      <div className="strip-side">
        {choices.length > 0 && (
          <span className="button quiet strip-list">
            <span aria-hidden="true">
              {picked
                ? t(
                    `Liste (${choices.length})`,
                    `List (${choices.length})`,
                    `Chọn (${choices.length})`,
                  )
                : list}
            </span>
            <Icon name="arrow" size={18} />
            <select
              aria-label={
                travel
                  ? t("Destination", "Destination", "Điểm đến")
                  : pending.kind === "host"
                    ? t(
                        "Ville hôte",
                        "Host city",
                        isVietnamBoard() ? "Nơi tổ chức" : "Nơi đăng cai",
                      )
                    : t("Ville ciblée", "Target city", "Thành phố mục tiêu")
              }
              value={picked?.tile ?? ""}
              disabled={blocked}
              data-disabled-reason={unavailableReason}
              onChange={(event) => {
                if (event.target.value !== "")
                  onPick(Number(event.target.value));
              }}
            >
              <option value="" disabled>
                {list}
              </option>
              {choices.map((action) => (
                <option key={actionKey(action)} value={action.tile}>
                  {tileName(action.tile, state.config)}
                  {action.type === "ChooseHost"
                    ? ` · ×${nextChampionship(state, action.tile).multiplier}${championshipCost(state, action.tile) > 0 ? ` · ${money(championshipCost(state, action.tile))}` : ""}`
                    : ""}
                </option>
              ))}
            </select>
          </span>
        )}
        {roll && (
          <ActionButton
            type="button"
            className={`button ${choices.length === 0 ? "primary strip-confirm" : "quiet"}`}
            waiting={blocked}
            waitingReason={unavailableReason}
            onClick={() => act(roll)}
          >
            <Icon name="dice" size={choices.length === 0 ? 30 : 22} />
            {t("Lancer les dés", "Roll the dice", "Gieo xúc xắc")}
          </ActionButton>
        )}
        {decline && (
          <ActionButton
            type="button"
            className="button quiet"
            waiting={blocked}
            waitingReason={unavailableReason}
            onClick={() => act(decline)}
          >
            {actionLabel(decline, state)}
          </ActionButton>
        )}
      </div>
      {picked && (
        <ActionButton
          type="button"
          className="button primary strip-confirm decision-confirm"
          waiting={blocked}
          waitingReason={unavailableReason}
          onClick={() => act(picked)}
        >
          {waited ? (
            t("Veuillez patienter…", "Please wait…", "Vui lòng đợi…")
          ) : (
            <PriceLabel text={pickConfirmLabel(picked, state)} />
          )}
        </ActionButton>
      )}
    </motion.section>
  );
}

function PickedArt({
  state,
  tile,
  seat,
}: {
  state: PublicState;
  tile: number;
  seat: Seat;
}) {
  const space = getBoard(state.config)[tile];
  if (space.kind !== "city" && space.kind !== "resort")
    return <SpaceArt kind={space.kind} />;
  const property = getProperty(state, tile);
  return (
    <CityIllustration
      tile={tile}
      boardRule={boardRule(state.config)}
      level={property?.level ?? 0}
      color={PLAYER_COLORS[property?.owner ?? seat]}
      free={property?.owner == null}
    />
  );
}

function PickLedger({
  state,
  seat,
  picked,
}: {
  state: PublicState;
  seat: Seat;
  picked: BoardPickAction;
}) {
  const { t } = useLocale();
  const cash = state.players.find((player) => player.seat === seat)?.cash ?? 0;
  if (picked.type === "ChooseTarget") return null;
  if (picked.type === "Travel") {
    const salary = travelSalary(state, seat, picked.tile);
    return (
      <dl className="decision-ledger strip-ledger">
        <div className="ledger-balance">
          <dt>{t("Il vous restera", "You keep", "Bạn giữ lại")}</dt>
          <dd>{money(cash + salary - actionCost(state, picked))}</dd>
          {salary > 0 && (
            <dd className="toy-tag strip-salary">
              {t(
                `+${money(salary)} au départ`,
                `+${money(salary)} at Start`,
                `+${money(salary)} ở Xuất phát`,
              )}
            </dd>
          )}
        </div>
      </dl>
    );
  }
  const hosted = propertyRent(
    { ...state, championshipHost: nextChampionship(state, picked.tile) },
    picked.tile,
  );
  return (
    <dl className="decision-ledger strip-ledger">
      <div>
        <dt>{t("Loyer", "Rent", "Thuê")}</dt>
        <dd>
          {money(propertyRent(state, picked.tile))} → {money(hosted)}
        </dd>
      </div>
      <div className="ledger-balance">
        <dt>{t("Argent restant", "Cash remaining", "Tiền còn lại")}</dt>
        <dd>{money(cash - championshipCost(state, picked.tile))}</dd>
      </div>
    </dl>
  );
}
