import type { CSSProperties } from "react";
import { useEffect, useRef, useState } from "react";
import type { Action, PublicState, Seat } from "../../shared/engine/index.js";
import { translate as t } from "../i18n.js";
import { PLAYER_COLORS } from "./board-display.js";
import PlayerAvatar from "./PlayerAvatar.js";
import { SkillCardArt } from "./SkillCardArt.js";
import {
  skillDetail,
  skillEffect,
  skillName,
  skillScale,
  targetHint,
} from "./skill-cards.js";

export type UseSkillAction = Extract<Action, { type: "UseSkill" }>;

/**
 * The card key next to the dice. A card that aims at one opponent opens a short
 * list first; the engine decides who is on it.
 */
export function SkillButton({
  state,
  skill,
  actions,
  blocked,
  onUse,
}: {
  state: PublicState;
  skill: number;
  actions: readonly UseSkillAction[];
  blocked: boolean;
  onUse: (action: UseSkillAction) => void;
}) {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLDialogElement>(null);
  const targets = actions.flatMap((action) =>
    action.target === undefined ? [] : [{ action, seat: action.target }],
  );
  const picking = targets.length > 1;
  const nameOf = (seat: Seat) =>
    state.players.find((p) => p.seat === seat)?.name ?? "";
  useEffect(() => {
    if (open && picking) list.current?.showModal();
  }, [open, picking]);

  const only = targets.length === 1 ? targets[0] : null;
  const effect = skillEffect(skill, skillScale(state));
  const label = `${t("Utiliser", "Use", "Dùng")} ${skillName(skill)} · ${effect}${only ? ` · ${nameOf(only.seat)}` : ""}`;
  return (
    <div className="skill-choice">
      {open && picking && (
        <dialog
          className="skill-picker"
          ref={list}
          aria-labelledby="skill-picker-title"
          onCancel={(e) => e.stopPropagation()}
          onClose={() => {
            setOpen(false);
            trigger.current?.focus();
          }}
        >
          <header>
            <SkillCardArt index={skill} />
            <div>
              <strong id="skill-picker-title">{skillName(skill)}</strong>
              <p>
                {skillDetail(
                  skill,
                  skillScale(state),
                  state.config.skillTargets === true,
                )}
              </p>
            </div>
            <button
              type="button"
              aria-label={t("Fermer", "Close", "Đóng")}
              onClick={() => list.current?.close()}
            >
              ×
            </button>
          </header>
          <h3>
            {t(
              "Choisir un joueur",
              "Choose a player",
              "Chọn người để dùng thẻ",
            )}
          </h3>
          <div className="skill-options">
            {targets.map(({ action, seat }) => (
              <button
                key={seat}
                type="button"
                className="skill-target"
                disabled={blocked}
                style={
                  { "--player-color": PLAYER_COLORS[seat] } as CSSProperties
                }
                onClick={() => {
                  list.current?.close();
                  onUse(action);
                }}
              >
                <PlayerAvatar
                  seat={seat}
                  look={state.players.find((p) => p.seat === seat)?.character}
                />
                <strong>{nameOf(seat)}</strong>
                <small>{targetHint(state, skill, seat)}</small>
              </button>
            ))}
          </div>
        </dialog>
      )}
      <button
        ref={trigger}
        className="button skill-button"
        type="button"
        aria-label={label}
        aria-expanded={picking ? open : undefined}
        title={skillDetail(
          skill,
          skillScale(state),
          state.config.skillTargets === true,
        )}
        disabled={blocked || actions.length === 0}
        onClick={() => {
          if (picking) setOpen((shown) => !shown);
          else onUse(actions[0]);
        }}
      >
        <span aria-hidden="true">✦</span>
        <span>{label}</span>
      </button>
    </div>
  );
}
