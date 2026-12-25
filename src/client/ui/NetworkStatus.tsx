import { translate as t } from "../i18n.js";
import type { PingState } from "../net/use-cloudflare-ping.js";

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
      aria-label={t("Débogage réseau", "Network debug", "Chẩn đoán mạng")}
      aria-haspopup="dialog"
      title={t(
        "Ouvrir le débogage réseau. Dernière mesure du ping Cloudflare.",
        "Open network debug. Last Cloudflare ping measurement.",
        "Mở chẩn đoán mạng và xem ping Cloudflare gần nhất.",
      )}
      onClick={onClick}
    >
      <span role="status" aria-live="off">
        {point} · {latency}
      </span>
    </button>
  );
}
