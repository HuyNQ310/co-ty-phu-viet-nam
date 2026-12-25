import { type CSSProperties, useEffect, useRef, useState } from "react";
import { diceThrow } from "../dice-throw.js";
import { translate as t } from "../i18n.js";
import ActionButton from "./ActionButton.js";
import RollDice from "./RollDice.js";
import { useLasting } from "./useLasting.js";
import "./RollButton.css";

export function throwStrength(ms: number) {
  return Math.round(Math.max(0, Math.min(1, ms / 1200)) * 100);
}

/**
 * Primary dice roll button with optional hold-to-charge throw power and
 * Grand Jeu tumbling dice illustration.
 * Adapted from Polytour (Apache-2.0); see NOTICE.
 */
export default function RollButton({
  disabled,
  waiting = false,
  reason,
  again = false,
  label,
  roll,
}: {
  disabled?: boolean;
  waiting?: boolean;
  reason?: string;
  again?: boolean;
  label: string;
  roll: (power: number) => void;
}) {
  const [power, setPower] = useState<number | null>(null);
  const displayed = useRef(0);
  const start = useRef<number | null>(null);
  const frame = useRef(0);
  const pointerDown = useRef(false);
  const skipNextClick = useRef(false);

  function cancel() {
    cancelAnimationFrame(frame.current);
    start.current = null;
    pointerDown.current = false;
    setPower(null);
  }

  function releaseThrow() {
    if (disabled || waiting) {
      cancel();
      return;
    }
    const value = start.current === null ? 35 : displayed.current;
    cancel();
    roll(value);
  }

  useEffect(() => {
    const reset = () => {
      cancelAnimationFrame(frame.current);
      start.current = null;
      setPower(null);
    };
    if (disabled || waiting) reset();
    window.addEventListener("blur", reset);
    return () => {
      cancelAnimationFrame(frame.current);
      window.removeEventListener("blur", reset);
    };
  }, [disabled, waiting]);

  function charge() {
    if (disabled || waiting || start.current !== null) return;
    start.current = performance.now();
    const tick = () => {
      if (start.current === null) return;
      const next = throwStrength(performance.now() - start.current);
      displayed.current = next;
      setPower(next);
      if (next < 100) frame.current = requestAnimationFrame(tick);
    };
    tick();
  }

  const hint = t(
    "Maintenez pour charger",
    "Hold to add power",
    "Giữ để tăng lực",
  );
  const lasting = useLasting(waiting);
  const busy = Boolean(disabled || waiting);
  const showUnavailable = Boolean(disabled || lasting);

  return (
    <div
      className="roll-control"
      data-charged={power === 100}
      data-charging={power !== null && power > 0}
      style={
        {
          "--roll-scale":
            power === null ? undefined : `scale(${1 + power / 1000})`,
          "--roll-shake":
            power === null ? "0px" : `${((power / 100) * 2.8).toFixed(1)}px`,
        } as CSSProperties
      }
    >
      {again && (
        <p className="roll-again toy-tag" role="status">
          {t("Double ! Rejouez", "Doubles! Roll again", "Gieo đôi! Gieo tiếp")}
        </p>
      )}
      <ActionButton
        type="button"
        className="button primary roll-button"
        disabled={disabled}
        waiting={waiting}
        disabledReason={reason}
        waitingReason={reason}
        aria-label={label}
        aria-description={hint}
        onPointerDown={(e) => {
          if (!busy && e.isPrimary && e.button === 0) {
            e.currentTarget.setPointerCapture?.(e.pointerId);
            pointerDown.current = true;
            skipNextClick.current = false;
            charge();
          }
        }}
        onPointerUp={(e) => {
          if (!pointerDown.current) return;
          if (e.currentTarget.hasPointerCapture?.(e.pointerId))
            e.currentTarget.releasePointerCapture?.(e.pointerId);
          pointerDown.current = false;
          const bounds = e.currentTarget.getBoundingClientRect();
          if (
            e.clientX < bounds.left ||
            e.clientX > bounds.right ||
            e.clientY < bounds.top ||
            e.clientY > bounds.bottom
          )
            cancel();
          else {
            skipNextClick.current = true;
            releaseThrow();
          }
        }}
        onPointerCancel={cancel}
        onBlur={cancel}
        onContextMenu={(e) => e.preventDefault()}
        onKeyDown={(e) => {
          if (e.key === " " && !e.repeat) charge();
        }}
        onClick={() => {
          if (skipNextClick.current) {
            skipNextClick.current = false;
            return;
          }
          releaseThrow();
        }}
      >
        <RollDice />
        <span className="roll-label">{t("Lancer", "Roll", "Gieo")}</span>
      </ActionButton>
      {!showUnavailable && (
        <div className="throw-strength" aria-hidden="true">
          {power === null ? (
            hint
          ) : (
            <>
              <span>
                <i style={{ width: `${power}%` }} />
              </span>
              <b>{power}%</b>
              <small>
                {
                  [
                    t("Doux", "Soft", "Nhẹ"),
                    t("Moyen", "Medium", "Vừa"),
                    t("Fort", "Fast", "Mạnh"),
                    t("Max", "Max", "Cực mạnh"),
                  ][diceThrow(power).tier - 1]
                }
              </small>
            </>
          )}
        </div>
      )}
    </div>
  );
}
