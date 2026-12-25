import { useEffect, useState } from "react";
import type { GameEvent, PublicState } from "../../shared/engine/index.js";
import { director, useDirector } from "../director/director.js";
import { translate as t } from "../i18n.js";
import "./TurnStrip.css";

export default function TurnStrip({
  game,
  own,
}: {
  game: PublicState;
  own: number | null;
}) {
  const { busy } = useDirector();
  const [motionEvent, setMotionEvent] = useState<Extract<
    GameEvent,
    { type: "DiceRolled" | "PlayerMoved" | "CardDrawn" }
  > | null>(null);
  useEffect(
    () =>
      director.registerPresenter({
        async animate(event) {
          setMotionEvent(
            event.type === "DiceRolled" ||
              event.type === "PlayerMoved" ||
              event.type === "CardDrawn"
              ? event
              : null,
          );
        },
        cancel() {
          setMotionEvent(null);
        },
        snap() {
          setMotionEvent(null);
        },
      }),
    [],
  );
  const event = busy ? motionEvent : null;
  const actor = event?.seat ?? game.pending?.seat ?? game.activeSeat;
  const name = game.players.find((p) => p.seat === actor)?.name ?? "…";
  const kind = game.pending?.kind;
  const actions = {
    buy: "đang chọn mua nhà",
    build: "đang nâng cấp nhà",
    buyout: "đang cân nhắc mua lại",
    auction: "đang đấu giá",
    island: "đang chọn cách ra tù",
    travel: "đang chọn điểm đến",
    host: "đang chọn nơi tổ chức Concert",
    "card-target": "đang chọn mục tiêu",
    "rent-card": "đang chọn thẻ tiền thuê",
    "tai-xiu": "đang chơi Tài Xỉu",
    sell: "đang chọn đất để bán",
    roll: "đang chờ gieo xúc xắc",
  };
  const vi =
    game.pause?.kind === "paused"
      ? "⏸ Tạm dừng"
      : event?.type === "PlayerMoved"
        ? "🚶 " + name + " đang di chuyển"
        : event?.type === "CardDrawn"
          ? "🎴 " + name + " đang rút thẻ Cơ hội"
          : event?.type === "DiceRolled"
            ? "🎲 " + name + " đang gieo xúc xắc"
            : busy || !kind
              ? "⏳ Đang xử lý lượt của " + name
              : kind === "roll"
                ? actor === own
                  ? "⏳ Đến lượt của bạn"
                  : "🎲 Đang chờ " + name + " gieo xúc xắc"
                : (["buy", "build", "buyout"].includes(kind) ? "🏠 " : "") +
                  name +
                  " " +
                  actions[kind];
  const start = game.startingTurnOrder.indexOf(game.activeSeat);
  const order = [
    ...game.startingTurnOrder.slice(start),
    ...game.startingTurnOrder.slice(0, start),
  ];
  const list = order
    .map((seat) => game.players.find((p) => p.seat === seat))
    .filter((p) => p && !p.bankrupt);
  const remaining = list.filter(
    (p) =>
      p &&
      p.seat !== game.activeSeat &&
      game.roundSeatsRemaining.includes(p.seat),
  );
  const lastRound =
    game.config.timeLimitMinutes !== null &&
    game.round >= game.config.roundLimit;
  const skips = game.config.trollSkills || game.config.trollChance;
  const upcoming = [
    ...remaining,
    ...(lastRound ? [] : list.filter((p) => !remaining.includes(p))),
  ].find((p) => p && p.seat !== game.activeSeat && !(skips && p.skipNextTurn));
  return (
    <div className="turn-strip">
      <strong role="status">
        {t("Tour de " + name, name + "'s turn", vi)}
      </strong>
      <ol
        key={game.activeSeat}
        aria-label={t("Ordre", "Roll order", "Thứ tự gieo xúc xắc")}
      >
        {list.map(
          (p) =>
            p && (
              <li
                key={p.seat}
                aria-current={p.seat === game.activeSeat ? "step" : undefined}
                title={p.name}
              >
                <b>{game.turnOrder.indexOf(p.seat) + 1}</b>{" "}
                <span>{p.name}</span>
                {p === upcoming && (
                  <em className="next-roll">
                    {t("À suivre", "Up next", "Sắp đến lượt")}
                  </em>
                )}
                {p.skipNextTurn ? " ↷" : ""}
              </li>
            ),
        )}
      </ol>
    </div>
  );
}
