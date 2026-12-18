import { describe, expect, it } from "vitest";
import { getBoard } from "../board/index.js";
import {
  type ApplyActionResult,
  applyAction,
  createGame,
  DEFAULT_GAME_CONFIG,
  getPlayer,
  legalActions,
} from "./index.js";

function must(result: ApplyActionResult) {
  if (!result.ok) throw new Error(result.error.message);
  return result;
}

function setupAtTile(position = 10) {
  const created = createGame(
    {
      ...DEFAULT_GAME_CONFIG,
      taiXiuTile: true,
      festivalCount: 0,
      turnOrderRule: "clockwise",
      marketEvents: false,
    },
    [
      { playerId: "p0", name: "An", control: "human" },
      { playerId: "p1", name: "Binh", control: "human" },
    ],
    42,
    { now: 1_000 },
  );
  const starter = created.state.activeSeat;
  return {
    starter,
    state: {
      ...created.state,
      players: created.state.players.map((p) =>
        p.seat === starter ? { ...p, position } : p,
      ),
    },
  };
}

describe("tai-xiu tile", () => {
  it("replaces tile 20 with tai-xiu when taiXiuTile is enabled", () => {
    const board = getBoard({ boardRule: "country", taiXiuTile: true });
    expect(board[20]?.kind).toBe("tai-xiu");
    expect(getBoard({ boardRule: "country" })[20]?.kind).toBe("chance");
  });

  it("plays up to 3 rounds per landing, handles triple loss, and allows early decline", () => {
    const { starter, state } = setupAtTile(10);
    const landed = must(
      applyAction(
        state,
        starter,
        { type: "Roll" },
        { now: 2_000, dice: [4, 6] },
      ),
    );
    expect(landed.state.pending?.kind).toBe("tai-xiu");
    if (landed.state.pending?.kind === "tai-xiu") {
      expect(landed.state.pending.round).toBe(1);
    }
    const actions = legalActions(landed.state, starter);
    expect(actions).toContainEqual({
      type: "PlayTaiXiu",
      side: "tai",
      amount: 200_000,
    });
    expect(actions).toContainEqual({ type: "Decline" });

    // Round 1: Win on Tai (4 + 5 + 6 = 15) -> advances to round 2
    const cash0 = getPlayer(landed.state, starter).cash;
    const r1 = must(
      applyAction(
        landed.state,
        starter,
        { type: "PlayTaiXiu", side: "tai", amount: 200_000 },
        { now: 3_000, taiXiuDice: [4, 5, 6] },
      ),
    );
    expect(getPlayer(r1.state, starter).cash).toBe(cash0 + 200_000);
    expect(r1.state.pending?.kind).toBe("tai-xiu");
    if (r1.state.pending?.kind === "tai-xiu") {
      expect(r1.state.pending.round).toBe(2);
      expect(r1.state.pending.lastRoll?.won).toBe(true);
    }

    // Round 2: Triple (3 + 3 + 3) loses -> advances to round 3
    const r2 = must(
      applyAction(
        r1.state,
        starter,
        { type: "PlayTaiXiu", side: "xiu", amount: 100_000 },
        { now: 4_000, taiXiuDice: [3, 3, 3] },
      ),
    );
    expect(getPlayer(r2.state, starter).cash).toBe(cash0 + 100_000);
    expect(r2.state.pending?.kind).toBe("tai-xiu");
    if (r2.state.pending?.kind === "tai-xiu") {
      expect(r2.state.pending.round).toBe(3);
      expect(r2.state.pending.lastRoll?.won).toBe(false);
    }

    // Round 3: Win on Xiu (1 + 2 + 3 = 6) -> closes tai-xiu and advances turn
    const r3 = must(
      applyAction(
        r2.state,
        starter,
        { type: "PlayTaiXiu", side: "xiu", amount: 100_000 },
        { now: 5_000, taiXiuDice: [1, 2, 3] },
      ),
    );
    expect(getPlayer(r3.state, starter).cash).toBe(cash0 + 200_000);
    expect(r3.state.pending?.kind).not.toBe("tai-xiu");

    // Early decline on round 1 exits immediately
    const declined = must(
      applyAction(landed.state, starter, { type: "Decline" }, { now: 3_000 }),
    );
    expect(getPlayer(declined.state, starter).cash).toBe(cash0);
    expect(declined.state.pending?.kind).not.toBe("tai-xiu");
  });
});
