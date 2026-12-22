import { motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import type { Cheer, CheerEvent } from "../../shared/protocol/index.js";
import { cheerCue } from "../sound.js";
import { CHEER_ICON, type CheerGroup, coalesceCheers } from "./cheers.js";
import "./CheerBurst.css";
import { useRecent } from "./useRecent.js";

const WINDOW_MS = 600;
const LIFETIME_MS = 2800;
/** Hard cap on effects on screen; extra cheers only raise intensity. */
const MAX_BURSTS = 24;
const CONFETTI = ["#ff5d73", "#ffd166", "#06d6a0", "#4cc9f0", "#b388ff"];

type Burst = { received: number; key: string; group: CheerGroup; x: number };

/** A steady position from the first cheer's id, so no effect needs a dice roll. */
function spot(id: string): number {
  let hash = 0;
  for (const char of id) hash = (hash * 31 + char.charCodeAt(0)) % 997;
  return 12 + (hash % 76);
}

export function CheerBurst({
  cheers,
  hidden = false,
  reducedMotion,
}: {
  hidden?: boolean;
  cheers: (CheerEvent & { received: number })[];
  reducedMotion: boolean;
}) {
  const [bursts, setBursts] = useState<Burst[]>([]);
  const seen = useRef(new Set<string>());
  useEffect(() => {
    const now = Date.now();
    const fresh = cheers.filter(
      (c) => !seen.current.has(c.id) && c.received + LIFETIME_MS > now,
    );
    seen.current = new Set(cheers.map((c) => c.id));
    if (hidden || !cheers.length) {
      setBursts([]);
      return;
    }
    if (!fresh.length) return;
    const groups = coalesceCheers(fresh, WINDOW_MS);
    const added = groups.map((group) => {
      const first = fresh.find(
        (cheer) => cheer.received === group.at && cheer.kind === group.kind,
      );
      return {
        received: group.at,
        key: `${first?.id ?? group.at}-${group.kind}`,
        group,
        x: spot(first?.id ?? "0"),
      };
    });
    for (const burst of added)
      cheerCue(burst.group.kind, Math.min(burst.group.count, 8));
    setBursts((list) => [...list, ...added].slice(-MAX_BURSTS));
  }, [cheers, hidden]);
  const live = useRecent(bursts, LIFETIME_MS);
  if (hidden || !live.length) return null;
  return (
    <div className="cheer-layer" aria-hidden="true">
      {live.map((burst) => (
        <BurstView
          key={burst.key}
          burst={burst}
          reducedMotion={reducedMotion}
        />
      ))}
    </div>
  );
}

function BurstView({
  burst,
  reducedMotion,
}: {
  burst: Burst;
  reducedMotion: boolean;
}) {
  const { kind, count, names } = burst.group;
  const label = count > 1 ? `${names[0]} +${count - 1}` : names[0];
  if (kind === "spotlight")
    return (
      <motion.div
        className="cheer-spotlight"
        style={{ left: `${burst.x}%` }}
        initial={{ opacity: 0 }}
        animate={{
          opacity: reducedMotion ? 0.35 : [0, 0.55, 0.55, 0],
          ...(reducedMotion ? {} : { rotate: [-12, 12, -8] }),
        }}
        transition={{ duration: reducedMotion ? 0.4 : 2.7 }}
      />
    );
  const pieces =
    kind === "confetti"
      ? reducedMotion
        ? 0
        : Math.min(12 + count * 3, 40)
      : 0;
  return (
    <motion.div
      className="cheer-burst"
      data-kind={kind}
      style={{ left: `${burst.x}%` }}
      initial={{ opacity: 0, y: 24, scale: 0.8 }}
      animate={{
        opacity: reducedMotion ? 1 : [0, 1, 1, 1, 0],
        y: reducedMotion ? 0 : -80,
        scale: 1 + Math.min(count, 10) * 0.05,
      }}
      transition={{ duration: reducedMotion ? 0.2 : 2.75, ease: "easeOut" }}
    >
      <span className="cheer-icon">{CHEER_ICON[kind as Cheer]}</span>
      <small>{label}</small>
      {Array.from({ length: pieces }, (_, index) => (
        <motion.i
          // biome-ignore lint/suspicious/noArrayIndexKey: pieces are interchangeable
          key={index}
          className="cheer-piece"
          style={{
            background: CONFETTI[index % CONFETTI.length],
            left: `${((index * 37) % 120) - 60}px`,
          }}
          initial={{ y: 0, opacity: 1 }}
          animate={{ y: 140 + (index % 5) * 20, opacity: 0, rotate: 360 }}
          transition={{ duration: 1.8 + (index % 4) * 0.2, ease: "easeIn" }}
        />
      ))}
    </motion.div>
  );
}
