import { motion } from "motion/react";
import { type CSSProperties, type ReactNode, useRef } from "react";
import {
  type Action,
  boardRule,
  getProperty,
  legalActions,
  type PublicState,
  propertyRefund,
  type Seat,
} from "../../shared/engine/index.js";
import { useLocale } from "../i18n.js";
import ActionButton from "./ActionButton.js";
import { levelName, money, PLAYER_COLORS, tileName } from "./board-display.js";
import CardArt from "./CardArt.js";
import CityIllustration from "./CityIllustration.js";
import DecisionTimer from "./DecisionTimer.js";
import { confirmLabel } from "./decision-copy.js";
import PriceLabel from "./PriceLabel.js";
import { TRAY_MOTION } from "./tray-motion.js";
import { useBoardFocus } from "./useBoardFocus.js";
import { useLasting } from "./useLasting.js";
import { useLeaving } from "./useLeaving.js";
import "./Tray.css";
import "./DecisionStrip.css";

/**
 * Forced sale strip: prices hang on the board while the strip keeps the
 * accounts. Preserves single-tile selling, settled "sell more" state, and
 * two-step bankruptcy confirmation.
 * Adapted from Polytour (Apache-2.0); see NOTICE.
 */
export default function SaleStrip({
  state,
  seat,
  named,
  settled,
  bankruptcy,
  countdown,
  decline,
  tile,
  selected,
  blocked,
  unavailableReason,
  reducedMotion,
  question,
  onConfirm,
  onBankruptcyStep,
  onBackToSales,
  act,
}: {
  state: PublicState;
  seat: Seat;
  named: (text: string) => string;
  settled: boolean;
  bankruptcy: boolean;
  countdown: number;
  decline: Action | undefined;
  tile: number | null;
  selected: Action | undefined;
  blocked: boolean;
  unavailableReason: string;
  reducedMotion: boolean;
  question?: ReactNode;
  onConfirm: () => void;
  onBankruptcyStep: () => void;
  onBackToSales: () => void;
  act: (action: Action) => void;
}) {
  const { t } = useLocale();
  const strip = useRef<HTMLElement>(null);
  const leaving = useLeaving(strip);
  const waited = useLasting(blocked);
  useBoardFocus(
    strip,
    legalActions(state, seat).flatMap((action) =>
      action.type === "Sell" ? [action.tile] : [],
    ),
    !leaving,
  );
  const cash = state.players.find((player) => player.seat === seat)?.cash ?? 0;
  const property = tile === null ? undefined : getProperty(state, tile);
  const refund = tile === null ? null : propertyRefund(state, tile);
  const after = refund === null ? null : cash + refund;
  const covered =
    cash >= 0 ? 100 : Math.min(100, Math.round(((refund ?? 0) / -cash) * 100));

  const headingText = bankruptcy
    ? t("Déclarer la faillite ?", "Declare bankruptcy?", "Tuyên bố phá sản?")
    : settled
      ? t("Vendre encore ?", "Sell more?", "Bán thêm?")
      : t("Vendre une ville", "Sell a city", "Bán thành phố");

  return (
    <motion.section
      ref={strip}
      className="decision-panel decision-compact decision-strip decision-sale tray"
      data-kind="sell"
      data-own="true"
      data-busy={blocked}
      data-settled={settled}
      aria-labelledby="decision-heading"
      aria-describedby="sale-instruction"
      aria-busy={blocked}
      {...TRAY_MOTION}
      initial={reducedMotion ? false : TRAY_MOTION.initial}
    >
      <div className="tray-head strip-head">
        <div
          className="tray-ribbon strip-ribbon"
          data-tone={settled && !bankruptcy ? "gain" : "loss"}
        >
          <h2 id="decision-heading" tabIndex={-1}>
            {named(headingText)}
          </h2>
        </div>
        {question}
      </div>
      <DecisionTimer seconds={countdown} />
      <div className="tray-piece strip-piece">
        <span
          className="strip-art"
          key={tile ?? "none"}
          data-empty={tile === null}
          aria-hidden="true"
        >
          {tile === null ? (
            <CardArt className="strip-luck" card="Forced Sale" />
          ) : (
            <CityIllustration
              tile={tile}
              boardRule={boardRule(state.config)}
              level={property?.level ?? 0}
              color={PLAYER_COLORS[seat]}
            />
          )}
        </span>
        {bankruptcy ? (
          <p
            id="sale-instruction"
            className="sale-selection strip-name sale-warning"
          >
            <strong>
              {t(
                "Définitif : vos propriétés retournent à la banque.",
                "Final: your properties return to the bank.",
                "Quyết định cuối cùng. Tài sản sẽ về ngân hàng.",
              )}
            </strong>
          </p>
        ) : (
          <div
            id="sale-instruction"
            className="sale-selection strip-name"
            role="status"
            aria-live="polite"
          >
            <strong>
              {tile === null
                ? settled
                  ? t(
                      "Plus besoin de vendre",
                      "No need to sell more",
                      "Không cần bán thêm",
                    )
                  : t("Choisissez une ville", "Choose a city", "Chọn thành phố")
                : tileName(tile, state.config)}
            </strong>
            <span>
              {property
                ? levelName(property.level)
                : settled
                  ? t(
                      "Votre dette est réglée. Vendez encore ou terminez.",
                      "Your debt is settled. Sell more or finish.",
                      "Đã trả hết nợ. Có thể bán thêm hoặc kết thúc.",
                    )
                  : t(
                      "Cliquez une ville en surbrillance",
                      "Click a highlighted city",
                      "Nhấn vào thành phố sáng",
                    )}
            </span>
          </div>
        )}
        <div className="sale-accounts">
          <dl className="decision-ledger strip-ledger sale-ledger">
            {(!settled || after === null || bankruptcy) && (
              <div
                className={
                  settled && !bankruptcy ? "ledger-balance" : undefined
                }
                data-debt={!settled || undefined}
                data-negative={!settled || undefined}
              >
                <dt>
                  {settled
                    ? t("Argent", "Cash", "Tiền mặt")
                    : t("Dette", "Debt", "Nợ")}
                </dt>
                <dd>{money(settled ? cash : Math.max(0, -cash))}</dd>
              </div>
            )}
            {!bankruptcy && after !== null && (
              <div className="ledger-balance" data-negative={after < 0}>
                <dt>
                  {after < 0
                    ? t(
                        "Dette après vente",
                        "Debt after sale",
                        "Nợ sau khi bán",
                      )
                    : t(
                        "Argent après vente",
                        "Cash after sale",
                        "Tiền sau khi bán",
                      )}
                </dt>
                <dd>{money(Math.abs(after))}</dd>
              </div>
            )}
          </dl>
          {!settled && !bankruptcy && (
            <span
              className="sale-gauge"
              style={{ "--covered": `${covered}%` } as CSSProperties}
              aria-hidden="true"
            />
          )}
        </div>
      </div>
      <div className="strip-side">
        {decline && (
          <ActionButton
            type="button"
            className="button quiet"
            waiting={blocked}
            waitingReason={unavailableReason}
            onClick={() => {
              if (bankruptcy) onBackToSales();
              else if (settled) act(decline);
              else onBankruptcyStep();
            }}
          >
            {bankruptcy
              ? t(
                  "Revenir aux ventes",
                  "Back to property sales",
                  "Quay lại bán đất",
                )
              : settled
                ? t("Terminer les ventes", "Finish selling", "Bán xong")
                : t(
                    "Déclarer faillite",
                    "Declare bankruptcy",
                    "Tuyên bố phá sản",
                  )}
          </ActionButton>
        )}
      </div>
      <ActionButton
        type="button"
        className={`button primary strip-confirm sale-confirm ${bankruptcy ? "decision-bankruptcy" : ""}`}
        disabled={!selected}
        disabledReason={unavailableReason}
        waiting={blocked}
        waitingReason={unavailableReason}
        onClick={onConfirm}
      >
        {waited ? (
          t("Veuillez patienter…", "Please wait…", "Vui lòng đợi…")
        ) : selected ? (
          <PriceLabel text={confirmLabel(selected, state)} />
        ) : (
          t("Vendre", "Sell", "Bán")
        )}
      </ActionButton>
    </motion.section>
  );
}
