import { isVietnamBoard, useLocale } from "../i18n.js";
import Icon, { type IconName } from "./Icon.js";
import type { RentEffect } from "./rent-effects.js";
import "./RentEffects.css";

const ICONS: Record<Exclude<RentEffect["source"], "combined">, IconName> = {
  country: "crown",
  festival: "flag",
  championship: "trophy",
  "power-cut": "bolt",
};

/**
 * What changes a rent, one small tag each, and what they come to.
 * Adapted from Polytour (Apache-2.0); see NOTICE.
 */
export default function RentEffects({
  effects,
}: {
  effects: readonly RentEffect[];
}) {
  const { t } = useLocale();
  if (effects.length === 0) return null;
  const names: Record<RentEffect["source"], string> = {
    country: t("Monopole", "Monopoly", "Độc quyền"),
    festival: t("Festival", "Festival", "Lễ hội"),
    championship: t(
      "Championnat",
      "Championship",
      isVietnamBoard() ? "Concert" : "Giải đấu",
    ),
    combined: t("Total", "Total", "Tổng"),
    "power-cut": t("Courant coupé", "Power cut", "Cúp điện"),
  };
  return (
    <ul
      className="rent-effects"
      aria-label={t("Bonus sur le loyer", "Rent bonuses", "Thưởng tiền thuê")}
    >
      {effects.map(({ source, multiplier }) => (
        <li key={source} className="toy-tag" data-source={source}>
          {source !== "combined" && <Icon name={ICONS[source]} size={17} />}
          <span className="rent-effect-name">{names[source]}</span>
          {source !== "power-cut" && ` ×${multiplier}`}
        </li>
      ))}
    </ul>
  );
}
