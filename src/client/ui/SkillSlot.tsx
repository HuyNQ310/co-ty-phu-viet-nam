import { useId, useRef } from "react";
import {
  type PlayerState,
  type PublicState,
  skillTargets,
} from "../../shared/engine/index.js";
import { translate as t } from "../i18n.js";
import { SkillCardArt } from "./SkillCardArt.js";
import {
  skillDetail,
  skillName,
  skillRestLabel,
  skillScale,
} from "./skill-cards.js";
import { usePopoverTooltip } from "./usePopoverTooltip.js";
import "./SkillSlot.css";

/** The player's own skill card, on show for the whole match, resting or not. */
export function SkillSlot({
  state,
  player,
}: {
  state: PublicState;
  player: PlayerState;
}) {
  const tip = useId();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const tipRef = useRef<HTMLDivElement>(null);
  const triggerProps = usePopoverTooltip(triggerRef, tipRef, {
    onShow: (trigger, tipEl) => {
      if (window.matchMedia("(max-width: 1050px)").matches) {
        tipEl.style.left = "";
        tipEl.style.top = "";
        return;
      }
      const rect = trigger.getBoundingClientRect();
      const bounds = tipEl.getBoundingClientRect();
      const zoom = tipEl.offsetWidth > 0 ? bounds.width / tipEl.offsetWidth : 1;
      const margin = 12;
      const gap = 8;
      const targetLeft = Math.max(
        margin,
        Math.min(
          window.innerWidth - bounds.width - margin,
          rect.right > window.innerWidth / 2
            ? rect.right - bounds.width
            : rect.left,
        ),
      );
      const placeBelow = rect.top < window.innerHeight / 2;
      const targetTop = placeBelow
        ? Math.min(
            window.innerHeight - bounds.height - margin,
            rect.bottom + gap,
          )
        : Math.max(margin, rect.top - bounds.height - gap);
      tipEl.style.left = `${targetLeft / zoom}px`;
      tipEl.style.top = `${targetTop / zoom}px`;
    },
  });
  if (state.config.trollSkills !== true || player.skill === undefined)
    return null;
  const skill = player.skill;
  const rest = Math.max(0, (player.skillReadyRound ?? 0) - state.round);
  const targets = skillTargets(state, player.seat);
  const ready = !player.skillArmed && rest === 0 && targets?.length !== 0;
  const status = player.skillArmed
    ? t("Active", "Active", "Đang bật")
    : rest > 0
      ? t(
          `Encore ${rest} manche${rest > 1 ? "s" : ""}`,
          `${rest} round${rest > 1 ? "s" : ""} left`,
          `Còn ${rest} vòng`,
        )
      : targets?.length === 0
        ? t("Aucune cible", "No target", "Chưa có ai để dùng")
        : t("Prête", "Ready", "Sẵn sàng");
  return (
    <div className="skill-slot" data-ready={ready}>
      <button
        ref={triggerRef}
        type="button"
        className="skill-slot-card"
        aria-describedby={tip}
        {...triggerProps}
      >
        <SkillCardArt index={skill} />
        <span className="skill-slot-copy">
          <strong>{skillName(skill)}</strong>
          <small>{status}</small>
        </span>
        {rest > 0 && (
          <span className="skill-slot-rest" aria-hidden="true">
            {rest}
          </span>
        )}
      </button>
      <div
        ref={tipRef}
        className="skill-slot-tip"
        id={tip}
        role="tooltip"
        popover="manual"
      >
        <strong>{skillName(skill)}</strong>
        <p>
          {skillDetail(
            skill,
            skillScale(state),
            state.config.skillTargets === true,
          )}
        </p>
        {targets !== null && targets.length > 0 && (
          <p>
            {t("Cibles possibles : ", "Can hit: ", "Có thể chọn: ")}
            {targets
              .map((seat) => state.players.find((p) => p.seat === seat)?.name)
              .join(", ")}
          </p>
        )}
        <small>{skillRestLabel(skill)}</small>
      </div>
    </div>
  );
}
