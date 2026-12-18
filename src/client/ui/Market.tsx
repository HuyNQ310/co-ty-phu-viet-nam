import { useRef } from "react";
import { createPortal } from "react-dom";
import {
  type Action,
  BANK_TERMS,
  type PlayerState,
  type PublicState,
  type WorldEvent,
} from "../../shared/engine/index.js";
import { translate as t } from "../i18n.js";
import { nightAt, useSettings } from "../settings/store.js";
import { seasonFor, skyFor } from "../weather.js";
import { money, tileName } from "./board-display.js";
import CardArt from "./CardArt.js";
import "./Market.css";

export function eventCopy(event: WorldEvent, state: PublicState) {
  const places = event.tiles
    .map((tile) => tileName(tile, state.config))
    .join(", ");
  const payouts = event.transfers
    .map(({ seat, amount }) =>
      [
        state.players.find((p) => p.seat === seat)?.name,
        amount > 0 ? "+" : "",
        money(amount),
      ]
        .join(" ")
        .replace("+ ", "+"),
    )
    .join(" · ");
  switch (event.kind) {
    case "tet":
      return [
        "🧧",
        t("Nouvel An lunaire", "Lunar New Year", "Tết Nguyên Đán"),
        payouts,
      ];
    case "tax":
      return [
        "🏦",
        t("Jour des impôts", "Tax day", "Ngày thu thuế"),
        t(
          "10 % du liquide de la plus grande fortune",
          "Wealthiest player pays 10% of their cash",
          "Người giàu nhất nộp 10% tiền mặt",
        ) +
          " · " +
          payouts,
      ];
    case "storm":
      return [
        "🌪️",
        t("Tempête", "Central coast storm", "Bão miền Trung"),
        t("Loyers divisés par deux", "Half rent", "Giảm 50% tiền thuê") +
          " · " +
          places,
      ];
    case "tourism":
      return [
        "🏖️",
        t("Haute saison", "Tourist season", "Mùa du lịch"),
        t(
          "Loyers des plages +50 %",
          "Beach rent +50%",
          "Tiền thuê biển đảo tăng 50%",
        ),
      ];
    case "concert":
      return [
        "🎤",
        t("Grand concert", "Music festival", "Đại nhạc hội"),
        `${places} · ${t("Loyer ×2", "Double rent", "Tiền thuê gấp đôi")}`,
      ];
    case "boom":
      return [
        "📈",
        t("Boom immobilier", "Property boom", "Sốt đất"),
        `${t("Loyers ×2", "Double rent", "Tiền thuê gấp đôi")} · ${places}`,
      ];
    case "crisis":
      return [
        "📉",
        t("Crise économique", "Economic crisis", "Khủng hoảng kinh tế"),
        t(
          "Terrains libres à -30 %",
          "Unowned land costs 30% less",
          "Giảm 30% giá mua đất trống",
        ),
      ];
  }
}
export function Weather({ state }: { state: PublicState }) {
  const { lighting } = useSettings();
  const night = nightAt(lighting, state.round);
  const sky = skyFor(state);
  const season = seasonFor(state.round);
  const label = {
    spring: t("Printemps", "Spring", "Xuân"),
    summer: t("Été", "Summer", "Hạ"),
    autumn: t("Automne", "Autumn", "Thu"),
    winter: t("Hiver", "Winter", "Đông"),
  }[season];
  const snow = season === "winter";
  const title = {
    clear: night
      ? t("Nuit claire", "Clear night", "Trời quang")
      : t("Soleil", "Sunny", "Trời nắng"),
    cloudy: t("Nuageux", "Cloudy", "Nhiều mây"),
    rain: t("Pluie", "Rain", "Mưa"),
    storm: t("Orage", "Storm", "Mưa bão"),
  }[sky];
  return (
    <>
      <div
        className="weather"
        data-season={season}
        data-sky={sky}
        data-night={night}
        aria-hidden="true"
      >
        <div className="sky-orb" />
        <div className="season-air" />
        <div className="sky-bank">
          <i />
          <i />
          <i />
          <i />
          <i />
          <i />
        </div>
        {!snow && (sky === "rain" || sky === "storm") && (
          <div className="sky-rain" />
        )}
        {sky === "storm" && !snow && (
          <svg className="sky-bolt" viewBox="0 0 90 180" aria-hidden="true">
            <path
              d="M64 0 26 72 52 65 16 130 41 123 18 179 56 114 30 120 70 54 41 61Z"
              fill="#fffde9"
            />
          </svg>
        )}
      </div>
      <div className="weather-label" data-sky={sky}>
        <svg width="23" height="22" viewBox="0 0 28 26" aria-hidden="true">
          {snow ? (
            <path
              stroke="#d6f6ff"
              strokeWidth="2"
              strokeLinecap="round"
              d="M14 2v22M4 7l20 12M4 19 24 7M10 5l4 4 4-4m-8 16 4-4 4 4"
            />
          ) : sky === "clear" && night ? (
            <path
              fill="#ffeebe"
              d="M20 21A11 11 0 0 1 10 2a10 10 0 0 0 10 19"
            />
          ) : (
            <>
              {(sky === "clear" || sky === "cloudy") && (
                <g
                  fill="#ffd053"
                  stroke="#ffb128"
                  strokeWidth="2"
                  strokeLinecap="round"
                >
                  <circle cx="13" cy="12" r="6" />
                  <path d="M13 1v2m0 18v2M2 12h2m18 0h2M5 4l2 2m12 12 2 2M5 20l2-2M19 6l2-2" />
                </g>
              )}
              {sky !== "clear" && (
                <path
                  fill="#ecf9ff"
                  stroke="#86b4d1"
                  strokeWidth="1.3"
                  d="M6 18a5 5 0 0 1 0-10 8 8 0 0 1 15 1 4.5 4.5 0 0 1 0 9Z"
                />
              )}
              {sky === "rain" && (
                <path
                  d="M8 20l-2 4m9-4-2 4m9-4-2 4"
                  stroke="#48caff"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
              )}
              {sky === "storm" && !snow && (
                <path d="M14 12h5l-4 6h4l-9 8 3-6H9Z" fill="#ffbc28" />
              )}
            </>
          )}
        </svg>
        {label} ·{" "}
        {snow
          ? sky === "storm"
            ? t("Blizzard", "Blizzard", "Bão tuyết")
            : t("Neige", "Snow", "Tuyết rơi")
          : title}
      </div>
    </>
  );
}
export function WorldNotice({ state }: { state: PublicState }) {
  const event = state.worldEvent;
  if (!event || state.status !== "active") return null;
  const [icon, title, description] = eventCopy(event, state);
  return (
    <div className="world-notice" key={state.round} role="status">
      <span aria-hidden="true">{icon}</span>
      <div>
        <strong>{title}</strong> · {t("Manche", "Round", "Vòng")} {state.round}
        <div>{description}</div>
      </div>
    </div>
  );
}
export function BankOffer({
  player,
  actions,
  act,
  blocked,
  countdown,
}: {
  player: PlayerState;
  actions: Action[];
  act: (action: Action) => void;
  blocked: boolean;
  countdown: number;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const bank = t("Banque", "Bank", "Ngân hàng");
  const saving = t("Épargner", "Save", "Gửi tiết kiệm");
  const loan = t("Emprunter", "Borrow", "Vay nhanh");
  const due = t(
    "Au prochain passage par le départ",
    "Next time you pass Start",
    "Khi qua ô Xuất phát lần tới",
  );
  const send = (action: Action) => {
    ref.current?.close();
    act(action);
  };
  const principal = money(BANK_TERMS.principal);
  return (
    <>
      <button
        className="bank-trigger"
        type="button"
        disabled={blocked}
        onClick={() => ref.current?.showModal()}
        aria-haspopup="dialog"
      >
        <span aria-hidden="true">🏦</span>{" "}
        {player.account === "savings"
          ? t("Épargne", "Savings", "Tiết kiệm")
          : player.account === "loan"
            ? t("Emprunt", "Loan", "Khoản vay")
            : bank}
      </button>
      {createPortal(
        <dialog
          ref={ref}
          className="market-dialog"
          aria-labelledby="bank-title"
        >
          <header>
            <CardArt card="Bank Dividend" />
            <div>
              <small>
                {player.name} · {countdown}s
              </small>
              <h2 id="bank-title">{bank}</h2>
            </div>
            <button
              type="button"
              aria-label={t("Fermer", "Close", "Đóng")}
              onClick={() => ref.current?.close()}
            >
              ×
            </button>
          </header>
          <div className="market-body">
            <div className="market-total">
              {t("Solde", "Cash", "Tiền mặt")} <b>{money(player.cash)}</b>
            </div>
            {player.account ? (
              <p>
                {due},{" "}
                {player.account === "savings"
                  ? t("crédit", "receive", "nhận") +
                    " " +
                    money(BANK_TERMS.maturity)
                  : t("remboursement", "repay", "trả") +
                    " " +
                    money(BANK_TERMS.repayment)}
                .
              </p>
            ) : (
              <>
                <p>{due}</p>
                <button
                  type="button"
                  className="market-option"
                  disabled={
                    blocked || !actions.some((a) => a.type === "Deposit")
                  }
                  onClick={() => send({ type: "Deposit" })}
                >
                  <b>
                    {saving} · {principal}
                  </b>
                  <span>
                    {t("Recevez", "Receive", "Nhận")}{" "}
                    {money(BANK_TERMS.maturity)}
                  </span>
                </button>
                <button
                  type="button"
                  className="market-option"
                  disabled={
                    blocked || !actions.some((a) => a.type === "Borrow")
                  }
                  onClick={() => send({ type: "Borrow" })}
                >
                  <b>
                    {loan} · {principal}
                  </b>
                  <span>
                    {t("Rendez", "Repay", "Trả")} {money(BANK_TERMS.repayment)}
                  </span>
                </button>
              </>
            )}
            <small>
              {t(
                "Un seul contrat. En cas de déficit, l’épargne est retirée sans intérêts.",
                "One contract at a time. A deficit automatically releases savings without interest.",
                "Mỗi lần chỉ được gửi hoặc vay. Nếu thiếu tiền trả nợ, ngân hàng tự hoàn tiền gửi gốc, không tính lãi.",
              )}
            </small>
          </div>
        </dialog>,
        document.body,
      )}
    </>
  );
}
