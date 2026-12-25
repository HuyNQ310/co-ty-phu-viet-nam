import { useId } from "react";
import type { GameEvent, PublicState } from "../../shared/engine/index.js";
import { useLocale } from "../i18n.js";
import { money, tileName } from "./board-display.js";
import chibi from "./notice/chibi-vietnam.png";
import Show, { ShowContinue, ShowDialog, ShowTitle } from "./Show.js";
import "./Notice.css";

type Unaffordable = Extract<GameEvent, { type: "PurchaseUnaffordable" }>;

/**
 * Printed notice artwork reusing our Vietnam chibi illustration and custom
 * cash sign. Keeps compact crop support for buyout trays.
 */
export function NoticeArt({
  sign,
  compact = false,
}: {
  sign: string;
  compact?: boolean;
}) {
  const palette = useId();
  return (
    <svg
      viewBox={compact ? "145 0 1230 596" : "0 0 1536 596"}
      className={compact ? "notice-art" : "chibi-scene"}
      aria-hidden="true"
    >
      <defs>
        <radialGradient id={palette}>
          <stop stopColor="var(--yellow-soft)" />
          <stop offset="1" stopColor="var(--yellow-high)" />
        </radialGradient>
      </defs>
      <image href={chibi} width="1536" height="1024" />
      <g transform="rotate(6 1017 434)">
        <rect
          x="876"
          y="330"
          width="282"
          height="208"
          rx="48"
          fill={`url(#${palette})`}
        />
        <text
          x="1017"
          y="439"
          dominantBaseline="central"
          textAnchor="middle"
          fontWeight="1000"
          fontSize={Math.min(
            141,
            (compact ? 445 : 395) / Math.max(1, sign.length),
          )}
          fill="var(--nuit)"
        >
          {sign}
        </text>
      </g>
    </svg>
  );
}

/**
 * Everyone sees when a player cannot pay for the city they landed on.
 * Adapted from Polytour (Apache-2.0); see NOTICE.
 */
export default function PurchaseNotice({
  event,
  state,
  own,
  obscured = false,
  readingMs,
  reducedMotion,
  onDone,
}: {
  event: Unaffordable;
  state: PublicState;
  own: boolean;
  obscured?: boolean;
  readingMs: number;
  reducedMotion: boolean;
  onDone: () => void;
}) {
  const { t, locale } = useLocale();
  const name =
    state.players.find((player) => player.seat === event.seat)?.name ??
    t("Joueur", "Player", "Người chơi");
  const cash =
    state.players.find((player) => player.seat === event.seat)?.cash ?? 0;
  const city = tileName(event.tile, state.config);
  const buyout = event.purchase === "buyout";
  const verbFr = buyout ? "racheter" : "acheter";
  const verbEn = buyout ? "buy out" : "buy";
  const verbVi = buyout ? "mua lại" : "mua";
  const title = own
    ? t(
        `Vous n’avez pas assez d’argent pour ${verbFr} ${city}`,
        `You don’t have enough money to ${verbEn} ${city}`,
        `Không đủ tiền để ${verbVi} ${city}`,
      )
    : t(
        `${name} n’a pas assez d’argent pour ${verbFr} ${city}`,
        `${name} doesn’t have enough money to ${verbEn} ${city}`,
        `${name} không đủ tiền để ${verbVi} ${city}`,
      );
  const account = locale === "vi" && cash === 0 ? "0 ₫" : money(cash);

  return (
    <ShowDialog
      className="notice-dialog"
      obscured={obscured}
      onDone={onDone}
      data-moment="notice"
      aria-labelledby="notice-title"
      aria-describedby="notice-description"
    >
      <Show
        tone="plain"
        reducedMotion={reducedMotion}
        art={
          <div className="print notice-print">
            <NoticeArt sign={account} compact />
          </div>
        }
      >
        <ShowTitle
          id="notice-title"
          size="sentence"
          reducedMotion={reducedMotion}
        >
          {title}
        </ShowTitle>
        <p id="notice-description" className="show-fact notice-sums">
          <span>
            {buyout
              ? t("Rachat", "Buyout", "Mua lại")
              : t("Prix", "Price", "Giá")}{" "}
            <strong>{money(event.price)}</strong>
          </span>
          <span className="sr-only"> · </span>
          <span data-short="true">
            {t("Argent", "Cash", own ? "Bạn còn" : `${name} còn`)}{" "}
            <strong>{account}</strong>
          </span>
        </p>
        <ShowContinue
          className="notice-continue"
          readingMs={readingMs}
          onClick={onDone}
        >
          {t("Continuer", "Continue", "Thôi vậy...")}
        </ShowContinue>
      </Show>
    </ShowDialog>
  );
}
