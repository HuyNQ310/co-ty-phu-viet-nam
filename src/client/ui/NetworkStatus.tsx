import { translate as t } from "../i18n.js";
import type { PingState } from "../net/use-cloudflare-ping.js";
import "./NetworkStatus.css";

/** The last ping, shown only while debugging; it opens the debug sheet.
 *  Adapted from Polytour (Apache-2.0); see NOTICE. */
export default function NetworkStatus({
  ping,
  className,
  onClick,
}: {
  ping: PingState;
  className: string;
  onClick: () => void;
}) {
  const point =
    ping.status === "success"
      ? (ping.value.colo ?? (ping.value.runtime === "local" ? "Local" : "-"))
      : "-";
  const latency =
    ping.status === "success" ? `${ping.value.latencyMs} ms` : "- ms";
  return (
    <button
      type="button"
      className={`network-status ${className}`}
      aria-label={t("Débogage réseau", "Network debug", "Gỡ lỗi mạng")}
      aria-haspopup="dialog"
      title={t(
        "Ouvrir le débogage réseau. Dernière mesure du ping Cloudflare.",
        "Open network debug. Last Cloudflare ping measurement.",
        "Mở gỡ lỗi mạng. Độ trễ Cloudflare gần nhất.",
      )}
      onClick={onClick}
    >
      <span role="status" aria-live="off">
        {point} · {latency}
      </span>
    </button>
  );
}
