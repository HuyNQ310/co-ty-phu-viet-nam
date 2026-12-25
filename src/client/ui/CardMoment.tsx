import { AnimatePresence } from "motion/react";
import { useEffect, useRef, useState } from "react";
import {
  DECISION_TIMING,
  ECONOMY,
  ruleEconomy,
} from "../../shared/board/index.js";
import {
  BAD_CHANCE_CARDS,
  economyRule,
  type GameEvent,
  type PublicState,
  type Seat,
} from "../../shared/engine/index.js";
import {
  type AnimationContext,
  director,
  useDirector,
} from "../director/director.js";
import { translate, useLocale } from "../i18n.js";
import { money } from "./board-display.js";
import {
  type CardDraw,
  CHANCE_CARD_POLARITY,
  describeCard,
} from "./chance-display.js";
import DrawnCard from "./DrawnCard.js";
import PurchaseNotice from "./Notice.js";
import Show, {
  ShowContinue,
  ShowDialog,
  ShowFact,
  ShowPlayer,
  ShowTitle,
} from "./Show.js";
import { LEAVE_MS } from "./useLeaving.js";
import "./PriceLabel.css";

type TaxPayment = Extract<GameEvent, { type: "MoneyTransferred" }>;
type Unaffordable = Extract<GameEvent, { type: "PurchaseUnaffordable" }>;
type MomentEvent = CardDraw | TaxPayment | Unaffordable;
type Moment = {
  id: number;
  event: MomentEvent;
  context: AnimationContext;
  readingMs: number;
};

function readingTime(event: MomentEvent, playbackRate: number) {
  switch (event.type) {
    case "CardDrawn":
      return Math.max(
        DECISION_TIMING.taxAnimation,
        DECISION_TIMING.cardAnimation / playbackRate,
      );
    case "PurchaseUnaffordable":
      return DECISION_TIMING.noticeAnimation;
    case "MoneyTransferred":
      return DECISION_TIMING.taxAnimation;
  }
}

function taxReason(event: MomentEvent, state: PublicState) {
  const { minimumTax } = ruleEconomy(economyRule(state.config));
  return event.type === "MoneyTransferred" && event.amount === minimumTax
    ? translate(
        "C’est l’impôt minimum.",
        "This is the minimum tax.",
        "Đây là mức thuế tối thiểu.",
      )
    : translate(
        `${ECONOMY.taxPercent} % du montant investi.`,
        `${ECONOMY.taxPercent}% of the money invested.`,
        `${ECONOMY.taxPercent}% tổng tiền đầu tư.`,
      );
}

/**
 * One bounded reading moment in the Director queue, before the card's effects.
 * Adapted from Polytour (Apache-2.0); see NOTICE.
 */
export default function CardMoment({
  obscured = false,
  ownSeat = null,
}: {
  obscured?: boolean;
  /** The viewer's one seat; null on a shared screen or for a spectator. */
  ownSeat?: Seat | null;
}) {
  const [moment, setMoment] = useState<Moment | null>(null);
  const finish = useRef<() => void>(() => {});
  const restoreFocus = useRef<HTMLElement | null>(null);
  const needsFocus = useRef(false);
  const { reducedMotion, busy } = useDirector();

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let resolve: (() => void) | undefined;
    let played = 0;
    const complete = () => {
      clearTimeout(timer);
      timer = undefined;
      if (resolve)
        needsFocus.current =
          document.activeElement === document.body ||
          document.activeElement?.closest(".show-dialog") != null;
      setMoment(null);
      const done = resolve;
      resolve = undefined;
      done?.();
    };
    finish.current = complete;
    return director.registerPresenter({
      animate(event, context) {
        if (
          event.type !== "CardDrawn" &&
          event.type !== "PurchaseUnaffordable" &&
          !(
            event.type === "MoneyTransferred" &&
            event.reason === "Tax" &&
            event.from !== null
          )
        )
          return Promise.resolve();
        complete();
        restoreFocus.current =
          document.activeElement instanceof HTMLElement
            ? document.activeElement
            : null;
        needsFocus.current = false;
        const readingMs = readingTime(event, context.playbackRate);
        played += 1;
        const id = played;
        return new Promise<void>((done) => {
          resolve = done;
          setMoment({ id, event, context, readingMs });
          const leaveMs = context.reducedMotion ? 0 : LEAVE_MS;
          timer = setTimeout(
            () => {
              setMoment(null);
              timer = setTimeout(complete, leaveMs);
            },
            Math.max(0, readingMs - leaveMs),
          );
        });
      },
      cancel: complete,
      snap: complete,
    });
  }, []);

  useEffect(() => {
    if (moment || busy || obscured || !needsFocus.current) return;
    needsFocus.current = false;
    if (document.querySelector("dialog[open]")) return;
    const activeDecision = document.querySelector<HTMLElement>(
      ".decision-strip:not([data-leaving]) h2, .decision-compact .roll-button, .decision-compact .decision-resume",
    );
    if (activeDecision) {
      activeDecision.focus();
      return;
    }
    const previous = restoreFocus.current;
    if (
      previous?.isConnected &&
      previous !== document.body &&
      !previous.matches(":disabled, [aria-disabled='true']")
    )
      previous.focus();
  }, [moment, busy, obscured]);

  return (
    <div role="status">
      <AnimatePresence>
        {moment && (
          <MomentPiece
            key={moment.id}
            moment={moment}
            obscured={obscured}
            ownSeat={ownSeat}
            reducedMotion={reducedMotion}
            onDone={() => finish.current()}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

function MomentPiece({
  moment: { event, context, readingMs },
  obscured,
  ownSeat,
  reducedMotion,
  onDone,
}: {
  moment: Moment;
  obscured: boolean;
  ownSeat: Seat | null;
  reducedMotion: boolean;
  onDone: () => void;
}) {
  const { t } = useLocale();
  const state = context.next;

  if (event.type === "PurchaseUnaffordable")
    return (
      <PurchaseNotice
        event={event}
        state={state}
        own={event.seat === ownSeat}
        obscured={obscured}
        readingMs={readingMs}
        reducedMotion={reducedMotion}
        onDone={onDone}
      />
    );

  const drawn = event.type === "CardDrawn" ? event : null;
  const tax = event.type === "MoneyTransferred" ? event : null;
  const paid = money(tax ? tax.amount : 0);
  const seat = drawn ? drawn.seat : (tax?.from ?? 0);
  const name =
    state.players.find((player) => player.seat === seat)?.name ??
    t("Joueur", "Player", "Người chơi");
  const card = drawn && describeCard(drawn, state);
  const title =
    card?.title ?? t("Paiement des impôts", "Tax payment", "Nộp thuế");
  const bad = drawn
    ? BAD_CHANCE_CARDS.includes(drawn.card) ||
      CHANCE_CARD_POLARITY[drawn.card] === "adverse"
    : true;
  const art = <DrawnCard card={drawn?.card ?? "Taxes"} roll={drawn?.roll} />;

  return (
    <ShowDialog
      className="chance-dialog"
      obscured={obscured}
      onDone={onDone}
      data-moment={drawn ? "card" : "tax"}
      data-bad={bad}
      aria-labelledby="chance-title"
      aria-describedby={
        drawn ? "chance-description" : "tax-amount chance-description"
      }
    >
      <Show
        className="chance-card"
        tone={bad ? "bad" : "good"}
        reducedMotion={reducedMotion}
        art={art}
      >
        <ShowPlayer seat={seat} name={name}>
          {drawn ? (
            t("Carte Surprise", "Chance card", "Thẻ cơ hội")
          ) : (
            <h2 id="chance-title">{title}</h2>
          )}
        </ShowPlayer>
        {card ? (
          <ShowTitle id="chance-title" reducedMotion={reducedMotion}>
            {title}
          </ShowTitle>
        ) : (
          <ShowTitle
            id="tax-amount"
            className="chance-impact"
            size="amount"
            reducedMotion={reducedMotion}
          >
            {`- ${paid}`}
          </ShowTitle>
        )}
        <ShowFact
          id="chance-description"
          className={card ? "chance-impact" : ""}
        >
          {card?.short ?? taxReason(event, state)}
        </ShowFact>
        <ShowContinue
          className="chance-continue"
          readingMs={readingMs}
          onClick={onDone}
        >
          {t("Continuer", "Continue", "Tiếp tục")}
        </ShowContinue>
      </Show>
    </ShowDialog>
  );
}
