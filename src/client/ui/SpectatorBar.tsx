import { useEffect, useRef, useState } from "react";
import {
  CHEER_INTERVAL_MS,
  type Cheer,
  CheerSchema,
} from "../../shared/protocol/index.js";
import { translate as t } from "../i18n.js";
import { CHEER_ICON, CHEER_LABEL } from "./cheers.js";
import "./CheerBurst.css";

/** A viewer's cheer buttons; the room allows one cheer every few seconds. */
export function SpectatorBar({
  onCheer,
  online,
}: {
  onCheer: (kind: Cheer) => void;
  online: boolean;
}) {
  const [cooling, setCooling] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  function press(kind: Cheer) {
    if (cooling || !online) return;
    onCheer(kind);
    setCooling(true);
    timer.current = setTimeout(() => setCooling(false), CHEER_INTERVAL_MS);
  }
  return (
    <div
      className="spectator-bar"
      role="toolbar"
      aria-label={t("Encouragements", "Cheers", "Cổ vũ")}
    >
      {CheerSchema.options.map((kind) => {
        const [fr, en, vi] = CHEER_LABEL[kind];
        return (
          <button
            key={kind}
            type="button"
            disabled={cooling || !online}
            aria-label={t(fr, en, vi)}
            title={t(fr, en, vi)}
            onClick={() => press(kind)}
          >
            {CHEER_ICON[kind]}
          </button>
        );
      })}
    </div>
  );
}
