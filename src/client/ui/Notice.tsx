import { motion } from "motion/react";
import { type CSSProperties, type Ref, useId } from "react";
import type { GameEvent, PublicState } from "../../shared/engine/index.js";
import { useLocale } from "../i18n.js";
import { money, PLAYER_COLORS, tileName } from "./board-display.js";
import chibi from "./notice/chibi-vietnam.png";
import "./Notice.css";

type Unaffordable = Extract<GameEvent, { type: "PurchaseUnaffordable" }>;

/** Both dialogs use the same artwork. Only the sign content and crop differ. */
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
          <stop stopColor="#fff0cd" />
          <stop offset="1" stopColor="#ffdfaf" />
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
          fontSize={Math.min(141, (compact ? 445 : 395) / sign.length)}
          fill="#542613"
        >
          {sign}
        </text>
      </g>
    </svg>
  );
}

/** Everyone sees when a player cannot pay for the city they landed on. */
export default function PurchaseNotice({
  ref,
  event,
  state,
  own,
  readingMs,
  reducedMotion,
  onDone,
}: {
  ref: Ref<HTMLDialogElement>;
  event: Unaffordable;
  state: PublicState;
  /** The viewer is this player, so the notice says "you". */
  own: boolean;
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
        "Vous n’avez pas assez d’argent",
        "You don’t have enough money",
        "Không đủ tiền",
      )
    : t(
        `${name} n’a pas assez d’argent`,
        `${name} doesn’t have enough money`,
        `${name} không đủ tiền`,
      );
  const action = t(
    `pour ${verbFr} ${city}`,
    `to ${verbEn} ${city}`,
    `để ${verbVi} ${city} rồi!`,
  );
  const price = money(event.price);
  const account = locale === "vi" && cash === 0 ? "0 ₫" : money(cash);
  const sign = account;

  return (
    <dialog
      ref={ref}
      className="notice-dialog"
      data-moment="notice"
      aria-labelledby="notice-title"
      aria-describedby="notice-description"
      onKeyDown={(keyboard) => {
        if (keyboard.key === "Escape") keyboard.stopPropagation();
      }}
      onCancel={(cancel) => {
        cancel.preventDefault();
        onDone();
      }}
      style={{ "--notice-player": PLAYER_COLORS[event.seat] } as CSSProperties}
    >
      <motion.div
        className="notice-stage"
        initial={reducedMotion ? false : { opacity: 0, scale: 0.86, y: 30 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ type: "spring", stiffness: 300, damping: 24 }}
      >
        <NoticeArt sign={sign} />
        <div className="notice-paper">
          <h2 id="notice-title">
            <span data-long={title.length > 22}>{title}</span>{" "}
            <span data-long={action.length > 26}>{action}</span>
          </h2>
          <p id="notice-description">
            {buyout
              ? t("Rachat", "Buyout", "Mua lại")
              : t("Prix", "Price", "Giá")}{" "}
            <strong>{price}</strong> ·{" "}
            {t("Argent", "Cash", own ? "Bạn còn" : `${name} còn`)}{" "}
            <strong>{account}</strong>
          </p>
          <div className="notice-reading" aria-hidden="true">
            <motion.i
              initial={{ scaleX: 1 }}
              animate={{ scaleX: 0 }}
              transition={{ duration: readingMs / 1000, ease: "linear" }}
            />
          </div>
        </div>
        <button type="button" className="notice-continue" onClick={onDone}>
          {t("Continuer", "Continue", "Thôi vậy…")}{" "}
          <svg
            aria-hidden="true"
            viewBox="0 0 48 44"
            width="1em"
            height="1em"
            fill="currentColor"
          >
            <ellipse
              cx="7"
              cy="17"
              rx="5"
              ry="7"
              transform="rotate(-25 7 17)"
            />
            <ellipse cx="18" cy="8" rx="5" ry="7" />
            <ellipse cx="31" cy="8" rx="5" ry="7" />
            <ellipse
              cx="41"
              cy="17"
              rx="5"
              ry="7"
              transform="rotate(25 41 17)"
            />
            <path d="M9 34Q10 29 18 21Q24 15 31 21Q45 36 36 40Q32 42 25 39Q19 38 14 41Q6 42 9 34" />
          </svg>
        </button>
      </motion.div>
    </dialog>
  );
}
