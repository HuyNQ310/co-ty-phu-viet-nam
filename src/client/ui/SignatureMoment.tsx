import { AnimatePresence, motion } from "motion/react";
import type { ComponentProps, CSSProperties } from "react";
import { useEffect, useRef, useState } from "react";
import { getProperty, type WinKind } from "../../shared/engine/index.js";
import { director, useDirector } from "../director/director.js";
import { useLocale } from "../i18n.js";
import { useSettings } from "../settings/store.js";
import { money, PLAYER_COLORS, tileName } from "./board-display.js";
import Icon from "./Icon.js";
import "./SignatureMoment.css";

type IconName = ComponentProps<typeof Icon>["name"];

type MomentBanner = {
  id: number;
  tone: "buyout" | "hotel" | "festival" | "danger" | "victory";
  icon: IconName;
  accent?: string;
  kicker: { fr: string; en: string; vi: string };
  title: string;
  subtitle: string;
};

function winTitle(kind: WinKind, t: ReturnType<typeof useLocale>["t"]) {
  switch (kind) {
    case "line-monopoly":
      return t("Monopole de ligne !", "Line Monopoly!", "Thắng Hàng!");
    case "triple-monopoly":
      return t("Triple monopole !", "Triple Monopoly!", "Thắng Bộ Ba!");
    case "resort-monopoly":
      return t("Monopole balnéaire !", "Resort Monopoly!", "Thắng Resort!");
    case "last-standing":
      return t(
        "Dernier survivant !",
        "Last Standing!",
        "Người thắng cuối cùng!",
      );
    case "round-limit":
      return t("Fin des manches !", "Round Limit!", "Hết số vòng!");
    case "time-limit":
      return t("Temps écoulé !", "Time Limit!", "Hết giờ!");
  }
}

/** Non-blocking celebratory/dramatic banner for signature match moments. */
export default function SignatureMoment() {
  const { t, locale } = useLocale();
  const { boardMap } = useSettings();
  const { reducedMotion } = useDirector();
  const [banner, setBanner] = useState<MomentBanner | null>(null);
  const nextId = useRef(1);
  const localeRef = useRef({ t, locale, boardMap });
  localeRef.current = { t, locale, boardMap };

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const clear = () => {
      if (timer !== undefined) {
        clearTimeout(timer);
        timer = undefined;
      }
      setBanner(null);
    };
    const show = (draft: Omit<MomentBanner, "id">, durationMs = 2100) => {
      if (timer !== undefined) clearTimeout(timer);
      setBanner({ ...draft, id: nextId.current++ });
      timer = setTimeout(() => {
        timer = undefined;
        setBanner(null);
      }, durationMs);
    };

    return director.registerPresenter({
      animate(event, context) {
        const { t: tr, boardMap: map } = localeRef.current;
        const players = context.next.players;
        const nameOf = (seat: number) =>
          players.find((p) => p.seat === seat)?.name ?? `#${seat + 1}`;
        const colorOf = (seat: number) => PLAYER_COLORS[seat];
        const cityOf = (tile: number) =>
          tileName(tile, context.next.config, map);

        if (event.type === "BoughtOut") {
          show({
            tone: "buyout",
            icon: "shield",
            accent: colorOf(event.seat),
            kicker: { fr: "Rachat", en: "Buyout", vi: "Mua đứt" },
            title: `${nameOf(event.seat)} -> ${cityOf(event.tile)}`,
            subtitle: money(event.amount),
          });
        } else if (
          event.type === "PropertyUpgraded" &&
          (event.level === 4 ||
            (getProperty(context.next, event.tile)?.level ?? 0) >= 4)
        ) {
          show({
            tone: "hotel",
            icon: "build",
            accent: colorOf(event.seat),
            kicker: { fr: "Hôtel", en: "Hotel", vi: "Khách sạn" },
            title: cityOf(event.tile),
            subtitle: nameOf(event.seat),
          });
        } else if (event.type === "ChampionshipChanged" && event.host) {
          show({
            tone: "festival",
            icon: "crown",
            kicker: { fr: "Festival", en: "Festival", vi: "Lễ hội" },
            title: cityOf(event.host.tile),
            subtitle: `x${event.host.multiplier}`,
          });
        } else if (event.type === "TaiXiuRolled") {
          const total = event.dice[0] + event.dice[1] + event.dice[2];
          const triple =
            event.dice[0] === event.dice[1] && event.dice[1] === event.dice[2];
          const diceText = `${event.dice.join("-")} (${total})`;
          show({
            tone: event.won ? "victory" : "danger",
            icon: "dice",
            accent: colorOf(event.seat),
            kicker: { fr: "Tai Xiu", en: "Over / Under", vi: "Tài Xỉu" },
            title: `${nameOf(event.seat)} · ${diceText}`,
            subtitle: triple
              ? tr("Triple !", "Triple!", "Bão! Nhà cái ăn")
              : event.won
                ? `+${money(event.amount)}`
                : `-${money(event.amount)}`,
          });
        } else if (event.type === "PlayerBankrupt") {
          show(
            {
              tone: "danger",
              icon: "exit",
              kicker: { fr: "Faillite", en: "Bankrupt", vi: "Phá sản" },
              title: nameOf(event.seat),
              subtitle: tr("Éliminé", "Eliminated", "Đã rời cuộc chơi"),
            },
            2400,
          );
        } else if (event.type === "GameOver") {
          show(
            {
              tone: "victory",
              icon: "trophy",
              accent: colorOf(event.winner),
              kicker: { fr: "Victoire", en: "Victory", vi: "Chiến thắng" },
              title: nameOf(event.winner),
              subtitle: winTitle(event.kind, tr),
            },
            2800,
          );
        }
        return Promise.resolve();
      },
      cancel: clear,
      snap: clear,
    });
  }, []);

  return (
    <div className="signature-moment-layer" aria-live="polite">
      <AnimatePresence>
        {banner && (
          <motion.div
            key={banner.id}
            className="signature-moment"
            data-tone={banner.tone}
            style={
              banner.accent
                ? ({ "--moment-accent": banner.accent } as CSSProperties)
                : undefined
            }
            initial={
              reducedMotion
                ? { opacity: 0 }
                : { opacity: 0, y: -22, scale: 0.92 }
            }
            animate={
              reducedMotion ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }
            }
            exit={
              reducedMotion
                ? { opacity: 0 }
                : { opacity: 0, y: -14, scale: 0.95 }
            }
            transition={{ duration: reducedMotion ? 0.15 : 0.28 }}
          >
            <span className="signature-moment-badge" aria-hidden="true">
              <Icon name={banner.icon} size={20} />
            </span>
            <div className="signature-moment-text">
              <span className="signature-moment-kicker">
                {t(banner.kicker.fr, banner.kicker.en, banner.kicker.vi)}
              </span>
              <p className="signature-moment-title">{banner.title}</p>
              <p className="signature-moment-sub">{banner.subtitle}</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
