import { useRef } from "react";
import { createPortal } from "react-dom";
import {
  type Action,
  BANK_TERMS,
  type PlayerState,
  type PublicState,
  type WorldEvent,
  worldEventTurnsRemaining,
} from "../../shared/engine/index.js";
import { translate as t } from "../i18n.js";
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
export function WorldNotice({ state }: { state: PublicState }) {
  const event = state.worldEvent;
  if (!event || state.status !== "active") return null;
  const [icon, title, description] = eventCopy(event, state);
  const turnsLeft = worldEventTurnsRemaining(state);
  return (
    <div className="world-notice" key={state.round} role="status">
      <span aria-hidden="true">{icon}</span>
      <div>
        <strong>{title}</strong>
        <div className="world-notice-meta">
          {t(
            `Manche ${state.round} · 1 manche · ${turnsLeft} ${turnsLeft === 1 ? "tour restant" : "tours restants"}`,
            `Round ${state.round} · 1 round · ${turnsLeft} ${turnsLeft === 1 ? "turn" : "turns"} left`,
            `Vòng ${state.round} · hiệu lực 1 vòng · còn ${turnsLeft} lượt`,
          )}
        </div>
        <div className="world-notice-desc">{description}</div>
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
