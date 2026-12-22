import { useEffect, useState } from "react";
import { FINES } from "../../shared/board/wanted.js";
import {
  huntActions,
  type PublicState,
  type Seat,
} from "../../shared/engine/index.js";
import type { HuntAction, HuntResult } from "../../shared/engine/types.js";
import { director, useDirector } from "../director/director.js";
import { playPoliceSiren } from "../sound.js";
import { money, tileName } from "./board-display.js";
import PlayerAvatar from "./PlayerAvatar.js";
import "./Wanted.css";

const labels = {
  fund100: "Góp 100K",
  fund200: "Góp 200K",
  lawyer: "Luật sư -1★",
  disguise: "Cải trang 1 lượt",
  bribe: "Hối lộ qua 1 chốt",
  arrest: "Dùng lệnh bắt",
};
const causes = {
  wealth: "Tài sản gấp đôi mức trung bình của đối thủ",
  land: "Sở hữu ít nhất 8 ô đất",
  rent: "Thu hơn 1M trong một lượt",
  streak: "Thu tiền thuê 3 lần liên tiếp",
};
export function WantedPanel({
  state,
  seat,
  blocked,
  act,
}: {
  state: PublicState | null;
  seat: Seat | null;
  blocked: boolean;
  act: (a: HuntAction) => void;
}) {
  const [result, show] = useState<HuntResult | null>(null);
  const { reducedMotion } = useDirector();
  useEffect(() => {
    let timer = 0;
    function clear() {
      window.clearTimeout(timer);
      show(null);
    }
    const off = director.registerPresenter({
      snap: clear,
      cancel: clear,
      async animate(e, context) {
        if (e.type !== "WantedChanged" || !e.result) return;
        clear();
        if (context.playbackRate > 1) return;
        if (
          e.result.stars < 3 &&
          ["buyout", "warrant", "land", "checkpoint"].includes(e.result.method)
        )
          playPoliceSiren();
        show(e.result);
        timer = window.setTimeout(clear, 2700);
      },
    });
    return () => {
      off();
      window.clearTimeout(timer);
    };
  }, []);
  if (!state) return null;
  const player = (id: Seat) => state.players.find((p) => p.seat === id);
  if (result) {
    const ended = ["expired", "bankrupt"].includes(result.method);
    return (
      <div role="status" className="hunt-result" data-still={reducedMotion}>
        {!ended && <i>🚓</i>}
        {!ended && (
          <svg
            aria-hidden="true"
            width="38"
            height="22"
            viewBox="0 0 38 22"
            fill="none"
            stroke="#325374"
            strokeWidth="3"
          >
            <circle cx="9" cy="13" r="7" />
            <circle cx="29" cy="13" r="7" />
            <path d="M9 6V3h20v3" />
          </svg>
        )}
        <strong>
          {ended ? "Hết truy nã" : (result.stars === 5 ? "🚁 " : "") + "Đã bắt"}{" "}
          · {player(result.seat)?.name}
        </strong>
        {!ended && <i>🚓</i>}
        <span>
          {result.hunter !== null
            ? player(result.hunter)?.name + " nhận " + money(result.reward)
            : ended
              ? "Đã đóng quỹ thưởng"
              : "Tiền phạt " + money(result.fine)}
        </span>
      </div>
    );
  }
  const w = state.wanted;
  if (!w) return null;
  const moves = seat === null ? [] : huntActions(state, seat);
  return (
    <details className="wanted-poster" key={w.started}>
      <summary>
        <PlayerAvatar seat={w.seat} look={player(w.seat)?.character} />
        <span>
          WANTED · {"★".repeat(w.stars)}
          <b>{player(w.seat)?.name}</b>
        </span>
        <strong>
          {money(
            FINES[w.stars - 1] + w.funds.reduce((n, f) => n + f.amount, 0),
          )}{" "}
          ▾
        </strong>
      </summary>
      <section>
        <b>{causes[w.cause]}</b>
        <p>
          🚧 {tileName(w.checkpoint, state.config)} · Còn{" "}
          {w.expires - state.round} vòng
        </p>
        Gieo đến cùng ô hoặc mua lại đất của người bị truy nã để nhận thưởng. Từ
        3★ sẽ bị đưa vào Hỏa Lò.
        <p>
          📜 {player(w.officer)?.name} có lệnh bắt từ vòng {w.started + 1}.
        </p>
        {w.defense && (
          <p>
            {labels[w.defense]} {w.protected ? "· Đang ẩn thân" : ""}
          </p>
        )}
        {moves.length > 0 && (
          <>
            <small>
              {seat === w.seat
                ? "Chọn một cách tự vệ"
                : "Mỗi người góp một lần. Quỹ hoàn lại nếu không có người nhận thưởng."}
            </small>
            <div>
              {moves.map((a) => (
                <button
                  key={a.move}
                  type="button"
                  disabled={blocked}
                  onClick={() => act(a)}
                >
                  {labels[a.move]}
                </button>
              ))}
            </div>
          </>
        )}
      </section>
    </details>
  );
}
