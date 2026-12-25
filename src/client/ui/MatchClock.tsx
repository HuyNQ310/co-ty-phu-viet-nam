import type { CSSProperties } from "react";
import { useEffect, useRef, useState } from "react";
import type { GameConfig, PublicState } from "../../shared/engine/index.js";
import { decisionWindow } from "../../shared/engine/index.js";
import { translate as t } from "../i18n.js";

export function MatchClock({
  deadline,
  finished,
  pausedAt,
}: {
  deadline: number | null;
  finished: boolean;
  pausedAt: number | null;
}) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (finished || deadline === null || pausedAt !== null) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [deadline, finished, pausedAt]);
  if (deadline === null) return null;
  const seconds = finished
    ? 0
    : Math.max(0, Math.ceil((deadline - (pausedAt ?? now)) / 1000));
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const text = `${hours ? `${hours}:` : ""}${hours ? String(minutes).padStart(2, "0") : minutes}:${String(seconds % 60).padStart(2, "0")}`;
  return (
    <time
      className="match-clock"
      dateTime={`PT${seconds}S`}
      title={t(
        "Temps de partie restant",
        "Time remaining",
        "Thời gian còn lại",
      )}
    >
      {text}
    </time>
  );
}

// The deciding player's remaining time, as a bar under their name. The engine's
// deadline also holds the animations that open the decision, so the bar waits
// at full until the player's own window starts, then drains in real time.
// CSS runs the drain: no per-second re-render, and it stays smooth.
export function TurnTimer({
  pending,
  config,
  pausedAt,
}: {
  pending: PublicState["pending"];
  config: GameConfig;
  pausedAt: number | null;
}) {
  const startedAt = useRef(pausedAt ?? Date.now());
  if (!pending) return <div className="player-timer" aria-hidden="true" />;
  const windowMs = decisionWindow(config, pending.kind);
  const delay = pending.deadline - windowMs - startedAt.current;
  return (
    <div className="player-timer" aria-hidden="true">
      <span
        className="player-timer-fill"
        style={
          {
            "--timer-window": `${windowMs}ms`,
            "--timer-delay": `${delay}ms`,
            animationPlayState: pausedAt !== null ? "paused" : "running",
          } as CSSProperties
        }
      />
    </div>
  );
}
