import { motion } from "motion/react";
import { useEffect, useState } from "react";
import type { DiceRolledEvent } from "../../shared/engine/index.js";
import { diceThrow } from "../dice-throw.js";
import { director } from "../director/director.js";
import { PLAYER_COLORS } from "./board-display.js";
import "./FlatDice.css";

const pips = [
  [],
  [4],
  [0, 8],
  [0, 4, 8],
  [0, 2, 6, 8],
  [0, 2, 4, 6, 8],
  [0, 2, 3, 5, 6, 8],
];

// The lightweight board has no WebGL scene. Follow the same event clock and
// show the server's faces to both the roller and everyone else in the room.
export default function FlatDice() {
  const [roll, setRoll] = useState<{
    event: DiceRolledEvent;
    rate: number;
    still: boolean;
  } | null>(null);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let finish: (() => void) | undefined;
    const clear = () => {
      clearTimeout(timer);
      setRoll(null);
      finish?.();
      finish = undefined;
    };
    return director.registerPresenter({
      animate(event, context) {
        if (event.type !== "DiceRolled") return Promise.resolve();
        clear();
        const { playbackRate: rate, reducedMotion: still } = context;
        setRoll({ event, rate, still });
        return new Promise<void>((resolve) => {
          finish = resolve;
          timer = setTimeout(
            clear,
            (1000 * (still ? 0.65 : diceThrow(event.power).duration)) / rate,
          );
        });
      },
      snap: clear,
      cancel: clear,
    });
  }, []);
  if (!roll) return null;
  const { event, rate, still } = roll;
  const timing = diceThrow(event.power);
  return (
    <div
      className="flat-dice"
      role="status"
      aria-label={event.dice.join(" + ")}
    >
      {event.dice.map((face, i) => {
        const side = i === 0 ? -1 : 1;
        const offset = side * timing.reach * 35;
        return (
          <motion.div
            key={side}
            initial={
              still
                ? false
                : { x: offset, y: 45, rotate: side * 360 * timing.turns }
            }
            animate={
              still
                ? {}
                : {
                    x: 0,
                    y: [
                      45,
                      -38 * timing.height,
                      0,
                      -8 * timing.height,
                      0,
                      -2 * timing.height,
                      0,
                    ],
                    rotate: 0,
                  }
            }
            transition={{
              duration: timing.flight / rate,
              delay: (timing.windUp + timing.stagger * i) / rate,
              ease: "easeOut",
              y: {
                duration: timing.flight / rate,
                delay: (timing.windUp + timing.stagger * i) / rate,
                times: [0, 0.27, 0.63, 0.755, 0.88, 0.94, 1],
                ease: [
                  "easeOut",
                  "easeIn",
                  "easeOut",
                  "easeIn",
                  "easeOut",
                  "easeIn",
                ],
              },
            }}
          >
            <svg viewBox="0 0 60 60" aria-hidden="true">
              <rect
                width="60"
                height="60"
                rx="12"
                fill={PLAYER_COLORS[event.seat]}
              />
              {pips[face].map((pip) => (
                <circle
                  key={pip}
                  cx={15 + 15 * (pip % 3)}
                  cy={15 + 15 * Math.floor(pip / 3)}
                  r="5"
                  fill="#fffdf4"
                />
              ))}
            </svg>
          </motion.div>
        );
      })}
    </div>
  );
}
