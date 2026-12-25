import { useId } from "react";
import type { Seat } from "../../shared/engine/index.js";
import { useLocale } from "../i18n.js";
import type { RoomDebugState } from "../net/room-debug.js";
import type { PingState } from "../net/use-cloudflare-ping.js";
import { fullMoney } from "./board-display.js";
import RoomDebug, { translatedRegion } from "./RoomDebug.js";
import "./DebugSettings.css";

export type DebugSettingsProps = {
  hasGame: boolean;
  connection: string;
  ping: PingState;
  roomDebug: RoomDebugState | null;
  ownSeat: Seat | null;
  bank: { received: number; paidOut: number; balance: number } | null;
};

/** Connection, room and bank diagnostics. Mount it only while it is on screen. */
export default function DebugSettings({
  hasGame,
  connection,
  ping,
  roomDebug,
  ownSeat,
  bank,
}: DebugSettingsProps) {
  const { locale, t } = useLocale();
  const id = useId();
  const sample = ping.status === "success" ? ping.value : null;
  const unavailable = t("Indisponible", "Unavailable", "Không khả dụng");
  const entryPoint =
    sample?.runtime === "local"
      ? t("Local", "Local", "Nội bộ")
      : sample?.colo
        ? [sample.colo, sample.location].filter(Boolean).join(" · ")
        : unavailable;
  const regionLabel = translatedRegion(sample?.region ?? null, t);
  const connectionLabel =
    connection === "online"
      ? t("Connectée", "Connected", "Đã kết nối")
      : connection === "offline"
        ? t("Hors ligne", "Offline", "Ngoại tuyến")
        : connection === "connecting"
          ? t("Connexion en cours…", "Connecting…", "Đang kết nối…")
          : t("Reconnexion en cours…", "Reconnecting…", "Đang kết nối lại…");

  return (
    <div className="pause-debug" data-runtime={sample?.runtime ?? "unknown"}>
      <div className="pause-debug-grid" data-room={Boolean(roomDebug)}>
        {roomDebug && <RoomDebug value={roomDebug} ownSeat={ownSeat} />}
        <section
          className="pause-debug-edge"
          aria-labelledby={`${id}-http-title`}
        >
          <h3 id={`${id}-http-title`}>
            {t("Connexion HTTP", "HTTP connection", "Kết nối HTTP")}
          </h3>
          <dl>
            <div>
              <dt>
                {t("Ping Cloudflare", "Cloudflare ping", "Ping Cloudflare")}
              </dt>
              <dd role="status">
                {ping.status === "success"
                  ? `${ping.value.latencyMs} ms`
                  : ping.status === "loading"
                    ? t("Mesure en cours…", "Measuring…", "Đang đo…")
                    : unavailable}
              </dd>
            </div>
            <div>
              <dt>
                {t(
                  "Point d’entrée Cloudflare",
                  "Cloudflare entry point",
                  "Điểm vào Cloudflare",
                )}
              </dt>
              <dd>{entryPoint}</dd>
            </div>
            <div>
              <dt>{t("Région", "Region", "Khu vực")}</dt>
              <dd>{regionLabel}</dd>
            </div>
            <div>
              <dt>{t("Service de jeu", "Game service", "Dịch vụ trò chơi")}</dt>
              <dd>{roomDebug?.diagnostics?.worker.worker ?? "Cờ Tỷ Phú"}</dd>
            </div>
            <div>
              <dt>{t("Hôte", "Host", "Máy chủ")}</dt>
              <dd>{sample?.hostname ?? unavailable}</dd>
            </div>
            {hasGame && (
              <div>
                <dt>
                  {t(
                    "Connexion de la partie",
                    "Game connection",
                    "Kết nối trò chơi",
                  )}
                </dt>
                <dd>{connectionLabel}</dd>
              </div>
            )}
          </dl>
          <p className="pause-debug-note">
            {ping.status === "success" ? (
              <>
                {t("Dernière mesure : ", "Last measured: ", "Đo lần cuối · ")}
                <time dateTime={new Date(ping.value.checkedAt).toISOString()}>
                  {new Date(ping.value.checkedAt).toLocaleTimeString(
                    locale === "vi"
                      ? "vi-VN"
                      : locale === "fr"
                        ? "fr-CH"
                        : "en-GB",
                  )}
                </time>
                {t(" · Toutes les 5 s.", " · Every 5 s.", " · Mỗi 5 giây.")}
              </>
            ) : ping.status === "error" ? (
              t(
                "Mesure impossible. Nouvelle tentative dès que la connexion le permet.",
                "Could not measure. Retrying when the connection allows.",
                "Không đo được. Sẽ thử lại khi có kết nối.",
              )
            ) : (
              t(
                "Actualisation toutes les 5 s.",
                "Updated every 5 s.",
                "Cập nhật mỗi 5 giây.",
              )
            )}
          </p>
          <p className="pause-debug-note">
            {t(
              "Ping HTTP vers Cloudflare, distinct de la latence de la partie.",
              "HTTP ping to Cloudflare, separate from the game’s latency.",
              "Ping HTTP tới Cloudflare, độc lập với kết nối trò chơi.",
            )}
          </p>
        </section>
        {bank && (
          <section
            className="pause-debug-bank"
            aria-labelledby={`${id}-bank-title`}
          >
            <h3 id={`${id}-bank-title`}>{t("Banque", "Bank", "Ngân hàng")}</h3>
            <dl>
              <div>
                <dt>
                  {t(
                    "Versé aux joueurs",
                    "Paid to players",
                    "Đã trả người chơi",
                  )}
                </dt>
                <dd>{fullMoney(bank.paidOut)}</dd>
              </div>
              <div>
                <dt>
                  {t(
                    "Reçu des joueurs",
                    "Received from players",
                    "Nhận từ người chơi",
                  )}
                </dt>
                <dd>{fullMoney(bank.received)}</dd>
              </div>
              <div>
                <dt>{t("Solde du compte", "Account balance", "Số dư")}</dt>
                <dd data-negative={bank.balance < 0}>
                  {bank.balance > 0 ? "+" : ""}
                  {fullMoney(bank.balance)}
                </dd>
              </div>
            </dl>
            <p className="pause-debug-note">
              {t(
                "Le compte de la banque démarre à 0. Salaires et primes le font baisser ; taxes et amendes le font monter. Les achats, constructions et ventes de propriétés n’y passent pas.",
                "The bank account starts at 0. Salaries and bonuses lower it; taxes and fines raise it. Property purchases, building and sales don’t go through it.",
                "Ngân hàng bắt đầu với số dư 0. Tiền lương và các khoản chi làm giảm số dư.",
              )}
            </p>
          </section>
        )}
      </div>
    </div>
  );
}
