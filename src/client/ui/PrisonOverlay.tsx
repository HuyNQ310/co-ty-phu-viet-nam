import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import type { PlayerState, Seat } from "../../shared/engine/index.js";
import { translate as t } from "../i18n.js";
import type { PrisonMoment } from "../scene/BoardScene.js";

export function PrisonSpeech({ seat, round }: { seat: Seat; round: number }) {
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => setTick((n) => n + 1), 4200);
    return () => window.clearInterval(id);
  }, []);
  const lines = [
    t("Laissez-moi sortir !", "Let me out!", "Cho tôi ra!"),
    t(
      "Quelqu'un paie ma caution ?",
      "Anyone bail me out?",
      "Có ai bảo lãnh không?",
    ),
    t("Je suis innocent !", "I am innocent!", "Tôi vô tội mà!"),
  ];
  const show = (tick + seat + round) % 2 === 0;
  if (!show) return null;
  const text = lines[(tick + seat) % lines.length];
  return (
    <span className="player-speech prison-speech-bubble" role="status">
      {text}
    </span>
  );
}

export function PrisonMomentOverlay({
  moment,
  players,
  reducedMotion,
}: {
  moment: PrisonMoment | null;
  players: readonly PlayerState[];
  reducedMotion: boolean;
}) {
  const [visible, setVisible] = useState<PrisonMoment | null>(null);
  useEffect(() => {
    if (!moment) return;
    setVisible(moment);
    const timer = window.setTimeout(() => setVisible(null), 1850);
    return () => window.clearTimeout(timer);
  }, [moment]);

  if (!visible) return null;
  const actor = players.find((p) => p.seat === visible.seat);
  const isCaught = visible.kind === "caught";
  const methodLabel =
    visible.kind === "free"
      ? visible.method === "paid"
        ? t(
            "Caution payée au gardien",
            "Bail paid to warden",
            "Nộp tiền bảo lãnh cho quản ngục",
          )
        : visible.method === "doubles"
          ? t(
              "Double réussi - Barreaux brisés !",
              "Doubles rolled - Bars smashed!",
              "Đổ đôi - Phá cửa sắt!",
            )
          : visible.method === "card"
            ? t(
                "Clé d'or - Verrou ouvert !",
                "Golden key unlocked!",
                "Dùng thẻ - Chìa khóa vàng mở khóa!",
              )
            : t(
                "Libéré après détention",
                "Released after term",
                "Hết hạn tạm giam!",
              )
      : "";

  return (
    <AnimatePresence>
      <motion.div
        key={visible.id}
        className={
          isCaught ? "prison-moment-flash caught" : "prison-moment-flash free"
        }
        aria-live="polite"
        initial={reducedMotion ? { opacity: 1 } : { opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: reducedMotion ? 0 : 0.22 }}
      >
        {isCaught ? (
          <motion.div
            className="prison-stamp"
            initial={
              reducedMotion ? false : { scale: 2.1, rotate: -14, opacity: 0 }
            }
            animate={{ scale: 1, rotate: -6, opacity: 1 }}
            transition={{
              duration: reducedMotion ? 0 : 0.28,
              ease: "backOut",
            }}
          >
            <strong>{t("ARRÊTÉ !", "BUSTED!", "BỊ BẮT!")}</strong>
            {actor && <span>{actor.name}</span>}
          </motion.div>
        ) : (
          <motion.div
            className="freedom-banner"
            initial={reducedMotion ? false : { scale: 0.72, y: 18, opacity: 0 }}
            animate={{ scale: 1, y: 0, opacity: 1 }}
            transition={{
              duration: reducedMotion ? 0 : 0.3,
              ease: "backOut",
            }}
          >
            <div className="freedom-confetti" aria-hidden="true">
              {visible.method === "card"
                ? "🔑"
                : visible.method === "paid"
                  ? "🪙"
                  : "💥"}
            </div>
            <strong>{t("LIBERTÉ !", "FREEDOM!", "TỰ DO!")}</strong>
            {actor && <span className="freedom-actor">{actor.name}</span>}
            <span className="freedom-method">{methodLabel}</span>
          </motion.div>
        )}
      </motion.div>
    </AnimatePresence>
  );
}
